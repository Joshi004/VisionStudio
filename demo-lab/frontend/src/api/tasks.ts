import { useEffect, useEffectEvent, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { api, fail } from "./client";
import type { components } from "./schema";

export type TaskOut = components["schemas"]["TaskOut"];

/** How often a running task is asked about. */
const TASK_POLL_MS = 1_500;

export function isActiveTask(task: TaskOut | null | undefined): boolean {
  return task?.status === "queued" || task?.status === "running";
}

/**
 * The latest background task of one kind and key (an import, a Re-check), polled while it runs,
 * so a reload finds it again. `onSettled` runs when a task finishes, also one so quick that it
 * was never seen running.
 */
export function useLatestTask(kind: string, key: string, onSettled: () => void) {
  const query = useQuery({
    queryKey: ["task", key],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/tasks", {
        params: { query: { kind, key, limit: 1 } },
      });
      if (!data) fail(error, response.status);
      return data[0] ?? null;
    },
    refetchInterval: (q) => (isActiveTask(q.state.data) ? TASK_POLL_MS : false),
    staleTime: 0,
  });

  const settled = useEffectEvent(onSettled);
  const state = !query.isSuccess
    ? null
    : isActiveTask(query.data)
      ? "active"
      : `finished:${query.data?.id ?? "none"}`;
  const before = useRef<string | null>(null);
  useEffect(() => {
    if (state === null) return;
    if (before.current !== null && before.current !== state && state !== "active") settled();
    before.current = state;
  }, [state]);

  return query;
}
