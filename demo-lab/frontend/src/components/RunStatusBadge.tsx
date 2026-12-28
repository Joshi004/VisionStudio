import { Badge } from "@mantine/core";

import { RUN_STATUSES } from "../status";

export function RunStatusBadge({ status }: { status: string }) {
  const info = RUN_STATUSES[status] ?? { label: status, color: "gray" };
  return (
    <Badge color={info.color} variant="light">
      {info.label}
    </Badge>
  );
}
