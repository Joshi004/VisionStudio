import { useEvidenceReview, type EvidenceClaimDecision, type EvidenceReviewClaim, type EvidenceReviewItem } from "../../../api/evidence";
import { Icons } from "../../../ui/icons";
import type { ReviewAdapter, ReviewBulkAction, ReviewDecision, ReviewFinish, ReviewRunContext } from "../../../ui/review";
import type { CutWords } from "../../story/SoundbiteClipPanel";
import { bulkAcceptProblem, isSoundbiteClip } from "../../story/soundbiteCut";
import { setFocusedPiece, takeArgument } from "../research/pieceFocus";
import {
  decidesClaim,
  newestClaim,
  requestFinishEvidence,
  requestSaveClaim,
  restored,
  withNoProof,
  withOrder,
  withShown,
  withVerdicts,
} from "./claimDecision";
import { EvidenceDetails } from "./EvidenceDetails";
import { EvidenceFocus } from "./EvidenceFocus";
import {
  claimName,
  evidenceState,
  isUndecided,
  openPiece,
  pieceStill,
  useEvidenceItems,
  type EvidenceItem,
} from "./evidenceItems";

/*
 * The evidence adapter of the review screen (UX-018, §4.14). One item is one claim of the newest
 * import; its pieces are shown one at a time (1–9), and A, R, Alt+↑/↓ act on the piece open.
 * Every change saves the claim's whole decision (`PUT …/evidence/review/claims/{id}`), built from
 * the newest answer, so changes made one after the other never undo each other. Undo puts the
 * pieces a decision touched back as they were, with what was shown, and finishes the review
 * again when it had been finished (a change takes "Review done" back on the server).
 */

/** The pieces each decision touched, kept for its undo (the item is the one decided on). */
const touched = new WeakMap<EvidenceItem, Map<string, string[]>>();

function remember(item: EvidenceItem, decisionId: string, keys: string[]) {
  const map = touched.get(item) ?? new Map<string, string[]>();
  map.set(decisionId, keys);
  touched.set(item, map);
}

function recalled(item: EvidenceItem, decisionId: string): string[] {
  return touched.get(item)?.get(decisionId) ?? [];
}

/** The piece a decision is about: the one given (inline, 0-based), else the one open. */
function pieceOf(item: EvidenceItem, arg?: number): EvidenceReviewItem | undefined {
  return arg !== undefined ? item.claim.items[arg] : openPiece(item);
}

/** Saves a claim's decision; the claim is read again from the newest answer first. */
async function save(
  item: EvidenceItem,
  context: ReviewRunContext,
  make: (claim: EvidenceReviewClaim) => EvidenceClaimDecision,
) {
  const claim = newestClaim(context.queryClient, context.projectId, item.claim);
  return requestSaveClaim(context.queryClient, context.projectId, claim.claim_id, make(claim));
}

/**
 * Puts the pieces `keys` back as they were on `before`, and what was shown. A review that was
 * finished is finished again once every claim is decided again, so the undo leaves it as it was.
 */
async function restore(before: EvidenceItem, context: ReviewRunContext, keys: readonly string[]) {
  const answer = await save(before, context, (claim) => restored(claim, before.claim, keys));
  if (before.reviewDone && !answer.done && answer.undecided.length === 0 && answer.editable) {
    await requestFinishEvidence(context.queryClient, context.projectId);
  }
  return answer;
}

/** Opens the next piece of the claim that still waits for a verdict, after `piece`. */
function focusNextUndecided(item: EvidenceItem, piece: EvidenceReviewItem) {
  const pieces = item.claim.items;
  const from = pieces.indexOf(piece);
  const next =
    pieces.slice(from + 1).find((one) => isUndecided(one) && one !== piece) ??
    pieces.slice(0, from).find((one) => isUndecided(one));
  if (next !== undefined) setFocusedPiece(item.key, next.item_key);
}

/** Why a piece cannot be given a verdict now, or null. */
function verdictRefusal(item: EvidenceItem, piece: EvidenceReviewItem | undefined, verdict: "accepted" | "rejected"): string | null {
  if (item.locked !== null) return item.locked;
  if (piece === undefined) return "This claim has no piece of evidence.";
  if (!piece.usable) return "This piece did not pass the checks and cannot be used.";
  if (piece.verdict === verdict) return verdict === "accepted" ? "It is accepted already." : "It is rejected already.";
  if (verdict === "accepted" && isSoundbiteClip(piece, item.claim.want)) {
    const problem = bulkAcceptProblem(piece, item.claim.speaker);
    if (problem !== null) return `Accept this clip with the button under its video: clips that ${problem} are not accepted with a key.`;
  }
  return null;
}

