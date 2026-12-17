import { useState, type ReactNode } from "react";
import { Loader, Menu, Tooltip, UnstyledButton } from "@mantine/core";

import { formatSeconds } from "../../../format";
import { Highlighted } from "../../common/SpokenSearch";
import { IconAction } from "../../../ui/IconAction";
import { ICON_SIZE, Icons, type AppIcon } from "../../../ui/icons";
import { CostIcon } from "../../../ui/CostLine";
import { SelectionCheckbox, selectableRowProps, type SelectionOf } from "../../../ui/selection";
import { StatusIcon } from "../../../ui/StatusBadge";
import { shotFlags, type Flag } from "./shotFlags";
import { TakePlayer } from "./TakePlayer";
import type { ShotItem } from "./shotItems";
import {
  canSelect,
  clipState,
  failedACheck,
  isWorking,
  notMadeYet,
  shotLabel,
  shotWords,
  shownTake,
  takesInOrder,
} from "./takeRules";
import classes from "./takes.module.css";
import { ONE_CLIP, USE_ANYWAY_HINT, USE_TAKE_HINT, type ShotTakesActions } from "./useShotTakesActions";

/** A shot's flags as icons, each with its words in a tooltip and its label for screen readers. */
export function FlagIcons({ flags }: { flags: Flag[] }) {
  return (
    <>
      {flags.map((flag) => (
        <Tooltip key={flag.key} label={flag.label} withArrow openDelay={200}>
          <span className={classes.flag} data-tone={flag.tone} aria-label={flag.label} role="img">
            <flag.icon size={ICON_SIZE.inline} />
          </span>
        </Tooltip>
      ))}
    </>
  );
}

type ShotCardProps = {
  item: ShotItem;
  actions: ShotTakesActions;
  selection: SelectionOf<string>;
  /** The search's words, marked in the line. */
  words: string[];
  /**
   * Opens the shot where it is worked on (the clips review today; UX-020's inspector later).
   * Left out for a shot with nothing to watch yet.
   */
  onOpen?: (item: ShotItem) => void;
  openHint: string;
  /** The shot the address points at. */
  highlighted?: boolean;
  /** Extra menu items (the list view's and UX-020's). */
  menuExtra?: ReactNode;
  /** The icon of the open item in the menu: the review's by default. */
  openIcon?: AppIcon;
};

/**
 * One shot in the storyboard (UX-019): its poster (which plays the take where it is), its number,
 * its words, its status, how many takes it has and its flags. With more than one take, a small
 * switch shows another take on the tile without using it, and **Use this take** puts it in the
 * video.
 */
