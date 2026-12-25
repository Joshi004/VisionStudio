import { useQuery } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { isValidProjectId } from "./projects";
import type { components } from "./schema";

export type ProjectOverview = components["schemas"]["ProjectOverviewOut"];
export type OverviewScene = components["schemas"]["OverviewSceneOut"];
export type OverviewCell = components["schemas"]["OverviewCellOut"];
export type OverviewRender = components["schemas"]["OverviewRenderOut"];
export type OverviewActivity = components["schemas"]["OverviewActivityOut"];

/**
 * The Overview's query (UI/UX revamp §4.8). Its key holds the board's revision and is kept apart
 * from the project's own keys on purpose: when the project changes, the board is asked first, and
 * the Overview follows once the board has its new revision. The server then reads the scenes
 * matrix from the board it has just made instead of reading every stage a second time.
 */
export function projectOverviewKey(projectId: number, revision: string | undefined) {
  return ["project-overview", projectId, revision ?? ""] as const;
}

async function fetchProjectOverview(projectId: number) {
  const { data, error, response } = await api.GET("/api/projects/{project_id}/overview", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the overview (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * The newest video, what the run waits for, the suggestions to decide, the recent activity and the
 * scenes matrix of a project. Asked once the board is loaded (`revision` is the board's), and
 * again whenever the board's revision changes; the last answer stays on screen meanwhile.
 */
export function useProjectOverview(projectId: number, revision: string | undefined) {
  return useQuery({
    queryKey: projectOverviewKey(projectId, revision),
    queryFn: () => fetchProjectOverview(projectId),
    enabled: isValidProjectId(projectId) && revision !== undefined,
    // The same project's last answer stays while the new one comes (never another project's).
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === projectId ? previous : undefined,
    // The revision in the key says when it is out of date; nothing else needs to ask again.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 5 * 60_000,
  });
}
