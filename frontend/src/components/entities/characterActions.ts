import { useCallback } from "react";

import { useDefineOne, type DefinitionEntry } from "../../api/characterDefinitions";
import { useMakeOneImages, useRedoImageAngle, type ImageEntry } from "../../api/characterImages";
import type { Angle } from "../../api/characterLab";
import { useMakeOneVoice, type VoiceEntry } from "../../api/storyVoices";
import { confirmAction, confirmThen } from "../../ui/confirmAction";
import type { Cost } from "../../ui/cost";
import { countOf, runBulk, type BulkNoun } from "../../ui/selection";
import { ANGLE_COST } from "./pictures";

/** Defining one character is one model call. */
export const DEFINE_COST: Cost = { paidCalls: 1 };

const ANGLE_COUNT = 5;

/** What making characters' pictures starts: a prompt each, then the master and four angles. */
export function lookCost(characters: number): Cost {
  return { paidCalls: characters, remoteJobs: characters * ANGLE_COUNT, remoteUnit: "picture" };
}

/** What making voices starts: a description each, then one sample on the remote server. */
export function voiceCost(voices: number): Cost {
  return { paidCalls: voices, remoteJobs: voices, remoteUnit: "voice sample" };
}

const STARTED = { label: "Start", doing: "Starting", done: "started" } as const;
const DEFINITIONS: BulkNoun = ["definition", "definitions"];
const PICTURE_SETS: BulkNoun = ["set of pictures", "sets of pictures"];
const VOICES: BulkNoun = ["voice", "voices"];

/** The name a character goes by: its library name once linked. */
export function characterName(entry: { name: string; character_name: string | null }): string {
  return entry.character_name ?? entry.name;
}

/** "Generate", "Regenerate" or "Retry" for the pictures of one character. */
export function imagesVerb(entry: ImageEntry): string {
  if (entry.status === "failed") {
    return "Retry";
  }
  return entry.status === "ready" || entry.status === "out_of_date" ? "Regenerate" : "Generate";
}

/** "Generate", "Regenerate" or "Retry" for the voice of one character. */
export function voiceVerb(entry: VoiceEntry): string {
  if (entry.status === "failed") {
    return "Retry";
  }
  return entry.status === "ready" || entry.status === "out_of_date" ? "Regenerate" : "Generate";
}

/** True when the definition exists, so making it again is a regeneration. */
export function isDefined(entry: DefinitionEntry): boolean {
  return entry.definition !== null || entry.status === "defined" || entry.status === "out_of_date";
}

/** The pictures that a bulk "Generate" would make: missing, failed or out of date. */
export function imagesNeedWork(entry: ImageEntry): boolean {
  return entry.status === "none" || entry.status === "failed" || entry.status === "out_of_date";
}

/** The voices that a bulk "Generate" would make: missing, failed or out of date. */
export function voiceNeedsWork(entry: VoiceEntry): boolean {
  return entry.status === "none" || entry.status === "failed" || entry.status === "out_of_date";
}

/**
 * Everything that can be started for one character, each asking first with what it starts (D-11),
 * and the bulk versions that loop over the per-character endpoints (D-8). A character chosen from
 * the library is only ever changed one at a time, after its own question: the bulk actions skip
 * it. The rows, the cards and the workspaces all use these, so they ask the same questions.
 */
