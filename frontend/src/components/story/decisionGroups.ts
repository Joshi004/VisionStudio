import { useEffect, useState } from "react";

import type { EvidenceReviewClaim } from "../../api/evidence";
import type { FootageReviewMark } from "../../api/footageReview";
import { scrollToCard } from "./reviewMarks";

/*
 * The evidence and footage reviews put what is still to decide first (REV-010,
 * `Review_usability_implementation_phases.md` §4.9). A decided claim (`claim.decided`) or mark
 * (`mark.decided`, worked out by the server) folds to one line in a "Reviewed (n)" group at the
 * end. Nothing is stored for it: the groups come from the decisions themselves. The fold parts are
 * in `DecisionReview.tsx`, and the split and the "next" helpers are those of `reviewMarks.ts`.
 */

/** The time a "Moved to Reviewed" line stays where the card was. */
const MOVED_NOTE_MS = 6000;

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "3 accepted · 1 rejected · 2 shown", or "No proof on screen", for a folded claim. */
export function claimDetail(claim: EvidenceReviewClaim): string {
  const accepted = claim.items.filter((item) => item.verdict === "accepted").length;
  const rejected = claim.items.filter((item) => item.verdict === "rejected").length;
  const parts: string[] = [];
  if (accepted > 0) parts.push(`${accepted} accepted`);
  if (rejected > 0) parts.push(`${rejected} rejected`);
  if (claim.no_proof_on_screen) parts.push("No proof on screen");
  else if (claim.shown.length > 0) parts.push(`${claim.shown.length} shown`);
  return parts.join(" · ");
}

/** The words of a folded mark that changed since its round: nothing can be decided on it here. */
export const MARK_NOT_LIVE_LINE = "Changed since this round: run a new round to review it";

/** "2 accepted · 3 shown", "No footage here", or the line of a mark that changed since its round. */
export function markDetail(mark: FootageReviewMark): string {
  if (!mark.live) return MARK_NOT_LIVE_LINE;
  if (mark.no_footage) return "No footage here";
  const accepted = mark.pieces.filter((piece) => piece.verdict === "accepted").length;
  const own = mark.shown.filter((piece) => piece.origin === "owner").length;
  const parts: string[] = [];
  if (accepted > 0) parts.push(`${accepted} accepted`);
  if (own > 0) parts.push(plural(own, "file of yours", "files of yours"));
  parts.push(`${mark.shown.length} shown`);
  return parts.join(" · ");
}

/** One card's key and whether it is decided, in the review's order. */
export type DecidedState = { key: string; decided: boolean };

function signatureOf(states: DecidedState[]): string {
  return states.map((state) => `${state.key}:${state.decided ? 1 : 0}`).join("|");
}

/**
 * The folds of a review, for this visit only.
 * - `unfolded`: the decided cards the owner opened.
 * - `moved`: the cards the owner decided during this visit. Each shows "Moved to Reviewed" where it
 *   was for a few seconds, so it does not seem to vanish.
 * A card that becomes decided folds at once; one that is no longer decided opens again at its
 * place among those to decide. The first load moves nothing. `states` is null while loading.
 */
export function useDecisionFolds(states: DecidedState[] | null) {
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(() => new Set());
  const [moved, setMoved] = useState<ReadonlySet<string>>(() => new Set());
  const [seen, setSeen] = useState<{ signature: string; decided: Map<string, boolean> } | null>(
    null,
  );

  // Adjusted while rendering when the decisions change (React's "adjusting state when a prop
  // changes"), so the card folds in the same render that shows the new decision.
  const signature = states === null ? null : signatureOf(states);
  if (states !== null && signature !== null && seen?.signature !== signature) {
    const decided = new Map(states.map((state) => [state.key, state.decided]));
    if (seen !== null) {
      const nowDecided: string[] = [];
      const nowOpen: string[] = [];
      for (const [key, isDecided] of decided) {
        const before = seen.decided.get(key);
        if (before === false && isDecided) nowDecided.push(key);
        if (before === true && !isDecided) nowOpen.push(key);
      }
      if (nowDecided.length > 0 || nowOpen.length > 0) {
        const changed = new Set([...nowDecided, ...nowOpen]);
        setUnfolded((current) => new Set([...current].filter((key) => !changed.has(key))));
        setMoved(
          (current) =>
            new Set([...[...current].filter((key) => !changed.has(key)), ...nowDecided]),
        );
      }
    }
    setSeen({ signature, decided });
  }

  // The "Moved to Reviewed" lines go a few seconds after the last card moved.
  useEffect(() => {
    if (moved.size === 0) return;
    const timer = window.setTimeout(() => setMoved(new Set()), MOVED_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [moved]);

  /** Folds or unfolds a decided card for this visit. */
  const setFolded = (key: string, folded: boolean) => {
    setUnfolded((current) => {
      const next = new Set(current);
      if (folded) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  /** "Show" on a "Moved to Reviewed" line: opens the card in the Decided group and goes to it. */
  const show = (key: string) => {
    setMoved((current) => new Set([...current].filter((entry) => entry !== key)));
    setFolded(key, false);
    window.setTimeout(() => scrollToCard(key), 50);
  };

  return { unfolded, moved, setFolded, show };
}
