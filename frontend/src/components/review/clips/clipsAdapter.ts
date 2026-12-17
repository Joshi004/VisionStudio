import { useMemo } from "react";

import { requestGenerateOneShot, requestSelectTake, type ShotTake } from "../../../api/shotTakes";
import { Icons } from "../../../ui/icons";
import type { ReviewAdapter, ReviewBulkAction, ReviewDecision, ReviewRunContext } from "../../../ui/review";
import { sceneLabel, useShotItems, type ShotItem } from "../../story/takes/shotItems";
import {
  anywayTake,
  clipState,
  generateRefusal,
  nextGoodTake,
  selectRefusal,
  selectedTake,
  shotLabel,
  shotWords,
  shownTake,
  takesInOrder,
} from "../../story/takes/takeRules";
import { ONE_CLIP, itemName } from "../../story/takes/useShotTakesActions";
import { ClipDetails } from "./ClipDetails";
import { ClipFocus } from "./ClipFocus";
import { EditPrompt, RegenerateWithNote } from "./clipDialogs";

/*
 * The clips adapter of the review screen (UX-019, §4.14): every shot that has a take or a job,
 * with the decisions of Generate the clips. Decisions keep their homes (D-17): the take in use
 * (`POST …/takes/{id}/select`), a new take with a new seed (`POST …/run`), the prompt written
 * again with a note (`POST /shot-prompts/…/run` with feedback) and the prompt editor. Undo of a
 * take is using the earlier take again.
 */

function target(item: ShotItem) {
  return { sceneId: item.scene.id, shotId: item.entry.shot.id };
}

function selecting(take: ShotTake | null) {
  return (item: ShotItem, context: ReviewRunContext) => {
    if (take === null) return Promise.reject(new Error("There is no take to use."));
    return requestSelectTake(context.queryClient, context.projectId, { ...target(item), takeId: take.id });
  };
}

/** Undo: the take that was in use before is used again. */
function selectEarlier(before: ShotItem, context: ReviewRunContext) {
  const earlier = selectedTake(before.entry);
  if (earlier === null) {
    return Promise.reject(new Error("No take was in use before, so there is none to go back to."));
  }
  return requestSelectTake(context.queryClient, context.projectId, { ...target(before), takeId: earlier.id });
}

/** Why Enter has nothing to use on this shot. */
function nothingToUse(item: ShotItem): string | null {
  if (nextGoodTake(item.entry) !== null) return null;
  const used = selectedTake(item.entry);
  if (anywayTake(item.entry) !== null) return "No other take passed its checks. Use anyway (A), or Regenerate (N).";
  if (used !== null) return `Take ${used.take_number} is in use, and no other take is ready.`;
  if (item.entry.takes.length === 0) return "Nothing is made yet. Regenerate (N) makes a take.";
  return "No take is ready to use.";
}

const DECISIONS: ReviewDecision<ShotItem>[] = [
  {
    id: "useNext",
    label: "Use this take",
    labelFor: (item) => {
      const take = nextGoodTake(item.entry);
      return take ? `Use take ${take.take_number}` : "Use this take";
    },
    verb: { label: "Use this take", doing: "Changing the take in use", done: "takes used" },
    shortcut: "enter",
    icon: Icons.useThis,
    main: true,
    decides: true,
    unavailable: nothingToUse,
    run: (item, context) => selecting(nextGoodTake(item.entry))(item, context),
    inverse: selectEarlier,
  },
  {
    id: "useAnyway",
    label: "Use anyway",
    labelFor: (item) => {
      const take = anywayTake(item.entry);
      return take ? `Use take ${take.take_number} anyway` : "Use anyway";
    },
    verb: { label: "Use anyway", doing: "Using it anyway", done: "used anyway" },
    shortcut: "a",
    icon: Icons.accept,
    hidden: (item) => anywayTake(item.entry) === null,
    decides: true,
    run: (item, context) => selecting(anywayTake(item.entry))(item, context),
    inverse: selectEarlier,
  },
  {
    id: "useTake",
    label: "Use take",
    verb: { label: "Use this take", doing: "Changing the take in use", done: "takes used" },
    icon: Icons.useThis,
    numbered: {
      count: (item) => takesInOrder(item.entry).length,
      label: (item, index) => `Use take ${takesInOrder(item.entry)[index]?.take_number ?? index + 1}`,
    },
    unavailable: (item, index) => selectRefusal(index !== undefined ? takesInOrder(item.entry)[index] : undefined),
    decides: true,
    run: (item, context, index) => selecting(takesInOrder(item.entry)[index ?? 0] ?? null)(item, context),
    inverse: selectEarlier,
  },
  {
    id: "regenerate",
    label: "Regenerate",
    labelFor: (item) => (item.entry.takes.length > 0 ? "Regenerate" : "Generate"),
    verb: { label: "Regenerate", doing: "Starting a new take", done: "regenerated" },
    shortcut: "n",
    icon: Icons.regenerate,
    cost: () => ONE_CLIP,
    confirm: (item) => ({
      title: `Regenerate ${itemName(item).toLowerCase()}?`,
      body: "The video model makes one more take of this shot from the same prompt with a new seed, on the remote server. Earlier takes stay and can still be used.",
      confirmLabel: "Regenerate",
    }),
    unavailable: (item) => generateRefusal(item.entry),
    advances: true,
    run: (item, context) => requestGenerateOneShot(context.queryClient, context.projectId, target(item)),
  },
  {
    id: "regenerateWithNote",
    label: "Regenerate with a note…",
    verb: { label: "Rewrite the prompt", doing: "Rewriting the prompt", done: "prompts rewritten" },
    shortcut: "shift+n",
    icon: Icons.regenerateWithNote,
    cost: () => ({ paidCalls: 1 }),
    Dialog: RegenerateWithNote,
  },
  {
    id: "editPrompt",
    label: "Edit the prompt…",
    verb: { label: "Edit the prompt", doing: "Saving the prompt", done: "prompts edited" },
    shortcut: "e",
    icon: Icons.edit,
    Dialog: EditPrompt,
  },
];

