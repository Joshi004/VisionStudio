import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { invalidateAfterJobAction } from "./jobs";
import { ACTIVE_POLL_MS, isJobActive } from "./polling";
import { uploadError } from "./projects";
import type { components } from "./schema";

export type VoiceLabRun = components["schemas"]["LabVoiceRunOut"];
export type VoiceLabRunCreate = components["schemas"]["LabVoiceRunCreate"];
export type Voice = components["schemas"]["VoiceOut"];
export type VoiceUpdate = components["schemas"]["VoiceUpdate"];
export type VoiceDeletionPreview = components["schemas"]["VoiceDeletionPreviewOut"];

/** The backend's own limit. The server stays the judge; this only avoids a pointless upload. */
export const VOICE_UPLOAD_MAX_MB = 50;

const PAGE_SIZE = 20;

/** Every Voice lab query starts with this key. */
export const VOICE_LAB_KEY = ["lab", "voices"] as const;
const runsKey = [...VOICE_LAB_KEY, "runs"] as const;
/** The saved voices. The Character lab uses them too, so it is a key of its own. */
export const VOICES_KEY = ["voices"] as const;

async function fetchRuns(beforeId: number | undefined) {
  const { data, error, response } = await api.GET("/api/lab/voices/runs", {
    params: { query: { before_id: beforeId, limit: PAGE_SIZE } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the runs (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * The runs, newest first, a page at a time. They are loaded again every few seconds while any
 * of them is waiting or running, so a speech appears by itself when it is done.
 */
export function useVoiceLabRuns() {
  return useInfiniteQuery({
    queryKey: runsKey,
    queryFn: ({ pageParam }) => fetchRuns(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.length === PAGE_SIZE ? last[last.length - 1].id : undefined),
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) => page.some((run) => isJobActive(run.job)))
        ? ACTIVE_POLL_MS
        : false,
  });
}

async function fetchRun(runId: number) {
  const { data, error, response } = await api.GET("/api/lab/voices/runs/{run_id}", {
    params: { path: { run_id: runId } },
  });
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the speech (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * One run, for a page that follows a single speech (a character's voice audition). Nothing is
 * loaded while `runId` is null. It is loaded again every few seconds while the run is waiting
 * or running.
 */
export function useVoiceLabRun(runId: number | null) {
  return useQuery(voiceLabRunQuery(runId));
}

/** The query behind `useVoiceLabRun`, so several runs can be followed with `useQueries`. */
export function voiceLabRunQuery(runId: number | null) {
  return {
    queryKey: [...VOICE_LAB_KEY, "run", runId],
    queryFn: () => fetchRun(runId as number),
    enabled: runId !== null,
    refetchInterval: (query: { state: { data?: VoiceLabRun } }) =>
      isJobActive(query.state.data?.job) ? ACTIVE_POLL_MS : false,
  };
}

/** Starts one run and returns at once. A run is a paid remote server job of one to three minutes. */
export function useCreateVoiceLabRun() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The run was not started" },
    mutationFn: async (body: VoiceLabRunCreate) => {
      const { data, error, response } = await api.POST("/api/lab/voices/runs", { body });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `The run was not started (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    // A new job: the runs, the job lists and the banner's waiting count all change.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: runsKey }),
        invalidateAfterJobAction(queryClient),
      ]),
  });
}

async function fetchVoices() {
  const { data, response } = await api.GET("/api/voices");
  if (!data) {
    throw new ApiError(`Could not load the voices (HTTP ${response.status}).`, response.status);
  }
  return data;
}

/** The saved voices, newest first. */
export function useVoices() {
  return useQuery({ queryKey: VOICES_KEY, queryFn: fetchVoices });
}

/**
 * Saves a recording as a voice. The recording is the request body; its name and what it
 * says go in the query.
 */
export function useUploadVoice() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "Could not upload the voice" },
    mutationFn: async (input: { file: File; name: string; transcript: string }) => {
      if (input.file.size > VOICE_UPLOAD_MAX_MB * 1024 * 1024) {
        throw new ApiError(`The recording is larger than ${VOICE_UPLOAD_MAX_MB} MB.`, 413);
      }
      const query = new URLSearchParams({ name: input.name, transcript: input.transcript });
      const response = await fetch(`/api/voices?${query.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: input.file,
      });
      if (!response.ok) {
        throw await uploadError(response);
      }
      return (await response.json()) as Voice;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: VOICES_KEY }),
  });
}

/** Saves the speech of a finished run as a voice. */
export function useSaveRunAsVoice() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The voice was not saved" },
    mutationFn: async (input: { runId: number; name: string; transcript: string }) => {
      const { data, error, response } = await api.POST(
        "/api/lab/voices/runs/{run_id}/save-voice",
        {
          params: { path: { run_id: input.runId } },
          body: { name: input.name, transcript: input.transcript },
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `The voice was not saved (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: VOICES_KEY }),
  });
}

/** Changes a voice's name and/or transcript. */
export function useUpdateVoice() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The voice was not saved" },
    mutationFn: async (input: { voiceId: number; body: VoiceUpdate }) => {
      const { data, error, response } = await api.PATCH("/api/voices/{voice_id}", {
        params: { path: { voice_id: input.voiceId } },
        body: input.body,
      });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `The voice was not saved (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: VOICES_KEY }),
  });
}

/** Changes a voice's name and/or transcript, with no cache handling (bulk Undo, rename). */
export async function requestUpdateVoice(voiceId: number, body: VoiceUpdate): Promise<Voice> {
  const { data, error, response } = await api.PATCH("/api/voices/{voice_id}", {
    params: { path: { voice_id: voiceId } },
    body,
  });
  if (!data) {
    throw new ApiError(detailMessage(error, `The voice was not saved (HTTP ${response.status}).`), response.status);
  }
  return data;
}

/**
 * Where a saved voice is still used and why it cannot be deleted now (UX-030, B-8). Read when
 * the delete dialog opens and never kept: who speaks with a voice can change at any time.
 */
export function voiceDeletionPreviewQuery(voiceId: number | null) {
  return {
    queryKey: [...VOICES_KEY, "deletion-preview", voiceId],
    queryFn: async (): Promise<VoiceDeletionPreview> => {
      const { data, error, response } = await api.GET("/api/voices/{voice_id}/deletion-preview", {
        params: { path: { voice_id: voiceId as number } },
      });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not read where the voice is used (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    enabled: voiceId !== null,
    gcTime: 0,
  };
}

/** Where a saved voice is used: the drawer's "Used by" line. */
export function useVoiceDeletionPreview(voiceId: number | null) {
  return useQuery({ ...voiceDeletionPreviewQuery(voiceId), gcTime: 30_000 });
}

/**
 * Deletes a saved voice for good, with no cache handling (the `DeleteDialog` runs it item by
 * item). Refused (409) while a character or a project's narrator speaks with it.
 */
export async function requestDeleteVoice(voiceId: number): Promise<void> {
  const { error, response } = await api.DELETE("/api/voices/{voice_id}", {
    params: { path: { voice_id: voiceId } },
  });
  if (!response.ok) {
    throw new ApiError(detailMessage(error, `The voice was not deleted (HTTP ${response.status}).`), response.status);
  }
}
