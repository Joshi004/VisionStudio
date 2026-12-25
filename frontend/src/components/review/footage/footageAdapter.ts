import type { FootageFraming, FootageReviewPiece } from "../../../api/footageReview";
import { useFootageReview } from "../../../api/footageReview";
import { Icons } from "../../../ui/icons";
import type { ReviewAdapter, ReviewBulkAction, ReviewDecision, ReviewFinish, ReviewRunContext } from "../../../ui/review";
import { setFocusedPiece, takeArgument } from "../research/pieceFocus";
import { DeleteOwnFile } from "./DeleteOwnFile";
import { FootageDetails } from "./FootageDetails";
import { FootageFocus } from "./FootageFocus";
import {
  footageState,
  isFileFootage,
  isUndecidedPiece,
  openFootagePiece,
  pieceStill,
  useFootageItems,
  type FootageItem,
} from "./footageItems";
import {
  cachedFootageReview,
  requestFinishFootage,
  requestFraming,
  requestNoFootage,
  requestPieceUse,
  requestPieceVerdict,
  requestShownOrder,
} from "./footageRequests";

/*
 * The footage adapter of the review screen (UX-018, §4.14). One item is one footage mark of the
 * newest round; its pieces (the agent's, then the owner's own files) are shown one at a time
 * (1–9), and A, R, Alt+↑/↓ act on the piece open. A piece's verdict is its own request; undo puts
 * the verdict back (undecided included, `verdict: null`) and the order of what is shown. The cut of
 * an agent's video is dragged on the trimmer and saved once, when the drag ends.
 */

const UNDO = { label: "Undo", doing: "Undoing", done: "undone" };

function pieceOf(item: FootageItem, arg?: number): FootageReviewPiece | undefined {
  return arg !== undefined ? item.pieces[arg] : openFootagePiece(item);
}

/** The pieces a decision touched, kept for its undo (the item is the one decided on). */
const touched = new WeakMap<FootageItem, Map<string, string[]>>();

function remember(item: FootageItem, decisionId: string, keys: string[]) {
  const map = touched.get(item) ?? new Map<string, string[]>();
  map.set(decisionId, keys);
  touched.set(item, map);
}

function recalled(item: FootageItem, decisionId: string): string[] {
  return touched.get(item)?.get(decisionId) ?? [];
}

/** The mark as the newest answer has it. */
function newestMark(context: ReviewRunContext, item: FootageItem) {
  return cachedFootageReview(context.queryClient, context.projectId)?.marks.find((mark) => mark.id === item.key) ?? item.mark;
}

/**
 * Puts the verdicts of `keys` back as they were on `before` (undecided too), then the order of
 * what is shown, when the same pieces are shown again in another order.
 */
async function restoreVerdicts(before: FootageItem, context: ReviewRunContext, keys: readonly string[]) {
  for (const key of keys) {
    const was = before.pieces.find((piece) => piece.item_key === key);
    const now = newestMark(context, before);
    const current = [...now.pieces, ...now.shown].find((piece) => piece.item_key === key);
    if (was !== undefined && current?.verdict !== was.verdict) {
      await requestPieceVerdict(context.queryClient, context.projectId, key, was.verdict);
    }
  }
  await restoreOrder(before, context);
}

async function restoreOrder(before: FootageItem, context: ReviewRunContext) {
  const wanted = before.mark.shown.map((piece) => piece.item_key);
  const now = newestMark(context, before).shown.map((piece) => piece.item_key);
  const same = wanted.length === now.length && wanted.every((key) => now.includes(key));
  if (same && wanted.some((key, index) => now[index] !== key)) {
    await requestShownOrder(context.queryClient, context.projectId, before.key, wanted);
  }
}

function focusNextUndecided(item: FootageItem, piece: FootageReviewPiece) {
  const from = item.pieces.indexOf(piece);
  const next =
    item.pieces.slice(from + 1).find(isUndecidedPiece) ?? item.pieces.slice(0, from).find(isUndecidedPiece);
  if (next !== undefined) setFocusedPiece(item.key, next.item_key);
}

