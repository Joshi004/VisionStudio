import type { ReviewKind } from "../../ui/review";
import { graphicsAdapter } from "./graphics/graphicsAdapter";

/*
 * The kinds the review screen (`/projects/:id/review/:kind`) knows, and the step each belongs
 * to. A kind is added here and in `ReviewOfKind` with its adapter: evidence and footage (UX-018),
 * clips (UX-019), music and sounds (UX-022).
 */

export const REVIEW_KINDS: Partial<Record<ReviewKind, { title: string; stepKey: string }>> = {
  graphics: { title: graphicsAdapter.title, stepKey: graphicsAdapter.stepKey },
};

export function isReviewKind(kind: string | undefined): kind is ReviewKind {
  return kind !== undefined && kind in REVIEW_KINDS;
}
