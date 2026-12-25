import { ActionIcon, Button, Group, Kbd, Menu, Tooltip } from "@mantine/core";

import { CostIcon } from "../CostLine";
import { costText, hasCost } from "../cost";
import { ICON_SIZE, Icons } from "../icons";
import { shortcutKeys, shortcutText } from "../shortcuts";
import classes from "./review.module.css";
import type { ReviewDecision } from "./types";

export type DecisionBarProps<Item> = {
  item: Item;
  decisions: ReviewDecision<Item>[];
  onDecide: (decisionId: string) => void;
  /** A decision on this item is running: every button waits. */
  pending: boolean;
  /** Previous and next at the bar's end (the workspace puts them in its header instead). */
  onPrevious?: () => void;
  onNext?: () => void;
  hasPrevious?: boolean;
  hasNext?: boolean;
};

/** A shortcut's keys as small caps on a button. */
function Keys({ shortcut }: { shortcut: string }) {
  return (
    <span className={classes.keys} aria-hidden>
      {shortcutKeys(shortcut)[0].map((key) => (
        <Kbd key={key} size="xs">
          {key === "Return" || key === "Enter" ? "↵" : key}
        </Kbd>
      ))}
    </span>
  );
}

function tooltipOf<Item>(decision: ReviewDecision<Item>, item: Item, reason: string | null): string | null {
  if (reason) return reason;
  const cost = decision.cost?.(item);
  const parts = [decision.shortcut ? shortcutText(decision.shortcut) : null, hasCost(cost) ? costText(cost) : null].filter(
    (part): part is string => part !== null,
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * The focused item's decisions (§4.14): the main one filled (Enter), the others with their keys,
 * paid ones with the coin and their cost on hover, the rare ones behind ⋯, and previous and next
 * (K, J) at the right. A decision that cannot be made now is disabled, its tooltip says why.
 */
export function DecisionBar<Item>({
  item,
  decisions,
  onDecide,
  pending,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
}: DecisionBarProps<Item>) {
  const shown = decisions.filter((decision) => !decision.numbered && !decision.offBar && !decision.hidden?.(item));
  const onBar = shown.filter((decision) => !decision.inMenu);
  const inMenu = shown.filter((decision) => decision.inMenu);

  return (
    <div className={classes.decisionBar} role="toolbar" aria-label="Decisions">
      <Group gap="xs" wrap="wrap" className={classes.decisionButtons}>
        {onBar.map((decision) => {
          const reason = decision.unavailable?.(item) ?? null;
          const cost = decision.cost?.(item);
          const Icon = decision.icon;
          const tip = tooltipOf(decision, item, reason);
          const button = (
            <Button
              key={decision.id}
              size="sm"
              variant={decision.main ? "filled" : "default"}
              leftSection={<Icon size={ICON_SIZE.button} />}
              rightSection={
                <span className={classes.buttonTail}>
                  {hasCost(cost) && <CostIcon cost={cost} size={ICON_SIZE.inline} />}
                  {decision.shortcut && <Keys shortcut={decision.shortcut} />}
                </span>
              }
              disabled={reason !== null || pending}
              onClick={() => onDecide(decision.id)}
              data-decision={decision.id}
            >
              {decision.labelFor?.(item) ?? decision.label}
            </Button>
          );
          return tip ? (
            <Tooltip key={decision.id} label={tip} multiline maw={320} withArrow openDelay={250}>
              <span className={classes.tipWrap}>{button}</span>
            </Tooltip>
          ) : (
            button
          );
        })}
        {inMenu.length > 0 && (
          <Menu position="top-start" withinPortal>
            <Menu.Target>
              <ActionIcon variant="default" size="lg" aria-label="More decisions">
                <Icons.moreActions size={ICON_SIZE.button} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              {inMenu.map((decision) => {
                const reason = decision.unavailable?.(item) ?? null;
                const cost = decision.cost?.(item);
                const Icon = decision.icon;
                return (
                  <Menu.Item
                    key={decision.id}
                    leftSection={<Icon size={ICON_SIZE.inline} />}
                    rightSection={hasCost(cost) ? <CostIcon cost={cost} /> : undefined}
                    disabled={reason !== null || pending}
                    title={reason ?? (hasCost(cost) ? costText(cost) : undefined)}
                    onClick={() => onDecide(decision.id)}
                  >
                    {decision.labelFor?.(item) ?? decision.label}
                  </Menu.Item>
                );
              })}
            </Menu.Dropdown>
          </Menu>
        )}
      </Group>
      {onPrevious && onNext && (
        <Group gap={4} wrap="nowrap" className={classes.decisionNav}>
          <Tooltip label="Previous · K" withArrow openDelay={250}>
            <ActionIcon variant="default" size="lg" onClick={onPrevious} disabled={!hasPrevious} aria-label="Previous item">
              <Icons.previous size={ICON_SIZE.button} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Next · J" withArrow openDelay={250}>
            <ActionIcon variant="default" size="lg" onClick={onNext} disabled={!hasNext} aria-label="Next item">
              <Icons.next size={ICON_SIZE.button} />
            </ActionIcon>
          </Tooltip>
        </Group>
      )}
    </div>
  );
}
