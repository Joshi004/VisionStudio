import type { ReactNode } from "react";
import { Alert, Button, Group, Text } from "@mantine/core";

import { describeError } from "../../api/errors";

type LoadErrorProps = {
  /** What could not be loaded: "Could not load the project". */
  title: string;
  /** The error the query ended with. Its readable message is shown. */
  error: unknown;
  /** Asks again for what failed, usually the query's `refetch`. */
  onRetry: () => unknown;
  /** True while the query is asked again, so the button spins. */
  retrying?: boolean;
  /** One more sentence after the message, when there is another way on. */
  extra?: ReactNode;
};

/**
 * A query that could not be loaded: the message and a Retry button that asks for that query
 * again. UX-005 replaces it with the kit's `ErrorState`.
 */
export function LoadError({ title, error, onRetry, retrying = false, extra }: LoadErrorProps) {
  return (
    <Alert color="red" title={title}>
      <Group justify="space-between" align="center" wrap="nowrap" gap="md">
        <Text size="sm">
          {describeError(error)}
          {extra && <> {extra}</>}
        </Text>
        <Button
          size="xs"
          variant="default"
          loading={retrying}
          onClick={() => void onRetry()}
          style={{ flexShrink: 0 }}
        >
          Retry
        </Button>
      </Group>
    </Alert>
  );
}
