import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { invalidateAfterJobAction } from "./jobs";
import { pipelineBoardKey } from "./pipelineBoard";
import { ACTIVE_POLL_MS } from "./polling";
import { PROJECTS_KEY, isValidProjectId } from "./projects";
import type { components } from "./schema";

export type ShotGraphicsState = components["schemas"]["ShotGraphicsStateOut"];
export type ShotGraphicScene = components["schemas"]["ShotGraphicSceneOut"];
export type ShotGraphic = components["schemas"]["ShotGraphicShotOut"];
/** A graphic overlay (OVL-004), read like a graphic shot. */
export type ShotGraphicOverlay = components["schemas"]["ShotGraphicOverlayOut"];
export type ShotGraphicEngine = components["schemas"]["ShotGraphicEngineOut"];
export type ShotGraphicAttempt = components["schemas"]["ShotGraphicAttemptOut"];
export type ShotGraphicEngineKey = ShotGraphicEngine["key"];

/** The body of a pick: one try (REV-006), or `null` for Automatic. */
function choiceBody(input: { attemptId: number | null }) {
  return { attempt_id: input.attemptId };
}

/**
 * Every graphics query of a project starts with this key. It also starts with the project's own
 * key, so saving the project's settings (which refreshes the project) refreshes the panel.
 */
export function shotGraphicsKey(projectId: number) {
  return [...PROJECTS_KEY, projectId, "graphics"] as const;
}

async function fetchShotGraphics(projectId: number) {
  const { data, error, response } = await api.GET("/api/projects/{project_id}/graphics", {
    params: { path: { project_id: projectId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the graphics (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/** Whether a version of the shot is being written or drawn. */
export function isShotGraphicWorking(shot: ShotGraphic): boolean {
  return shot.status === "working";
}

/**
 * A graphic whose card changes by itself soon: a version is being made, or its brief is being
 * written (after which **Redo…** starts the versions, REV-008).
 */
function isShotGraphicPolled(shot: ShotGraphic): boolean {
  return isShotGraphicWorking(shot) || shot.brief_status === "writing";
}

/**
 * The graphic shots of every scene with the graphic of each. It is loaded again every few
 * seconds while any version of any shot is being written or drawn, or its brief is being written.
 */
export function useShotGraphics(projectId: number) {
  return useQuery({
    queryKey: shotGraphicsKey(projectId),
    queryFn: () => fetchShotGraphics(projectId),
    enabled: isValidProjectId(projectId),
    refetchInterval: (query) =>
      query.state.data?.scenes.some(
        (scene) =>
          scene.shots.some(isShotGraphicPolled) || scene.overlays.some(isShotGraphicPolled),
      )
        ? ACTIVE_POLL_MS
        : false,
  });
}

/** Makes what is missing for one graphic shot (the same start the pipeline's run uses). */
export function useMakeShotGraphics(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not make the graphics" },
    mutationFn: async (input: { sceneId: string; shotId: string }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/run",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              shot_id: input.shotId,
            },
          },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not make the graphics (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}

/**
 * The body of **New try with a note…** (REV-005): the note, and the attempt the owner was looking
 * at. Undefined (no body) for a plain **New try**.
 */
function askBody(input: { note?: string; fromAttempt?: number }) {
  return input.note === undefined
    ? undefined
    : { note: input.note, from_attempt: input.fromAttempt ?? null };
}

/**
 * A paid model call: makes the graphic of one shot again as a new attempt, from the same brief.
 * With `note`, the model is given the owner's note on the attempt `fromAttempt` (REV-005).
 */
export function useAskGraphicAgain(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start a new try" },
    mutationFn: async (input: {
      sceneId: string;
      shotId: string;
      note?: string;
      fromAttempt?: number;
    }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/ask-again",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              shot_id: input.shotId,
            },
          },
          body: askBody(input),
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not start a new try (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}

/**
 * What the video uses for one shot: one try of any brief (`attemptId`, **Use this one**,
 * REV-006), which holds across new briefs while it fits, or `null` for Automatic (the newest
 * current video).
 */
export function useSetGraphicChoice(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not change what the video uses" },
    mutationFn: async (input: {
      sceneId: string;
      shotId: string;
      attemptId: number | null;
    }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/choice",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              shot_id: input.shotId,
            },
          },
          body: choiceBody(input),
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not choose what the video uses (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}

/** Makes what is missing for one graphic overlay. `overlayId` is its `{first}-{last}`. */
export function useMakeOverlayGraphics(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not make the graphics" },
    mutationFn: async (input: { sceneId: string; overlayId: string }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/run",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              overlay_id: input.overlayId,
            },
          },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not make the graphics (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}

/**
 * A paid model call: makes the graphic of one overlay again as a new attempt, with the owner's
 * note when there is one (REV-005).
 */
export function useAskOverlayGraphicAgain(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start a new try" },
    mutationFn: async (input: {
      sceneId: string;
      overlayId: string;
      note?: string;
      fromAttempt?: number;
    }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/ask-again",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              overlay_id: input.overlayId,
            },
          },
          body: askBody(input),
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not start a new try (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}

/** `useSetGraphicChoice` for one overlay: one try, or Automatic. */
export function useSetOverlayGraphicChoice(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not change what the video uses" },
    mutationFn: async (input: {
      sceneId: string;
      overlayId: string;
      attemptId: number | null;
    }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/choice",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              overlay_id: input.overlayId,
            },
          },
          body: choiceBody(input),
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not choose what the video uses (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}

/**
 * Marks a graphic shot as reviewed, or removes the mark (REV-003). The server records the video
 * used now; the mark lapses when it changes. The board's "n of m graphics reviewed" is refreshed.
 */
export function useSetGraphicReviewed(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not change the reviewed mark" },
    mutationFn: async (input: { sceneId: string; shotId: string; reviewed: boolean }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/reviewed",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              shot_id: input.shotId,
            },
          },
          body: { reviewed: input.reviewed },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not change the reviewed mark (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        queryClient.invalidateQueries({ queryKey: pipelineBoardKey(projectId) }),
      ]),
  });
}

/** Marks a graphic overlay as reviewed, or removes the mark. `overlayId` is its `{first}-{last}`. */
export function useSetOverlayGraphicReviewed(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not change the reviewed mark" },
    mutationFn: async (input: { sceneId: string; overlayId: string; reviewed: boolean }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/reviewed",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              overlay_id: input.overlayId,
            },
          },
          body: { reviewed: input.reviewed },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not change the reviewed mark (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
        queryClient.invalidateQueries({ queryKey: pipelineBoardKey(projectId) }),
      ]),
  });
}