/** The undecided pieces that support the claim and can be accepted without a closer look. */
function supporting(claim: EvidenceReviewClaim): EvidenceReviewItem[] {
  return claim.items.filter(
    (piece) =>
      isUndecided(piece) &&
      (piece.relation === "supports" || piece.relation === "partly_supports") &&
      (!isSoundbiteClip(piece, claim.want) || bulkAcceptProblem(piece, claim.speaker) === null),
  );
}

function verdictDecision(verdict: "accepted" | "rejected"): ReviewDecision<EvidenceItem> {
  const accepting = verdict === "accepted";
  const id = accepting ? "accept" : "reject";
  return {
    id,
    label: accepting ? "Accept" : "Reject",
    verb: accepting
      ? { label: "Accept", doing: "Accepting", done: "accepted" }
      : { label: "Reject", doing: "Rejecting", done: "rejected" },
    shortcut: accepting ? "a" : "r",
    icon: accepting ? Icons.accept : Icons.reject,
    main: accepting,
    unavailable: (item, arg) => verdictRefusal(item, pieceOf(item, arg), verdict),
    decidesWhen: (item, arg) => {
      const piece = pieceOf(item, arg);
      return piece !== undefined && decidesClaim(item.claim, withVerdicts(item.claim, [{ itemKey: piece.item_key, verdict }]));
    },
    run: (item, context, arg) => {
      const piece = pieceOf(item, arg);
      if (piece === undefined) return Promise.reject(new Error("There is no piece to decide on."));
      remember(item, id, [piece.item_key]);
      focusNextUndecided(item, piece);
      return save(item, context, (claim) => withVerdicts(claim, [{ itemKey: piece.item_key, verdict }]));
    },
    inverse: (before, context) => restore(before, context, recalled(before, id)),
  };
}

/** Moves the piece open one place earlier or later in what is shown. */
function moveDecision(step: -1 | 1): ReviewDecision<EvidenceItem> {
  const id = step < 0 ? "showEarlier" : "showLater";
  const where = (item: EvidenceItem, arg?: number) => {
    const piece = pieceOf(item, arg);
    const from = piece !== undefined ? item.claim.shown.indexOf(piece.item_key) : -1;
    return { piece, from, to: from + step };
  };
  return {
    id,
    label: step < 0 ? "Show earlier" : "Show later",
    verb: { label: "Change the order", doing: "Changing the order", done: "order changed" },
    shortcut: step < 0 ? "alt+up" : "alt+down",
    icon: step < 0 ? Icons.moveUp : Icons.moveDown,
    inMenu: true,
    hidden: (item) => item.claim.shown.length < 2,
    unavailable: (item, arg) => {
      if (item.locked !== null) return item.locked;
      const { from, to } = where(item, arg);
      if (from < 0) return "This piece is not shown on video.";
      if (to < 0 || to >= item.claim.shown.length) return step < 0 ? "It is shown first already." : "It is shown last already.";
      return null;
    },
    run: (item, context, arg) => {
      const { piece } = where(item, arg);
      remember(item, id, []);
      return save(item, context, (claim) => {
        const shown = [...claim.shown];
        const from = piece !== undefined ? shown.indexOf(piece.item_key) : -1;
        const to = from + step;
        if (from < 0 || to < 0 || to >= shown.length) return withOrder(claim, shown);
        [shown[from], shown[to]] = [shown[to], shown[from]];
        return withOrder(claim, shown);
      });
    },
    inverse: (before, context) => restore(before, context, []),
  };
}

