import { useCallback, useSyncExternalStore } from "react";

/**
 * The owner's answers at a review point, kept outside the screen (UX-001, UX-016): which targets
 * are rejected and the note written for each. Opening a target in the inspector or another step
 * must not lose them, so they live here, one entry per project, run, review point (and scene, for
 * a review held scene by scene). An entry is cleared when the run continues. They live for the
 * tab: a reload starts again from "everything approved".
 */
export type ReviewAnswers = Readonly<{
  /** Rejected targets, by answer key (`answerKey`). */
  rejected: Readonly<Record<string, boolean>>;
  /** The note written for a rejected target, by answer key. */
  notes: Readonly<Record<string, string>>;
}>;

const EMPTY: ReviewAnswers = { rejected: {}, notes: {} };
const store = new Map<string, ReviewAnswers>();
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

/** The key of one review point's answers: per project, run, review point and scene. */
export function reviewChoicesKey(
  projectId: number,
  runJobId: number,
  reviewKey: string,
  sceneId: string | null = null,
): string {
  return JSON.stringify([projectId, runJobId, reviewKey, sceneId]);
}

/** One answer per target: the step and the target make its key. */
export function answerKey(step: string, target: string): string {
  return JSON.stringify([step, target]);
}

/** Forgets the answers of one review point, once the run has gone on past it. */
export function clearReviewChoices(key: string): void {
  if (store.delete(key)) {
    emit();
  }
}

function update(key: string, change: (current: ReviewAnswers) => ReviewAnswers) {
  store.set(key, change(store.get(key) ?? EMPTY));
  emit();
}

/**
 * The answers of one review point, and the ways to change them: reject or approve some targets
 * (approving forgets their notes), and write a note for some (a note rejects them).
 */
export function useReviewChoices(key: string) {
  const answers = useSyncExternalStore(subscribe, () => store.get(key) ?? EMPTY);
  const setRejected = useCallback(
    (keys: readonly string[], rejected: boolean) =>
      update(key, (current) => {
        const nextRejected = { ...current.rejected };
        const nextNotes = { ...current.notes };
        for (const item of keys) {
          nextRejected[item] = rejected;
          if (!rejected) {
            delete nextNotes[item];
          }
        }
        return { rejected: nextRejected, notes: nextNotes };
      }),
    [key],
  );
  const setNote = useCallback(
    (keys: readonly string[], note: string | undefined) =>
      update(key, (current) => {
        const nextRejected = { ...current.rejected };
        const nextNotes = { ...current.notes };
        for (const item of keys) {
          nextRejected[item] = true;
          if (note === undefined || note.trim() === "") {
            delete nextNotes[item];
          } else {
            nextNotes[item] = note.trim();
          }
        }
        return { rejected: nextRejected, notes: nextNotes };
      }),
    [key],
  );
  return { answers, setRejected, setNote };
}