export function useCharacterActions(projectId: number) {
  const defineOne = useDefineOne(projectId);
  const defineQuiet = useDefineOne(projectId, { errorShownInline: true });
  const makeImagesOne = useMakeOneImages(projectId);
  const makeImagesQuiet = useMakeOneImages(projectId, { errorShownInline: true });
  const redo = useRedoImageAngle(projectId);
  const makeVoiceOne = useMakeOneVoice(projectId);
  const makeVoiceQuiet = useMakeOneVoice(projectId, { errorShownInline: true });

  const define = useCallback(
    (entry: DefinitionEntry) => {
      const name = characterName(entry);
      const again = isDefined(entry);
      if (entry.needs_confirmation) {
        confirmThen(
          {
            title: `Overwrite ${name}?`,
            body: `${name} was chosen from the Character Lab. Defining it replaces its age, gender, species, appearance, outfit, personality, voice description and era with the new definition. What it has now stays readable in its version history, and the pictures, voice and scenes made from it will be out of date.`,
            cost: DEFINE_COST,
            confirmLabel: again ? "Regenerate and overwrite" : "Generate and overwrite",
          },
          () => defineOne.mutate({ discoveryId: entry.id, confirmOverwrite: true }),
        );
        return;
      }
      confirmThen(
        {
          title: again ? `Regenerate the definition of ${name}?` : `Generate the definition of ${name}?`,
          body: "The model writes the character's looks, default clothes, voice and behaviour. Earlier versions stay in its version history.",
          cost: DEFINE_COST,
          confirmLabel: again ? "Regenerate" : "Generate",
        },
        () => defineOne.mutate({ discoveryId: entry.id, confirmOverwrite: false }),
      );
    },
    [defineOne],
  );

  const defineMany = useCallback(
    async (entries: readonly DefinitionEntry[]) => {
      const again = entries.some(isDefined);
      const ok = await confirmAction({
        title: `${again ? "Regenerate" : "Generate"} the definitions of ${countOf(entries.length, ["character", "characters"])}?`,
        body: "The model writes each character's looks, default clothes, voice and behaviour. Earlier versions stay in their version history.",
        cost: { paidCalls: entries.length },
        confirmLabel: `${again ? "Regenerate" : "Generate"} ${entries.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: STARTED,
        noun: DEFINITIONS,
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: characterName,
        run: (entry) => defineQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
      });
    },
    [defineQuiet],
  );

  const makeImages = useCallback(
    (entry: ImageEntry) => {
      const name = characterName(entry);
      const verb = imagesVerb(entry);
      if (entry.needs_confirmation) {
        confirmThen(
          {
            title: `Change the look of ${name}?`,
            body: `${name} was chosen from the Character Lab. Generating pictures for it makes a new look and sets it as the character's current look; the scenes and shots made from the old pictures will be out of date. Its earlier looks stay in the lab.`,
            cost: lookCost(1),
            confirmLabel: verb,
          },
          () => makeImagesOne.mutate({ discoveryId: entry.id, confirmOverwrite: true }),
        );
        return;
      }
      confirmThen(
        {
          title: `${verb} the pictures of ${name}?`,
          body: "The model writes the look's prompt, then the remote server draws a master picture and the four other angles. Earlier looks stay in the lab.",
          cost: lookCost(1),
          confirmLabel: verb,
        },
        () => makeImagesOne.mutate({ discoveryId: entry.id, confirmOverwrite: false }),
      );
    },
    [makeImagesOne],
  );

  const makeImagesMany = useCallback(
    async (entries: readonly ImageEntry[], retry = false) => {
      const ok = await confirmAction({
        title: `${retry ? "Retry" : "Generate"} the pictures of ${countOf(entries.length, ["character", "characters"])}?`,
        body: "For each, the model writes a prompt and the remote server draws five pictures. Earlier looks stay in the lab.",
        cost: lookCost(entries.length),
        confirmLabel: `${retry ? "Retry" : "Generate"} ${entries.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: STARTED,
        noun: PICTURE_SETS,
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: characterName,
        run: (entry) => makeImagesQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
      });
    },
    [makeImagesQuiet],
  );

  const redoAngle = useCallback(
    (lookId: number, angle: Angle) =>
      confirmThen(
        {
          title: "Regenerate this angle?",
          body: "The remote server draws this angle again from the master picture. The other angles stay.",
          cost: ANGLE_COST,
          confirmLabel: "Regenerate",
        },
        () => redo.mutate({ lookId, angle }),
      ),
    [redo],
  );

  const makeVoice = useCallback(
    (entry: VoiceEntry) => {
      const name = characterName(entry);
      const verb = voiceVerb(entry);
      if (entry.needs_confirmation) {
        confirmThen(
          {
            title: `Replace the voice of ${name}?`,
            body: `${name} was chosen from the Character Lab. Generating a voice for it replaces its voice, and the speech made with the old one will be out of date. The earlier voice stays in the saved voices and in the character's version history.`,
            cost: voiceCost(1),
            confirmLabel: verb,
          },
          () => makeVoiceOne.mutate({ discoveryId: entry.id, confirmOverwrite: true }),
        );
        return;
      }
      confirmThen(
        {
          title: `${verb} the voice of ${name}?`,
          body: "The model describes the voice from the character's definition, then the remote server makes one sample and saves it as a voice. Earlier voices stay in the saved voices.",
          cost: voiceCost(1),
          confirmLabel: verb,
        },
        () => makeVoiceOne.mutate({ discoveryId: entry.id, confirmOverwrite: false }),
      );
    },
    [makeVoiceOne],
  );

  const makeVoicesMany = useCallback(
    async (entries: readonly VoiceEntry[]) => {
      const ok = await confirmAction({
        title: `Generate the voices of ${countOf(entries.length, ["character", "characters"])}?`,
        body: "For each, the model describes the voice and the remote server makes a sample. Earlier voices stay.",
        cost: voiceCost(entries.length),
        confirmLabel: `Generate ${entries.length}`,
      });
      if (!ok) {
        return;
      }
      await runBulk({
        verb: STARTED,
        noun: VOICES,
        items: entries,
        keyOf: (entry) => entry.id,
        labelOf: characterName,
        run: (entry) => makeVoiceQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
      });
    },
    [makeVoiceQuiet],
  );

  return {
    /** The requests alone, for a bulk action that has asked already (failures shown by the runner). */
    quiet: {
      define: (entry: DefinitionEntry) => defineQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
      images: (entry: ImageEntry) => makeImagesQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
      voice: (entry: VoiceEntry) => makeVoiceQuiet.mutateAsync({ discoveryId: entry.id, confirmOverwrite: false }),
    },
    define,
    defineMany,
    /** The definition being started for this character. */
    defining: (id: string) => defineOne.isPending && defineOne.variables?.discoveryId === id,
    makeImages,
    makeImagesMany,
    makingImages: (id: string) => makeImagesOne.isPending && makeImagesOne.variables?.discoveryId === id,
    redoAngle,
    /** The angle of this look being started again, if any. */
    redoingAngle: (lookId: number | null): Angle | null =>
      lookId !== null && redo.isPending && redo.variables?.lookId === lookId ? redo.variables.angle : null,
    makeVoice,
    makeVoicesMany,
    makingVoice: (id: string) => makeVoiceOne.isPending && makeVoiceOne.variables?.discoveryId === id,
  };
}

export type CharacterActions = ReturnType<typeof useCharacterActions>;
