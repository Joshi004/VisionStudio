import type { QueryClient } from "@tanstack/react-query";

import { api } from "../../../api/client";
import { ApiError, detailMessage } from "../../../api/errors";
import {
  evidenceKey,
  evidenceReviewKey,
  type EvidenceClaimDecision,
  type EvidenceReview,
  type EvidenceReviewClaim,
  type EvidenceReviewItem,
  type SoundbiteDecision,
} from "../../../api/evidence";
import { invalidateAfterJobAction } from "../../../api/jobs";
import { pipelineBoardKey } from "../../../api/pipelineBoard";
import type { CutWords } from "../../story/SoundbiteClipPanel";

/*
 * A claim's decision in the evidence review (UX-018, moved from the old `EvidenceReview`): the
 * verdict on each usable piece, what is shown on video in which order, and "No proof on screen".
 * The server stores the whole decision of a claim at once (`PUT …/evidence/review/claims/{id}`),
 * so every change is built here from the claim as it is, and an undo puts back the pieces it
 * touched. Pure, apart from the requests at the end.
 */

type DecisionItem = EvidenceClaimDecision["items"][number];

/** The claim's decision as it is saved (a PUT replaces it whole). */
export function decisionOf(claim: EvidenceReviewClaim): EvidenceClaimDecision {
  return {
    items: claim.items.flatMap((item) => {
      if (!item.usable || item.verdict === null) {
        return [];
      }
      // An accepted clip sends its details back as they are saved (the cut is found again by the
      // server only when the words change).
      const saved = item.verdict === "accepted" ? item.soundbite?.decision : null;
      return [
        {
          item_key: item.item_key,
          verdict: item.verdict,
          ...(saved != null
            ? {
                soundbite: {
                  first_word: saved.first_word,
                  last_word: saved.last_word,
                  speaker: saved.speaker,
                  role: saved.role,
                  venue: saved.venue,
                  recorded: saved.recorded,
                  acknowledged_flags: saved.acknowledged_flags,
                  rights_note: saved.rights_note,
                  music_drop: saved.music_drop,
                },
              }
            : {}),
        },
      ];
    }),
    shown: claim.shown,
    no_proof_on_screen: claim.no_proof_on_screen,
  };
}

function isClipKey(claim: EvidenceReviewClaim, itemKey: string): boolean {
  return claim.items.some((item) => item.item_key === itemKey && item.kind === "video");
}

/** A piece the owner can show on video: not a video of a claim that is not a sound bite. */
export function canShow(claim: EvidenceReviewClaim, item: EvidenceReviewItem): boolean {
  return item.usable && (item.kind !== "video" || claim.want === "soundbite");
}

/** What shows once `itemKey` is shown: a sound bite clip is shown alone (the server refuses both). */
function shownWith(claim: EvidenceReviewClaim, current: string[], itemKey: string): string[] {
  const others = current.filter((entry) => entry !== itemKey);
  if (isClipKey(claim, itemKey)) {
    return [itemKey];
  }
  return [...others.filter((entry) => !isClipKey(claim, entry)), itemKey];
}

/** The decision with verdicts set on some pieces. */
export function withVerdicts(
  claim: EvidenceReviewClaim,
  verdicts: { itemKey: string; verdict: "accepted" | "rejected"; soundbite?: SoundbiteDecision; cut?: CutWords }[],
): EvidenceClaimDecision {
  let decision = decisionOf(claim);
  for (const { itemKey, verdict, soundbite, cut } of verdicts) {
    const item = claim.items.find((entry) => entry.item_key === itemKey);
    const items: DecisionItem[] = [
      ...decision.items.filter((entry) => entry.item_key !== itemKey),
      {
        item_key: itemKey,
        verdict,
        ...(soundbite !== undefined ? { soundbite } : {}),
        // A cut is only the owner's words: the server finds the times and fills in the details.
        ...(cut !== undefined ? { cut } : {}),
      },
    ];
    const others = decision.shown.filter((entry) => entry !== itemKey);
    // An accepted piece is shown by default (the owner can take it off). A piece accepted again
    // keeps its place; a video that is only context is never shown; a page accepted beside a
    // shown clip is not shown.
    const wasAccepted = item?.verdict === "accepted";
    const showNow =
      verdict === "accepted" &&
      (item?.kind !== "video" || claim.want === "soundbite") &&
      (wasAccepted ? decision.shown.includes(itemKey) : true) &&
      (isClipKey(claim, itemKey) || !others.some((entry) => isClipKey(claim, entry)));
    const shown = showNow ? shownWith(claim, decision.shown, itemKey) : others;
    decision = { items, shown, no_proof_on_screen: shown.length > 0 ? false : decision.no_proof_on_screen };
  }
  return decision;
}

/** The decision with one accepted piece shown on video, or taken off it. */
export function withShown(claim: EvidenceReviewClaim, itemKey: string, on: boolean): EvidenceClaimDecision {
  const current = decisionOf(claim);
  return {
    ...current,
    shown: on ? shownWith(claim, current.shown, itemKey) : current.shown.filter((entry) => entry !== itemKey),
    no_proof_on_screen: on ? false : current.no_proof_on_screen,
  };
}

