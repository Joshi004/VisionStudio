import type { KeyboardEvent, ReactNode } from "react";

import { IconAction } from "./IconAction";
import { Icons } from "./icons";
import classes from "./sortableList.module.css";

export type SortableListProps<T> = {
  items: readonly T[];
  keyOf: (item: T) => string;
  /** One row's content, after its place number. */
  render: (item: T, index: number) => ReactNode;
  /** Moves the item at `from` to `to` (one place up or down). */
  onMove: (from: number, to: number) => void;
  /** What the list is, for screen readers: "Shown on video, in this order". */
  label: string;
  /** Every move waits (a save is running, or the list cannot be changed now). */
  disabled?: boolean;
  /** Why the moves cannot be used, for the buttons' tooltip. */
  disabledReason?: string;
  /** Things at the end of a row (a remove button). */
  trailing?: (item: T, index: number) => ReactNode;
};

/**
 * An ordered list the owner can reorder (§4.15): Alt+↑ / Alt+↓ move the focused row, and small
 * up and down buttons do the same. Each row shows its place. Dragging is not offered: the lists it
 * serves hold a few items (the pieces shown over a claim or a mark), and no drag-and-drop package
 * is used (UX-018).
 */
export function SortableList<T>({
  items,
  keyOf,
  render,
  onMove,
  label,
  disabled = false,
  disabledReason,
  trailing,
}: SortableListProps<T>) {
  const move = (from: number, to: number) => {
    if (!disabled && to >= 0 && to < items.length && to !== from) onMove(from, to);
  };
  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLLIElement>) => {
    if (!event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      // The row's own keys: the page's Alt+↑/↓ (if any) does not run as well.
      event.preventDefault();
      move(index, index + (event.key === "ArrowUp" ? -1 : 1));
    }
  };
  return (
    <ol className={classes.list} aria-label={label}>
      {items.map((item, index) => (
        <li
          key={keyOf(item)}
          className={classes.row}
          tabIndex={0}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          onKeyDown={onKeyDown(index)}
        >
          <span className={classes.place}>{index + 1}</span>
          <div className={classes.content}>{render(item, index)}</div>
          <div className={classes.tools}>
            <IconAction
              icon={Icons.moveUp}
              label="Move up · Alt+↑"
              disabledReason={disabled ? disabledReason : undefined}
              size="sm"
              disabled={disabled || index === 0}
              onClick={() => move(index, index - 1)}
            />
            <IconAction
              icon={Icons.moveDown}
              label="Move down · Alt+↓"
              disabledReason={disabled ? disabledReason : undefined}
              size="sm"
              disabled={disabled || index === items.length - 1}
              onClick={() => move(index, index + 1)}
            />
            {trailing?.(item, index)}
          </div>
        </li>
      ))}
    </ol>
  );
}
