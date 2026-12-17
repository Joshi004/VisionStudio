import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { BACKGROUND_POLL_MS } from "./polling";
import type { components } from "./schema";

export type ConnectionTest = components["schemas"]["ConnectionTest"];
export type ConnectionTestResult = components["schemas"]["ConnectionTestResult"];
export type ContractCheck = components["schemas"]["ContractCheckOut"];
export type SourceCheck = components["schemas"]["SourceCheckOut"];
export type GpuStatus = components["schemas"]["GpuStatus"];
export type ContractOverview = components["schemas"]["ContractOverviewOut"];
export type ContractSourceOverview = components["schemas"]["SourceOverviewOut"];
export type ContractSources = components["schemas"]["ContractSourcesOut"];
export type ContractSourceIn = components["schemas"]["ContractSourceIn"];
export type ContractDiff = components["schemas"]["ContractDiffOut"];
export type ApproveResponse = components["schemas"]["ApproveResponse"];

/** Every GPU query starts with this key, so one call refreshes them all. */
export const GPU_KEY = ["gpu"] as const;
const GPU_CONNECTION_KEY = ["gpu", "connection"] as const;
const GPU_HEALTH_KEY = ["gpu", "status"] as const;
const GPU_CONTRACT_KEY = ["gpu", "contract"] as const;

async function fetchConnection() {
  const { data, response } = await api.GET("/api/gpu/connection");
  if (!data) {
    throw new ApiError(
      `Could not load the last connection test (HTTP ${response.status}).`,
      response.status,
    );
  }
  return data;
}

/** The last stored test result. This reads the database; it never calls the remote server. */
export function useGpuConnection() {
  return useQuery({ queryKey: GPU_CONNECTION_KEY, queryFn: fetchConnection });
}

export function useTestGpuConnection() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The connection test could not run", errorShownInline: true },
    mutationFn: async () => {
      const { data, response } = await api.POST("/api/gpu/connection/test");
      if (!data) {
        throw new ApiError(
          `The connection test could not run (HTTP ${response.status}).`,
          response.status,
        );
      }
      return data;
    },
    // A test changes the stored server result, the contract check and the banner.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GPU_KEY }),
  });
}

async function fetchStatus() {
  const { data, response } = await api.GET("/api/gpu/status");
  if (!data) {
    throw new ApiError(`Could not load the remote server status (HTTP ${response.status}).`, response.status);
  }
  return data;
}

/**
 * What the top bar's status dot and the blocking banner read (UX-009). Stored state only: it
 * never calls the remote server. It is loaded again every 30 seconds.
 */
export function useGpuStatus() {
  return useQuery({
    queryKey: GPU_HEALTH_KEY,
    queryFn: fetchStatus,
    refetchInterval: BACKGROUND_POLL_MS,
  });
}

async function fetchContract() {
  const { data, response } = await api.GET("/api/gpu/contract");
  if (!data) {
    throw new ApiError(
      `Could not load the recorded remote server API (HTTP ${response.status}).`,
      response.status,
    );
  }
  return data;
}

/** The approved API, any change waiting for approval and the last check. Stored state only. */
export function useContract() {
  return useQuery({ queryKey: GPU_CONTRACT_KEY, queryFn: fetchContract });
}

/** Source name to the fingerprint the user reviewed. Empty for a first approval. */
export type ExpectedFingerprints = Record<string, string>;

export function useApproveContract() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not approve the API" },
    mutationFn: async (expected: ExpectedFingerprints) => {
      const { data, error, response } = await api.POST("/api/gpu/contract/approve", {
        body: { expected },
      });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not approve the API (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GPU_KEY }),
  });
}

export function useSaveContractSources() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not save the sources", errorShownInline: true },
    mutationFn: async (sources: ContractSourceIn[]) => {
      const { data, error, response } = await api.PUT("/api/gpu/contract/sources", {
        body: { sources },
      });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not save the sources (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GPU_KEY }),
  });
}

export function useResetContractSources() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not reset the sources", errorShownInline: true },
    mutationFn: async () => {
      const { data, error, response } = await api.DELETE("/api/gpu/contract/sources");
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not reset the sources (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GPU_KEY }),
  });
}
