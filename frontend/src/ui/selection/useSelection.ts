import { useCallback, useMemo, useState } from "react";

/** What identifies an item of a list: an id, or a string key. */
export type SelectionKey = string | number;

export type UseSelectionOptions<K extends SelectionKey, T> = {
  /**
   * The keys the list shows now, in the order shown (after its filter, on its page). Ranges,
   * "select all shown" and the keyboard follow this order; a selected key that is not in it is
   * hidden, and counted as such.
   */
  orderedKeys: readonly K[];
  /**
   * The keys that still exist, when the list knows them all (a list with no filter, or one that
   * loads everything). A selected key that is not among them is forgotten: it was deleted
   * elsewhere. Leave it out for lists that load one page at a time.
   */
  knownKeys?: readonly K[];
  /**
   * The items the list shows now, with `keyOf`. When given, the selection keeps the last version
   * of each selected item, so `items` still names and describes what is selected on another page
   * or behind the filter.
   */
  items?: readonly T[];
  keyOf?: (item: T) => K;
};

/** The modifier keys of a click, from a mouse or keyboard event. */
export type ClickModifiers = { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };

export type Selection<K extends SelectionKey, T = unknown> = {
  /** Every selected key, shown or hidden, in the order they were selected. */
  keys: K[];
  /**
   * The selected items, shown or hidden, when the list gives `items`: the current version of
   * what is shown, the last one seen of what is hidden.
   */
  items: T[];
  /** How many are selected, shown or hidden. */
  count: number;
  /** The selected keys the list shows now, in the list's order. */
  shownKeys: K[];
  /** How many selected items the list does not show now (filtered out, or on another page). */
  hiddenCount: number;
  /** Something is selected: rows show their checkbox, and the bulk bar is up. */
  active: boolean;
  /** Every shown item is selected (false when nothing is shown). */
  allShownSelected: boolean;
  /** Some, but not all, shown items are selected. */
  someShownSelected: boolean;
  /** The keys the list shows now, in order. */
  orderedKeys: readonly K[];
  has: (key: K) => boolean;
  /** Selects or unselects one item (`on` forces the state), and makes it the anchor of a range. */
  toggle: (key: K, on?: boolean) => void;
  /**
   * Gives every shown item from the anchor (the last item toggled) to `key`, in the order shown,
   * the state `key` did not have. Without an anchor on the list it toggles `key`.
   */
  selectRange: (key: K) => void;
  /** A click on an item's checkbox: Shift selects a range, anything else toggles. */
  click: (key: K, modifiers?: ClickModifiers) => void;
  /** Selects exactly these keys. */
  set: (keys: readonly K[], items?: readonly T[]) => void;
  /** Adds these keys (and the items they stand for, when known) to the selection. */
  add: (keys: readonly K[], items?: readonly T[]) => void;
  /** Takes these keys out of the selection (after they were deleted, for example). */
  remove: (keys: readonly K[]) => void;
  /** Selects everything the list shows, keeping what is selected and hidden. */
  selectAllShown: () => void;
  /** Unselects everything the list shows, keeping what is selected and hidden. */
  clearShown: () => void;
  /** Unselects everything. */
  clear: () => void;
};

/**
 * A selection whatever the type of its items: what the checkboxes, rows, header and bar need.
 * Any `Selection<K, T>` is one.
 */
export type SelectionOf<K extends SelectionKey> = Omit<Selection<K, never>, "items" | "set" | "add">;

/** The selected keys in the order they were selected, each with the last version of its item. */
type State<K, T> = { selected: ReadonlyMap<K, T | undefined>; anchor: K | null };

/**
 * One selection model for every list of similar things (§4.10). Keys are ids or strings. The
 * selection survives a filter or page change: what the list no longer shows stays selected and
 * is counted as hidden, and bulk actions apply to it after their confirmation names the count.
 *
 * ```ts
 * const selection = useSelection({ orderedKeys: rows.map((row) => row.id) });
 * <SelectableRow selection={selection} itemKey={row.id}>…</SelectableRow>
 * <BulkActionBar selection={selection} actions={actions} />
 * ```
 */
