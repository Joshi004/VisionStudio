import { useQuery } from "@tanstack/react-query";

import { api } from "./client";
import type { components } from "./schema";

export type HealthResponse = components["schemas"]["HealthResponse"];

/** How often the backend status asks again. */
const STATUS_POLL_MS = 30_000;

async function fetchHealth(): Promise<HealthResponse> {
  const { data, error, response } = await api.GET("/api/health");

  // The backend returns the same body for 200 (ok) and 503 (degraded); openapi-fetch only puts
  // 2xx bodies in `data`, so a 503 body shows up in `error`. Both are a successful check.
  if (response.status === 200 && data) {
    return data;
  }
  if (response.status === 503 && error) {
    return error;
  }

  throw new Error(`Unexpected response from /api/health: ${response.status}`);
}

/** The backend status in the header and the data folder banner. */
export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
    refetchInterval: STATUS_POLL_MS,
  });
}
