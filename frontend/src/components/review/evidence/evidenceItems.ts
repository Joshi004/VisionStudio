import { useMemo } from "react";

import { useEvidence, useEvidenceReview, type EvidenceReviewClaim, type EvidenceReviewItem } from "../../../api/evidence";
import { useEvidenceClaims } from "../../../api/evidenceClaims";
import type { ReviewItemState } from "../../../ui/review";
import { focusedPiece } from "../research/pieceFocus";
import { useSceneFinder, type SceneGroup } from "../research/sceneGroups";

/*
 * The evidence review's items (UX-018): one per claim of the newest import, read from
 * `GET /evidence/review`, placed in its scene by where its words start (`GET /evidence-claims`).
 * Shared by the review screen and the Evidence step's status, so both count the same way.
 */

export type EvidenceItem = {
  /** The claim's id ("c12"): the `?item=` value. */
  key: string;
  claim: EvidenceReviewClaim;
  scene: SceneGroup;
  /** Where the claim's words start in the story (for the order), or null. */
  start: number | null;
  /** Why the review cannot be changed now, or null when it can. */
  locked: string | null;
  /** The review was finished ("Review done") when this was read. */
  reviewDone: boolean;
  /** Every claim still undecided, in the round's order (for "Review done"). */
  undecided: readonly string[];
};

export const RELATION_LABEL: Record<string, string> = {
  supports: "Supports",
  partly_supports: "Partly supports",
  contradicts: "Contradicts",
  context: "Context",
};

export const TIER_LABEL: Record<string, string> = {
  primary: "Primary source",
  secondary: "Secondary source",
  other: "Other source",
};

/** "Your mark" or "Suggestion", then the claim's id. */
export function claimName(item: EvidenceItem): string {
  return item.claim.claim_id;
}

export function evidenceState(item: EvidenceItem): ReviewItemState {
  return item.claim.decided ? "decided" : "to_review";
}

/** A usable piece that waits for a verdict. */
export function isUndecided(piece: EvidenceReviewItem): boolean {
  return piece.usable && piece.verdict === null;
}

/**
 * The piece open on a claim: the one picked (1–9, the filmstrip), else the first usable piece
 * still undecided, else the first usable one, else the first.
 */
export function openPiece(item: EvidenceItem): EvidenceReviewItem | undefined {
  const pieces = item.claim.items;
  const picked = focusedPiece(item.key);
  return (
    pieces.find((piece) => piece.item_key === picked) ??
    pieces.find(isUndecided) ??
    pieces.find((piece) => piece.usable) ??
    pieces[0]
  );
}

/** A still of a piece: its screenshot, or a sound bite's poster. */
export function pieceStill(piece: EvidenceReviewItem): string | null {
  return piece.image_url ?? piece.soundbite?.poster_url ?? null;
}

/** The claims of the newest import as review items, in the story's order, grouped by scene. */
export function useEvidenceItems(projectId: number) {
  const state = useEvidence(projectId);
  const review = useEvidenceReview(projectId, state.data?.wanted === true && state.data.latest_import !== null);
  const claims = useEvidenceClaims(projectId);
  const scenes = useSceneFinder(projectId);
  const items = useMemo(() => {
    const data = review.data;
    if (data === undefined) return [];
    const startOf = new Map((claims.data?.claims ?? []).map((claim) => [claim.id, claim.start]));
    const locked = !data.editable ? (data.blocked_reason ?? "The review cannot be changed now.") : null;
    const list = data.claims.map((claim, index): EvidenceItem & { index: number } => {
      const start = startOf.get(claim.claim_id) ?? null;
      return {
        key: claim.claim_id,
        claim,
        scene: scenes.find(start, claim.sentence),
        start,
        locked,
        reviewDone: data.done,
        undecided: data.undecided,
        index,
      };
    });
    // Scene by scene, in the story's order; the round's order where the place is not known.
    list.sort(
      (a, b) =>
        a.scene.order - b.scene.order ||
        (a.start !== null && b.start !== null ? a.start - b.start : 0) ||
        a.index - b.index,
    );
    return list.map((entry): EvidenceItem => ({
      key: entry.key,
      claim: entry.claim,
      scene: entry.scene,
      start: entry.start,
      locked: entry.locked,
      reviewDone: entry.reviewDone,
      undecided: entry.undecided,
    }));
  }, [review.data, claims.data, scenes]);
  return { items, state, review };
}
