import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { GPU_KEY } from "./gpu";
import { ACTIVE_POLL_MS, BACKGROUND_POLL_MS, isJobActive } from "./polling";
import type { components } from "./schema";

export type JobSummary = components["schemas"]["JobSummary"];
export type JobDetail = components["schemas"]["JobDetail"];
export type JobCapacity = components["schemas"]["JobCapacity"];
export type PoolCapacity = components["schemas"]["PoolCapacity"];
export type ModelCapacity = components["schemas"]["ModelCapacity"];
export type JobDiagnostics = components["schemas"]["JobDiagnostics"];
export type SeriesStats = components["schemas"]["SeriesStats"];
export type JobPurgeResult = components["schemas"]["JobPurgeOut"];

const DIAGNOSTICS_POLL_MS = 15_000;

/** Every job query starts with this key, so one call refreshes them all. */
export const JOBS_KEY = ["jobs"] as const;

/** A job action changes jobs and the banner's waiting count. */
export function invalidateAfterJobAction(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: JOBS_KEY }),
    queryClient.invalidateQueries({ queryKey: GPU_KEY }),
  ]);
}

async function fetchJobs(projectId: number | undefined) {
  const { data, response } = await api.GET("/api/jobs", {
    params: { query: { project_id: projectId, limit: 200 } },
  });
  if (!data) {
    throw new ApiError(`Could not load the jobs (HTTP ${response.status}).`, response.status);
  }
  return data;
}

/**
 * The newest jobs, all of them or those of one project. They are loaded again every few
 * seconds while any of them is waiting or running.
 */
export function useJobs(projectId?: number) {
  return useQuery({
    queryKey: [...JOBS_KEY, "list", projectId ?? "all"],
    queryFn: () => fetchJobs(projectId),
    refetchInterval: (query) => (query.state.data?.some(isJobActive) ? ACTIVE_POLL_MS : false),
  });
}

export type JobStatus = JobSummary["status"];
export type JobType = JobSummary["type"];

/**
 * Which jobs the Activity page lists. `project` is one project's id, "lab" for the jobs of the
 * labs (they belong to no project), or null for any. A job must have one of `statuses` and one
 * of `types`; an empty list means any status or any type.
 */
export type JobsFilter = {
  project: number | "lab" | null;
  statuses: JobStatus[];
  types: JobType[];
};

/** One page of the jobs, and how many jobs match the filter in all (not only on this page). */
export type JobsPage = { jobs: JobSummary[]; total: number };

async function fetchJobsPage(
  filter: JobsFilter,
  page: number,
  pageSize: number,
): Promise<JobsPage> {
  const { data, response } = await api.GET("/api/jobs", {
    params: {
      query: {
        project_id: typeof filter.project === "number" ? filter.project : undefined,
        no_project: filter.project === "lab" ? true : undefined,
        status: filter.statuses.length > 0 ? filter.statuses : undefined,
        type: filter.types.length > 0 ? filter.types : undefined,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      },
    },
  });
  if (!data) {
    throw new ApiError(`Could not load the jobs (HTTP ${response.status}).`, response.status);
  }
  const total = Number(response.headers.get("X-Total-Count"));
  return { jobs: data, total: Number.isFinite(total) ? total : data.length };
}

/**
 * The newest jobs that match `filter`, `pageSize` at a time (pages start at 1). The page is
 * loaded again every few seconds while any job on it is waiting or running.
 */
export function useJobsPage(filter: JobsFilter, page: number, pageSize: number) {
  return useQuery({
    queryKey: [
      ...JOBS_KEY,
      "page",
      filter.project ?? "all",
      filter.statuses,
      filter.types,
      pageSize,
      page,
    ],
    queryFn: () => fetchJobsPage(filter, page, pageSize),
    placeholderData: keepPreviousData,
    refetchInterval: (query) =>
      query.state.data?.jobs.some(isJobActive) ? ACTIVE_POLL_MS : false,
  });
}

