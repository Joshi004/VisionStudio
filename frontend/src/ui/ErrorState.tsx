import type { ReactNode } from "react";
import { Button, Text } from "@mantine/core";

import { describeError } from "../api/errors";
import { ICON_SIZE, Icons } from "./icons";
import classes from "./kit.module.css";

export type ErrorStateProps = {
  /** What could not be loaded: "Could not load the project". */
  title: string;
  /** The error the query ended with; its readable message is shown. */
  error?: unknown;
  /** A message to show instead of the error's. */
  message?: ReactNode;
  /** Asks again for what failed, usually the query's `refetch`. Without it there is no Retry. */
  onRetry?: () => unknown;
  /** True while the query is asked again, so Retry spins. */
  retrying?: boolean;
  /** One more sentence after the message, when there is another way on. */
  extra?: ReactNode;
  /** `sm`: one row inside a card or a list. `md`: where a page's or a step's content would be. */
  size?: "sm" | "md";
};

/**
 * Something could not be loaded (§4.12): where its content would be, the message and **Retry**.
 * Never a text that tells the owner to press Refresh.
 */
export function ErrorState({
  title,
  error,
  message,
  onRetry,
  retrying = false,
  extra,
  size = "md",
}: ErrorStateProps) {
  const text = message ?? (error === undefined ? undefined : describeError(error));
  const retry = onRetry && (
    <Button
      size={size === "sm" ? "compact-sm" : "sm"}
      variant="default"
      loading={retrying}
      leftSection={<Icons.retry size={ICON_SIZE.button} />}
      onClick={() => void onRetry()}
      style={{ flexShrink: 0 }}
    >
      Retry
    </Button>
  );
  return (
    <div className={classes.errorState} data-size={size} role="alert">
      <div className={classes.errorIcon} aria-hidden>
        <Icons.failed size={size === "sm" ? 16 : 20} />
      </div>
      <div className={classes.errorText}>
        <Text size={size === "sm" ? "sm" : "md"} fw={500}>
          {title}
        </Text>
        {(text !== undefined || extra) && (
          <Text size="sm" className={classes.errorMessage}>
            {text}
            {extra && <> {extra}</>}
          </Text>
        )}
        {size === "md" && retry && <div style={{ marginTop: 12 }}>{retry}</div>}
      </div>
      {size === "sm" && retry}
    </div>
  );
}
