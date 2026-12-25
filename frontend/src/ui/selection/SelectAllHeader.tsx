import { useState } from "react";
import { Anchor, Checkbox, Text } from "@mantine/core";

import classes from "./selection.module.css";
import type { SelectionKey, SelectionOf } from "./useSelection";

export type SelectAllHeaderProps<K extends SelectionKey> = {
  selection: SelectionOf<K>;
  /** What the items are called in the plural, for the box's name: "projects", "runs". */
  noun?: string;
  /** Only the box, for a table's header cell. */
  compact?: boolean;
  /**
   * "Select all 64 in this list": shown once everything shown is selected and the list has more
   * than it shows (other pages). `onSelect` selects them all, loading them first if it must.
   */
  selectAll?: { total: number; onSelect: () => void | Promise<void> };
  disabled?: boolean;
};

/**
 * The checkbox above a list (§4.10): it selects everything the filter shows, or clears it, and
 * is half-ticked when some are. With text it says how many are selected, and offers "Select all
 * n in this list" when the list is longer than what it shows.
 */
export function SelectAllHeader<K extends SelectionKey>({
  selection,
  noun = "items",
  compact,
  selectAll,
  disabled,
}: SelectAllHeaderProps<K>) {
  const [selectingAll, setSelectingAll] = useState(false);
  const shown = selection.orderedKeys.length;
  const box = (
    <Checkbox
      size="sm"
      aria-label={`Select every one of the ${noun} shown`}
      checked={selection.allShownSelected}
      indeterminate={selection.someShownSelected}
      disabled={disabled || shown === 0}
      onChange={() =>
        selection.allShownSelected || selection.someShownSelected
          ? selection.clearShown()
          : selection.selectAllShown()
      }
    />
  );
  if (compact) {
    return box;
  }
  const offerAll =
    selectAll !== undefined &&
    selection.allShownSelected &&
    selectAll.total > shown &&
    selection.count < selectAll.total;
  return (
    <span className={classes.header}>
      {box}
      <Text size="sm" c={selection.active ? undefined : "dimmed"}>
        {selection.active ? `${selection.count} selected` : "Select all"}
      </Text>
      {offerAll && (
        <Anchor
          component="button"
          size="sm"
          disabled={selectingAll}
          onClick={() => {
            setSelectingAll(true);
            void Promise.resolve(selectAll.onSelect()).finally(() => setSelectingAll(false));
          }}
        >
          {selectingAll ? "Selecting…" : `Select all ${selectAll.total} in this list`}
        </Anchor>
      )}
    </span>
  );
}