/** The statuses Activity has a tab for, besides All (UI/UX revamp §4.17). */
export const JOB_COUNT_STATUSES = ["running", "queued", "failed"] as const;
export type JobCountStatus = (typeof JOB_COUNT_STATUSES)[number];

/** How many jobs of the filter each Activity tab holds. */
export type JobCounts = Record<JobCountStatus | "all", number>;

/** How often the tab counts are asked again while a job of the filter runs or waits. */
const COUNTS_ACTIVE_POLL_MS = 5_000;

async function fetchJobCounts(filter: Omit<JobsFilter, "statuses">): Promise<JobCounts> {
  // One job per request is enough: the count comes in `X-Total-Count`.
  const [running, queued, failed, all] = await Promise.all(
    [...JOB_COUNT_STATUSES.map((status) => [status]), []].map((statuses) =>
      fetchJobsPage({ ...filter, statuses }, 1, 1).then((page) => page.total),
    ),
  );
  return { running, queued, failed, all };
}

/**
 * The counts on Activity's status tabs (Running, Queued, Failed, All) for the project and type
 * filters. Asked again every few seconds while something runs or waits, and after any job action.
 */
export function useJobCounts(filter: Omit<JobsFilter, "statuses">) {
  return useQuery({
    queryKey: [...JOBS_KEY, "counts", filter.project ?? "all", filter.types],
    queryFn: () => fetchJobCounts(filter),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      const counts = query.state.data;
      return counts && counts.running + counts.queued > 0 ? COUNTS_ACTIVE_POLL_MS : BACKGROUND_POLL_MS;
    },
  });
}

/**
 * Every queued job, in any project or lab: Activity works out each waiting job's place in the
 * line from them. Loaded only while `enabled` (a queued job is on the page).
 */
export function useQueuedJobs(enabled: boolean) {
  return useQuery({
    queryKey: [...JOBS_KEY, "queued"],
    queryFn: () => loadAllJobs({ project: null, statuses: ["queued"], types: [] }),
    enabled,
    refetchInterval: COUNTS_ACTIVE_POLL_MS,
  });
}

/** The jobs that are waiting or running, for the top bar's Jobs count (UX-009). */
export const ACTIVE_JOBS_KEY = [...JOBS_KEY, "active"] as const;

/** How many active jobs the top bar reads at most; the counts say "200+" beyond it. */
export const ACTIVE_JOBS_LIMIT = 200;

export type ActiveJobs = {
  /** The active jobs, newest first, at most `ACTIVE_JOBS_LIMIT`. */
  jobs: JobSummary[];
  running: number;
  queued: number;
  /** Every active job, also those beyond the limit. */
  total: number;
};

async function fetchActiveJobs(): Promise<ActiveJobs> {
  const { jobs, total } = await fetchJobsPage(
    { project: null, statuses: ["running", "queued"], types: [] },
    1,
    ACTIVE_JOBS_LIMIT,
  );
  return {
    jobs,
    running: jobs.filter((job) => job.status === "running").length,
    queued: jobs.filter((job) => job.status === "queued").length,
    total,
  };
}

/**
 * Every job that is waiting or running, in any project or lab. Asked every few seconds while there
 * is one and now and then otherwise; any action that succeeds asks again at once (`queryClient.ts`),
 * so a job started here shows without waiting.
 */
export function useActiveJobs() {
  return useQuery({
    queryKey: ACTIVE_JOBS_KEY,
    queryFn: fetchActiveJobs,
    refetchInterval: (query) => ((query.state.data?.total ?? 0) > 0 ? ACTIVE_POLL_MS : BACKGROUND_POLL_MS),
  });
}

/** The most jobs one list request returns (the backend's `limit`). */
const MAX_JOBS_PER_REQUEST = 500;

/**
 * Every job that matches `filter`, newest first, read 500 at a time: for "Select all n in this
 * list" on Activity.
 */
