import { useQuery, type QueryClient } from "@tanstack/react-query";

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

/**
 * One graphic of the graphics state: a graphic shot (`itemId` is its shot id) or a graphic
 * overlay (`overlay`, `itemId` its `{first}-{last}`). The requests below take either.
 */
export type GraphicRef = { sceneId: string; itemId: string; overlay: boolean };

/** The path parameters of one graphic's request. */
function refPath(projectId: number, ref: GraphicRef) {
  return ref.overlay
    ? { project_id: projectId, scene_id: ref.sceneId, overlay_id: ref.itemId }
    : { project_id: projectId, scene_id: ref.sceneId, shot_id: ref.itemId };
}

function failure(error: unknown, response: Response, what: string): ApiError {
  return new ApiError(detailMessage(error, `${what} (HTTP ${response.status}).`), response.status);
}

/** Loads the graphics again, and with `jobs` the jobs and the board; resolves once they are in. */
export function refreshGraphics(queryClient: QueryClient, projectId: number, what: { jobs?: boolean; board?: boolean } = {}) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: shotGraphicsKey(projectId) }),
    what.board ? queryClient.invalidateQueries({ queryKey: pipelineBoardKey(projectId) }) : null,
    what.jobs ? invalidateAfterJobAction(queryClient) : null,
  ]);
}

/**
 * Makes what is missing for one graphic (the same start the pipeline's run uses): one paid call
 * for each version that has no current video.
 */
export async function requestMakeGraphic(queryClient: QueryClient, projectId: number, ref: GraphicRef) {
  const { data, error, response } = ref.overlay
    ? await api.POST("/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/run", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; overlay_id: string } },
      })
    : await api.POST("/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/run", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; shot_id: string } },
      });
  if (!data) throw failure(error, response, "Could not make the graphics");
  await refreshGraphics(queryClient, projectId, { jobs: true });
  return data;
}

/**
 * The body of **Regenerate with a note…** (REV-005): the note, and the attempt the owner was
 * looking at. Undefined (no body) for a plain **Regenerate**.
 */
function askBody(input: { note?: string; fromAttempt?: number | null }) {
  return input.note === undefined ? undefined : { note: input.note, from_attempt: input.fromAttempt ?? null };
}

/**
 * A paid model call: writes one graphic again as a new try, from the same brief. With `note`,
 * the model is given the owner's note on the try `fromAttempt` (REV-005).
 */
export async function requestAskGraphicAgain(
  queryClient: QueryClient,
  projectId: number,
  ref: GraphicRef,
  input: { note?: string; fromAttempt?: number | null } = {},
) {
  const body = askBody(input);
  const { data, error, response } = ref.overlay
    ? await api.POST("/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/ask-again", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; overlay_id: string } },
        body,
      })
    : await api.POST("/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/ask-again", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; shot_id: string } },
        body,
      });
  if (!data) throw failure(error, response, "Could not start a new try");
  await refreshGraphics(queryClient, projectId, { jobs: true });
  return data;
}

/**
 * What the video uses for one graphic: one try of any brief (**Use this**, REV-006), which holds
 * across new briefs while it fits, or `null` for the newest current try.
 */
export async function requestSetGraphicChoice(
  queryClient: QueryClient,
  projectId: number,
  ref: GraphicRef,
  attemptId: number | null,
) {
  const body = { attempt_id: attemptId };
  const { data, error, response } = ref.overlay
    ? await api.PUT("/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/choice", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; overlay_id: string } },
        body,
      })
    : await api.PUT("/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/choice", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; shot_id: string } },
        body,
      });
  try {
    if (!data) throw failure(error, response, "Could not choose what the video uses");
    return data;
  } finally {
    await refreshGraphics(queryClient, projectId, { jobs: true });
  }
}

/**
 * Marks a graphic as reviewed, or removes the mark (REV-003). The server records the video it
 * uses now; the mark lapses when that changes. The board's "n of m graphics reviewed" follows.
 */
export async function requestSetGraphicReviewed(
  queryClient: QueryClient,
  projectId: number,
  ref: GraphicRef,
  reviewed: boolean,
) {
  const body = { reviewed };
  const { data, error, response } = ref.overlay
    ? await api.PUT("/api/projects/{project_id}/graphics/{scene_id}/overlays/{overlay_id}/reviewed", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; overlay_id: string } },
        body,
      })
    : await api.PUT("/api/projects/{project_id}/graphics/{scene_id}/{shot_id}/reviewed", {
        params: { path: refPath(projectId, ref) as { project_id: number; scene_id: string; shot_id: string } },
        body,
      });
  if (!data) {
    await refreshGraphics(queryClient, projectId, { board: true });
    throw failure(error, response, "Could not change the reviewed mark");
  }
  // The answer is the new mark: it is shown at once, and the reload (with the board's count)
  // follows without holding the decision up, so its undo is ready as soon as it is saved.
  queryClient.setQueryData<ShotGraphicsState>(shotGraphicsKey(projectId), (state) =>
    state === undefined
      ? state
      : {
          ...state,
          scenes: state.scenes.map((scene) =>
            scene.id !== ref.sceneId
              ? scene
              : ref.overlay
                ? {
                    ...scene,
                    overlays: scene.overlays.map((one) =>
                      one.id === ref.itemId ? { ...one, reviewed: data.reviewed, review_lapsed: data.review_lapsed } : one,
                    ),
                  }
                : {
                    ...scene,
                    shots: scene.shots.map((one) =>
                      one.id === ref.itemId ? { ...one, reviewed: data.reviewed, review_lapsed: data.review_lapsed } : one,
                    ),
                  },
          ),
        },
  );
  void refreshGraphics(queryClient, projectId, { board: true });
  return data;
}
