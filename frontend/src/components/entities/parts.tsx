import type { ReactNode } from "react";
import { Badge, Button, Tooltip, type ButtonProps } from "@mantine/core";

import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { Icons, ICON_SIZE } from "../../ui/icons";
import classes from "./entities.module.css";

type StartButtonProps = ButtonProps & {
  cost: Cost;
  onClick: () => void;
  children: ReactNode;
};

/** A row's or a card's small button that starts paid or remote-server work, with its cost mark. */
export function StartButton({ cost, onClick, children, ...rest }: StartButtonProps) {
  return (
    <Button size="compact-sm" variant="default" rightSection={<CostIcon cost={cost} size={12} />} onClick={onClick} {...rest}>
      {children}
    </Button>
  );
}

/** A small picture of a character or place next to its name; an icon when it has none. */
export function EntityAvatar({ src, alt, shape = "portrait" }: { src: string | null | undefined; alt: string; shape?: "portrait" | "landscape" }) {
  const Fallback = shape === "portrait" ? Icons.characters : Icons.environments;
  return (
    <span className={classes.avatar} data-shape={shape}>
      {src ? <img src={src} alt={alt} loading="lazy" /> : <Fallback size={ICON_SIZE.inline} aria-hidden />}
    </span>
  );
}

/** The badge of a character chosen from the library: changing it asks first. */
export function FromLibraryBadge({ what }: { what: string }) {
  return (
    <Tooltip label={`Chosen from the library: ${what} asks first, and it is never part of a bulk action`} withArrow multiline w={280}>
      <Badge variant="light" color="teal" style={{ textTransform: "none" }}>
        From the library
      </Badge>
    </Tooltip>
  );
}

