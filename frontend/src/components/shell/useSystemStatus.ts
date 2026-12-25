import { useMemo } from "react";

import { useGpuStatus } from "../../api/gpu";
import { useHealth } from "../../api/health";
import { summarizeSystem, type BackendState, type SystemSummary } from "./systemStatus";

export type SystemStatus = SystemSummary & {
  /** When the backend last answered, in ms since 1970 (0 before the first answer). */
  checkedAt: number;
  /** Ask the backend and the remote server status again now. */
  recheck: () => void;
  rechecking: boolean;
  /** Both reads have answered or failed, so an empty `blockers` means nothing blocks. */
  settled: boolean;
};

/** The status dot, its popover and the blocking banner all read this (both queries poll every 30 s). */
export function useSystemStatus(): SystemStatus {
  const health = useHealth();
  const gpu = useGpuStatus();

  let backend: BackendState = "answering";
  if (health.isError) {
    backend = "not_responding";
  } else if (!health.data) {
    backend = "loading";
  }

  const summary = useMemo(
    () =>
      summarizeSystem({
        backend,
        health: health.data,
        gpu: backend === "not_responding" ? null : gpu.data,
        gpuError: gpu.isError,
      }),
    [backend, health.data, gpu.data, gpu.isError],
  );

  const { refetch: refetchHealth } = health;
  const { refetch: refetchGpu } = gpu;
  return {
    ...summary,
    checkedAt: health.dataUpdatedAt,
    recheck: () => {
      void refetchHealth();
      void refetchGpu();
    },
    rechecking: health.isFetching,
    settled: backend === "not_responding" || (backend === "answering" && (gpu.data !== undefined || gpu.isError)),
  };
}
