/*
 * The piece that has the focus inside a claim (evidence) or a mark (footage) on the review screen
 * (UX-018). A claim or a mark is one item of the queue; its pieces are shown one at a time, picked
 * with 1–9 or on the filmstrip. The decisions (A, R, Alt+↑/↓…) act on that piece, so the adapter's
 * plain functions and the focus view read the same store. It lives for the page's life: coming
 * back to a claim shows the piece left open on it.
 */

const focused = new Map<string, string>();

/** The key of the piece open on the item `itemKey`, or null when none was picked. */
export function focusedPiece(itemKey: string): string | null {
  return focused.get(itemKey) ?? null;
}

/** Opens a piece on the item (1–9, the filmstrip, or the next undecided one after a verdict). */
export function setFocusedPiece(itemKey: string, pieceKey: string): void {
  focused.set(itemKey, pieceKey);
}

/**
 * Values a focus view hands to a decision that a number cannot carry (a sound bite's cut, a
 * footage video's start and end): the view stashes them, then calls `context.decide`, and the
 * decision takes them. Keyed by the item, so two items never mix.
 */
const stash = new Map<string, unknown>();

export function stashArgument(itemKey: string, value: unknown): void {
  stash.set(itemKey, value);
}

export function takeArgument<T>(itemKey: string): T | undefined {
  const value = stash.get(itemKey) as T | undefined;
  stash.delete(itemKey);
  return value;
}
