import type { ReactNode } from "react";
import { Tooltip, UnstyledButton } from "@mantine/core";

import { Icons, ICON_SIZE, type AppIcon } from "./icons";
import classes from "./entityChip.module.css";

export type EntityChipProps = {
  /** The name shown: never the item's id when a name is known. */
  name: ReactNode;
  /** A small picture before the name; the icon stands in when there is none. */
  picture?: string | null;
  /** A character's picture is round (a face), a place's a small landscape. */
  shape?: "portrait" | "landscape";
  /** Shown when there is no picture. */
  icon?: AppIcon;
  /** The tooltip: what it is ("Character · in the story as naresh_joshi"). */
  detail?: string;
  /** Opens the item (its card in the inspector). Without it the chip only names it. */
  onClick?: () => void;
  /** The name could not be found: the chip shows what it has, muted and dashed. */
  missing?: boolean;
};

/**
 * A character, place or other item named in a sentence (UX-026): a small picture and the name,
 * in a pill that fits a line of text. It replaces the raw ids the scene views showed
 * (`naresh_joshi`, `studio_01`). With `onClick` it opens the item's card.
 */
export function EntityChip({ name, picture, shape = "portrait", icon, detail, onClick, missing = false }: EntityChipProps) {
  const Icon = icon ?? (shape === "portrait" ? Icons.characters : Icons.environments);
  const content = (
    <>
      <span className={classes.picture} data-shape={shape} aria-hidden>
        {picture ? <img src={picture} alt="" loading="lazy" /> : <Icon size={ICON_SIZE.badge} />}
      </span>
      <span className={classes.name}>{name}</span>
    </>
  );
  const chip = onClick ? (
    <UnstyledButton className={classes.chip} data-missing={missing || undefined} data-opens onClick={onClick}>
      {content}
    </UnstyledButton>
  ) : (
    <span className={classes.chip} data-missing={missing || undefined} tabIndex={detail ? 0 : undefined}>
      {content}
    </span>
  );
  return detail ? (
    <Tooltip label={detail} withArrow openDelay={300} multiline maw={300}>
      {chip}
    </Tooltip>
  ) : (
    chip
  );
}

/** Chips in a row that wraps, for a list of names ("Mira, Tom"). */
export function EntityChips({ children }: { children: ReactNode }) {
  return <span className={classes.chips}>{children}</span>;
}
