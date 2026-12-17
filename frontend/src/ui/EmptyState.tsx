import type { ReactNode } from "react";
import { Text } from "@mantine/core";

import { Icons } from "./icons";
import type { AppIcon } from "./icons";
import classes from "./kit.module.css";

export type EmptyStateProps = {
  /** The one sentence: what is not here ("No graphics yet."). */
  title: ReactNode;
  /** What to do about it, or why, in a line or two. */
  description?: ReactNode;
  /** The way out: usually one button ("Generate the graphics", "Clear the filter"). */
  action?: ReactNode;
  icon?: AppIcon;
  /** `sm` inside a list or a card, `md` where a page's content would be. */
  size?: "sm" | "md";
  /** A dashed frame on the canvas, so the empty area reads as a place for content. */
  framed?: boolean;
};

/**
 * What a list, a step or a page shows when there is nothing in it: an icon, a sentence and an
 * action. Never a bare "No data".
 */
export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Icons.empty,
  size = "md",
  framed = true,
}: EmptyStateProps) {
  return (
    <div className={classes.empty} data-size={size} data-framed={framed || undefined}>
      <div className={classes.emptyIcon} aria-hidden>
        <Icon size={size === "sm" ? 16 : 20} />
      </div>
      <Text size={size === "sm" ? "sm" : "md"} fw={500}>
        {title}
      </Text>
      {description && (
        <Text size="sm" c="dimmed" className={classes.emptyDescription}>
          {description}
        </Text>
      )}
      {action && <div style={{ marginTop: size === "sm" ? 4 : 8 }}>{action}</div>}
    </div>
  );
}
