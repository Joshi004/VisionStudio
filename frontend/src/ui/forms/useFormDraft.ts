import { useState } from "react";

type DraftState<T> = {
  /** The saved values the draft started from: what "changed" is measured against. */
  base: T;
  draft: T;
  /** The saved values last seen, as a key, so each new answer is looked at once. */
  seenKey: string;
  /** Newer saved values that arrived while the draft had changes; kept aside, not applied. */
  newer: T | null;
};

export type FormDraft<T> = {
  draft: T;
  /** The saved values the draft started from. Send `diff(base, draft)`, not the draft. */
  base: T;
  /** The draft differs from `base`. */
  dirty: boolean;
  /** Sets one field. */
  set: <K extends keyof T>(field: K, value: T[K]) => void;
  /** Changes several fields at once from the current draft. */
  update: (change: (current: T) => T) => void;
  /** Back to `base`. */
  discard: () => void;
  /**
   * After a save: the answer's values become the new start, so the form is clean at once
   * (before the page's query has reloaded).
   */
  acceptSaved: (saved: T) => void;
  /** The saved values changed elsewhere while this draft had changes. */
  hasNewer: boolean;
  /** Throws the draft away and starts again from the newer saved values. */
  loadNewer: () => void;
};

function keyOf(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * The draft of a form over saved values (§4.15). It replaces keying an editor by its saved data,
 * which threw a draft away whenever the data changed elsewhere (UX-002's live updates, another
 * tab):
 * - while the draft is clean, newer saved values replace it quietly;
 * - while it has changes, they are kept, and `hasNewer` says that a newer version exists, which
 *   `loadNewer` loads (dropping the draft).
 *
 * `saved` is the form's view of the saved data (for example `initialDraft(project)`); it is
 * compared by value, so a new object with the same values changes nothing.
 */
export function useFormDraft<T>(saved: T): FormDraft<T> {
  const savedKey = keyOf(saved);
  const [state, setState] = useState<DraftState<T>>(() => ({
    base: saved,
    draft: saved,
    seenKey: savedKey,
    newer: null,
  }));

  const dirty = keyOf(state.draft) !== keyOf(state.base);

  // A new answer from the server, looked at once (the React "adjust state while rendering"
  // pattern, so the form never draws a stale frame).
  if (savedKey !== state.seenKey) {
    if (savedKey === keyOf(state.base)) {
      setState({ ...state, seenKey: savedKey, newer: null });
    } else if (!dirty) {
      setState({ base: saved, draft: saved, seenKey: savedKey, newer: null });
    } else {
      setState({ ...state, seenKey: savedKey, newer: saved });
    }
  } else if (!dirty && state.newer !== null) {
    // The changes were undone by hand: the newer saved values apply now.
    setState({ ...state, base: state.newer, draft: state.newer, newer: null });
  }

  return {
    draft: state.draft,
    base: state.base,
    dirty,
    set: (field, value) =>
      setState((current) => ({ ...current, draft: { ...current.draft, [field]: value } })),
    update: (change) => setState((current) => ({ ...current, draft: change(current.draft) })),
    discard: () =>
      setState((current) =>
        current.newer !== null
          ? { ...current, base: current.newer, draft: current.newer, newer: null }
          : { ...current, draft: current.base },
      ),
    acceptSaved: (value) =>
      setState((current) => ({ ...current, base: value, draft: value, newer: null })),
    hasNewer: state.newer !== null && dirty,
    loadNewer: () =>
      setState((current) =>
        current.newer === null
          ? current
          : { ...current, base: current.newer, draft: current.newer, newer: null },
      ),
  };
}
