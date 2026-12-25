import { useMemo, type RefObject } from "react";

import { useListKeyboard, useSelection } from "../../ui/selection";

/**
 * The selection and the list keys of a list of characters or places (§4.10): every item is
 * known (the lists load whole), J/K move, X selects, Enter opens the card. The list's element
 * (`listRef`) is the caller's, so the keys act only while it is on screen.
 */
export function useEntityList<T>(
  listRef: RefObject<HTMLDivElement | null>,
  items: readonly T[],
  keyOf: (item: T) => string,
  onOpen: (key: string) => void,
  enabled = true,
) {
  const keys = useMemo(() => items.map(keyOf), [items, keyOf]);
  const selection = useSelection<string, T>({ orderedKeys: keys, knownKeys: keys, items, keyOf });
  const keyboard = useListKeyboard({ keys, containerRef: listRef, selection, onOpen, enabled });
  /** The selected items that are still in the list, as they are now. */
  const selected = items.filter((item) => selection.has(keyOf(item)));
  return { selection, keyboard, selected };
}

/** The key of an item that has a string id (a character or place in the story). */
export function byId(item: { id: string }): string {
  return item.id;
}
