import type { ReactNode } from "react";
import { Alert, Stack, Text } from "@mantine/core";

import { Disclosure } from "../Disclosure";
import { Icons } from "../icons";

export type OutOfDateNoticeProps = {
  /** What happened, in one sentence. "Something it was made from has changed." by default. */
  message?: ReactNode;
  /** What to do about it, in a few words: "Regenerate it to write a new one." */
  hint?: ReactNode;
  /** The backend's reasons: what changed. They fold under "What changed (n)". */
  reasons?: readonly string[];
  /** `step` for the step's own result, `item` inside a card or a row (smaller, no frame title). */
  size?: "step" | "item";
};

/**
 * The one "out of date" notice (§4.9, UX-015): a yellow line that says the thing shown was made
 * from inputs that changed since, what to do, and the reasons folded away. It replaces the copies
 * each panel had.
 */
export function OutOfDateNotice({
  message = "Something it was made from has changed.",
  hint,
  reasons = [],
  size = "step",
}: OutOfDateNoticeProps) {
  const item = size === "item";
  return (
    <Alert
      color="yellow"
      variant="light"
      icon={<Icons.outOfDate size={item ? 14 : 16} />}
      py={item ? 6 : 8}
      styles={item ? { icon: { marginTop: 2, marginRight: 8, width: 14, height: 14 } } : undefined}
    >
      <Stack gap={2}>
        <Text size="sm">
          <Text span fw={600} size="sm">
            Out of date.
          </Text>{" "}
          {message}
          {hint && <> {hint}</>}
        </Text>
        {reasons.length > 0 && (
          <Disclosure label="What changed" count={reasons.length}>
            <Stack gap={2}>
              {reasons.map((reason, index) => (
                <Text key={`${index}:${reason}`} size="sm">
                  {reason}
                </Text>
              ))}
            </Stack>
          </Disclosure>
        )}
      </Stack>
    </Alert>
  );
}
