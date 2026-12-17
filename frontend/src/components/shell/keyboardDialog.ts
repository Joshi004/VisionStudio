import { useSyncExternalStore } from "react";

// Whether the keyboard shortcuts dialog is open: one dialog for the whole app, opened by `?` and
// the help menu, drawn by `GlobalShortcuts`.
let opened = false;
const listeners = new Set<() => void>();

export function setKeyboardShortcutsOpened(value: boolean) {
  opened = value;
  listeners.forEach((listener) => listener());
}

export function openKeyboardShortcuts() {
  setKeyboardShortcutsOpened(true);
}

/** Opens the dialog, or closes it when it is open. */
export function toggleKeyboardShortcuts() {
  setKeyboardShortcutsOpened(!opened);
}

export function useKeyboardShortcutsOpened(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => opened,
  );
}
