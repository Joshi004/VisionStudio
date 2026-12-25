import type { ReactNode } from "react";
import { CopyButton, Stack, Text } from "@mantine/core";

import { IconAction } from "./IconAction";
import { Icons } from "./icons";
import classes from "./kit.module.css";

export type CopyFieldProps = {
  value: string;
  /** A label above the field ("Folder (on your Mac)"). */
  label?: ReactNode;
  /** Paths and ids in the monospace font (the default); prompts in the body font. */
  mono?: boolean;
  /** For a long prompt: the field scrolls past this height (pixels) instead of growing. */
  maxHeight?: number;
  /** Shown faint when `value` is empty; the copy button is then disabled. */
  emptyText?: string;
  /** What is copied, for the button's label: "Copy the path". */
  copyLabel?: string;
};

/**
 * A path, an id or a prompt to copy: the text wraps (it is never clipped or cut with "…") and
 * the copy icon keeps its place at the right. The icon turns to a check for a moment once copied.
 */
export function CopyField({
  value,
  label,
  mono = true,
  maxHeight,
  emptyText = "Nothing to copy yet",
  copyLabel = "Copy",
}: CopyFieldProps) {
  const empty = value === "";
  return (
    <Stack gap={4}>
      {label && (
        <Text size="xs" fw={500} c="dimmed">
          {label}
        </Text>
      )}
      <div className={classes.copyField}>
        <div
          className={classes.copyText}
          data-mono={mono || undefined}
          data-scroll={maxHeight !== undefined || undefined}
          data-empty={empty || undefined}
          style={maxHeight !== undefined ? { maxHeight } : undefined}
        >
          {empty ? emptyText : value}
        </div>
        <CopyButton value={value} timeout={1500}>
          {({ copied, copy }) => (
            <IconAction
              className={classes.copyButton}
              icon={copied ? Icons.copied : Icons.copy}
              label={copied ? "Copied" : copyLabel}
              color={copied ? "teal" : "gray"}
              size="sm"
              disabled={empty}
              onClick={copy}
            />
          )}
        </CopyButton>
      </div>
    </Stack>
  );
}
