import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { invalidateAfterJobAction } from "./jobs";
import { ACTIVE_POLL_MS, isJobActive } from "./polling";
import { PROJECTS_KEY, isValidProjectId, refreshProject } from "./projects";
import type { components } from "./schema";
import { shotGraphicsKey, type GraphicRef } from "./shotGraphics";

export type GraphicBriefsState = components["schemas"]["GraphicBriefsState"];
export type GraphicBriefScene = components["schemas"]["GraphicBriefSceneOut"];
export type GraphicShot = components["schemas"]["GraphicShotOut"];
/** A graphic over words the owner suggested a graphic for (OVL-004), read like a graphic shot. */
export type GraphicOverlay = components["schemas"]["GraphicBriefOverlayOut"];
export type GraphicShotBrief = components["schemas"]["BriefOut"];
/** The answer to a brief edited by hand (REV-007). */
export type ManualBriefSaved = components["schemas"]["GraphicBriefManualOut"];

/**
 * Every graphic brief query of a project starts with this key. It also starts with the project's
 * own key, so saving the project's settings (which refreshes the project) refreshes the panel.
 */
export function graphicBriefsKey(projectId: number) {
  return [...PROJECTS_KEY, projectId, "graphic-briefs"] as const;
}

async function fetchGraphicBriefs(projectId: number) {
  const { data, error, response } = await api.GET("/api/projects/{project_id}/graphic-briefs", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the graphic briefs (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * The graphic shots of every scene with their briefs. It is loaded again every few seconds while
 * the job of any shot is waiting or running.
 */
export function useGraphicBriefs(projectId: number) {
  return useQuery({
    queryKey: graphicBriefsKey(projectId),
    queryFn: () => fetchGraphicBriefs(projectId),
    enabled: isValidProjectId(projectId),
    refetchInterval: (query) =>
      query.state.data?.scenes.some(
        (scene) =>
          scene.shots.some((shot) => isJobActive(shot.job)) ||
          scene.overlays.some((overlay) => isJobActive(overlay.job)),
      )
        ? ACTIVE_POLL_MS
        : false,
  });
}

/**
 * What a brief run sends: the owner's note on the newest brief, and whether the job makes the
 * graphic once the brief is saved (**Redo…**, REV-008), with the same note.
 */
function runBody(input: { feedback?: string; thenMake?: boolean }) {
  return {
    feedback: input.feedback ?? null,
    then_make: input.thenMake ?? false,
  };
}

/**
 * After a brief run: the briefs, the graphics (whose cards show the brief being written) and the
 * jobs.
 */
function afterRun(queryClient: QueryClient, projectId: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: graphicBriefsKey(projectId) }),
    queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
    invalidateAfterJobAction(queryClient),
  ]);
}

/**
 * Starts the job that writes the brief of one graphic, shot or overlay (the review screen's
 * **Regenerate with a note…**, a new brief then the graphic). Resolves once the lists are loaded
 * again.
 */
export async function requestRunGraphicBrief(
  queryClient: QueryClient,
  projectId: number,
  ref: GraphicRef,
  input: { feedback?: string; thenMake?: boolean },
) {
  const body = runBody(input);
  const { data, error, response } = ref.overlay
    ? await api.POST("/api/projects/{project_id}/graphic-briefs/{scene_id}/overlays/{overlay_id}/run", {
        params: { path: { project_id: projectId, scene_id: ref.sceneId, overlay_id: ref.itemId } },
        body,
      })
    : await api.POST("/api/projects/{project_id}/graphic-briefs/{scene_id}/{shot_id}/run", {
        params: { path: { project_id: projectId, scene_id: ref.sceneId, shot_id: ref.itemId } },
        body,
      });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not start the graphic brief (HTTP ${response.status}).`),
      response.status,
    );
  }
  await afterRun(queryClient, projectId);
  return data;
}

/**
 * Starts the job that writes the brief of one graphic shot. `feedback` is the owner's note on the
 * newest brief of the shot; leave it out for a plain run. `thenMake`: the job makes the graphic
 * once the brief is saved (REV-008).
 */
export function useRunGraphicBrief(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the graphic brief" },
    mutationFn: async (input: {
      sceneId: string;
      shotId: string;
      feedback?: string;
      thenMake?: boolean;
    }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/graphic-briefs/{scene_id}/{shot_id}/run",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              shot_id: input.shotId,
            },
          },
          body: runBody(input),
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not start the graphic brief (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => afterRun(queryClient, projectId),
  });
}

/**
 * Starts the job that writes the brief of one graphic overlay. `overlayId` is the overlay's
 * `{first}-{last}` in its scene. `feedback` is the owner's note on its newest brief, and
 * `thenMake` whether the graphic is made after it (REV-008).
 */
export function useRunOverlayBrief(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the graphic brief" },
    mutationFn: async (input: {
      sceneId: string;
      overlayId: string;
      feedback?: string;
      thenMake?: boolean;
    }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/graphic-briefs/{scene_id}/overlays/{overlay_id}/run",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              overlay_id: input.overlayId,
            },
          },
          body: runBody(input),
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not start the graphic brief (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => afterRun(queryClient, projectId),
  });
}

/** What the owner saves when they edit a brief by hand (REV-007). */
export type ManualBriefInput = {
  sceneId: string;
  /** The shot's id, or the overlay's `{first}-{last}` when `overlay` is true. */
  itemId: string;
  overlay: boolean;
  /** The whole brief: kind, intent, visual_brief, facts, derived, beats (no beat times). */
  content: Record<string, unknown>;
  /** The version that was edited; the server refuses (409) when it is no longer the newest. */
  baseVersion: number;
  /** Make the graphic from the saved brief at once (a paid call). */
  thenMake?: boolean;
};

async function saveManualBrief(projectId: number, input: ManualBriefInput) {
  const body = {
    content: input.content,
    base_version: input.baseVersion,
    then_make: input.thenMake ?? false,
  };
  const { data, error, response } = input.overlay
    ? await api.POST(
        "/api/projects/{project_id}/graphic-briefs/{scene_id}/overlays/{overlay_id}/manual",
        {
          params: {
            path: { project_id: projectId, scene_id: input.sceneId, overlay_id: input.itemId },
          },
          body,
        },
      )
    : await api.POST("/api/projects/{project_id}/graphic-briefs/{scene_id}/{shot_id}/manual", {
        params: {
          path: { project_id: projectId, scene_id: input.sceneId, shot_id: input.itemId },
        },
        body,
      });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not save the brief (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * Saves the owner's edit of the newest brief of a graphic shot or overlay as the next version
 * (REV-007), checked like the model's, and may start a new graphic from it. Refreshes the
 * whole project: the briefs, the graphics and the board all read the newest brief.
 */
export function useSaveManualBrief(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not save the brief", errorShownInline: true },
    mutationFn: (input: ManualBriefInput) => saveManualBrief(projectId, input),
    onSuccess: (_data, input) =>
      Promise.all([
        refreshProject(queryClient, projectId),
        input.thenMake
          ? invalidateAfterJobAction(queryClient)
          : Promise.resolve(),
      ]),
  });
}
