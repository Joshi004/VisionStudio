import type { ReactNode } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";

import classes from "./kit.module.css";
import { navigateFromToast } from "./toastNavigator";
import type { ToastAction } from "./toastNavigator";

/** The inside of a toast: the message and its buttons (Undo, Retry, Activity). */
export function ToastBody({ message, actions, id }: { message?: ReactNode; actions: ToastAction[]; id: string }) {
  return (
    <Stack gap={6}>
      {message !== undefined && message !== null && message !== "" && (
        <Text size="sm" className={classes.toastMessage}>
          {message}
        </Text>
      )}
      {actions.length > 0 && (
        <Group gap={4} className={classes.toastActions}>
          {actions.map((action) => (
            <Button
              key={action.label}
              size="compact-sm"
              variant="subtle"
              onClick={() => {
                notifications.hide(id);
                action.onClick?.();
                if (action.to !== undefined) {
                  navigateFromToast(action.to);
                }
              }}
            >
              {action.label}
            </Button>
          ))}
        </Group>
      )}
    </Stack>
  );
}
