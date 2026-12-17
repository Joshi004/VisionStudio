import { useEffect, useState } from "react";
import type { RefObject } from "react";

import { isTypingTarget, overlayIsOpen } from "./keys";
import type { SelectionKey, SelectionOf } from "./useSelection";

export type UseListKeyboardOptions<K extends SelectionKey> = {
  /** The keys the list shows, in order (usually `selection.orderedKeys`). */
  keys: readonly K[];
  /** The list's element: the keys work only while it is on screen, and rows are found in it. */
  containerRef: RefObject<HTMLElement | null>;
  /** X selects the row the keyboard is on, ⌘A everything shown. */
  selection?: SelectionOf<K>;
  /** Enter opens the row the keyboard is on. */
  onOpen?: (key: K) => void;
  enabled?: boolean;
};

export type ListKeyboard<K extends SelectionKey> = {
  /** The row the keyboard is on, or null. Give it to the row as `focused`. */
  focusedKey: K | null;
  setFocusedKey: (key: K | null) => void;
};

function isOnScreen(element: HTMLElement | null): boolean {
  if (element === null || !element.isConnected) {
    return false;
  }
  // A list in a hidden tab (Mantine keeps tabs mounted) has no layout.
  return element.getClientRects().length > 0;
}

/**
 * The list keys of §4.5: J/K (or ↓/↑ once a row is chosen) move, X selects (Shift+X a range),
 * ⌘A selects everything the filter shows, Enter opens. Esc is the bulk bar's (it clears the
 * selection). The keys are ignored while typing, while a dialog or menu is open, and while the
 * list is not on screen. Rows are found by their `data-item-key` (`selectableRowProps`).
 */
export function useListKeyboard<K extends SelectionKey>({
  keys,
  containerRef,
  selection,
  onOpen,
  enabled = true,
}: UseListKeyboardOptions<K>): ListKeyboard<K> {
  const [chosen, setFocusedKey] = useState<K | null>(null);
  // A row that left the list (filtered out, deleted) is no longer the keyboard's.
  const focusedKey = chosen !== null && keys.includes(chosen) ? chosen : null;

  useEffect(() => {
    if (!enabled) {
      return;
    }
    function scrollTo(key: K) {
      const row = containerRef.current?.querySelector(`[data-item-key="${CSS.escape(String(key))}"]`);
      row?.scrollIntoView({ block: "nearest" });
    }
    function move(step: number) {
      if (keys.length === 0) {
        return;
      }
      const index = focusedKey === null ? -1 : keys.indexOf(focusedKey);
      const next =
        index < 0 ? (step > 0 ? 0 : keys.length - 1) : Math.min(keys.length - 1, Math.max(0, index + step));
      setFocusedKey(keys[next]);
      scrollTo(keys[next]);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || isTypingTarget(event.target)) {
        return;
      }
      if (overlayIsOpen() || !isOnScreen(containerRef.current)) {
        return;
      }
      const key = event.key;
      const mod = event.metaKey || event.ctrlKey;
      if (mod) {
        if (key.toLowerCase() === "a" && selection && keys.length > 0) {
          event.preventDefault();
          selection.selectAllShown();
        }
        return;
      }
      if (key === "j" || key === "J" || (key === "ArrowDown" && focusedKey !== null)) {
        event.preventDefault();
        move(1);
      } else if (key === "k" || key === "K" || (key === "ArrowUp" && focusedKey !== null)) {
        event.preventDefault();
        move(-1);
      } else if ((key === "x" || key === "X") && selection && focusedKey !== null) {
        event.preventDefault();
        if (event.shiftKey) {
          selection.selectRange(focusedKey);
        } else {
          selection.toggle(focusedKey);
        }
      } else if (key === "Enter" && onOpen && focusedKey !== null) {
        // Enter on a button or link presses it: only a press on the page itself opens the row.
        const active = document.activeElement;
        if (active === null || active === document.body || active === containerRef.current) {
          event.preventDefault();
          onOpen(focusedKey);
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enabled, keys, focusedKey, selection, onOpen, containerRef]);

  return { focusedKey, setFocusedKey };
}
