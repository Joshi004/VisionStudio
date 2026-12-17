import { useRef } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { generationRequestsKey } from "./generationRequests";
import { invalidateAfterJobAction } from "./jobs";
import { ACTIVE_POLL_MS } from "./polling";
import { isValidProjectId, refreshProject } from "./projects";
import type { components } from "./schema";
import { anySceneActive, sceneQuery } from "./sceneQuery";
import type { OpenScene } from "./sceneQuery";
import { useShotDefinitions } from "./shotDefinitions";

export type ShotPrompts = components["schemas"]["ShotPromptsOut"];
export type SceneShotPrompts = components["schemas"]["SceneShotPromptsOut"];
export type ShotPromptEntry = components["schemas"]["ShotPromptEntryOut"];
export type ShotPromptContent = components["schemas"]["ShotPromptContentOut"];
export type PromptSubject = components["schemas"]["PromptSubjectOut"];
export type PromptSpeaker = components["schemas"]["PromptSpeakerOut"];
export type ShotPromptsRun = components["schemas"]["ShotPromptsRunManyOut"];

/**
 * How long the prompts keep being asked for after a definition job last ran. The server queues
 * a shot's compile job a moment after its request is planned, which is a moment after its
 * definition job finishes, so the page must not stop asking the instant nothing runs.
 */
const GRACE_MS = 15_000;

/**
 * The shot-prompt query of a project. It starts with the generation requests' key (and so the
 * shot references' and the shot definitions'), so whatever refreshes those (pressing Define,
 * Select references or Plan, saving the story) refreshes this too: a prompt is compiled from
 * its shot's request.
 */
export function shotPromptsKey(projectId: number) {
  return [...generationRequestsKey(projectId), "prompts"] as const;
}

/** The prompt lists themselves, one for each open scene (and one for none). */
export function shotPromptsSceneKey(projectId: number) {
  return [...shotPromptsKey(projectId), "scene"] as const;
}

async function fetchShotPrompts(projectId: number, sceneId: OpenScene) {
  const { data, error, response } = await api.GET(
    "/api/projects/{project_id}/shot-prompts",
    {
      params: {
        path: { project_id: projectId },
        query: sceneQuery(sceneId),
      },
    },
  );
  if (!data) {
    throw new ApiError(
      detailMessage(
        error,
        `Could not load the shot prompts (HTTP ${response.status}).`,
      ),
      response.status,
    );
  }
  return data;
}

/**
 * Where each shot's compiled prompt stands. A compile job is queued by the server right after a
 * shot's request is planned, so it is loaded again every few seconds while a compile job (or a
 * definition job) is waiting or running, and for a short while after.
 *
 * Every scene is listed with a summary of its shots; the shots themselves are loaded for the
 * open scene only (`sceneId`), or for none (null).
 */
export function useShotPrompts(projectId: number, sceneId: OpenScene) {
  const lastActive = useRef(0);
  const definitionsActive = anySceneActive(
    useShotDefinitions(projectId, null).data?.entries,
  );
  return useQuery({
    queryKey: [...shotPromptsSceneKey(projectId), sceneId],
    queryFn: () => fetchShotPrompts(projectId, sceneId),
    enabled: isValidProjectId(projectId),
    placeholderData: keepPreviousData,
    refetchInterval: (current) => {
      const promptsActive = anySceneActive(current.state.data?.entries);
      if (promptsActive || definitionsActive) {
        lastActive.current = Date.now();
        return ACTIVE_POLL_MS;
      }
      return Date.now() - lastActive.current < GRACE_MS
        ? ACTIVE_POLL_MS
        : false;
    },
  });
}

/** A refusal can mean something changed, so the jobs are loaded again as well. */
function refreshAfterRun(queryClient: QueryClient, projectId: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: shotPromptsKey(projectId) }),
    invalidateAfterJobAction(queryClient),
  ]);
}

function startError(error: unknown, status: number): ApiError {
  return new ApiError(
    detailMessage(error, `Could not start the shot prompt (HTTP ${status}).`),
    status,
  );
}

/** "Compile all": starts a job for every shot that has a planned request and no current prompt. */
export function useCompileAllPrompts(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the shot prompts" },
    mutationFn: async () => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/shot-prompts/run",
        { params: { path: { project_id: projectId } } },
      );
      if (!data) {
        throw startError(error, response.status);
      }
      return data;
    },
    onSettled: () => refreshAfterRun(queryClient, projectId),
  });
}

/** Starts the jobs that compile every shot of one scene that has no current prompt. */
export function useCompileScenePrompts(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the shot prompts" },
    mutationFn: async (sceneId: string) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/shot-prompts/{scene_id}/run",
        { params: { path: { project_id: projectId, scene_id: sceneId } } },
      );
      if (!data) {
        throw startError(error, response.status);
      }
      return data;
    },
    onSettled: () => refreshAfterRun(queryClient, projectId),
  });
}

type CompileOneTarget = {
  sceneId: string;
  shotId: string;
  confirmReplaceManual: boolean;
  feedback?: string;
};

async function postCompileOne(projectId: number, target: CompileOneTarget) {
  const { data, error, response } = await api.POST(
    "/api/projects/{project_id}/shot-prompts/{scene_id}/{shot_id}/run",
    {
      params: {
        path: {
          project_id: projectId,
          scene_id: target.sceneId,
          shot_id: target.shotId,
        },
      },
      body: {
        confirm_replace_manual: target.confirmReplaceManual,
        feedback: target.feedback,
      },
    },
  );
  if (!data) {
    throw startError(error, response.status);
  }
  return data;
}

/**
 * Starts the job that compiles one shot's prompt. `confirmReplaceManual` is true only after the
 * user agreed to add a prompt from the model on top of one they wrote. `feedback` is the user's
 * note on the newest prompt: the prompt is then written again with the note. Nothing is sent to
 * the video model by it.
 */
export function useCompileOnePrompt(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the shot prompt" },
    mutationFn: (target: CompileOneTarget) => postCompileOne(projectId, target),
    onSettled: () => refreshAfterRun(queryClient, projectId),
  });
}

/** The same as a plain request (UX-019: the clips review and the storyboard, per shot). */
export async function requestCompileOnePrompt(
  queryClient: QueryClient,
  projectId: number,
  target: CompileOneTarget,
) {
  try {
    return await postCompileOne(projectId, target);
  } finally {
    await refreshAfterRun(queryClient, projectId);
  }
}

/** Saves one shot's edited prompt pieces as its next version, written by the user. */
export function useSaveShotPrompt(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not save the shot prompt", errorShownInline: true },
    mutationFn: async (input: {
      sceneId: string;
      shotId: string;
      pieces: Record<string, string>;
    }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/shot-prompts/{scene_id}/{shot_id}",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              shot_id: input.shotId,
            },
          },
          body: { pieces: input.pieces },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(
            error,
            `Could not save the shot prompt (HTTP ${response.status}).`,
          ),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => refreshProject(queryClient, projectId),
  });
}
