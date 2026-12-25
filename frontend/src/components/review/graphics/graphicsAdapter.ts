import { isJobActive } from "../../../api/polling";
import {
  requestAskGraphicAgain,
  requestMakeGraphic,
  requestSetGraphicChoice,
  requestSetGraphicReviewed,
} from "../../../api/shotGraphics";
import type { Cost } from "../../../ui/cost";
import { Icons } from "../../../ui/icons";
import type { ReviewAdapter, ReviewBulkAction, ReviewDecision } from "../../../ui/review";
import { GraphicDetails } from "./GraphicDetails";
import { GraphicFocus } from "./GraphicFocus";
import { EditBrief, RegenerateWithNote } from "./graphicDialogs";
import {
  defaultTry,
  graphicName,
  graphicState,
  regenerateRefusal,
  sceneLabel,
  useGraphicItems,
  type GraphicItem,
} from "./graphicItems";

/*
 * The graphics adapter of the review screen (UX-017, §4.14): every graphic shot and graphic over
 * the owner's words, with the decisions of the Graphics step. Decisions keep their homes (D-17):
 * the reviewed mark (`PUT …/reviewed`), the pick (`PUT …/choice`), a new try (`POST …/ask-again`),
 * a new brief then the graphic (`POST /graphic-briefs/…/run`, then_make) and the brief editor.
 */

/** One new try of a graphic is one paid model call. */
const ONE_CALL: Cost = { paidCalls: 1 };

/** "Generate missing": one paid call for each version without a current video, at most. */
function makeCost(item: GraphicItem): Cost {
  return { paidCalls: Math.max(item.graphic.engines.length, 1), upTo: true };
}

/** Why the brief cannot be edited by hand now, or null. */
function editRefusal(item: GraphicItem): string | null {
  const brief = item.brief;
  if (brief === null) return "There is no brief to edit yet.";
  if (isJobActive(brief.job)) return "The brief is being written.";
  if (!brief.can_run) return brief.blocked_reason ?? "The brief cannot be edited now.";
  if (brief.brief === null) return "There is no brief to edit yet.";
  if (item.graphic.status === "working") return "The graphic is being made. Wait for it to finish.";
  return null;
}

