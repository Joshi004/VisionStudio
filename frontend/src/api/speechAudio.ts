import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { invalidateAfterJobAction } from "./jobs";
import { ACTIVE_POLL_MS } from "./polling";
import { PROJECTS_KEY, isValidProjectId } from "./projects";
import type { components } from "./schema";

export type SpeechAudio = components["schemas"]["SpeechAudioStateOut"];
export type SpeechSceneAudio = components["schemas"]["SpeechSceneAudioOut"];
export type SpeechUnitAudio = components["schemas"]["SpeechUnitAudioOut"];
export type SpeechTake = components["schemas"]["SpeechTakeOut"];
export type SpeechAudioRunAll = components["schemas"]["SpeechAudioRunAllOut"];
export type SceneSpeechWords = components["schemas"]["SceneSpeechWordsOut"];
export type SpeechWords = components["schemas"]["SpeechWordsOut"];
export type TakeSource = SpeechSceneAudio["take_source"];

/**
 * Every speech-audio query of a project starts with this key (and the project's own), so saving
 * the story refreshes the "out of date" state too. Planning the units again changes it as well,
 * so `api/speechUnits.ts` refreshes it.
 */
export function speechAudioKey(projectId: number) {
  return [...PROJECTS_KEY, projectId, "speech-audio"] as const;
}

type WordTiming = NonNullable<SpeechUnitAudio["word_timing"]>;

/** A recording timed from what was heard although fewer words matched than the threshold. */
export function isPoorMatch(timing: WordTiming): boolean {
  return (
    timing.status === "timed" &&
    timing.match_percent !== null &&
    timing.threshold !== null &&
    timing.match_percent < timing.threshold
  );
}

/** The measured length of a unit's audio, or of every unit that has some, in seconds. */
export function measuredSeconds(units: SpeechUnitAudio[]): number {
  return units.reduce(
    (sum, unit) => sum + (unit.audio?.measured_seconds ?? 0),
    0,
  );
}

async function fetchSpeechAudio(projectId: number) {
  const { data, error, response } = await api.GET(
    "/api/projects/{project_id}/speech-audio",
    { params: { path: { project_id: projectId } } },
  );
  if (!data) {
    throw new ApiError(
      detailMessage(
        error,
        `Could not load the speech audio (HTTP ${response.status}).`,
      ),
      response.status,
    );
  }
  return data;
}

/**
 * Where the audio of every speech unit stands (and of every scene's take, for a continuous
 * explainer). It is loaded again every few seconds while any unit or take is being made, or a
 * unit's words are being timed.
 */
export function useSpeechAudio(projectId: number) {
  return useQuery({
    queryKey: speechAudioKey(projectId),
    queryFn: () => fetchSpeechAudio(projectId),
    enabled: isValidProjectId(projectId),
    refetchInterval: (current) =>
      current.state.data?.scenes.some(
        (scene) =>
          scene.take?.status === "in_progress" ||
          scene.take?.word_timing?.status === "in_progress" ||
          scene.other_take?.status === "in_progress" ||
          scene.other_take?.word_timing?.status === "in_progress" ||
          scene.units.some(
            (unit) =>
              unit.status === "in_progress" ||
              unit.word_timing?.status === "in_progress",
          ),
      )
        ? ACTIVE_POLL_MS
        : false,
  });
}

/**
 * The timed words of one scene's stored speech (UX-021): the take in use and the other take,
 * where each unit sits in the take in use, and each unit's words for a project that speaks unit
 * by unit. Read-only; loaded for the open scene only, and again whenever the speech state is
 * refreshed (its key starts with the speech audio's).
 */
export function useSceneSpeechWords(projectId: number, sceneId: string | null, enabled = true) {
  return useQuery({
    queryKey: [...speechAudioKey(projectId), "words", sceneId] as const,
    queryFn: async () => {
      const { data, error, response } = await api.GET(
        "/api/projects/{project_id}/speech-audio/{scene_id}/words",
        { params: { path: { project_id: projectId, scene_id: sceneId ?? "" } } },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not load the timed words (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    enabled: enabled && sceneId !== null && isValidProjectId(projectId),
    staleTime: 30_000,
  });
}

/** A refusal can mean something changed, so the state is loaded again either way. */
function refreshAfterRun(queryClient: QueryClient, projectId: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: speechAudioKey(projectId) }),
    invalidateAfterJobAction(queryClient),
  ]);
}

/** "Make all": starts the speech of every unit that has no current audio. */
export function useMakeAllSpeech(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the speech" },
    mutationFn: async () => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/speech-audio/run",
        { params: { path: { project_id: projectId } } },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(
            error,
            `Could not start the speech (HTTP ${response.status}).`,
          ),
          response.status,
        );
      }
      return data;
    },
    onSettled: () => refreshAfterRun(queryClient, projectId),
  });
}

/** Starts the speech of one unit (a fresh one, also after a failure or when it is made). */
export function useMakeOneSpeech(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the speech" },
    mutationFn: async (input: { sceneId: string; unitId: string }) => {
      const { data, error, response } = await api.POST(
        "/api/projects/{project_id}/speech-audio/{scene_id}/{unit_id}/run",
        {
          params: {
            path: {
              project_id: projectId,
              scene_id: input.sceneId,
              unit_id: input.unitId,
            },
          },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(
            error,
            `Could not start the speech (HTTP ${response.status}).`,
          ),
          response.status,
        );
      }
      return data;
    },
    onSettled: () => refreshAfterRun(queryClient, projectId),
  });
}

/**
 * Starts the take of one scene of a continuous explainer (again, also after a failure). Also used
 * by the bulk Generate, which reports each failure itself.
 */
export async function startSceneTake(projectId: number, sceneId: string) {
  const { data, error, response } = await api.POST(
    "/api/projects/{project_id}/speech-audio/{scene_id}/take/run",
    { params: { path: { project_id: projectId, scene_id: sceneId } } },
  );
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not start the take (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/** `startSceneTake` for one scene, with the error toast. */
export function useMakeSceneTake(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not start the take" },
    mutationFn: (input: { sceneId: string }) => startSceneTake(projectId, input.sceneId),
    onSettled: () => refreshAfterRun(queryClient, projectId),
  });
}

/**
 * Switches one scene of a recorded explainer between its recorded take and its generated take
 * (REC-007). Nothing is made and nothing is deleted. Also used by the bulk switch, which reports
 * each failure in its own result.
 */
export async function putSceneTakeSource(
  projectId: number,
  sceneId: string,
  source: TakeSource,
): Promise<void> {
  const { error, response } = await api.PUT(
    "/api/projects/{project_id}/speech-audio/{scene_id}/take/source",
    {
      params: { path: { project_id: projectId, scene_id: sceneId } },
      body: { source },
    },
  );
  // The answer has no body (204), so success is the status and not `data`.
  if (!response.ok) {
    throw new ApiError(
      detailMessage(error, `Could not switch the take (HTTP ${response.status}).`),
      response.status,
    );
  }
}

/** The speech state (and the words) are loaded again after takes were switched elsewhere. */
export function refreshSpeechAudio(queryClient: QueryClient, projectId: number) {
  return refreshAfterRun(queryClient, projectId);
}

/** `putSceneTakeSource` for one scene, with the error toast. */
export function useSetSceneTakeSource(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not switch the take" },
    mutationFn: (input: { sceneId: string; source: TakeSource }) =>
      putSceneTakeSource(projectId, input.sceneId, input.source),
    onSettled: () => refreshAfterRun(queryClient, projectId),
  });
}
