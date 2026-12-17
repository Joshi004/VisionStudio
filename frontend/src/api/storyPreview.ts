import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import type { components } from "./schema";

/** What saving a changed story would do to the words marked on it (B-7). */
export type StoryPreview = components["schemas"]["StoryPreviewOut"];
export type LostMark = components["schemas"]["LostMarkOut"];

/**
 * Asks what saving `scriptText` as the story would do: the graphics it drops and the claims,
 * footage marks and graphic suggestions that would lose their words. Nothing is saved.
 */
export async function fetchStoryPreview(
  projectId: number,
  scriptText: string | null,
): Promise<StoryPreview> {
  const { data, error, response } = await api.POST("/api/projects/{project_id}/story-preview", {
    params: { path: { project_id: projectId } },
    body: { script_text: scriptText },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not work out what saving changes (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}
