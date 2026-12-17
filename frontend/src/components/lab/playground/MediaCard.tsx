import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { ActionIcon, Group, Menu, Text } from "@mantine/core";

import { formatSeconds } from "../../../format";
import { ICON_SIZE, Icons, type AppIcon } from "../../../ui/icons";
import { AudioPlayer } from "../../../ui/media";
import { SelectionCheckbox, selectableRowProps, type SelectionOf } from "../../../ui/selection";
import { VerdictBadge } from "./VerdictControl";
import type { Verdict } from "./verdicts";
import classes from "./playground.module.css";

/** One quick action in a card's ⋯ menu. */
export type CardAction = {
  label: string;
  icon?: AppIcon;
  onClick: () => void;
  /** Red: it destroys something. */
  destructive?: boolean;
  disabled?: boolean;
};

export type MediaCardProps = {
  itemKey: number;
  selection: SelectionOf<number>;
  /** The gallery's keyboard is on this card (J/K). */
  focused?: boolean;
  /** This card's run is open in the drawer. */
  open?: boolean;
  /** Opens the run (the drawer). A plain click or Enter on the card. */
  onOpen: () => void;
  /** What the checkbox reads out: "run 12". */
  label: string;
  /** The picture, poster, player or text at the top: one of the `*Preview` parts. */
  preview: ReactNode;
  /** One line: the model and the run number. */
  title: ReactNode;
  /** Two lines at most: the prompt or the text. */
  subtitle?: ReactNode;
  /** The run's status (`RunStatus`), for a run that is not simply done. */
  status?: ReactNode;
  verdict?: Verdict | null;
  /** Faint, at the end: when it was made. */
  meta?: ReactNode;
  actions?: CardAction[];
};

/**
 * The one media card of a playground's gallery (§4.16): the preview, the title, the prompt in
 * two lines, the status with its place in line, the verdict and a ⋯ menu of quick actions.
 * Every card of a gallery has the same shape. A click opens the run; ⌘-click and Shift-click
 * select (§4.10); the checkbox shows on hover.
 */
export function MediaCard({
  itemKey,
  selection,
  focused,
  open = false,
  onOpen,
  label,
  preview,
  title,
  subtitle,
  status,
  verdict,
  meta,
  actions = [],
}: MediaCardProps) {
  const row = selectableRowProps(selection, itemKey, {
    variant: "card",
    focused,
    className: open ? `${classes.card} ${classes.cardOpen}` : classes.card,
  });

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      onOpen();
    }
  }

  return (
    <div
      {...row}
      role="button"
      tabIndex={0}
      aria-label={`Open ${label}`}
      onClick={onOpen}
      onKeyDown={onKeyDown}
    >
      <SelectionCheckbox selection={selection} itemKey={itemKey} label={label} overlay />
      {preview}
      <div className={classes.cardBody}>
        <Group gap={6} wrap="nowrap" justify="space-between" miw={0}>
          <div className={classes.cardTitle}>{title}</div>
          {actions.length > 0 && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label={`More for ${label}`}
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <Icons.moreActions size={ICON_SIZE.button} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown onClick={(event) => event.stopPropagation()}>
                {actions.map((action) => (
                  <Menu.Item
                    key={action.label}
                    color={action.destructive ? "red" : undefined}
                    disabled={action.disabled}
                    leftSection={action.icon ? <action.icon size={ICON_SIZE.button} /> : undefined}
                    onClick={action.onClick}
                  >
                    {action.label}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
        {subtitle !== undefined && subtitle !== null && subtitle !== "" && (
          <Text className={classes.cardSubtitle} lineClamp={2}>
            {subtitle}
          </Text>
        )}
        {(status || verdict || meta) && (
          <Group gap={6} wrap="nowrap" justify="space-between" miw={0}>
            <Group gap={6} wrap="nowrap" miw={0}>
              {status}
              <VerdictBadge verdict={verdict} />
            </Group>
            {meta && <span className={classes.cardMeta}>{meta}</span>}
          </Group>
        )}
      </div>
    </div>
  );
}

function ratioStyle(ratio: number | undefined): CSSProperties | undefined {
  return ratio === undefined ? undefined : ({ "--preview-ratio": String(ratio) } as CSSProperties);
}

/** A picture on the stage, whole (`contain`). */
export function ImagePreview({ src, alt, ratio = 1 }: { src: string; alt: string; ratio?: number }) {
  return (
    <div className={classes.preview} style={ratioStyle(ratio)}>
      <img className={classes.previewImage} src={src} alt={alt} loading="lazy" draggable={false} />
    </div>
  );
}

/**
 * A video's poster on the stage with a play mark and its length: the card opens the player in
 * the drawer, so a gallery never loads dozens of videos.
 */
export function VideoPreview({
  poster,
  alt,
  ratio = 16 / 9,
  durationS,
}: {
  poster: string | null;
  alt: string;
  ratio?: number;
  durationS?: number | null;
}) {
  return (
    <div className={classes.preview} style={ratioStyle(ratio)}>
      {poster !== null && <img className={classes.previewImage} src={poster} alt={alt} loading="lazy" draggable={false} />}
      <span className={classes.playMark} aria-hidden>
        <Icons.play size={ICON_SIZE.nav} />
      </span>
      {durationS != null && <span className={classes.previewCorner}>{formatSeconds(durationS)}</span>}
    </div>
  );
}

/** A sound: the compact player, which plays in the card without opening it. */
export function AudioPreview({ src, label, durationS }: { src: string; label: string; durationS?: number | null }) {
  return (
    <div
      className={`${classes.preview} ${classes.previewAudio}`}
      // The player keeps its own clicks and keys: they never open the card.
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <AudioPlayer src={src} label={label} duration={durationS} variant="compact" preload="none" />
    </div>
  );
}

/** No result to show yet (waiting, running) or none at all (failed): a short line on the stage. */
export function PendingPreview({ children, ratio = 16 / 9, audio = false }: { children: ReactNode; ratio?: number; audio?: boolean }) {
  return (
    <div className={audio ? `${classes.preview} ${classes.previewAudio}` : classes.preview} style={audio ? undefined : ratioStyle(ratio)}>
      <span className={classes.previewText}>{children}</span>
    </div>
  );
}
