import { Alert, Progress, Stack, Text } from "@mantine/core";

import { isActiveTask, type TaskOut } from "../api/tasks";
import { formatDate } from "../format";

/** A background task: its progress while it runs, then how it ended. `what` names it. */
export function TaskState({ task, what }: { task: TaskOut; what: string }) {
  if (isActiveTask(task)) {
    const { done, total, step } = task.progress ?? { step: task.message ?? "Starting" };
    return (
      <Stack gap={4}>
        <Text size="sm">
          {step}
          {total ? ` (${done ?? 0} of ${total})` : "…"}
        </Text>
        <Progress value={total ? ((done ?? 0) / total) * 100 : 100} animated={!total} />
      </Stack>
    );
  }
  if (task.status === "failed" || task.status === "interrupted") {
    return (
      <Alert color="red" title={`The last ${what} did not finish`}>
        {task.error}
      </Alert>
    );
  }
  return (
    <Text size="sm" c="dimmed">
      Last {what}, {formatDate(task.finished_at ?? task.created_at)}: {task.message}
    </Text>
  );
}