export function useSelection<K extends SelectionKey, T = unknown>({
  orderedKeys,
  knownKeys,
  items,
  keyOf,
}: UseSelectionOptions<K, T>): Selection<K, T> {
  const [state, setState] = useState<State<K, T>>(() => ({ selected: new Map(), anchor: null }));

  const known = useMemo(() => (knownKeys ? new Set(knownKeys) : null), [knownKeys]);
  const shownItems = useMemo(() => {
    const map = new Map<K, T>();
    if (items && keyOf) {
      for (const item of items) {
        map.set(keyOf(item), item);
      }
    }
    return map;
  }, [items, keyOf]);

  const keys = useMemo(
    () => [...state.selected.keys()].filter((key) => known === null || known.has(key)),
    [state.selected, known],
  );
  const selectedSet = useMemo(() => new Set(keys), [keys]);
  const shownKeys = useMemo(
    () => orderedKeys.filter((key) => selectedSet.has(key)),
    [orderedKeys, selectedSet],
  );
  const selectedItems = useMemo(
    () =>
      keys.flatMap((key) => {
        const item = shownItems.get(key) ?? state.selected.get(key);
        return item === undefined ? [] : [item];
      }),
    [keys, shownItems, state.selected],
  );

  const toggle = useCallback(
    (key: K, on?: boolean) => {
      setState((current) => {
        const next = new Map(current.selected);
        if (on ?? !next.has(key)) {
          next.set(key, shownItems.get(key));
        } else {
          next.delete(key);
        }
        return { selected: next, anchor: key };
      });
    },
    [shownItems],
  );

  const selectRange = useCallback(
    (key: K) => {
      setState((current) => {
        const from = current.anchor === null ? -1 : orderedKeys.indexOf(current.anchor);
        const to = orderedKeys.indexOf(key);
        const next = new Map(current.selected);
        const select = !next.has(key);
        const range =
          from < 0 || to < 0
            ? [key]
            : orderedKeys.slice(Math.min(from, to), Math.max(from, to) + 1);
        for (const each of range) {
          if (select) {
            next.set(each, shownItems.get(each) ?? current.selected.get(each));
          } else {
            next.delete(each);
          }
        }
        return { selected: next, anchor: key };
      });
    },
    [orderedKeys, shownItems],
  );

  const click = useCallback(
    (key: K, modifiers: ClickModifiers = {}) => {
      if (modifiers.shiftKey) {
        selectRange(key);
      } else {
        toggle(key);
      }
    },
    [selectRange, toggle],
  );

  const withItems = useCallback(
    (base: ReadonlyMap<K, T | undefined>, more: readonly K[], moreItems?: readonly T[]) => {
      const given = new Map<K, T>();
      if (moreItems && keyOf) {
        moreItems.forEach((item) => given.set(keyOf(item), item));
      }
      const next = new Map(base);
      for (const key of more) {
        next.set(key, shownItems.get(key) ?? given.get(key) ?? base.get(key));
      }
      return next;
    },
    [keyOf, shownItems],
  );

  const set = useCallback(
    (next: readonly K[], nextItems?: readonly T[]) => {
      setState({ selected: withItems(new Map(), next, nextItems), anchor: null });
    },
    [withItems],
  );

  const add = useCallback(
    (more: readonly K[], moreItems?: readonly T[]) => {
      setState((current) => ({
        selected: withItems(current.selected, more, moreItems),
        anchor: current.anchor,
      }));
    },
    [withItems],
  );

  const remove = useCallback((gone: readonly K[]) => {
    setState((current) => {
      const next = new Map(current.selected);
      gone.forEach((key) => next.delete(key));
      const anchor = current.anchor !== null && next.has(current.anchor) ? current.anchor : null;
      return { selected: next, anchor };
    });
  }, []);

  const selectAllShown = useCallback(() => {
    setState((current) => ({
      selected: withItems(current.selected, orderedKeys),
      anchor: current.anchor,
    }));
  }, [orderedKeys, withItems]);

  const clearShown = useCallback(() => {
    setState((current) => {
      const next = new Map(current.selected);
      orderedKeys.forEach((key) => next.delete(key));
      return { selected: next, anchor: null };
    });
  }, [orderedKeys]);

  const clear = useCallback(() => {
    setState({ selected: new Map(), anchor: null });
  }, []);

  const has = useCallback((key: K) => selectedSet.has(key), [selectedSet]);

  const count = keys.length;
  const allShownSelected = orderedKeys.length > 0 && shownKeys.length === orderedKeys.length;
  return {
    keys,
    items: selectedItems,
    count,
    shownKeys,
    hiddenCount: count - shownKeys.length,
    active: count > 0,
    allShownSelected,
    someShownSelected: shownKeys.length > 0 && !allShownSelected,
    orderedKeys,
    has,
    toggle,
    selectRange,
    click,
    set,
    add,
    remove,
    selectAllShown,
    clearShown,
    clear,
  };
}
