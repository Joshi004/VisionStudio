import type { ReviewKind } from "../../ui/review";
import { clipsAdapter } from "./clips/clipsAdapter";
import { evidenceAdapter } from "./evidence/evidenceAdapter";
import { footageAdapter } from "./footage/footageAdapter";
import { graphicsAdapter } from "./graphics/graphicsAdapter";
import { musicAdapter } from "./music/musicAdapter";
import { sfxAdapter } from "./sfx/sfxAdapter";

/*
 * The kinds the review screen (`/projects/:id/review/:kind`) knows, and the step each belongs
 * to. A kind is added here and in `ReviewOfKind` with its adapter: evidence and footage (UX-018),
 * clips (UX-019), music and sounds (UX-022).
 */

export const REVIEW_KINDS: Partial<Record<ReviewKind, { title: string; stepKey: string }>> = {
  graphics: { title: graphicsAdapter.title, stepKey: graphicsAdapter.stepKey },
  evidence: { title: evidenceAdapter.title, stepKey: evidenceAdapter.stepKey },
  footage: { title: footageAdapter.title, stepKey: footageAdapter.stepKey },
  clips: { title: clipsAdapter.title, stepKey: clipsAdapter.stepKey },
  music: { title: musicAdapter.title, stepKey: musicAdapter.stepKey },
  sounds: { title: sfxAdapter.title, stepKey: sfxAdapter.stepKey },
};

export function isReviewKind(kind: string | undefined): kind is ReviewKind {
  return kind !== undefined && kind in REVIEW_KINDS;
}