export async function loadAllJobs(filter: JobsFilter): Promise<JobSummary[]> {
  const jobs: JobSummary[] = [];
  for (let page = 1; ; page += 1) {
    const { jobs: batch, total } = await fetchJobsPage(filter, page, MAX_JOBS_PER_REQUEST);
    jobs.push(...batch);
    if (batch.length < MAX_JOBS_PER_REQUEST || jobs.length >= total) {
      return jobs;
    }
  }
}

async function fetchCapacity() {
  const { data, response } = await api.GET("/api/jobs/capacity");
  if (!data) {
    throw new ApiError(
      `Could not load the job limits (HTTP ${response.status}).`,
      response.status,
    );
  }
  return data;
}

/**
 * The two shared pools of running jobs, the remote server's and the paid inference API's: the
 * limit, what is running and waiting, and which kinds of job. It is loaded again every few
 * seconds while anything is running or waiting in a pool, and now and then otherwise.
 */
export function useJobCapacity() {
  return useQuery({
    queryKey: [...JOBS_KEY, "capacity"],
    queryFn: fetchCapacity,
    refetchInterval: (query) =>
      query.state.data?.pools.some((pool) => pool.running + pool.queued > 0)
        ? ACTIVE_POLL_MS
        : BACKGROUND_POLL_MS,
  });
}

async function fetchDiagnostics() {
  const { data, response } = await api.GET("/api/jobs/diagnostics");
  if (!data) {
    throw new ApiError(
      `Could not load the scheduler health (HTTP ${response.status}).`,
      response.status,
    );
  }
  return data;
}

/** How long the scheduler's steps take and how long jobs wait, over the last few minutes. */
export function useJobDiagnostics() {
  return useQuery({
    queryKey: [...JOBS_KEY, "diagnostics"],
    queryFn: fetchDiagnostics,
    refetchInterval: DIAGNOSTICS_POLL_MS,
  });
}

async function fetchJob(jobId: number) {
  const { data, error, response } = await api.GET("/api/jobs/{job_id}", {
    params: { path: { job_id: jobId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the job (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * One job with its input and output. Nothing is loaded while `jobId` is null. It is loaded
 * again every few seconds while the job is waiting or running.
 */
export function useJob(jobId: number | null) {
  return useQuery({
    queryKey: [...JOBS_KEY, "detail", jobId],
    queryFn: () => fetchJob(jobId as number),
    enabled: jobId !== null,
    refetchInterval: (query) => (isJobActive(query.state.data) ? ACTIVE_POLL_MS : false),
  });
}

/** Cancels one job, with no cache handling: the job's button and the bulk Cancel both use it. */
export async function requestCancelJob(jobId: number) {
  const { data, error, response } = await api.POST("/api/jobs/{job_id}/cancel", {
    params: { path: { job_id: jobId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not cancel the job (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/** Submits one job again, with no cache handling: the job's button and the bulk Resubmit use it. */
export async function requestResubmitJob(jobId: number) {
  const { data, error, response } = await api.POST("/api/jobs/{job_id}/resubmit", {
    params: { path: { job_id: jobId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not submit the job again (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

export function useCancelJob() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not cancel the job" },
    mutationFn: requestCancelJob,
    onSuccess: () => invalidateAfterJobAction(queryClient),
  });
}

export function useResubmitJob() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not submit the job again" },
    mutationFn: requestResubmitJob,
    onSuccess: () => invalidateAfterJobAction(queryClient),
  });
}

/** The most jobs one purge request takes (`_MAX_PURGE_JOBS` in the backend). */
export const MAX_PURGE_JOBS = 100;

/**
 * Deletes finished jobs on the remote server (their output, logs and unused uploads), at most
 * `MAX_PURGE_JOBS` at a time. It answers what happened to each job: purged, already gone, skipped
 * (with the reason) or failed. No cache handling: the purge dialog reloads the lists once.
 */
export async function requestPurgeJobs(jobIds: number[]): Promise<JobPurgeResult[]> {
  const { data, error, response } = await api.POST("/api/jobs/purge", {
    body: { job_ids: jobIds },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not purge the jobs (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data.results;
}
