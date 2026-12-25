import { useQuery } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { PROJECTS_KEY, isValidProjectId } from "./projects";
import type { components } from "./schema";

export type Mix = components["schemas"]["MixMeterOut"];
export type MixSlice = components["schemas"]["MixMeterSliceOut"];

/**
 * The mix meter query of a project. It sits under the project's key, so saving the story (which
 * refreshes the project) refreshes the mix too. The claim, footage and graphic hooks refresh it
 * when the marks change.
 */
export function mixKey(projectId: number) {
  return [...PROJECTS_KEY, projectId, "mix"] as const;
}

async function fetchMix(projectId: number) {
  const { data, error, response } = await api.GET("/api/projects/{project_id}/mix", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the mix (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/** The estimated share of the story's words for each kind of picture. */
export function useMix(projectId: number, enabled = true) {
  return useQuery({
    queryKey: mixKey(projectId),
    queryFn: () => fetchMix(projectId),
    enabled: enabled && isValidProjectId(projectId),
  });
}
