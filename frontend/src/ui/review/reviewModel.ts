import { urlParam } from "../useUrlState";
import type { StatusKey } from "../status";
import type { ReviewItemState, ReviewKind } from "./types";

/*
 * The review screen's model, free of React: the queue's filters and counts, the progress line,
 * the order of the queue and the item that comes next. Shared by the workspace and the steps'
 * compact lists, so both count the same way.
 */

/**
 * The queue's chips. "To review" is everything that waits for the owner (to review, changed and
 * failed); "Changed" and "Failed" narrow it; "Working" lists what is being made; "Decided" and
 * "All" the rest.
 */
export const REVIEW_FILTERS = ["to_review", "changed", "failed", "working", "decided", "all"] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];

/** The address of the review screen: the item that has the focus, the chip and the search. */
export const REVIEW_URL = {
  item: urlParam.string(),
  filter: urlParam.oneOf<ReviewFilter>(REVIEW_FILTERS, "to_review"),
  q: urlParam.string(),
};

/** The address of a kind's review screen, at an item when one is given. */
export function reviewPath(projectId: number, kind: ReviewKind, item?: string | null): string {
  const base = `/projects/${projectId}/review/${kind}`;
  return item ? `${base}?item=${encodeURIComponent(item)}` : base;
}

/** Whether an item in this state waits for the owner. */
export function isOpen(state: ReviewItemState): boolean {
  return state === "to_review" || state === "changed" || state === "failed";
}

export function inFilter(state: ReviewItemState, filter: ReviewFilter): boolean {
  switch (filter) {
    case "to_review":
      return isOpen(state);
    case "all":
      return true;
    default:
      return state === filter;
  }
}

export type ReviewCounts = Record<ReviewItemState, number> & { open: number; all: number };

export function countStates(states: readonly ReviewItemState[]): ReviewCounts {
  const counts: ReviewCounts = { to_review: 0, changed: 0, failed: 0, working: 0, decided: 0, open: 0, all: states.length };
  for (const state of states) {
    counts[state] += 1;
    if (isOpen(state)) counts.open += 1;
  }
  return counts;
}

/**
 * The progress line (§4.14): "14 to review · 2 changed · 48 decided". "To review" counts every
 * item that waits (changed and failed ones too); changed, failed and working are named only when
 * there are some.
 */
export function progressParts(counts: ReviewCounts): { key: string; text: string; tone?: "changed" | "failed" }[] {
  const parts: { key: string; text: string; tone?: "changed" | "failed" }[] = [
    { key: "open", text: `${counts.open} to review` },
  ];
  if (counts.changed > 0) parts.push({ key: "changed", text: `${counts.changed} changed`, tone: "changed" });
  if (counts.failed > 0) parts.push({ key: "failed", text: `${counts.failed} failed`, tone: "failed" });
  if (counts.working > 0) parts.push({ key: "working", text: `${counts.working} being made` });
  parts.push({ key: "decided", text: `${counts.decided} decided` });
  return parts;
}

/** The status-dictionary key a queue row shows for a state (§4.11). */
export function stateStatus(state: ReviewItemState, decidedAs: StatusKey = "reviewed"): StatusKey {
  switch (state) {
    case "to_review":
      return "to_review";
    case "changed":
      return "changed";
    case "failed":
      return "failed";
    case "working":
      return "running";
    case "decided":
      return decidedAs;
  }
}

/**
 * The item to go to after `fromKey` was decided: the next one in the queue's order that still
 * waits, else the first that waits before it, else null (the end).
 */
export function nextOpenKey(
  orderedKeys: readonly string[],
  fromKey: string | null,
  isWaiting: (key: string) => boolean,
): string | null {
  const start = fromKey === null ? -1 : orderedKeys.indexOf(fromKey);
  for (let index = start + 1; index < orderedKeys.length; index += 1) {
    if (isWaiting(orderedKeys[index])) return orderedKeys[index];
  }
  for (let index = 0; index < Math.max(start, 0); index += 1) {
    if (isWaiting(orderedKeys[index])) return orderedKeys[index];
  }
  return null;
}

/** The key `step` places away from `fromKey` in the queue's order (J / K), clamped. */
export function stepKey(orderedKeys: readonly string[], fromKey: string | null, step: 1 | -1): string | null {
  if (orderedKeys.length === 0) return null;
  const index = fromKey === null ? -1 : orderedKeys.indexOf(fromKey);
  if (index < 0) return step === 1 ? orderedKeys[0] : orderedKeys[orderedKeys.length - 1];
  const next = Math.min(Math.max(index + step, 0), orderedKeys.length - 1);
  return orderedKeys[next];
}

/** "3 reviewed, 1 regenerated, 1 failed": what this visit did, for the end summary. */
export function tallyText(tally: ReadonlyMap<string, number>, failed: number): string | null {
  const parts = [...tally.entries()].filter(([, count]) => count > 0).map(([done, count]) => `${count} ${done}`);
  if (failed > 0) parts.push(`${failed} failed`);
  return parts.length > 0 ? parts.join(", ") : null;
}
