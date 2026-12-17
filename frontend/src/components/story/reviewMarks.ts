/*
 * The fold model of the evidence and footage reviews (REV-003), and the key of one graphic. The
 * graphics moved to the review screen in UX-017 (`ui/review/`, `components/review/graphics/`);
 * evidence and footage follow in UX-018, which retires the rest of this file.
 */

/** "All" lists every card, the reviewed ones folded; "To review" leaves the reviewed ones out. */
export type ReviewFilter = "all" | "to_review";

/** One graphic's mark as the graphics state says it. A lapsed mark counts as to review. */
export type ReviewState = { reviewed: boolean; lapsed: boolean };

export const NOT_REVIEWED: ReviewState = { reviewed: false, lapsed: false };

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
