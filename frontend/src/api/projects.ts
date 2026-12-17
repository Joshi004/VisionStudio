import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import type { components } from "./schema";

export type ProjectSummary = components["schemas"]["ProjectSummary"];
export type ProjectDetail = components["schemas"]["ProjectDetail"];
export type ProjectCreate = components["schemas"]["ProjectCreate"];
export type ProjectUpdate = components["schemas"]["ProjectUpdate"];

/** What nginx accepts on /api/, before the backend sees the request. */
const NGINX_MAX_MB = 512;

/** Every project query starts with this key. */
export const PROJECTS_KEY = ["projects"] as const;

async function fetchProjects() {
  const { data, response } = await api.GET("/api/projects");
  if (!data) {
    throw new ApiError(`Could not load the projects (HTTP ${response.status}).`, response.status);
  }
  return data;
}

export function useProjects() {
  return useQuery({ queryKey: PROJECTS_KEY, queryFn: fetchProjects });
}

/** A project's pipeline steps, counted (UI/UX revamp B-1). */
export type ProjectSteps = components["schemas"]["ProjectStepsOut"];

/** How often the projects home asks again while counts are being made or jobs are going on. */
const OVERVIEW_POLL_MS = 5000;

async function fetchProjectsOverview() {
  const { data, response } = await api.GET("/api/projects", { params: { query: { steps: true } } });
  if (!data) {
    throw new ApiError(`Could not load the projects (HTTP ${response.status}).`, response.status);
  }
  return data;
}

/** Whether the list will change by itself soon: newer counts are being made, or jobs run. */
function settling(projects: ProjectSummary[] | undefined): boolean {
  return (projects ?? []).some(
    (project) =>
      !project.steps_current || project.running > 0 || project.queued > 0 || project.pipeline_active,
  );
}

/**
 * Every project with its picture, progress and last activity, for the projects home. The step
 * counts are made in the background on the server, so the list asks again every few seconds
 * until they are current (and while any project has jobs going on).
 */
export function useProjectsOverview() {
  return useQuery({
    queryKey: [...PROJECTS_KEY, "overview"],
    queryFn: fetchProjectsOverview,
    refetchInterval: (query) => (settling(query.state.data) ? OVERVIEW_POLL_MS : false),
  });
}

async function fetchProject(projectId: number) {
  const { data, error, response } = await api.GET("/api/projects/{project_id}", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the project (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * Loads again everything stored for one project. A saved edit of an artifact changes what the
 * stages after it say is out of date, and every such query starts with the project's key.
 */
export function refreshProject(queryClient: QueryClient, projectId: number) {
  return queryClient.invalidateQueries({ queryKey: [...PROJECTS_KEY, projectId] });
}

export function isValidProjectId(projectId: number): boolean {
  return Number.isSafeInteger(projectId) && projectId > 0;
}

export function useProject(projectId: number) {
  return useQuery({
    queryKey: [...PROJECTS_KEY, projectId],
    queryFn: () => fetchProject(projectId),
    enabled: isValidProjectId(projectId),
    // A project that does not exist will not appear on a retry.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 404) && failureCount < 1,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not create the project", errorShownInline: true },
    mutationFn: async (body: ProjectCreate) => {
      const { data, error, response } = await api.POST("/api/projects", { body });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not create the project (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROJECTS_KEY }),
  });
}

/** The settings are saved this way: only changed fields are sent. */
export function useUpdateProject(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not save the project", errorShownInline: true },
    mutationFn: async (body: ProjectUpdate) => {
      const { data, error, response } = await api.PATCH("/api/projects/{project_id}", {
        params: { path: { project_id: projectId } },
        body,
      });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not save the project (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROJECTS_KEY }),
  });
}

/** The words of the story the owner suggests a graphic for (positions are in code points). */
export type GraphicSuggestion = components["schemas"]["GraphicSuggestionOut"];
export type GraphicSuggestionInput = components["schemas"]["GraphicSuggestionIn"];

/** Replaces the whole list of suggested graphics. The shot planner may decline a suggestion. */
export function useSetGraphicSuggestions(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not save the suggestions" },
    mutationFn: async (suggestions: GraphicSuggestionInput[]) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/graphic-suggestions",
        { params: { path: { project_id: projectId } }, body: { suggestions } },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not save the suggestions (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    // A suggestion changed makes the shot plan of its scene out of date, so every query of
    // the project is loaded again.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROJECTS_KEY }),
  });
}

/** The error for a failed upload, from the backend's `detail` or nginx's own answer. */
export async function uploadError(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Not JSON, for example nginx's own error page.
  }
  if (response.status === 413 && body === null) {
    return new ApiError(
      `The file is larger than ${NGINX_MAX_MB} MB, the most the server accepts.`,
      413,
    );
  }
  return new ApiError(
    detailMessage(body, `The upload failed (HTTP ${response.status}).`),
    response.status,
  );
}