/** Whether the mark is decided once `piece` has this verdict (as the server judges it). */
function decidesWith(item: FootageItem, piece: FootageReviewPiece | undefined, verdict: "accepted" | "rejected"): boolean {
  if (piece === undefined || !item.mark.live) return false;
  const undecided = item.mark.undecided - (isUndecidedPiece(piece) ? 1 : 0);
  const wasShown = item.mark.shown.some((one) => one.item_key === piece.item_key);
  const shown = item.mark.shown.length + (verdict === "accepted" && !wasShown ? 1 : 0) - (verdict === "rejected" && wasShown ? 1 : 0);
  return undecided === 0 && (item.mark.no_footage || shown > 0);
}

function verdictRefusal(item: FootageItem, piece: FootageReviewPiece | undefined, verdict: "accepted" | "rejected"): string | null {
  if (item.locked !== null) return item.locked;
  if (piece === undefined) return "The research found nothing for this mark.";
  if (piece.origin === "owner") return verdict === "accepted" ? "Your own file is shown already." : "Your own file is deleted from ⋯ (Delete file…).";
  if (!piece.usable) return "This piece did not pass the checks and cannot be used.";
  if (verdict === "accepted" && !item.mark.live)
    return "The words or the note of this mark changed since the round: write a new round to research it again.";
  if (piece.verdict === verdict) return verdict === "accepted" ? "It is accepted already." : "It is rejected already.";
  return null;
}

function verdictDecision(verdict: "accepted" | "rejected"): ReviewDecision<FootageItem> {
  const accepting = verdict === "accepted";
  const id = accepting ? "accept" : "reject";
  return {
    id,
    label: accepting ? "Accept" : "Reject",
    labelFor: accepting
      ? (item) => {
          const piece = pieceOf(item);
          return piece !== undefined && isFileFootage(piece) && piece.verdict !== "accepted" ? "Accept anyway…" : "Accept";
        }
      : undefined,
    verb: accepting
      ? { label: "Accept", doing: "Accepting", done: "accepted" }
      : { label: "Reject", doing: "Rejecting", done: "rejected" },
    shortcut: accepting ? "a" : "r",
    icon: accepting ? Icons.accept : Icons.reject,
    main: accepting,
    unavailable: (item, arg) => verdictRefusal(item, pieceOf(item, arg), verdict),
    asks: accepting
      ? (item, arg) => {
          const piece = pieceOf(item, arg);
          return piece !== undefined && isFileFootage(piece) && piece.verdict !== "accepted";
        }
      : undefined,
    confirm: accepting
      ? (item) => ({
          title: "Show file footage?",
          body: [
            "This piece is footage of another occasion, not of the event the words describe. Show it only if the sentence can carry it.",
            pieceOf(item)?.what_it_shows ? `It shows: ${pieceOf(item)?.what_it_shows}` : "",
          ]
            .filter(Boolean)
            .join(" "),
          confirmLabel: "Accept anyway",
        })
      : undefined,
    decidesWhen: (item, arg) => decidesWith(item, pieceOf(item, arg), verdict),
    run: (item, context, arg) => {
      const piece = pieceOf(item, arg);
      if (piece === undefined) return Promise.reject(new Error("There is no piece to decide on."));
      remember(item, id, [piece.item_key]);
      focusNextUndecided(item, piece);
      return requestPieceVerdict(context.queryClient, context.projectId, piece.item_key, verdict);
    },
    inverse: (before, context) => restoreVerdicts(before, context, recalled(before, id)),
  };
}