export function ShotCard({
  item,
  actions,
  selection,
  words,
  onOpen,
  openHint,
  highlighted = false,
  menuExtra,
  openIcon: OpenIcon = Icons.openReview,
}: ShotCardProps) {
  const entry = item.entry;
  const takes = takesInOrder(entry);
  const [shownId, setShownId] = useState<number | null>(null);
  const shown = takes.find((take) => take.id === shownId) ?? shownTake(entry);
  const name = shotLabel(entry.shot.id);
  const pending = actions.pendingOf(item.key);
  const error = actions.errorOf(item.key);
  const state = clipState(entry);
  const spoken = shotWords(entry);
  const flags = shotFlags(item);
  const made = entry.takes.length > 0;

  return (
    <div
      id={`shot-${item.key}`}
      {...selectableRowProps(selection, item.key, { variant: "card", className: classes.card })}
      data-highlighted={highlighted || undefined}
      data-error={error ? true : undefined}
    >
      <SelectionCheckbox selection={selection} itemKey={item.key} label={`${name} of scene ${item.scene.index}`} overlay size="xs" />
      <div className={classes.cardMedia}>
        {shown ? (
          <TakePlayer take={shown} label={`${name}, take ${shown.take_number}`} />
        ) : (
          <div className={classes.posterEmpty} style={{ aspectRatio: "16 / 9" }}>
            {isWorking(entry) ? "Being made" : notMadeYet(entry) ? "Not made yet" : "No clip"}
          </div>
        )}
      </div>
      <div className={classes.cardBody}>
        <div className={classes.cardHead}>
          {pending !== null ? (
            <Tooltip label={pending} withArrow>
              <Loader size={14} aria-label={pending} />
            </Tooltip>
          ) : (
            <StatusIcon
              status={
                state === "decided"
                  ? "in_use"
                  : state === "working"
                    ? "running"
                    : state === "failed"
                      ? "failed"
                      : state === "changed"
                        ? "out_of_date"
                        : made
                          ? "needs_you"
                          : "not_started"
              }
              detail={entry.blocked_reason ?? undefined}
            />
          )}
          {onOpen ? (
            <UnstyledButton className={classes.cardName} onClick={() => onOpen(item)} title={openHint}>
              {name}
            </UnstyledButton>
          ) : (
            <span className={classes.cardName}>{name}</span>
          )}
          <span className={classes.cardMeta}>
            {formatSeconds(entry.shot.duration_seconds)}{made ? ` · ${takes.length} ${takes.length === 1 ? "take" : "takes"}` : ""}
          </span>
          <span className={classes.cardFlags}>
            <FlagIcons flags={flags} />
          </span>
          <Menu position="bottom-end" withinPortal shadow="md">
            <Menu.Target>
              <IconAction icon={Icons.moreActions} label={`More for ${name.toLowerCase()}`} size="sm" />
            </Menu.Target>
            <Menu.Dropdown>
              {onOpen && (
                <Menu.Item leftSection={<OpenIcon size={ICON_SIZE.inline} />} onClick={() => onOpen(item)}>
                  {openHint}
                </Menu.Item>
              )}
              <Menu.Item
                leftSection={<Icons.regenerate size={ICON_SIZE.inline} />}
                rightSection={<CostIcon cost={ONE_CLIP} size={12} />}
                disabled={pending !== null}
                onClick={() => void actions.generate(item)}
              >
                {made ? "Regenerate (new seed)…" : "Generate…"}
              </Menu.Item>
              {menuExtra}
            </Menu.Dropdown>
          </Menu>
        </div>
        <button type="button" className={classes.cardWords} onClick={() => onOpen?.(item)} title={onOpen ? openHint : undefined} disabled={!onOpen}>
          {spoken !== "" ? (
            <Highlighted text={spoken} words={words} />
          ) : (
            <span className={classes.cardDescription}>
              <Highlighted text={entry.shot.description} words={words} />
            </span>
          )}
        </button>
        {takes.length > 1 && shown && (
          <div className={classes.cardTakes} role="group" aria-label={`Takes of ${name.toLowerCase()}`}>
            {takes.map((take) => (
              <Tooltip
                key={take.id}
                label={`Show take ${take.take_number}${take.selected ? " (in use)" : take.url === null ? " (no clip)" : ""}`}
                withArrow
                openDelay={300}
              >
                <button
                  type="button"
                  className={classes.takeChip}
                  data-active={take.id === shown.id || undefined}
                  data-in-use={take.selected || undefined}
                  onClick={() => setShownId(take.id)}
                  aria-pressed={take.id === shown.id}
                >
                  {take.take_number}
                  {take.selected && <Icons.inUse size={10} aria-label="in use" />}
                </button>
              </Tooltip>
            ))}
            {canSelect(shown) && (
              <Tooltip label={failedACheck(shown) ? USE_ANYWAY_HINT : USE_TAKE_HINT} multiline maw={280} withArrow>
                <button
                  type="button"
                  className={classes.useTake}
                  disabled={pending !== null}
                  onClick={() => void actions.chooseTake(item, shown)}
                >
                  {failedACheck(shown) ? "Use anyway" : "Use this take"}
                </button>
              </Tooltip>
            )}
          </div>
        )}
        {error && (
          <span className={classes.cardError} role="alert">
            <Icons.failed size={ICON_SIZE.badge} aria-hidden /> {error}
          </span>
        )}
      </div>
    </div>
  );
}
