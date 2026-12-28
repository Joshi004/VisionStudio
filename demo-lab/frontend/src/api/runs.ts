import { useEffect, useRef } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, fail } from "./client";
import type { components } from "./schema";
import { useLatestTask } from "./tasks";

export type RunSummary = components["schemas"]["RunSummary"];
export type RunDetail = components["schemas"]["RunDetail"];
export type RunIn = components["schemas"]["RunIn"];
export type Estimate = components["schemas"]["EstimateOut"];
export type Results = components["schemas"]["ResultsOut"];
export type TargetResults = components["schemas"]["TargetResultsOut"];
export type Measure = components["schemas"]["MeasureOut"];
export type AttemptRow = components["schemas"]["AttemptRow"];
export type AttemptDetail = components["schemas"]["AttemptDetail"];
export type ItemProof = components["schemas"]["ItemProof"];
export type Compare = components["schemas"]["CompareOut"];

/** One target of a run, as `GET /api/runs` gives it (the API leaves its shape open). */
export type RunTarget = { provider: string; model: string; label?: string };

/** One target of an estimate (`engine/runs.py`, `estimate`); no price means no figures. */
export type EstimateTarget = {
  model: string;
  label: string;
  calls: number;
  usd: number | null;
  worst_case_usd: number | null;
  shown?: string;
  completion_source?: { shown: string };
};

const PROGRESS_POLL_MS = 2_000;
const RESULTS_POLL_MS = 10_000;

/** A run that is still sending calls, or waiting for the last ones. */
export function isActiveRun(status: string | undefined): boolean {
  return status === "running" || status === "stopping";
}

export function useRuns() {
  return useQuery({
    queryKey: ["runs"],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/runs");
      if (!data) fail(error, response.status);
      return data;
    },
    refetchInterval: (q) =>
      q.state.data?.some((run) => isActiveRun(run.status)) ? PROGRESS_POLL_MS : false,
    staleTime: 0,
  });
}

/** A run with its progress, polled while it is active. When it ends, its results are read again. */
export function useRun(runId: number) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["run", runId],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/runs/{run_id}", {
        params: { path: { run_id: runId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    enabled: Number.isInteger(runId),
    refetchInterval: (q) => (isActiveRun(q.state.data?.status) ? PROGRESS_POLL_MS : false),
    staleTime: 0,
  });

  const active = isActiveRun(query.data?.status);
  const wasActive = useRef(false);
  useEffect(() => {
    if (wasActive.current && !active) {
      void queryClient.invalidateQueries({ queryKey: ["results", runId] });
      void queryClient.invalidateQueries({ queryKey: ["attempts", runId] });
    }
    wasActive.current = active;
  }, [active, queryClient, runId]);

  return query;
}

/** Every measure of a run, with its calculation. `pair` chooses the side by side. */
export function useResults(runId: number, pair: { a: number; b: number } | null, active: boolean) {
  return useQuery({
    queryKey: ["results", runId, pair],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/runs/{run_id}/results", {
        params: { path: { run_id: runId }, query: pair ?? {} },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    placeholderData: keepPreviousData,
    // Until the first answer is in, as often as the progress, so the two don't disagree.
    refetchInterval: (q) =>
      !active ? false : q.state.data?.judging.done ? RESULTS_POLL_MS : PROGRESS_POLL_MS,
  });
}

export type AttemptFilters = {
  status?: string;
  model?: string;
  case_id?: number;
  passed?: boolean;
  result?: "right" | "wrong" | "made_up" | "missed" | "skipped";
  item?: string;
};

export function useAttempts(runId: number, filters: AttemptFilters, active: boolean) {
  return useQuery({
    queryKey: ["attempts", runId, filters],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/runs/{run_id}/attempts", {
        params: { path: { run_id: runId }, query: filters },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    placeholderData: keepPreviousData,
    refetchInterval: active ? RESULTS_POLL_MS : false,
  });
}

