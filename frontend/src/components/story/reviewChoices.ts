import { useCallback, useSyncExternalStore } from "react";

/**
 * The owner's Approve and Reject choices at a review point, kept outside the panel (UX-001).
 * Opening a target shows another step, which unmounts the review panel on the board; the
 * choices must be there when the owner comes back. One entry per project, run, review point
 * (and scene, for a review held scene by scene). An entry is cleared when the run continues.
 * They live for the tab: a reload starts again from "everything approved".
 */
type Choices = Readonly<Record<string, boolean>>;

const EMPTY: Choices = {};
const store = new Map<string, Choices>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The key of one review point's choices: per project, run, review point and scene. */
export function reviewChoicesKey(
  projectId: number,
  runJobId: number,
  reviewKey: string,
  sceneId: string | null = null,
): string {
  return JSON.stringify([projectId, runJobId, reviewKey, sceneId]);
}

/** Forgets the choices of one review point, once the run has gone on past it. */
export function clearReviewChoices(key: string): void {
  if (store.delete(key)) {
    emit();
  }
}

/** The rejected targets of one review point (by answer key) and a setter for one answer. */
export function useReviewChoices(
  key: string,
): [Choices, (answerKey: string, rejected: boolean) => void] {
  const choices = useSyncExternalStore(subscribe, () => store.get(key) ?? EMPTY);
  const setChoice = useCallback(
    (answerKey: string, rejected: boolean) => {
      store.set(key, { ...(store.get(key) ?? EMPTY), [answerKey]: rejected });
      emit();
    },
    [key],
  );
  return [choices, setChoice];
}
