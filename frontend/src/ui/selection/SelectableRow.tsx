import type { MouseEvent, ReactNode } from "react";
import { Box, Checkbox } from "@mantine/core";
import type { BoxProps, CheckboxProps } from "@mantine/core";

import classes from "./selection.module.css";
import { selectableRowProps } from "./selectableRowProps";
import type { SelectionKey, SelectionOf } from "./useSelection";

export type SelectionCheckboxProps<K extends SelectionKey> = Omit<
  CheckboxProps,
  "checked" | "onChange" | "onClick" | "aria-label"
> & {
  selection: SelectionOf<K>;
  itemKey: K;
  /** What the item is called: "Select <label>" is the box's accessible name. */
  label: string;
  /** Always shown, not only on hover or once something is selected (a table's own column). */
  alwaysVisible?: boolean;
  /**
   * Out of the flow, so it takes no room while hidden: `true` sits inside the top-left corner of
   * a card, over its picture; "corner" sits on the card's top-left corner, across its border (a
   * card with no picture).
   */
  overlay?: boolean | "corner";
};

/**
 * The checkbox of one item (§4.10). It shows on hover, on focus and once anything is selected;
 * Shift-click selects a range in the order shown. Its click never reaches the row, so ticking
 * never opens the item.
 */
export function SelectionCheckbox<K extends SelectionKey>({
  selection,
  itemKey,
  label,
  alwaysVisible,
  overlay,
  size = "sm",
  ...rest
}: SelectionCheckboxProps<K>) {
  return (
    <span
      className={overlay ? `${classes.check} ${classes.cardCheck}` : classes.check}
      data-corner={overlay === "corner" || undefined}
      data-always={alwaysVisible || undefined}
      data-selection-check
      onClick={(event) => event.stopPropagation()}
    >
      <Checkbox
        size={size}
        aria-label={`Select ${label}`}
        checked={selection.has(itemKey)}
        // The change is made on click, where Shift is known; this keeps React's control quiet.
        onChange={() => undefined}
        onClick={(event: MouseEvent<HTMLInputElement>) => {
          event.stopPropagation();
          selection.click(itemKey, event);
          if (event.shiftKey) {
            // A Shift-click also selects the text between the two rows: let it go.
            window.getSelection()?.removeAllRanges();
          }
        }}
        {...rest}
      />
    </span>
  );
}

export type SelectableRowProps<K extends SelectionKey> = BoxProps & {
  selection: SelectionOf<K>;
  itemKey: K;
  /** A card (a border that turns to the brand colour) or a row (a tint only). */
  variant?: "row" | "card";
  /** The keyboard is on this item (`useListKeyboard`). */
  focused?: boolean;
  children: ReactNode;
};

/**
 * A selectable item drawn as a `div`: a card in a grid or a row in a list. For a table row,
 * spread `selectableRowProps` on the `Table.Tr` instead. Put a `SelectionCheckbox` inside.
 */
export function SelectableRow<K extends SelectionKey>({
  selection,
  itemKey,
  variant = "row",
  focused,
  className,
  children,
  ...rest
}: SelectableRowProps<K>) {
  return (
    <Box {...rest} {...selectableRowProps(selection, itemKey, { variant, focused, className })}>
      {children}
    </Box>
  );
}
