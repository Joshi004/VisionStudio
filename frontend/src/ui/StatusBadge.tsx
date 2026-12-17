import type { CSSProperties, ReactNode } from "react";
import { Badge, Box, Text, Tooltip } from "@mantine/core";
import type { BadgeProps, MantineSize } from "@mantine/core";

import { ICON_SIZE } from "./icons";
import classes from "./kit.module.css";
import { STATUS } from "./status";
import type { StatusKey } from "./status";

const BADGE_ICON_SIZE: Partial<Record<MantineSize, number>> = { xs: 10, sm: ICON_SIZE.badge, md: ICON_SIZE.badge, lg: 14 };

/** The tooltip of a status: its words, then the detail when there is one. */
function tip(label: string, detail: ReactNode): ReactNode {
  if (detail === undefined || detail === null || detail === "") {
    return label;
  }
  return (
    <>
      <Text span size="xs" fw={600}>
        {label}
      </Text>
      <Text span size="xs" display="block">
        {detail}
      </Text>
    </>
  );
}

export type StatusBadgeProps = Omit<BadgeProps, "color" | "variant" | "children" | "leftSection"> & {
  status: StatusKey;
  /**
   * More exact words for the same meaning in one place ("Partly found", "Continuity checked").
   * Never a synonym of another key's word: the key decides the colour and the icon.
   */
  label?: string;
  /** What exactly, on hover: "Making the sound", "Uploaded 12 Dec", why it failed. */
  detail?: ReactNode;
  /** Leave the icon out where a row of badges would repeat it. */
  withIcon?: boolean;
};

/**
 * A status in its full form (§4.11): the key's colour, icon and word. Every status in the app is
 * shown with this, `StatusDot` or `StatusIcon`.
 */
export function StatusBadge({
  status,
  label,
  detail,
  withIcon = true,
  size = "sm",
  className,
  ...rest
}: StatusBadgeProps) {
  const spec = STATUS[status];
  const text = label ?? spec.label;
  const Icon = spec.icon;
  const badge = (
    <Badge
      {...rest}
      size={size}
      color={spec.color}
      variant={spec.tone === "outline" ? "outline" : "light"}
      className={[spec.tone === "faint" ? classes.statusFaint : undefined, className]
        .filter(Boolean)
        .join(" ") || undefined}
      leftSection={
        withIcon ? (
          <Icon
            size={BADGE_ICON_SIZE[size as MantineSize] ?? ICON_SIZE.badge}
            className={spec.animated ? "app-spin" : undefined}
            aria-hidden
          />
        ) : undefined
      }
      data-status={status}
    >
      {text}
    </Badge>
  );
  if (detail === undefined || detail === null || detail === "") {
    return badge;
  }
  return (
    <Tooltip label={tip(text, detail)} multiline maw={320} withArrow>
      {badge}
    </Tooltip>
  );
}

export type StatusDotProps = {
  status: StatusKey;
  /** As on `StatusBadge`: more exact words, read on hover and by screen readers. */
  label?: string;
  detail?: ReactNode;
  /** The dot's size in pixels. */
  size?: number;
  style?: CSSProperties;
};

/** A status as a coloured dot for dense lists; its words are in the tooltip and the `aria-label`. */
export function StatusDot({ status, label, detail, size = 8, style }: StatusDotProps) {
  const spec = STATUS[status];
  const text = label ?? spec.label;
  return (
    <Tooltip label={tip(text, detail)} multiline maw={320} withArrow>
      <Box
        component="span"
        role="img"
        aria-label={text}
        className={classes.statusDot}
        data-tone={spec.tone}
        data-animated={spec.animated || undefined}
        style={{
          width: size,
          height: size,
          "--status-color": `var(--mantine-color-${spec.color}-filled)`,
          ...style,
        } as CSSProperties}
      />
    </Tooltip>
  );
}

export type StatusIconProps = {
  status: StatusKey;
  label?: string;
  detail?: ReactNode;
  /** The icon's size in pixels. */
  size?: number;
};

/** A status as its icon in its colour, with the words in the tooltip and the `aria-label`. */
export function StatusIcon({ status, label, detail, size = ICON_SIZE.inline }: StatusIconProps) {
  const spec = STATUS[status];
  const text = label ?? spec.label;
  const Icon = spec.icon;
  return (
    <Tooltip label={tip(text, detail)} multiline maw={320} withArrow>
      <Text
        component="span"
        c={spec.color}
        role="img"
        aria-label={text}
        className={classes.statusIcon}
        data-tone={spec.tone}
      >
        <Icon size={size} className={spec.animated ? "app-spin" : undefined} aria-hidden />
      </Text>
    </Tooltip>
  );
}