/** The decision with the shown pieces in a new order. */
export function withOrder(claim: EvidenceReviewClaim, shown: string[]): EvidenceClaimDecision {
  return { ...decisionOf(claim), shown };
}

/** The decision with "No proof on screen" set (nothing is shown then) or cleared. */
export function withNoProof(claim: EvidenceReviewClaim, on: boolean): EvidenceClaimDecision {
  const current = decisionOf(claim);
  return { ...current, shown: on ? [] : current.shown, no_proof_on_screen: on };
}

/**
 * The newest decision with the pieces `itemKeys` back as they were in `before` (undecided when
 * they had no verdict), and what is shown and "No proof on screen" as they were.
 */
export function restored(newest: EvidenceReviewClaim, before: EvidenceReviewClaim, itemKeys: readonly string[]): EvidenceClaimDecision {
  const now = decisionOf(newest);
  const was = decisionOf(before);
  const touched = new Set(itemKeys);
  const items = [
    ...now.items.filter((entry) => !touched.has(entry.item_key)),
    ...was.items.filter((entry) => touched.has(entry.item_key)),
  ];
  const accepted = new Set(items.filter((entry) => entry.verdict === "accepted").map((entry) => entry.item_key));
  const shown = was.shown.filter((key) => accepted.has(key));
  return { items, shown, no_proof_on_screen: shown.length > 0 ? false : was.no_proof_on_screen };
}

/**
 * Whether a claim is decided once this decision is saved, as the server judges it: with no
 * usable piece, "No proof on screen" decides it; otherwise every usable piece has a verdict and
 * something is shown or "No proof on screen" is set.
 */
export function decidesClaim(claim: EvidenceReviewClaim, decision: EvidenceClaimDecision): boolean {
  const usable = claim.items.filter((item) => item.usable).map((item) => item.item_key);
  if (usable.length === 0) {
    return decision.no_proof_on_screen;
  }
  const decided = new Set(decision.items.map((entry) => entry.item_key));
  if (!usable.every((key) => decided.has(key))) {
    return false;
  }
  return decision.shown.length > 0 || decision.no_proof_on_screen;
}

// --- Requests ---------------------------------------------------------------------------------

/** The review as the query cache has it now (the newest answer of the server). */
export function cachedReview(queryClient: QueryClient, projectId: number): EvidenceReview | undefined {
  return queryClient.getQueryData<EvidenceReview>(evidenceReviewKey(projectId));
}

/** The claim as the query cache has it now, or the one given when the cache has none. */
export function newestClaim(queryClient: QueryClient, projectId: number, claim: EvidenceReviewClaim): EvidenceReviewClaim {
  return cachedReview(queryClient, projectId)?.claims.find((one) => one.claim_id === claim.claim_id) ?? claim;
}

/** After a change: the review is the answer; the evidence state and the board load again. */
async function afterChange(queryClient: QueryClient, projectId: number, data: EvidenceReview) {
  queryClient.setQueryData(evidenceReviewKey(projectId), data);
  // In the background: the next decision never waits for them.
  void queryClient.invalidateQueries({ queryKey: evidenceKey(projectId), exact: true });
  void queryClient.invalidateQueries({ queryKey: pipelineBoardKey(projectId) });
  return data;
}

/** Saves one claim's whole decision. */
export async function requestSaveClaim(
  queryClient: QueryClient,
  projectId: number,
  claimId: string,
  decision: EvidenceClaimDecision,
): Promise<EvidenceReview> {
  const { data, error, response } = await api.PUT("/api/projects/{project_id}/evidence/review/claims/{claim_id}", {
    params: { path: { project_id: projectId, claim_id: claimId } },
    body: decision,
  });
  if (!data) {
    throw new ApiError(detailMessage(error, `Could not save the decision (HTTP ${response.status}).`), response.status);
  }
  return afterChange(queryClient, projectId, data);
}

/** "Review done": ends the review once every claim is decided. */
export async function requestFinishEvidence(queryClient: QueryClient, projectId: number): Promise<EvidenceReview> {
  const { data, error, response } = await api.POST("/api/projects/{project_id}/evidence/review/done", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new ApiError(detailMessage(error, `Could not finish the review (HTTP ${response.status}).`), response.status);
  }
  return afterChange(queryClient, projectId, data);
}

/** Starts the job that draws a short preview video of one accepted piece. */
export async function requestEvidencePreview(queryClient: QueryClient, projectId: number, itemKey: string) {
  const { data, error, response } = await api.POST("/api/projects/{project_id}/evidence/review/items/{item_key}/preview", {
    params: { path: { project_id: projectId, item_key: itemKey } },
  });
  if (!data) {
    throw new ApiError(detailMessage(error, `Could not start the preview (HTTP ${response.status}).`), response.status);
  }
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: evidenceReviewKey(projectId) }),
    invalidateAfterJobAction(queryClient),
  ]);
  return data;
}