const DECISIONS: ReviewDecision<GraphicItem>[] = [
  {
    id: "markReviewed",
    label: "Mark reviewed",
    labelFor: (item) => (item.graphic.reviewed ? "Reviewed" : "Mark reviewed"),
    verb: { label: "Mark reviewed", doing: "Marking reviewed", done: "reviewed" },
    shortcut: "enter",
    icon: Icons.markReviewed,
    main: true,
    decides: true,
    unavailable: (item) =>
      item.graphic.reviewed
        ? "It is marked reviewed. Unmark it from ⋯ to review it again."
        : item.graphic.used === null
          ? "Nothing is used in the video yet."
          : null,
    run: (item, context) => requestSetGraphicReviewed(context.queryClient, context.projectId, item.ref, true),
    inverse: (before, context) => requestSetGraphicReviewed(context.queryClient, context.projectId, before.ref, false),
  },
  {
    id: "regenerate",
    label: "Regenerate",
    verb: { label: "Regenerate", doing: "Regenerating", done: "regenerated" },
    shortcut: "n",
    icon: Icons.regenerate,
    cost: () => ONE_CALL,
    confirm: (item) => ({
      title: `Regenerate ${item.ref.overlay ? "this graphic" : graphicName(item).toLowerCase()}?`,
      body: "The model writes this graphic again from the same brief. The earlier tries stay and can still be used.",
      confirmLabel: "Regenerate",
    }),
    unavailable: (item) => regenerateRefusal(item.graphic),
    advances: true,
    run: (item, context) => requestAskGraphicAgain(context.queryClient, context.projectId, item.ref),
  },
  {
    id: "regenerateWithNote",
    label: "Regenerate with a note…",
    verb: { label: "Regenerate", doing: "Regenerating", done: "regenerated" },
    shortcut: "shift+n",
    icon: Icons.regenerateWithNote,
    cost: () => ONE_CALL,
    unavailable: (item) =>
      item.graphic.status === "working"
        ? "The graphic is being made. Wait for it to finish."
        : item.graphic.brief_status === "writing"
          ? "Its brief is being written."
          : null,
    advances: true,
    Dialog: RegenerateWithNote,
  },
  {
    id: "editBrief",
    label: "Edit the brief…",
    verb: { label: "Edit the brief", doing: "Saving the brief", done: "briefs edited" },
    shortcut: "e",
    icon: Icons.edit,
    unavailable: editRefusal,
    Dialog: EditBrief,
  },
  {
    id: "useTry",
    label: "Use try",
    verb: { label: "Use this try", doing: "Changing the try in use", done: "tries changed" },
    icon: Icons.useThis,
    numbered: {
      count: (item) => item.tries.length,
      label: (item, index) => `Use ${item.tries[index]?.label ?? `try ${index + 1}`}`,
    },
    unavailable: (item, index) => {
      const one = index !== undefined ? item.tries[index] : undefined;
      if (one === undefined) return "There is no such try.";
      if (one.inUse) return `${one.label} is in the video already.`;
      if (one.attempt.url === null) return `${one.label} has no video.`;
      if (!one.attempt.fits) return `${one.label} cannot be used now: ${one.attempt.misfit ?? "it no longer fits"}.`;
      return null;
    },
    run: (item, context, index) =>
      requestSetGraphicChoice(context.queryClient, context.projectId, item.ref, item.tries[index ?? 0].attempt.id),
    inverse: (before, context) =>
      requestSetGraphicChoice(context.queryClient, context.projectId, before.ref, before.graphic.pick?.attempt_id ?? null),
  },
  {
    id: "generateMissing",
    label: "Generate missing",
    verb: { label: "Generate", doing: "Generating", done: "generated" },
    icon: Icons.generate,
    cost: makeCost,
    confirm: () => ({
      title: "Generate the missing graphic?",
      body: "The model writes only what is missing for the newest brief. Nothing is asked again when a video is current.",
      confirmLabel: "Generate",
    }),
    hidden: (item) => !item.graphic.missing,
    unavailable: (item) =>
      item.graphic.status === "working" ? "It is being made." : !item.graphic.can_run ? (item.graphic.blocked_reason ?? "It cannot be made now.") : null,
    run: (item, context) => requestMakeGraphic(context.queryClient, context.projectId, item.ref),
  },
  {
    id: "useNewest",
    label: "Use the newest try",
    verb: { label: "Use the newest", doing: "Changing the try in use", done: "picks cleared" },
    icon: Icons.useThis,
    inMenu: true,
    hidden: (item) => item.graphic.pick === null,
    run: (item, context) => requestSetGraphicChoice(context.queryClient, context.projectId, item.ref, null),
    inverse: (before, context) =>
      requestSetGraphicChoice(context.queryClient, context.projectId, before.ref, before.graphic.pick?.attempt_id ?? null),
  },
  {
    id: "unmark",
    label: "Unmark",
    verb: { label: "Unmark", doing: "Unmarking", done: "unmarked" },
    icon: Icons.markReviewed,
    inMenu: true,
    hidden: (item) => !item.graphic.reviewed,
    run: (item, context) => requestSetGraphicReviewed(context.queryClient, context.projectId, item.ref, false),
    inverse: (before, context) => requestSetGraphicReviewed(context.queryClient, context.projectId, before.ref, true),
  },
];