function moveDecision(step: -1 | 1): ReviewDecision<FootageItem> {
  const id = step < 0 ? "showEarlier" : "showLater";
  const where = (item: FootageItem, arg?: number) => {
    const piece = pieceOf(item, arg);
    const keys = item.mark.shown.map((one) => one.item_key);
    const from = piece !== undefined ? keys.indexOf(piece.item_key) : -1;
    return { keys, from, to: from + step };
  };
  return {
    id,
    label: step < 0 ? "Show earlier" : "Show later",
    verb: { label: "Change the order", doing: "Changing the order", done: "order changed" },
    shortcut: step < 0 ? "alt+up" : "alt+down",
    icon: step < 0 ? Icons.moveUp : Icons.moveDown,
    inMenu: true,
    hidden: (item) => item.mark.shown.length < 2,
    unavailable: (item, arg) => {
      if (item.locked !== null) return item.locked;
      const { from, to, keys } = where(item, arg);
      if (from < 0) return "This piece is not shown on video.";
      if (to < 0 || to >= keys.length) return step < 0 ? "It is shown first already." : "It is shown last already.";
      return null;
    },
    run: (item, context, arg) => {
      const { keys, from, to } = where(item, arg);
      [keys[from], keys[to]] = [keys[to], keys[from]];
      return requestShownOrder(context.queryClient, context.projectId, item.key, keys);
    },
    inverse: (before, context) => restoreOrder(before, context),
  };
}

const DECISIONS: ReviewDecision<FootageItem>[] = [
  verdictDecision("accepted"),
  verdictDecision("rejected"),
  {
    id: "noFootage",
    label: "No footage here",
    labelFor: (item) => (item.mark.no_footage ? "Footage here again" : "No footage here"),
    verb: { label: "No footage here", doing: "Saving", done: "footage here changed" },
    shortcut: "p",
    icon: Icons.nothingShown,
    unavailable: (item) => item.locked,
    decidesWhen: (item) => !item.mark.no_footage && item.mark.live,
    run: (item, context) => requestNoFootage(context.queryClient, context.projectId, item.key, !item.mark.no_footage),
    inverse: (before, context) => requestNoFootage(context.queryClient, context.projectId, before.key, before.mark.no_footage),
  },
  moveDecision(-1),
  moveDecision(1),
  {
    id: "deleteFile",
    label: "Delete file…",
    verb: { label: "Delete the file", doing: "Deleting the file", done: "file deleted" },
    icon: Icons.delete,
    inMenu: true,
    hidden: (item) => pieceOf(item)?.origin !== "owner",
    unavailable: (item) => item.locked,
    Dialog: DeleteOwnFile,
  },
  {
    id: "piece",
    label: "Open piece",
    verb: { label: "Open piece", doing: "Opening", done: "opened" },
    icon: Icons.preview,
    numbered: {
      count: (item) => item.pieces.length,
      label: (_item, index) => `Open piece ${index + 1}`,
    },
    unavailable: (item, index) => (index !== undefined && item.pieces[index] === undefined ? "There is no such piece." : null),
    local: (item, index) => {
      const piece = index !== undefined ? item.pieces[index] : undefined;
      if (piece !== undefined) setFocusedPiece(item.key, piece.item_key);
    },
  },
  {
    // The trimmer's drag (or a burst of nudges) ends: the start and end the focus stashed.
    id: "setUse",
    label: "Change the part shown",
    verb: { label: "Change the part shown", doing: "Saving the part shown", done: "part shown changed" },
    icon: Icons.edit,
    offBar: true,
    unavailable: (item) => item.locked,
    run: (item, context, arg) => {
      const piece = pieceOf(item, arg);
      const range = takeArgument<{ start: number; end: number }>(item.key);
      if (piece === undefined || range === undefined) return Promise.reject(new Error("There is no part to save."));
      return requestPieceUse(context.queryClient, context.projectId, piece.item_key, range.start, range.end);
    },
    inverse: (before, context, arg) => {
      const piece = pieceOf(before, arg);
      const use = piece?.use;
      if (piece === undefined || use == null) return Promise.resolve();
      return requestPieceUse(context.queryClient, context.projectId, piece.item_key, use.start_s, use.end_s);
    },
  },
  {
    id: "framing",
    label: "Portrait framing",
    verb: { label: "Change the crop", doing: "Changing the crop", done: "crop changed" },
    icon: Icons.edit,
    offBar: true,
    unavailable: (item) => item.locked,
    run: (item, context) => {
      const framing = takeArgument<FootageFraming | null>(item.key) ?? null;
      return requestFraming(context.queryClient, context.projectId, item.key, framing);
    },
    inverse: (before, context) => requestFraming(context.queryClient, context.projectId, before.key, before.mark.framing),
  },
];

