import { useEffect, useState } from "react";
import { Anchor, Button, Menu, Portal, Tooltip, Transition } from "@mantine/core";

import { CostIcon } from "../CostLine";
import { costText, hasCost } from "../cost";
import type { Cost } from "../cost";
import { IconAction } from "../IconAction";
import { ICON_SIZE, Icons } from "../icons";
import type { AppIcon } from "../icons";
import kit from "../kit.module.css";
import { ShortcutHint } from "../ShortcutHint";
import { isTypingTarget, overlayIsOpen } from "./keys";
import classes from "./selection.module.css";
import type { SelectionKey, SelectionOf } from "./useSelection";

export type BulkAction = {
  id: string;
  /** The verb, on the button: "Cancel", "Resubmit", "Delete…". */
  label: string;
  icon?: AppIcon;
  onRun: () => void;
  /**
   * How many of the selected items it applies to. Below the count, the tooltip says how many it
   * skips and why (`skipReason`); at 0 the button is disabled.
   */
  applies?: number;
  /** Why the others are skipped, after "4 of 12": "cannot be cancelled now". */
  skipReason?: string;
  /** The tooltip when it applies to none of them: "None of the selected jobs can be cancelled now." */
  noneReason?: string;
  /** Why it cannot be used at all now (a run is busy, nothing loaded yet). */
  disabledReason?: string | null;
  /** Paid or remote-server work: the coin or server icon, and the cost in the tooltip. */
  cost?: Cost;
  /** Red: it destroys something (D-11). */
  destructive?: boolean;
  loading?: boolean;
  /** In the ⋯ menu instead of on the bar. */
  inMenu?: boolean;
};

export type BulkActionBarProps<K extends SelectionKey> = {
  selection: SelectionOf<K>;
  actions: BulkAction[];
  /** Why selected items may be hidden, for the tooltip on "3 hidden". */
  hiddenHint?: string;
  /**
   * "Select all 64 in this list": shown once everything on the page is selected and the list
   * has more than it shows. `onSelect` selects them all (it may load them first).
   */
  selectAll?: { total: number; onSelect: () => void | Promise<void> };
};

const DEFAULT_HIDDEN_HINT = "Selected, but not shown by the filter. Actions apply to them too.";

function skipText(action: BulkAction, count: number): string | null {
  if (action.applies === undefined || action.applies >= count) {
    return null;
  }
  return `${count - action.applies} of ${count} ${action.skipReason ?? "are skipped"}`;
}

function disabledText(action: BulkAction): string | null {
  if (action.disabledReason) {
    return action.disabledReason;
  }
  if (action.applies === 0) {
    return action.noneReason ?? "It applies to none of the selected.";
  }
  return null;
}

function tooltipOf(action: BulkAction, count: number) {
  const disabled = disabledText(action);
  if (disabled) {
    return disabled;
  }
  const lines = [
    hasCost(action.cost) ? costText(action.cost) : null,
    skipText(action, count),
  ].filter((line): line is string => line !== null);
  return lines.length > 0 ? lines.map((line) => <div key={line}>{line}</div>) : null;
}

/** "Cancel (6)", "Delete (3)…": the count of those it applies to, when it skips some. */
function labelWithCount(action: BulkAction, count: number): string {
  if (action.applies === undefined || action.applies <= 0 || action.applies >= count) {
    return action.label;
  }
  const dots = action.label.endsWith("…");
  const base = dots ? action.label.slice(0, -1) : action.label;
  return `${base} (${action.applies})${dots ? "…" : ""}`;
}