/** Everything the proof view shows for one attempt, asked again until its call has ended. */
export function useAttempt(attemptId: number) {
  return useQuery({
    queryKey: ["attempt", attemptId],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/attempts/{attempt_id}", {
        params: { path: { attempt_id: attemptId } },
      });
      if (!data) fail(error, response.status);
      return data as AttemptDetail; // openapi-fetch widens the boxes from tuples to lists
    },
    enabled: Number.isInteger(attemptId),
    refetchInterval: (q) =>
      ["waiting", "running"].includes(q.state.data?.status ?? "") ? PROGRESS_POLL_MS : false,
  });
}

/** One case, every target's answers side by side. */
export function useCompare(runId: number, caseId: number) {
  return useQuery({
    queryKey: ["compare", runId, caseId],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/runs/{run_id}/cases/{case_id}", {
        params: { path: { run_id: runId, case_id: caseId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    enabled: Number.isInteger(runId) && Number.isInteger(caseId),
  });
}

/** What a planned run would cost and why it may not start. Creates nothing and calls no model. */
export function useEstimate(body: RunIn | null) {
  return useQuery({
    queryKey: ["estimate", body],
    queryFn: async () => {
      const { data, error, response } = await api.POST("/api/runs/estimate", { body: body! });
      if (!data) fail(error, response.status);
      return data;
    },
    enabled: body !== null,
    placeholderData: keepPreviousData,
    // A price or a finished pilot changes it, so it is always asked for again.
    staleTime: 0,
    retry: false,
  });
}

/** Creates the run and starts it: from here on calls are made and money is spent. */
export function useCreateRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: RunIn) => {
      const { data, error, response } = await api.POST("/api/runs", { body });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: (run) => {
      queryClient.setQueryData(["run", run.id], run);
      void queryClient.invalidateQueries({ queryKey: ["runs"] });
      void queryClient.invalidateQueries({ queryKey: ["prices"] }); // now in use
    },
  });
}

/** What every change to a run does afterwards: show the new state, read what depends on it. */
function useRunChanged(runId: number) {
  const queryClient = useQueryClient();
  return (run: RunDetail) => {
    queryClient.setQueryData(["run", runId], run);
    for (const key of [["runs"], ["results", runId], ["attempts", runId], ["attempt"]]) {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  };
}

export function useStopRun(runId: number) {
  const changed = useRunChanged(runId);
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST("/api/runs/{run_id}/stop", {
        params: { path: { run_id: runId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: changed,
  });
}

export function useResumeRun(runId: number) {
  const changed = useRunChanged(runId);
  return useMutation({
    mutationFn: async (body: { cap_usd: number | null; retry_failed: boolean }) => {
      const { data, error, response } = await api.POST("/api/runs/{run_id}/resume", {
        params: { path: { run_id: runId } },
        body,
      });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: changed,
  });
}

export function useRepriceRun(runId: number) {
  const changed = useRunChanged(runId);
  return useMutation({
    mutationFn: async (pricesOn: string) => {
      const { data, error, response } = await api.POST("/api/runs/{run_id}/reprice", {
        params: { path: { run_id: runId } },
        body: { prices_on: pricesOn, allow_unconfirmed_prices: false },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: changed,
  });
}

const recheckKey = (runId: number) => `recheck:run/${runId}`;

/** The run's latest Re-check. When it finishes, everything with a verdict is read again. */
export function useRecheckTask(runId: number) {
  const queryClient = useQueryClient();
  return useLatestTask("recheck", recheckKey(runId), () => {
    for (const key of [["results", runId], ["attempts", runId], ["attempt"], ["compare", runId]]) {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  });
}

export function useStartRecheck(runId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST("/api/runs/{run_id}/recheck", {
        params: { path: { run_id: runId } },
      });
      // 409: one is already running; the task line shows it.
      if (response.status === 409) return null;
      if (!data) fail(error, response.status);
      return data;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["task", recheckKey(runId)] }),
  });
}

export function csvUrl(runId: number): string {
  return `/api/runs/${runId}/attempts.csv`;
}
