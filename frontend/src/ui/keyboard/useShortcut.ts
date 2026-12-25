import { useEffect, useRef, useSyncExternalStore } from "react";
import type { RefObject } from "react";

import {
  registerShortcut,
  registeredShortcuts,
  subscribeShortcuts,
  type RegisteredShortcut,
} from "./registry";

export type UseShortcutOptions = {
  /** Where it works, as a keyboard map group: "everywhere", "project", "markup", "cut", ... */
  scope: string;
  /** What it does, for the keyboard map: "Go to Projects". */
  description: string;
  /** Off while false: nothing is registered and the keys do what they did before. */
  enabled?: boolean;
  /** Only while the key press happens inside this element (a slider, a player). */
  within?: RefObject<HTMLElement | null>;
  /** Also while typing in a field. Only for keys with ⌘ or Ctrl, which type nothing. */
  inFields?: boolean;
  /** Also while a dialog, drawer or menu is open. */
  whileOverlay?: boolean;
};

/**
 * A keyboard shortcut for as long as the component is on the page (§4.5), listed in the `?`
 * dialog under its scope. `keys` is one shortcut or alternatives that do the same, in the
 * notation of `ui/shortcuts.ts`: "mod+k", "?", "g p" (G, then P), "[", "shift+left".
 *
 * It never fires while typing in a text field, a textarea or an editable element, nor while a
 * dialog, drawer or menu is open, unless `inFields`, `whileOverlay` or `within` say so. When two
 * shortcuts use the same key, the one added last wins.
 */
export function useShortcut(
  keys: string | readonly string[],
  handler: (event: KeyboardEvent) => void,
  { scope, description, enabled = true, within, inFields = false, whileOverlay = false }: UseShortcutOptions,
): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  const keyList = typeof keys === "string" ? keys : keys.join("|");

  useEffect(() => {
    if (!enabled) {
      return;
    }
    return registerShortcut(keyList.split("|"), (event) => handlerRef.current(event), {
      scope,
      description,
      within: within ? () => within.current : undefined,
      inFields,
      whileOverlay,
    });
  }, [keyList, scope, description, enabled, within, inFields, whileOverlay]);
}

/** The shortcuts that work on the page now, oldest first. */
export function useRegisteredShortcuts(): readonly RegisteredShortcut[] {
  return useSyncExternalStore(subscribeShortcuts, registeredShortcuts, registeredShortcuts);
}