/** The graphics' bulk actions (§4.10): Mark reviewed, Regenerate with one note, Use the newest try. */
export const GRAPHICS_BULK: ReviewBulkAction<GraphicItem>[] = [
  {
    id: "markReviewed",
    label: "Mark reviewed",
    icon: Icons.markReviewed,
    verb: { label: "Mark reviewed", doing: "Marking reviewed", done: "marked reviewed" },
    applies: (item) => !item.graphic.reviewed && item.graphic.used !== null,
    skipReason: "are reviewed already or use nothing yet",
    run: (item, context) => requestSetGraphicReviewed(context.queryClient, context.projectId, item.ref, true),
    inverse: {
      verb: { label: "Undo", doing: "Undoing", done: "undone" },
      run: (before, context) => requestSetGraphicReviewed(context.queryClient, context.projectId, before.ref, false),
    },
  },
  {
    id: "regenerateWithNote",
    label: "Regenerate with one note",
    icon: Icons.regenerateWithNote,
    verb: { label: "Regenerate", doing: "Regenerating", done: "regenerated" },
    applies: (item) => regenerateRefusal(item.graphic) === null,
    skipReason: "cannot be regenerated now (being made, or the brief is not ready)",
    cost: () => ONE_CALL,
    note: {
      title: "Regenerate with one note",
      description:
        "The model writes each selected graphic again from its brief, reading your note with the try the video uses. The earlier tries stay and can still be used.",
    },
    run: (item, context, note) =>
      requestAskGraphicAgain(context.queryClient, context.projectId, item.ref, {
        note,
        fromAttempt: note !== undefined ? defaultTry(item)?.attempt.id : undefined,
      }),
  },
  {
    id: "useNewest",
    label: "Use the newest try",
    icon: Icons.useThis,
    verb: { label: "Use the newest try", doing: "Changing the tries in use", done: "changed to the newest try" },
    applies: (item) => item.graphic.pick !== null,
    skipReason: "use the newest try already",
    run: (item, context) => requestSetGraphicChoice(context.queryClient, context.projectId, item.ref, null),
    inverse: {
      verb: { label: "Undo", doing: "Undoing", done: "undone" },
      run: (before, context) =>
        requestSetGraphicChoice(context.queryClient, context.projectId, before.ref, before.graphic.pick?.attempt_id ?? null),
    },
  },
];

function useItems(projectId: number) {
  const { items, graphics } = useGraphicItems(projectId);
  const notWanted = graphics.data !== undefined && !graphics.data.wanted;
  return {
    items,
    isLoading: graphics.isLoading,
    error: graphics.error,
    refetch: () => void graphics.refetch(),
    empty: notWanted
      ? { title: "Graphics are off for this project", description: "Turn them on in the project settings to make them." }
      : items.length === 0 && graphics.data !== undefined
        ? {
            title: "No graphics yet",
            description: "Graphic shots appear when the shots of a scene are planned, and graphics you suggest over some words appear too.",
          }
        : null,
  };
}

export const graphicsAdapter: ReviewAdapter<GraphicItem> = {
  kind: "graphics",
  title: "Graphics",
  noun: ["graphic", "graphics"],
  stepKey: "graphics",
  useItems,
  key: (item) => item.key,
  group: (item) => ({ id: item.scene.id, label: sceneLabel(item.scene) }),
  words: (item) => item.graphic.spoken_text,
  searchText: (item) => [item.overlay?.note, item.ref.itemId, item.graphic.description].filter(Boolean).join(" "),
  label: graphicName,
  thumbnail: (item) => defaultTry(item)?.attempt.poster_url ?? null,
  thumbnailRatio: (item) => (item.graphic.resolved ? item.graphic.resolved.width / item.graphic.resolved.height : 16 / 9),
  state: (item) => graphicState(item.graphic),
  rowDetail: (item) => (item.tries.length > 1 ? `${item.tries.length} tries` : null),
  decisions: DECISIONS,
  bulk: GRAPHICS_BULK,
  prefetch: (item) => {
    const shown = defaultTry(item);
    // The voice is the whole take, shared by every graphic: the browser streams it already.
    return [shown?.attempt.poster_url, shown?.attempt.url].filter((url): url is string => !!url);
  },
  canCompare: (item) => item.tries.filter((one) => one.attempt.url !== null).length >= 2,
  Focus: GraphicFocus,
  Details: GraphicDetails,
};
