import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { GRAPHICS_LAB_KEY } from "./graphicsLab";
import { invalidateAfterJobAction } from "./jobs";
import type { components } from "./schema";
import { shotGraphicsKey } from "./shotGraphics";

export type MotionEvents = components["schemas"]["MotionEventsOut"];
export type MotionEvent = components["schemas"]["MotionEventOut"];
export type MotionEventFamily = MotionEvent["family"];
export type SoundPreview = components["schemas"]["SoundPreviewOut"];
export type SoundDecision = components["schemas"]["SoundDecisionOut"];

/**
 * Whose motion events (SND-003): a Graphics lab render, or one attempt of a project's graphic
 * shot or overlay.
 */
export type MotionEventsSource =
  | { kind: "lab"; renderId: number }
  | { kind: "attempt"; projectId: number; attemptId: number };

function eventsKey(source: MotionEventsSource) {
  return source.kind === "lab"
    ? ([...GRAPHICS_LAB_KEY, "render", source.renderId, "events"] as const)
    : ([...shotGraphicsKey(source.projectId), "attempt", source.attemptId, "events"] as const);
}

/** The query that holds the graphic itself, read again when its trace finishes. */
function graphicKey(source: MotionEventsSource) {
  return source.kind === "lab" ? GRAPHICS_LAB_KEY : shotGraphicsKey(source.projectId);
}

async function fetchEvents(source: MotionEventsSource): Promise<MotionEvents> {
  const result =
    source.kind === "lab"
      ? await api.GET("/api/lab/graphics/renders/{render_id}/events", {
          params: { path: { render_id: source.renderId } },
        })
      : await api.GET("/api/projects/{project_id}/graphics/attempts/{attempt_id}/events", {
          params: { path: { project_id: source.projectId, attempt_id: source.attemptId } },
        });
  const { data, error, response } = result;
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the motion events (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * The motion events of a traced graphic, what moves on it and when. Nothing is loaded while
 * `enabled` is false (the table is folded, or the graphic has no events yet).
 */
export function useMotionEvents(source: MotionEventsSource, enabled: boolean) {
  return useQuery({
    queryKey: eventsKey(source),
    queryFn: () => fetchEvents(source),
    enabled,
    // No events yet (404) or events that could not be worked out (409) will not change on a retry.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 404 || error.status === 409)) &&
      failureCount < 1,
  });
}

/** Queues the motion trace of a graphic (SND-002). Local and free. Returns the trace job's id. */
export function useTraceGraphic(source: MotionEventsSource) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The trace was not started", errorShownInline: true },
    mutationFn: async () => {
      const result =
        source.kind === "lab"
          ? await api.POST("/api/lab/graphics/renders/{render_id}/trace", {
              params: { path: { render_id: source.renderId } },
            })
          : await api.POST("/api/projects/{project_id}/graphics/attempts/{attempt_id}/trace", {
              params: { path: { project_id: source.projectId, attempt_id: source.attemptId } },
            });
      const { data, error, response } = result;
      if (!data) {
        throw new ApiError(
          detailMessage(error, `The trace was not started (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data.job_id;
    },
    onSuccess: () => invalidateAfterJobAction(queryClient),
  });
}

/** Reads the graphic and its events again: called when its trace job has finished. */
export function useRefreshTracedGraphic(source: MotionEventsSource) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: graphicKey(source) }),
      queryClient.invalidateQueries({ queryKey: eventsKey(source) }),
    ]);
}

/**
 * Makes the graphic's sound preview again (SND-006), from today's kit: its video with the planned
 * sounds. Local and free. Returns the preview job's id.
 */
export function useMakeSoundPreview(source: MotionEventsSource) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The sound preview was not started", errorShownInline: true },
    mutationFn: async () => {
      const result =
        source.kind === "lab"
          ? await api.POST("/api/lab/graphics/renders/{render_id}/sounds", {
              params: { path: { render_id: source.renderId } },
            })
          : await api.POST("/api/projects/{project_id}/graphics/attempts/{attempt_id}/sounds", {
              params: { path: { project_id: source.projectId, attempt_id: source.attemptId } },
            });
      const { data, error, response } = result;
      if (!data) {
        throw new ApiError(
          detailMessage(error, `The sound preview was not started (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data.job_id;
    },
    onSuccess: () => invalidateAfterJobAction(queryClient),
  });
}