/** The clips' bulk actions (§4.10): Regenerate (paid, with its count), Use the newest good take. */
export const CLIPS_BULK: ReviewBulkAction<ShotItem>[] = [
  {
    id: "regenerate",
    label: "Regenerate",
    icon: Icons.regenerate,
    verb: { label: "Regenerate", doing: "Starting new takes of", done: "regenerating" },
    applies: (item) => generateRefusal(item.entry) === null,
    skipReason: "are being made or cannot be generated now",
    cost: () => ONE_CLIP,
    confirm: (count) => ({
      title: `Regenerate ${count} ${count === 1 ? "shot" : "shots"}?`,
      body: "The video model makes one more take of each from the same prompt with a new seed, on the remote server. Earlier takes stay and can still be used.",
      confirmLabel: "Regenerate",
    }),
    run: (item, context) => requestGenerateOneShot(context.queryClient, context.projectId, target(item)),
  },
  {
    id: "useNewest",
    label: "Use the newest good take",
    icon: Icons.useThis,
    verb: { label: "Use the newest good take", doing: "Changing the takes in use of", done: "changed to their newest good take" },
    applies: (item) => {
      const take = nextGoodTake(item.entry);
      const used = selectedTake(item.entry);
      return take !== null && (used === null || take.take_number > used.take_number);
    },
    skipReason: "use their newest good take already",
    run: (item, context) => selecting(nextGoodTake(item.entry))(item, context),
    inverse: { verb: { label: "Undo", doing: "Undoing", done: "undone" }, run: selectEarlier },
  },
];

function useItems(projectId: number) {
  const { items, takes } = useShotItems(projectId);
  // A shot with nothing made and nothing being made has nothing to watch: it stays on the step.
  const reviewable = useMemo(
    () => items.filter((item) => item.entry.takes.length > 0 || item.entry.job !== null),
    [items],
  );
  return {
    items: reviewable,
    isLoading: takes.isLoading,
    error: takes.error,
    refetch: () => void takes.refetch(),
    empty:
      takes.data !== undefined && reviewable.length === 0
        ? {
            title: "No clips yet",
            description: "A shot's takes appear here once its clip has been generated on the remote server.",
          }
        : null,
  };
}

export const clipsAdapter: ReviewAdapter<ShotItem> = {
  kind: "clips",
  title: "Clips",
  noun: ["shot", "shots"],
  stepKey: "shot_generation",
  useItems,
  key: (item) => item.key,
  group: (item) => ({ id: item.scene.id, label: sceneLabel(item.scene) }),
  words: (item) => shotWords(item.entry) || item.entry.shot.description,
  searchText: (item) => [item.entry.shot.description, item.entry.shot.id].join(" "),
  label: (item) => shotLabel(item.entry.shot.id),
  thumbnail: (item) => shownTake(item.entry)?.poster_url ?? null,
  thumbnailRatio: (item) => {
    const take = shownTake(item.entry);
    return take?.width && take.height ? take.width / take.height : 16 / 9;
  },
  state: (item) => clipState(item.entry),
  rowDetail: (item) => {
    const used = selectedTake(item.entry);
    const count = item.entry.takes.length;
    if (count <= 1) return used ? null : count === 1 ? "not in use" : null;
    return used ? `take ${used.take_number} of ${count}` : `${count} takes`;
  },
  decisions: DECISIONS,
  bulk: CLIPS_BULK,
  prefetch: (item) => {
    const take = shownTake(item.entry);
    return [take?.poster_url, take?.url].filter((url): url is string => !!url);
  },
  canCompare: (item) => item.entry.takes.filter((take) => take.url !== null).length >= 2,
  Focus: ClipFocus,
  Details: ClipDetails,
};
