import { Group, Text, Tooltip } from "@mantine/core";

import { useHealth } from "../api/health";

export function BackendStatus() {
  const { data, isLoading, isRefetchError } = useHealth();

  if (isLoading) {
    return (
      <Text size="sm" c="dimmed">
        Checking backend…
      </Text>
    );
  }

  if (!data) {
    return (
      <Text size="sm" c="red">
        Backend unreachable
      </Text>
    );
  }

  // A later poll failed: show the last status, marked as possibly stale.
  const stale = isRefetchError ? (
    <Tooltip label="The server is not responding. Showing its last known status." withArrow>
      <Text component="span" size="sm" c="orange" fw={700} style={{ cursor: "help" }}>
        ⚠
      </Text>
    </Tooltip>
  ) : null;

  if (data.status === "degraded") {
    const failed: string[] = [];
    if (!data.database.ok) failed.push("database");
    if (!data.data_folder.ok) failed.push("data folder");
    if (!data.worker.running) failed.push("worker");
    return (
      <Group gap={6} wrap="nowrap">
        {stale}
        <Text size="sm" c="orange">
          Backend degraded: {failed.join(", ")}
        </Text>
      </Group>
    );
  }

  return (
    <Group gap={6} wrap="nowrap">
      {stale}
      <Text size="sm" c="green">
        Backend OK · database {data.database.revision}
      </Text>
    </Group>
  );
}