const DECISIONS: ReviewDecision<EvidenceItem>[] = [
  verdictDecision("accepted"),
  verdictDecision("rejected"),
  {
    id: "acceptSupporting",
    label: "Accept all supporting",
    verb: { label: "Accept all supporting", doing: "Accepting what supports it", done: "accepted what supports it" },
    shortcut: "shift+a",
    icon: Icons.acceptAll,
    unavailable: (item) =>
      item.locked ?? (supporting(item.claim).length === 0 ? "No undecided piece supports the claim (clips that need a look are left to you)." : null),
    decidesWhen: (item) =>
      decidesClaim(
        item.claim,
        withVerdicts(item.claim, supporting(item.claim).map((piece) => ({ itemKey: piece.item_key, verdict: "accepted" as const }))),
      ),
    run: (item, context) => {
      const keys = supporting(item.claim).map((piece) => piece.item_key);
      remember(item, "acceptSupporting", keys);
      return save(item, context, (claim) => withVerdicts(claim, keys.map((itemKey) => ({ itemKey, verdict: "accepted" as const }))));
    },
    inverse: (before, context) => restore(before, context, recalled(before, "acceptSupporting")),
  },
  {
    id: "rejectRest",
    label: "Reject the rest",
    verb: { label: "Reject the rest", doing: "Rejecting the rest", done: "rest rejected" },
    shortcut: "x",
    icon: Icons.reject,
    unavailable: (item) => item.locked ?? (item.claim.items.some(isUndecided) ? null : "Every piece has a verdict."),
    decidesWhen: (item) =>
      decidesClaim(
        item.claim,
        withVerdicts(item.claim, item.claim.items.filter(isUndecided).map((piece) => ({ itemKey: piece.item_key, verdict: "rejected" as const }))),
      ),
    run: (item, context) => {
      const keys = item.claim.items.filter(isUndecided).map((piece) => piece.item_key);
      remember(item, "rejectRest", keys);
      return save(item, context, (claim) => withVerdicts(claim, keys.map((itemKey) => ({ itemKey, verdict: "rejected" as const }))));
    },
    inverse: (before, context) => restore(before, context, recalled(before, "rejectRest")),
  },
  {
    id: "noProof",
    label: "No proof on screen",
    labelFor: (item) => (item.claim.no_proof_on_screen ? "Proof on screen again" : "No proof on screen"),
    verb: { label: "No proof on screen", doing: "Saving", done: "proof on screen changed" },
    shortcut: "p",
    icon: Icons.nothingShown,
    inMenu: true,
    unavailable: (item) => item.locked,
    decidesWhen: (item) => decidesClaim(item.claim, withNoProof(item.claim, !item.claim.no_proof_on_screen)),
    run: (item, context) => {
      const on = !item.claim.no_proof_on_screen;
      remember(item, "noProof", []);
      return save(item, context, (claim) => withNoProof(claim, on));
    },
    inverse: (before, context) => restore(before, context, []),
  },
  moveDecision(-1),
  moveDecision(1),
  {
    id: "piece",
    label: "Open piece",
    verb: { label: "Open piece", doing: "Opening", done: "opened" },
    icon: Icons.preview,
    numbered: {
      count: (item) => item.claim.items.length,
      label: (item, index) => `Open piece ${index + 1} (${item.claim.items[index]?.evidence_id ?? ""})`,
    },
    unavailable: (item, index) => (index !== undefined && item.claim.items[index] === undefined ? "There is no such piece." : null),
    local: (item, index) => {
      const piece = index !== undefined ? item.claim.items[index] : undefined;
      if (piece !== undefined) setFocusedPiece(item.key, piece.item_key);
    },
  },
  {
    id: "toggleShown",
    label: "Show on video",
    verb: { label: "Show on video", doing: "Saving what is shown", done: "changed what is shown" },
    icon: Icons.preview,
    offBar: true,
    unavailable: (item, arg) => {
      const piece = pieceOf(item, arg);
      if (item.locked !== null) return item.locked;
      if (piece === undefined || piece.verdict !== "accepted") return "Accept the piece first.";
      return null;
    },
    decidesWhen: (item, arg) => {
      const piece = pieceOf(item, arg);
      return piece !== undefined && decidesClaim(item.claim, withShown(item.claim, piece.item_key, !item.claim.shown.includes(piece.item_key)));
    },
    run: (item, context, arg) => {
      const piece = pieceOf(item, arg);
      if (piece === undefined) return Promise.reject(new Error("There is no such piece."));
      const on = !item.claim.shown.includes(piece.item_key);
      remember(item, "toggleShown", []);
      return save(item, context, (claim) => withShown(claim, piece.item_key, on));
    },
    inverse: (before, context) => restore(before, context, []),
  },
  {
    // A sound bite clip accepted under its video, with the cut the owner chose (stashed by the focus).
    id: "acceptClip",
    label: "Accept the clip",
    verb: { label: "Accept the clip", doing: "Accepting the clip", done: "clip accepted" },
    icon: Icons.accept,
    offBar: true,
    unavailable: (item) => item.locked,
    decidesWhen: (item, arg) => {
      const piece = pieceOf(item, arg);
      return piece !== undefined && decidesClaim(item.claim, withVerdicts(item.claim, [{ itemKey: piece.item_key, verdict: "accepted" }]));
    },
    run: (item, context, arg) => {
      const piece = pieceOf(item, arg);
      const cut = takeArgument<CutWords>(item.key);
      if (piece === undefined) return Promise.reject(new Error("There is no such clip."));
      remember(item, "acceptClip", [piece.item_key]);
      return save(item, context, (claim) => withVerdicts(claim, [{ itemKey: piece.item_key, verdict: "accepted", cut }]));
    },
    inverse: (before, context) => restore(before, context, recalled(before, "acceptClip")),
  },
];

/** The bulk actions (§4.10): one claim at a time, because each save writes the whole claim. */
const UNDO = { label: "Undo", doing: "Undoing", done: "undone" };

