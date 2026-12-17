import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { describeError } from "../../../api/errors";
import { requestCompileOnePrompt } from "../../../api/shotPrompts";
import {
  requestGenerateOneShot,
  requestSelectTake,
  requestSetVoiceSource,
  type ShotTake,
} from "../../../api/shotTakes";
import { confirmAction } from "../../../ui/confirmAction";
import { notify } from "../../../ui/notify";
import { runBulk } from "../../../ui/selection";
import type { ShotItem } from "./shotItems";
import { generateRefusal, selectedTake, shotLabel } from "./takeRules";

/** One clip of one shot on the remote server. */
export const ONE_CLIP = { remoteJobs: 1, remoteUnit: "clip" } as const;

/** " A clip that fails a check is made again by itself, up to 2 times." */
export function retriesNote(maxRetries: number): string {
  return maxRetries > 0
    ? ` A clip that fails a check is made again by itself, up to ${maxRetries} ${maxRetries === 1 ? "time" : "times"}.`
    : "";
}

/** "Shot 4 of scene 3". */
export function itemName(item: ShotItem): string {
  return `${shotLabel(item.entry.shot.id)} of scene ${item.scene.index}`;
}

/** The tooltip of **Use this take**: what it does besides. */
export const USE_TAKE_HINT = "Puts this take in the video. It stops the shot's automatic retries.";
export const USE_ANYWAY_HINT =
  "Puts this take in the video although it failed a check, and marks the check as used anyway. It stops the shot's automatic retries.";

/**
 * The per-shot actions of the clips step (UX-019): each request is pending and fails on its own
 * shot, never through a flag shared by the whole page. Using a take offers Undo (the earlier take
 * is used again); generating asks first, with its cost.
 */
export function useShotTakesActions(projectId: number, maxRetries: number) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<ReadonlyMap<string, string>>(new Map());
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());

  const mark = useCallback((key: string, doing: string | null) => {
    setPending((now) => {
      const next = new Map(now);
      if (doing === null) next.delete(key);
      else next.set(key, doing);
      return next;
    });
  }, []);
  const fail = useCallback((key: string, message: string | null) => {
    setErrors((now) => {
      const next = new Map(now);
      if (message === null) next.delete(key);
      else next.set(key, message);
      return next;
    });
  }, []);

  /** Runs one request on one shot: pending while it runs, its error kept on the shot. */
  const runOn = useCallback(
    async (item: ShotItem, doing: string, errorTitle: string, request: () => Promise<unknown>): Promise<boolean> => {
      mark(item.key, doing);
      fail(item.key, null);
      try {
        await request();
        return true;
      } catch (cause) {
        const message = describeError(cause);
        fail(item.key, message);
        notify.error({ title: errorTitle, message: `${itemName(item)}: ${message}` });
        return false;
      } finally {
        mark(item.key, null);
      }
    },
    [mark, fail],
  );

  const target = (item: ShotItem) => ({ sceneId: item.scene.id, shotId: item.entry.shot.id });

  const generate = useCallback(
    async (item: ShotItem) => {
      const refusal = generateRefusal(item.entry);
      if (refusal !== null) {
        notify.info(refusal, { title: "Not now" });
        return;
      }
      const made = item.entry.takes.length > 0;
      const ok = await confirmAction({
        title: `${made ? "Regenerate" : "Generate"} ${itemName(item).toLowerCase()}?`,
        body: `The video model makes one more take of this shot with a new seed, on the remote server. Earlier takes stay.${retriesNote(maxRetries)}`,
        cost: ONE_CLIP,
        confirmLabel: made ? "Regenerate" : "Generate",
      });
      if (!ok) return;
      const done = await runOn(item, "Starting the clip", "Could not start the clip", () =>
        requestGenerateOneShot(queryClient, projectId, target(item)),
      );
      if (done) notify.success(`${itemName(item)}: a new take is being made`);
    },
    [maxRetries, runOn, queryClient, projectId],
  );

  const chooseTake = useCallback(
    async (item: ShotItem, take: ShotTake) => {
      const before = selectedTake(item.entry);
      const done = await runOn(item, "Changing the take in use", "Could not use the take", () =>
        requestSelectTake(queryClient, projectId, { ...target(item), takeId: take.id }),
      );
      if (!done) return;
      notify.success(`${itemName(item)}: take ${take.take_number} is in use`, {
        undo:
          before !== null
            ? () =>
                void runOn(item, "Undoing", "Could not undo", () =>
                  requestSelectTake(queryClient, projectId, { ...target(item), takeId: before.id }),
                ).then((undone) => undone && notify.success(`${itemName(item)}: take ${before.take_number} is in use again`))
            : undefined,
      });
    },
    [runOn, queryClient, projectId],
  );

  const setVoiceSource = useCallback(
    (item: ShotItem, source: "take" | "clip") =>
      void runOn(item, "Changing the voice", "Could not change the voice of the shot", () =>
        requestSetVoiceSource(queryClient, projectId, { ...target(item), source }),
      ),
    [runOn, queryClient, projectId],
  );

  /** Writes the shot's prompt again with the note (one paid call; the note form states it). */
  const rewritePrompt = useCallback(
    (item: ShotItem, note: string, confirmReplaceManual: boolean) =>
      void runOn(item, "Rewriting the prompt", "Could not start the shot prompt", () =>
        requestCompileOnePrompt(queryClient, projectId, {
          ...target(item),
          confirmReplaceManual,
          feedback: note,
        }),
      ),
    [runOn, queryClient, projectId],
  );

  /** One more take of each shot (Regenerate failed shots of a scene): asks once, with the count. */
  const generateMany = useCallback(
    async (items: readonly ShotItem[], title: string) => {
      const targets = items.filter((item) => generateRefusal(item.entry) === null);
      if (targets.length === 0) {
        notify.info("None of these shots can be generated now.", { title: "Not now" });
        return;
      }
      const ok = await confirmAction({
        title,
        body: `The video model makes one more take of each, with a new seed, on the remote server. Earlier takes stay.${retriesNote(maxRetries)}`,
        cost: { remoteJobs: targets.length, remoteUnit: "clip" },
        confirmLabel: "Regenerate",
      });
      if (!ok) return;
      await runBulk({
        verb: { label: "Regenerate", doing: "Regenerating", done: "regenerating" },
        noun: ["shot", "shots"],
        items: targets,
        keyOf: (item) => item.key,
        labelOf: itemName,
        run: async (item) => {
          mark(item.key, "Starting the clip");
          try {
            await requestGenerateOneShot(queryClient, projectId, target(item));
          } finally {
            mark(item.key, null);
          }
        },
      });
    },
    [maxRetries, mark, queryClient, projectId],
  );

  return useMemo(
    () => ({
      pendingOf: (key: string) => pending.get(key) ?? null,
      errorOf: (key: string) => errors.get(key) ?? null,
      /** For a bulk runner that marks its own items. */
      mark,
      generate,
      chooseTake,
      setVoiceSource,
      rewritePrompt,
      generateMany,
    }),
    [pending, errors, mark, generate, chooseTake, setVoiceSource, rewritePrompt, generateMany],
  );
}

export type ShotTakesActions = ReturnType<typeof useShotTakesActions>;
