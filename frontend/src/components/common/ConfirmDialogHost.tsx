import { useSyncExternalStore } from "react";
import { Button, Group, Modal, Stack, Text } from "@mantine/core";

import { answerConfirm, confirmSnapshot, subscribeConfirm } from "./confirm";

// Above the floating recording windows (z-index 300), which can ask a question themselves.
const Z_INDEX = 1000;

/** Draws the question `askConfirm` asks. Mounted once, at the root of the app. */
export function ConfirmDialogHost() {
  const current = useSyncExternalStore(subscribeConfirm, confirmSnapshot);
  if (current === null) {
    return null;
  }
  const { options, open } = current;
  return (
    <Modal
      opened={open}
      onClose={() => answerConfirm(false)}
      title={options.title}
      centered
      zIndex={Z_INDEX}
    >
      <Stack gap="md">
        {options.body !== undefined &&
          (typeof options.body === "string" ? <Text size="sm">{options.body}</Text> : options.body)}
        <Group justify="flex-end">
          {/* Enter never destroys anything by accident: a red question starts on the safe button. */}
          <Button
            variant="default"
            onClick={() => answerConfirm(false)}
            data-autofocus={options.destructive ? true : undefined}
          >
            {options.cancelLabel ?? "Cancel"}
          </Button>
          <Button
            color={options.destructive ? "red" : undefined}
            onClick={() => answerConfirm(true)}
            data-autofocus={options.destructive ? undefined : true}
          >
            {options.confirmLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
