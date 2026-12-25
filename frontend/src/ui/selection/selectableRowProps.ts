import type { MouseEvent } from "react";

import classes from "./selection.module.css";
import type { SelectionKey, SelectionOf } from "./useSelection";

/** Form fields and links keep their own clicks, with or without a modifier key. */
const KEEPS_ITS_CLICK = "a[href], input, textarea, select, [contenteditable='true'], [data-selection-check]";

export type RowSelectionProps = {
  className: string;
  "data-selected"?: true;
  "data-selecting"?: true;
  "data-focused"?: true;
  "data-variant": "row" | "card";
  "data-item-key": string;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
};

/**
 * The props that make any element a selectable row (a `Table.Tr`, a `Paper`): its selected and
 * keyboard-focused looks, the checkbox shown once anything is selected, and the clicks of §4.10.
 * A plain click still opens or focuses the item; ⌘-click (Ctrl-click) toggles it and Shift-click
 * selects a range. Links and form fields inside the row keep their own clicks.
 */
export function selectableRowProps<K extends SelectionKey>(
  selection: SelectionOf<K>,
  itemKey: K,
  options: { variant?: "row" | "card"; focused?: boolean; className?: string } = {},
): RowSelectionProps {
  return {
    className: options.className ? `${classes.row} ${options.className}` : classes.row,
    "data-selected": selection.has(itemKey) || undefined,
    "data-selecting": selection.active || undefined,
    "data-focused": options.focused || undefined,
    "data-variant": options.variant ?? "row",
    "data-item-key": String(itemKey),
    onClickCapture: (event) => {
      const modified = event.metaKey || event.ctrlKey || event.shiftKey;
      if (!modified) {
        return;
      }
      const target = event.target as HTMLElement;
      if (target.closest(KEEPS_ITS_CLICK)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) {
        selection.selectRange(itemKey);
        window.getSelection()?.removeAllRanges();
      } else {
        selection.toggle(itemKey);
      }
    },
  };
}