const FOOTAGE_BULK: ReviewBulkAction<FootageItem>[] = [
  {
    id: "noFootage",
    label: "No footage here",
    icon: Icons.nothingShown,
    verb: { label: "No footage here", doing: "Saving", done: "set to no footage here" },
    applies: (item) => item.locked === null && !item.mark.no_footage,
    skipReason: "have no footage already",
    concurrency: 1,
    run: (item, context) => requestNoFootage(context.queryClient, context.projectId, item.key, true),
    inverse: { verb: UNDO, run: (before, context) => requestNoFootage(context.queryClient, context.projectId, before.key, false) },
  },
  {
    id: "rejectRest",
    label: "Reject the rest",
    icon: Icons.reject,
    verb: { label: "Reject the rest", doing: "Rejecting the rest", done: "rejected the rest of" },
    applies: (item) => item.locked === null && item.mark.live && item.pieces.some(isUndecidedPiece),
    skipReason: "have a verdict on every piece",
    concurrency: 1,
    run: async (item, context) => {
      const keys = item.pieces.filter(isUndecidedPiece).map((piece) => piece.item_key);
      remember(item, "bulk", keys);
      // One piece at a time: each verdict writes a new version of the mark's decisions.
      for (const key of keys) await requestPieceVerdict(context.queryClient, context.projectId, key, "rejected");
    },
    inverse: { verb: UNDO, run: (before, context) => restoreVerdicts(before, context, recalled(before, "bulk")) },
  },
];

function useItems(projectId: number) {
  const { items, state, review } = useFootageItems(projectId);
  const off = state.data !== undefined && !state.data.wanted;
  const noImport = state.data?.wanted === true && state.data.latest_import === null;
  return {
    items,
    isLoading: state.isLoading || (review.isLoading && review.fetchStatus !== "idle"),
    error: state.error ?? review.error,
    refetch: () => {
      void state.refetch();
      void review.refetch();
    },
    empty: off
      ? { title: "Footage is off for this project", description: "Turn it on in the project settings to find footage." }
      : noImport
        ? { title: "No footage to review yet", description: "Write the brief, do the research, then import its results on the Footage step." }
        : items.length === 0 && review.data !== undefined
          ? { title: "No marks in this round", description: "The newest import carries no footage mark to review." }
          : null,
  };
}

function useFinish(projectId: number): ReviewFinish | null {
  const review = useFootageReview(projectId);
  const data = review.data;
  if (data === undefined || data.marks.length === 0) return null;
  return {
    label: "Review done",
    unavailable: data.can_finish ? null : (data.finish_blocked_reason ?? "The review cannot be finished now."),
    run: (context) => requestFinishFootage(context.queryClient, context.projectId),
  };
}

export const footageAdapter: ReviewAdapter<FootageItem> = {
  kind: "footage",
  title: "Footage",
  noun: ["mark", "marks"],
  stepKey: "footage",
  useItems,
  key: (item) => item.key,
  group: (item) => ({ id: item.scene.id, label: item.scene.label }),
  words: (item) => item.mark.text,
  searchText: (item) => [item.mark.sentence, item.mark.note].filter(Boolean).join(" "),
  label: (item) => item.mark.id,
  thumbnail: (item) => {
    const piece = item.pieces.find((one) => one.usable && pieceStill(one) !== null);
    return piece !== undefined ? pieceStill(piece) : null;
  },
  state: footageState,
  rowDetail: (item) => {
    if (!item.mark.live) return "Words changed since the round";
    if (item.mark.no_footage) return "No footage here";
    if (item.pieces.length === 0) return "Nothing found";
    if (item.mark.undecided > 0) return `${item.mark.undecided} to decide`;
    return `${item.mark.shown.length} shown`;
  },
  decisions: DECISIONS,
  bulk: FOOTAGE_BULK,
  prefetch: (item) => item.pieces.flatMap((piece) => [pieceStill(piece)].filter((url): url is string => !!url)),
  Focus: FootageFocus,
  Details: FootageDetails,
  useFinish,
};
