import type { ReactNode } from "react";
import { Text, Tooltip } from "@mantine/core";
import type { MantineSize } from "@mantine/core";

import { formatDateTime, formatRelative } from "../format";
import classes from "./kit.module.css";
import { useNow } from "./useNow";

export type TimeAgoProps = {
  /** A time from the API (ISO 8601) or a Date. Null or undefined shows `fallback`. */
  time: string | Date | null | undefined;
  /** Before the relative time: "updated" gives "updated 3 s ago". */
  prefix?: string;
  /** Shown when there is no time. */
  fallback?: ReactNode;
  size?: MantineSize;
  /** The text colour; `dimmed` by default, `inherit` to follow the line around it. */
  c?: string;
};

/**
 * A time relative to now ("2 h ago", §4.11), with the exact time on hover. It moves on by
 * itself (every 5 s, from one shared timer).
 */
export function TimeAgo({ time, prefix, fallback = null, size, c = "dimmed" }: TimeAgoProps) {
  const now = useNow();
  if (time === null || time === undefined || time === "") {
    return <>{fallback}</>;
  }
  const date = typeof time === "string" ? new Date(time) : time;
  const relative = formatRelative(date, now);
  const exact = formatDateTime(date.toISOString());
  return (
    <Tooltip label={exact}>
      <Text
        component="time"
        dateTime={date.toISOString()}
        size={size}
        c={c}
        span
        className={classes.timeAgo}
      >
        {prefix ? `${prefix} ${relative}` : relative}
      </Text>
    </Tooltip>
  );
}
