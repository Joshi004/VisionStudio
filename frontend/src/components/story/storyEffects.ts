import type { BoardStep, PipelineBoard } from "../../api/pipelineBoard";
import type { GraphicSuggestion } from "../../api/projects";
import type { LostMark, StoryPreview } from "../../api/storyPreview";

/** The step every step made from the story is made through. */
const FIRST_STEP = "story_bible";

/**
 * The steps with work that saving a changed story puts out of date: the Story Bible and every
 * step made from it (each reads its upstream's status, so the whole chain follows), as the board
 * lists them. Steps that are off or have made nothing yet are left out. The marks (claims,
 * graphics, footage) are not here: they follow their words instead (`StoryPreview`).
 */
export function stepsMadeFromStory(board: PipelineBoard | undefined): BoardStep[] {
  if (!board) {
    return [];
  }
  const made = new Set<string>([FIRST_STEP]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const step of board.steps) {
      if (!made.has(step.key) && step.needs.some((need) => made.has(need))) {
        made.add(step.key);
        grew = true;
      }
    }
  }
  return board.steps.filter(
    (step) =>
      made.has(step.key) &&
      step.status !== "off" &&
      (step.done > 0 || step.stale > 0 || step.status === "out_of_date"),
  );
}

/** What saving the story will do, gathered before it saves (UX-024). */
export type StoryEffects = {
  steps: BoardStep[];
  /** The board could not be read: the steps are described, not listed. */
  stepsUnknown: boolean;
  graphicsDropped: GraphicSuggestion[];
  claimsLost: LostMark[];
  footageLost: LostMark[];
  proposalsLost: LostMark[];
  /** Why the marks could not be worked out, or null. */
  previewError: string | null;
};

export function storyEffects(
  board: PipelineBoard | undefined,
  preview: StoryPreview | null,
  previewError: string | null,
): StoryEffects {
  return {
    steps: stepsMadeFromStory(board),
    stepsUnknown: board === undefined,
    graphicsDropped: preview?.graphics_dropped ?? [],
    claimsLost: preview?.claims_lost ?? [],
    footageLost: preview?.footage_lost ?? [],
    proposalsLost: preview?.proposals_lost ?? [],
    previewError,
  };
}

/** Whether saving does anything worth asking about. */
export function hasEffects(effects: StoryEffects): boolean {
  return (
    effects.steps.length > 0 ||
    effects.stepsUnknown ||
    effects.graphicsDropped.length > 0 ||
    effects.claimsLost.length > 0 ||
    effects.footageLost.length > 0 ||
    effects.proposalsLost.length > 0 ||
    effects.previewError !== null
  );
}
