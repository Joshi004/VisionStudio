import { Button, Group, Stack, Text } from "@mantine/core";

import type { ConfirmActionOptions } from "./confirmAction";
import { CostLine } from "./CostLine";
import { hasCost } from "./cost";

/** The inside of a `confirmAction` question: the body, the cost line and the two buttons. */
export function ConfirmBody({
  options,
  onAnswer,
}: {
  options: ConfirmActionOptions;
  onAnswer: (confirmed: boolean) => void;
}) {
  const { body, cost, confirmLabel, cancelLabel, destructive } = options;
  return (
    <Stack gap="md">
      {body !== undefined && (typeof body === "string" ? <Text size="sm">{body}</Text> : body)}
      {hasCost(cost) && <CostLine cost={cost} />}
      <Group justify="flex-end" gap="sm">
        {/* Enter never destroys anything by accident: a red question starts on the safe button. */}
        <Button variant="default" onClick={() => onAnswer(false)} data-autofocus={destructive || undefined}>
          {cancelLabel ?? "Cancel"}
        </Button>
        <Button
          color={destructive ? "red" : undefined}
          onClick={() => onAnswer(true)}
          data-autofocus={destructive ? undefined : true}
        >
          {confirmLabel}
        </Button>
      </Group>
    </Stack>
  );
}
