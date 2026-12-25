import { useState } from "react";
import { ActionIcon, Popover, Stack, Text, Tooltip } from "@mantine/core";
import type { FloatingPosition } from "@mantine/core";

import { Icons } from "./icons";
import classes from "./kit.module.css";
import { MarkdownText } from "./MarkdownText";

export type InfoHintProps = {
  /** The help text, in Markdown. */
  children: string;
  /** A heading in the popover, such as "About this step". */
  title?: string;
  /** What a screen reader hears for the info mark; also its tooltip. */
  label?: string;
  /** The popover's width in pixels (320 by default). */
  width?: number;
  position?: FloatingPosition;
  /** `xs` (14 px icon) next to small text and labels, `sm` (16 px) next to titles. */
  size?: "xs" | "sm";
  /** Open from the start (the gallery uses it). */
  defaultOpened?: boolean;
};

/**
 * The info mark (i) with a Markdown popover (D-7): the help that does not fit in one line of
 * description. It opens on click or Enter and closes with Escape or a click outside. Put it
 * right after the label or title it explains.
 */
export function InfoHint({
  children,
  title,
  label = "More about this",
  width = 320,
  position = "bottom-start",
  size = "xs",
  defaultOpened = false,
}: InfoHintProps) {
  const [opened, setOpened] = useState(defaultOpened);
  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      width={width}
      position={position}
      withArrow
      shadow="md"
      trapFocus={false}
      returnFocus
    >
      <Popover.Target>
        <Tooltip label={label} disabled={opened}>
          <ActionIcon
            variant="transparent"
            size={size === "xs" ? 18 : 22}
            aria-label={label}
            aria-expanded={opened}
            data-expanded={opened || undefined}
            className={classes.infoHint}
            onClick={() => setOpened((now) => !now)}
          >
            <Icons.info size={size === "xs" ? 14 : 16} />
          </ActionIcon>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap={6}>
          {title && (
            <Text size="sm" fw={600}>
              {title}
            </Text>
          )}
          <MarkdownText variant="compact">{children}</MarkdownText>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