function ActionButton({ action, count }: { action: BulkAction; count: number }) {
  const disabled = disabledText(action) !== null;
  const tip = tooltipOf(action, count);
  const Icon = action.icon;
  const button = (
    <Button
      size="compact-sm"
      variant={action.destructive ? "light" : "default"}
      color={action.destructive ? "red" : undefined}
      leftSection={Icon ? <Icon size={ICON_SIZE.inline} /> : undefined}
      rightSection={hasCost(action.cost) ? <CostIcon cost={action.cost} size={12} /> : undefined}
      loading={action.loading}
      disabled={disabled}
      onClick={action.onRun}
    >
      {labelWithCount(action, count)}
    </Button>
  );
  if (tip === null) {
    return button;
  }
  return (
    <Tooltip label={tip} multiline maw={280}>
      {disabled ? <span className={kit.tooltipWrap}>{button}</span> : button}
    </Tooltip>
  );
}

/**
 * The bulk bar (§4.10): it floats at the bottom centre of the content area while anything is
 * selected. "12 selected · 3 hidden", the actions, a ⋯ menu for the rarer ones, and **Clear**
 * (Esc). An action that skips some of the selected says how many in its tooltip and applies to
 * the rest; a paid one carries its cost icon.
 */
export function BulkActionBar<K extends SelectionKey>({
  selection,
  actions,
  hiddenHint = DEFAULT_HIDDEN_HINT,
  selectAll,
}: BulkActionBarProps<K>) {
  const { count, hiddenCount, active, clear } = selection;
  const [selectingAll, setSelectingAll] = useState(false);
  const onBar = actions.filter((action) => !action.inMenu);
  const inMenu = actions.filter((action) => action.inMenu);
  const offerAll =
    selectAll !== undefined &&
    selection.allShownSelected &&
    selectAll.total > selection.orderedKeys.length &&
    count < selectAll.total;

  // Esc clears the selection, unless a dialog, a menu or a text field has the key.
  useEffect(() => {
    if (!active) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || isTypingTarget(event.target)) {
        return;
      }
      if (overlayIsOpen()) {
        return;
      }
      clear();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active, clear]);

  return (
    <>
      {active && <div className={classes.barSpacer} aria-hidden />}
      <Portal>
        <Transition mounted={active} transition="slide-up" duration={180} timingFunction="ease-out">
          {(style) => (
            <div className={classes.barDock}>
              <div
                className={classes.bar}
                style={style}
                role="toolbar"
                aria-label="Bulk actions on the selected items"
              >
                <span className={classes.barCount} aria-live="polite">
                  {count} selected
                </span>
                {hiddenCount > 0 && (
                  <Tooltip label={hiddenHint} multiline maw={260}>
                    <span className={classes.barHidden}>· {hiddenCount} hidden</span>
                  </Tooltip>
                )}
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
                {onBar.length + inMenu.length > 0 && <span className={classes.barDivider} aria-hidden />}
                {onBar.map((action) => (
                  <ActionButton key={action.id} action={action} count={count} />
                ))}
                {inMenu.length > 0 && (
                  <Menu position="top-end" withinPortal>
                    <Menu.Target>
                      <IconAction icon={Icons.moreActions} label="More actions" size="md" />
                    </Menu.Target>
                    <Menu.Dropdown>
                      {inMenu.map((action) => {
                        const reason = disabledText(action);
                        const Icon = action.icon;
                        return (
                          <Menu.Item
                            key={action.id}
                            color={action.destructive ? "red" : undefined}
                            leftSection={Icon ? <Icon size={ICON_SIZE.inline} /> : undefined}
                            rightSection={
                              hasCost(action.cost) ? <CostIcon cost={action.cost} size={12} /> : undefined
                            }
                            disabled={reason !== null}
                            title={reason ?? skipText(action, count) ?? undefined}
                            onClick={action.onRun}
                          >
                            {action.label}
                          </Menu.Item>
                        );
                      })}
                    </Menu.Dropdown>
                  </Menu>
                )}
                <span className={classes.barDivider} aria-hidden />
                <Tooltip label={<ShortcutHint shortcut="esc" label="Clear the selection" />}>
                  <Button size="compact-sm" variant="subtle" color="gray" onClick={clear}>
                    Clear
                  </Button>
                </Tooltip>
              </div>
            </div>
          )}
        </Transition>
      </Portal>
    </>
  );
}
