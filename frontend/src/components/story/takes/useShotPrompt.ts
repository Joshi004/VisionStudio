import { isJobActive } from "../../../api/polling";
import { useShotPrompts, type ShotPromptEntry } from "../../../api/shotPrompts";
import type { ShotItem } from "./shotItems";

export type ShotPromptState = {
  entry: ShotPromptEntry | undefined;
  /** Why the prompt cannot be written again now, or null. */
  rewriteRefusal: string | null;
  /** Why it cannot be edited by hand now, or null. */
  editRefusal: string | null;
  /** A newer prompt than any take was made from: read it before a clip is made. */
  newer: boolean;
  working: boolean;
};

/** Where the prompt of a shot stands (the prompts of its scene are loaded once for all its shots). */
export function useShotPrompt(projectId: number, item: ShotItem): ShotPromptState {
  const entry = useShotPrompts(projectId, item.scene.id).data?.entries
    .find((scene) => scene.id === item.scene.id)
    ?.shots.find((shot) => shot.shot.id === item.entry.shot.id);
  const prompt = entry?.prompt ?? null;
  const working = entry !== undefined && isJobActive(entry.job);
  const rewriteRefusal =
    entry === undefined
      ? "The prompt is loading."
      : prompt === null
        ? "This shot has no prompt yet."
        : working
          ? "The prompt is being written."
          : !entry.can_run
            ? (entry.blocked_reason ?? "The prompt cannot be changed now.")
            : null;
  const hasPieces = prompt !== null && Object.keys(prompt.pieces).length > 0;
  const editRefusal =
    rewriteRefusal ??
    (hasPieces
      ? null
      : "This prompt was made before its pieces were kept, so it cannot be edited by hand. Regenerate with a note still works.");
  const madeFrom = item.entry.takes.flatMap((take) => (take.prompt_version == null ? [] : [take.prompt_version]));
  const version = entry?.version ?? null;
  const newer =
    entry?.status === "compiled" &&
    prompt !== null &&
    version !== null &&
    madeFrom.length > 0 &&
    version.version > Math.max(...madeFrom);
  return { entry, rewriteRefusal, editRefusal, newer, working };
}
