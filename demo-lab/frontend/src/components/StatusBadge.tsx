import { Badge, Tooltip } from "@mantine/core";

import { statusInfo } from "../status";

export function StatusBadge({ status }: { status: string }) {
  const info = statusInfo(status);
  return (
    <Tooltip label={info.meaning} withArrow disabled={!info.meaning}>
      <Badge color={info.color} variant="light" size="sm">
        {info.label}
      </Badge>
    </Tooltip>
  );
}

export function SuiteStatusBadge({ status }: { status: string }) {
  return (
    <Badge color={status === "frozen" ? "blue" : "yellow"} variant="light">
      {status === "frozen" ? "Frozen" : "Draft"}
    </Badge>
  );
}
