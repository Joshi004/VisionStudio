import type { QueryClient } from "@tanstack/react-query";

import { api } from "../../../api/client";
import { ApiError, detailMessage } from "../../../api/errors";
import { footageKey } from "../../../api/footage";
import { footageFilesKey } from "../../../api/footageFiles";
import { footageReviewKey, type FootageFraming, type FootageReview } from "../../../api/footageReview";
import { invalidateAfterJobAction } from "../../../api/jobs";
import { pipelineBoardKey } from "../../../api/pipelineBoard";

/*
 * The footage review's requests as plain functions (UX-018), so the review screen and its bulk
 * runner can call them per mark and per piece. The same endpoints as the hooks of
 * `api/footageReview.ts`; each request takes the review the server answers (or loads it again)
 * before it settles, so the next decision and its undo read the newest state.
 */

function fail(error: unknown, what: string, status: number): never {
  throw new ApiError(detailMessage(error, `Could not ${what} (HTTP ${status}).`), status);
}

/** After a change: the review is the answer (or is loaded again); the rest loads in the background. */
async function afterChange(queryClient: QueryClient, projectId: number, data?: FootageReview) {
  if (data !== undefined) {
    queryClient.setQueryData(footageReviewKey(projectId), data);
  } else {
    await queryClient.invalidateQueries({ queryKey: footageReviewKey(projectId) });
  }
  void queryClient.invalidateQueries({ queryKey: footageKey(projectId), exact: true });
  void queryClient.invalidateQueries({ queryKey: footageFilesKey(projectId) });
  void queryClient.invalidateQueries({ queryKey: pipelineBoardKey(projectId) });
}

/** The review as the query cache has it now. */
export function cachedFootageReview(queryClient: QueryClient, projectId: number): FootageReview | undefined {
  return queryClient.getQueryData<FootageReview>(footageReviewKey(projectId));
}

/** Accepts or rejects a piece of the agent, or (null) makes it undecided again. */
export async function requestPieceVerdict(
  queryClient: QueryClient,
  projectId: number,
  itemKey: string,
  verdict: "accepted" | "rejected" | null,
) {
  const { data, error, response } = await api.PUT("/api/projects/{project_id}/footage/review/items/{item_key}", {
    params: { path: { project_id: projectId, item_key: itemKey } },
    body: { verdict },
  });
  if (!data) fail(error, "save the choice", response.status);
  await afterChange(queryClient, projectId, data);
  return data;
}

/** Moves where an agent's video starts and ends, in seconds of the stored video. */
export async function requestPieceUse(queryClient: QueryClient, projectId: number, itemKey: string, startS: number, endS: number) {
  const { data, error, response } = await api.PUT("/api/projects/{project_id}/footage/review/items/{item_key}/use", {
    params: { path: { project_id: projectId, item_key: itemKey } },
    body: { start_s: startS, end_s: endS },
  });
  if (!data) fail(error, "move the start and end", response.status);
  await afterChange(queryClient, projectId, data);
  return data;
}

/** Sets or clears "No footage here" on a mark. */
export async function requestNoFootage(queryClient: QueryClient, projectId: number, markId: string, noFootage: boolean) {
  const { data, error, response } = await api.PUT("/api/projects/{project_id}/footage/review/marks/{mark_id}/no-footage", {
    params: { path: { project_id: projectId, mark_id: markId } },
    body: { no_footage: noFootage },
  });
  if (!data) fail(error, "save the choice", response.status);
  await afterChange(queryClient, projectId, data);
  return data;
}

/** The portrait crop of a mark (null fits the picture over a blurred copy). */
export async function requestFraming(queryClient: QueryClient, projectId: number, markId: string, framing: FootageFraming | null) {
  const { data, error, response } = await api.PUT("/api/projects/{project_id}/footage/review/marks/{mark_id}/framing", {
    params: { path: { project_id: projectId, mark_id: markId } },
    body: { framing },
  });
  if (!data) fail(error, "change the crop", response.status);
  await afterChange(queryClient, projectId, data);
  return data;
}

/** Puts the pieces shown on a mark in a new order. */
export async function requestShownOrder(queryClient: QueryClient, projectId: number, markId: string, shown: string[]) {
  const { data, error, response } = await api.PUT("/api/projects/{project_id}/footage-marks/{mark_id}/order", {
    params: { path: { project_id: projectId, mark_id: markId } },
    body: { shown },
  });
  if (!data) fail(error, "change the order", response.status);
  await afterChange(queryClient, projectId);
  return data;
}

/** Takes one of the owner's own files off its mark, for good. */
export async function requestRemoveOwnFile(queryClient: QueryClient, projectId: number, itemKey: string) {
  const { data, error, response } = await api.DELETE("/api/projects/{project_id}/footage-files/{item_key}", {
    params: { path: { project_id: projectId, item_key: itemKey } },
  });
  if (!data) fail(error, "remove the file", response.status);
  await afterChange(queryClient, projectId);
  return data;
}

/** Marks the newest round reviewed ("Review done"). */
export async function requestFinishFootage(queryClient: QueryClient, projectId: number) {
  const { data, error, response } = await api.POST("/api/projects/{project_id}/footage/review/done", {
    params: { path: { project_id: projectId } },
  });
  if (!data) fail(error, "finish the review", response.status);
  await afterChange(queryClient, projectId, data);
  return data;
}

/** Starts the job that draws a 6 second preview of a piece as it will be over the shots. */
export async function requestFootagePreview(queryClient: QueryClient, projectId: number, itemKey: string) {
  const { data, error, response } = await api.POST("/api/projects/{project_id}/footage-files/{item_key}/preview", {
    params: { path: { project_id: projectId, item_key: itemKey } },
  });
  if (!data) fail(error, "start the preview", response.status);
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: footageReviewKey(projectId) }),
    invalidateAfterJobAction(queryClient),
  ]);
  return data;
}