const EVIDENCE_BULK: ReviewBulkAction<EvidenceItem>[] = [
  {
    id: "acceptSupporting",
    label: "Accept all supporting",
    icon: Icons.acceptAll,
    verb: { label: "Accept all supporting", doing: "Accepting what supports them", done: "accepted what supports them" },
    applies: (item) => item.locked === null && supporting(item.claim).length > 0,
    skipReason: "have no undecided piece that supports them",
    concurrency: 1,
    run: (item, context) => {
      const keys = supporting(item.claim).map((piece) => piece.item_key);
      remember(item, "bulk", keys);
      return save(item, context, (claim) => withVerdicts(claim, keys.map((itemKey) => ({ itemKey, verdict: "accepted" as const }))));
    },
    inverse: { verb: UNDO, run: (before, context) => restore(before, context, recalled(before, "bulk")) },
  },
  {
    id: "rejectRest",
    label: "Reject the rest",
    icon: Icons.reject,
    verb: { label: "Reject the rest", doing: "Rejecting the rest", done: "rejected the rest of" },
    applies: (item) => item.locked === null && item.claim.items.some(isUndecided),
    skipReason: "have a verdict on every piece",
    concurrency: 1,
    run: (item, context) => {
      const keys = item.claim.items.filter(isUndecided).map((piece) => piece.item_key);
      remember(item, "bulk", keys);
      return save(item, context, (claim) => withVerdicts(claim, keys.map((itemKey) => ({ itemKey, verdict: "rejected" as const }))));
    },
    inverse: { verb: UNDO, run: (before, context) => restore(before, context, recalled(before, "bulk")) },
  },
  {
    id: "noProof",
    label: "No proof on screen",
    icon: Icons.nothingShown,
    verb: { label: "No proof on screen", doing: "Saving", done: "set to no proof on screen" },
    applies: (item) => item.locked === null && !item.claim.no_proof_on_screen,
    skipReason: "have no proof on screen already",
    concurrency: 1,
    run: (item, context) => {
      remember(item, "bulk", []);
      return save(item, context, (claim) => withNoProof(claim, true));
    },
    inverse: { verb: UNDO, run: (before, context) => restore(before, context, []) },
  },
];

function useItems(projectId: number) {
  const { items, state, review } = useEvidenceItems(projectId);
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
      ? { title: "Evidence is off for this project", description: "Turn it on in the project settings to research claims." }
      : noImport
        ? { title: "No evidence to review yet", description: "Write the brief, do the research, then import its results on the Evidence step." }
        : items.length === 0 && review.data !== undefined
          ? { title: "No claims in this round", description: "The newest import carries no claim to review." }
          : null,
  };
}

function useFinish(projectId: number): ReviewFinish | null {
  const review = useEvidenceReview(projectId);
  const data = review.data;
  if (data === undefined || data.claims.length === 0) return null;
  return {
    label: "Review done",
    unavailable: !data.editable
      ? (data.blocked_reason ?? "The review cannot be changed now.")
      : data.done
        ? "The review is done. A change takes it back until you press it again."
        : data.undecided.length > 0
          ? `Still to decide: ${data.undecided.join(", ")}.`
          : null,
    run: (context) => requestFinishEvidence(context.queryClient, context.projectId),
  };
}

export const evidenceAdapter: ReviewAdapter<EvidenceItem> = {
  kind: "evidence",
  title: "Evidence",
  noun: ["claim", "claims"],
  stepKey: "evidence",
  useItems,
  key: (item) => item.key,
  group: (item) => ({ id: item.scene.id, label: item.scene.label }),
  words: (item) => item.claim.text,
  searchText: (item) => [item.claim.sentence, item.claim.hint, item.claim.speaker].filter(Boolean).join(" "),
  label: claimName,
  thumbnail: (item) => {
    const piece = item.claim.items.find((one) => one.usable && pieceStill(one) !== null);
    return piece !== undefined ? pieceStill(piece) : null;
  },
  state: evidenceState,
  rowDetail: (item) => {
    const usable = item.claim.items.filter((piece) => piece.usable).length;
    const waiting = item.claim.items.filter(isUndecided).length;
    if (item.claim.no_proof_on_screen) return "No proof on screen";
    if (usable === 0) return "Nothing found";
    return waiting > 0 ? `${waiting} of ${usable} to decide` : `${usable} ${usable === 1 ? "piece" : "pieces"}`;
  },
  decisions: DECISIONS,
  bulk: EVIDENCE_BULK,
  prefetch: (item) =>
    item.claim.items.flatMap((piece) => [piece.image_url, piece.soundbite?.poster_url].filter((url): url is string => !!url)),
  Focus: EvidenceFocus,
  Details: EvidenceDetails,
  useFinish,
};
