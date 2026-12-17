import { useQuery } from "@tanstack/react-query";

import { api } from "../../api/client";
import { ApiError, detailMessage } from "../../api/errors";
import { MUSIC_LAB_KEY, useMusicLabRuns, type LabMusicRun } from "../../api/musicLab";
import { ACTIVE_POLL_MS, isJobActive } from "../../api/polling";

/**
 * One Music lab run, for a run that is not among the runs loaded so far (an older run opened from
 * the address, or chosen as an edit's source). Idle while `runId` is null. It is under the runs'
 * key, so a verdict saved on it or a deletion loads it again.
 */
export function useMusicRun(runId: number | null) {
  return useQuery({
    queryKey: [...MUSIC_LAB_KEY, "runs", "one", runId],
    enabled: runId !== null,
    refetchInterval: (query) => (isJobActive(query.state.data?.job) ? ACTIVE_POLL_MS : false),
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/lab/music/runs/{run_id}", {
        params: { path: { run_id: runId ?? 0 } },
      });
      if (!data) {
        throw new ApiError(detailMessage(error, `Could not load the run (HTTP ${response.status}).`), response.status);
      }
      return data;
    },
  });
}

/** A run by its id: from the runs loaded so far, or loaded on its own. */
export function usePickedRun(runId: number | null): LabMusicRun | undefined {
  const runs = useMusicLabRuns();
  const loaded = runId === null ? undefined : runs.data?.pages.flat().find((run) => run.id === runId);
  const single = useMusicRun(loaded === undefined ? runId : null);
  return loaded ?? (runId === null ? undefined : single.data);
}
