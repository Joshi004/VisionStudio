import type { ReactNode } from "react";

/**
 * One question to the owner before an action: what it does, and two buttons. The confirm button
 * names the action ("Delete file", "Stop the run"), never "OK". `destructive` makes it red; a
 * confirmation that loses nothing is never red.
 */
export type ConfirmOptions = {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  /** The button that changes nothing. "Cancel" when left out. */
  cancelLabel?: string;
  destructive?: boolean;
};

type ConfirmState = {
  options: ConfirmOptions;
  /** False while the dialog closes: the text stays until it is gone. */
  open: boolean;
  resolve: (confirmed: boolean) => void;
};

let state: ConfirmState | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeConfirm(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function confirmSnapshot(): ConfirmState | null {
  return state;
}

/**
 * Asks the owner and resolves with true when they confirm. One question at a time: a new one
 * answers the one still open with false. The dialog is drawn by `ConfirmDialogHost`.
 */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  if (state?.open) {
    state.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    state = { options, open: true, resolve };
    emit();
  });
}

/** Answers the open question (the host calls it). */
export function answerConfirm(confirmed: boolean): void {
  if (state === null || !state.open) {
    return;
  }
  const { resolve } = state;
  state = { ...state, open: false };
  emit();
  resolve(confirmed);
}
