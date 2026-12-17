import { useQuery } from "@tanstack/react-query";

import { api } from "../../api/client";
import { ApiError, detailMessage } from "../../api/errors";
import { ACTIVE_POLL_MS, isJobActive } from "../../api/polling";
import { VIDEO_LAB_KEY } from "../../api/videoLab";

/**
 * One Video lab run, for the run drawer: a run opened from the address may be older than the
 * runs loaded in the gallery. Nothing is loaded while `runId` is null. It is loaded again every
 * few seconds while its job is waiting or running.
 */
export function useVideoRun(runId: number | null) {
  return useQuery({
    queryKey: [...VIDEO_LAB_KEY, "run", runId],
    enabled: runId !== null,
    refetchInterval: (query) => (isJobActive(query.state.data?.job) ? ACTIVE_POLL_MS : false),
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/lab/videos/runs/{run_id}", {
        params: { path: { run_id: runId ?? 0 } },
      });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not load the run (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
  });
}
