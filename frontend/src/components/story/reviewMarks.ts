import type { ShotGraphic } from "../../api/shotGraphics";

/*
 * The owner's reviewed marks on graphics (REV-003, `Review_usability_implementation_phases.md`
 * §4.3), shared by the Graphics and the Graphic briefs steps. The mark is stored by the server
 * with the video the graphic uses; a reviewed card folds to one line at the end of its scene, and
 * opens again with "Changed since you reviewed it" when that video changes. Unfolding a line is
 * for this visit only and changes nothing stored. The components are in `GraphicReview.tsx`.
 */

/** "All" lists every card, the reviewed ones folded; "To review" leaves the reviewed ones out. */
export type ReviewFilter = "all" | "to_review";

/** One graphic's mark as the graphics state says it. A lapsed mark counts as to review. */
export type ReviewState = { reviewed: boolean; lapsed: boolean };

export const NOT_REVIEWED: ReviewState = { reviewed: false, lapsed: false };

export const LAPSED_LABEL = "Changed since you reviewed it";

/** The key of one graphic, the same in both steps: a shot's id, or an overlay's `{first}-{last}`. */
export function reviewKey(sceneId: string, isOverlay: boolean, itemId: string): string {
  return `${sceneId}/${isOverlay ? "overlay" : "shot"}/${itemId}`;
}

/** The element id of a card, which **Next to review** scrolls to. */
export function reviewCardId(key: string): string {
  return `review-card-${key}`;
}

/** Scrolls to a card by its key, as the other panels do. */
export function scrollToCard(key: string) {
  document
    .getElementById(reviewCardId(key))
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Each graphic's mark, by `reviewKey`, read from the graphics state. */
export function reviewStates(
  scenes: { id: string; shots: ShotGraphic[]; overlays: ShotGraphic[] }[] | undefined,
): Map<string, ReviewState> {
  const states = new Map<string, ReviewState>();
  for (const scene of scenes ?? []) {
    for (const shot of scene.shots) {
      states.set(reviewKey(scene.id, false, shot.id), {
        reviewed: shot.reviewed,
        lapsed: shot.review_lapsed,
      });
    }
    for (const overlay of scene.overlays) {
      states.set(reviewKey(scene.id, true, overlay.id), {
        reviewed: overlay.reviewed,
        lapsed: overlay.review_lapsed,
      });
    }
  }
  return states;
}

/** "Used: Generated component, brief v3 · attempt 2", for a folded graphic. */
export function usedLine(shot: ShotGraphic): string {
  const used = shot.used;
  if (used === null) return "Nothing is used in the video";
  const engine = shot.engines.find((item) => item.key === used.engine);
  const name = engine?.label ?? used.engine;
  // The used attempt's own brief (REV-004), which is not the newest once REV-006 is in.
  const version =
    engine?.attempts.find((attempt) => attempt.id === used.attempt_id)?.brief.version ??
    shot.brief_version;
  const brief = version !== null ? `brief v${version} · ` : "";
  return `Used: ${name}, ${brief}attempt ${used.attempt}`;
}

/** The heading of a card: "Shot 4", or "Graphic over:" for an overlay. */
export function graphicLabel(itemId: string, isOverlay: boolean): string {
  return isOverlay ? "Graphic over:" : itemId.replace("shot_", "Shot ");
}

/** One card of a scene in the plan's order (its shots, then its overlays), with its mark. */
export type ReviewItem<T> = {
  key: string;
  item: T;
  isOverlay: boolean;
  review: ReviewState;
  /** The search shows it. */
  matches: boolean;
};

/**
 * A scene's cards split for review: those to review keep the plan's order and come first (a lapsed
 * mark counts as to review), then the reviewed ones. With the filter "To review", the reviewed
 * ones are left out.
 */
export function splitForReview<T>(
  items: ReviewItem<T>[],
  filter: ReviewFilter,
): { open: ReviewItem<T>[]; reviewed: ReviewItem<T>[] } {
  return {
    open: items.filter((entry) => !entry.review.reviewed),
    reviewed: filter === "all" ? items.filter((entry) => entry.review.reviewed) : [],
  };
}

/** The first card left to review that the search shows, in the panel's order, or null. */
export function firstToReview<T>(items: ReviewItem<T>[]): string | null {
  return items.find((entry) => !entry.review.reviewed && entry.matches)?.key ?? null;
}
