import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import { ApiError, detailMessage } from "./errors";
import { invalidateAfterJobAction } from "./jobs";
import { ACTIVE_POLL_MS } from "./polling";
import type { components } from "./schema";

export type SoundKit = components["schemas"]["SoundKitOut"];
export type KitRole = components["schemas"]["KitRoleOut"];
export type KitTake = components["schemas"]["KitTakeOut"];
export type KitSource = components["schemas"]["KitSourceOut"];
export type KitRoleName = KitRole["name"];
export type KitTakeState = KitTake["state"];
export type KitEnergy = NonNullable<KitTake["energy"]>;
export type KitBatchRequest = components["schemas"]["KitBatchIn"];

export const SOUND_KIT_KEY = ["lab", "sound-kit"] as const;

async function fetchSoundKit(): Promise<SoundKit> {
  const { data, error, response } = await api.GET("/api/lab/sound-kit");
  if (!data) {
    throw new ApiError(
      detailMessage(error, `Could not load the sound kit (HTTP ${response.status}).`),
      response.status,
    );
  }
  return data;
}

/**
 * The whole kit: its roles, every take and every source. It is loaded again every few seconds
 * while a sound is being made or sliced.
 */
export function useSoundKit() {
  return useQuery({
    queryKey: SOUND_KIT_KEY,
    queryFn: fetchSoundKit,
    refetchInterval: (query) => (query.state.data?.active ? ACTIVE_POLL_MS : false),
  });
}

function useRefreshAfter() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: SOUND_KIT_KEY }),
      invalidateAfterJobAction(queryClient),
    ]);
}

/**
 * Starts a generate batch: `calls` runs on the GPU server for one role. Only call it from a
 * click the owner confirmed after seeing the number of calls.
 */
export function useStartKitBatch() {
  const refresh = useRefreshAfter();
  return useMutation({
    meta: { errorTitle: "The batch was not started" },
    mutationFn: async (body: KitBatchRequest) => {
      const { data, error, response } = await api.POST("/api/lab/sound-kit/batches", { body });
      if (!data) {
        throw new ApiError(
          detailMessage(error, `The batch was not started (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: refresh,
  });
}

/** Copies the projects' graphic sound effects in as swish candidates. No GPU call. */
export function useCopyAppTakes() {
  const refresh = useRefreshAfter();
  return useMutation({
    meta: { errorTitle: "The sounds were not copied", errorShownInline: true },
    mutationFn: async () => {
      const { data, error, response } = await api.POST("/api/lab/sound-kit/app-takes");
      if (!data) {
        throw new ApiError(
          detailMessage(error, `The sounds were not copied (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: refresh,
  });
}

/** The states the owner sets. Dropping a take deletes it (`useDeleteKitTake`). */
export type KitSettableState = Exclude<KitTakeState, "dropped">;

/** Keeps or puts back one take, with no cache handling (the bulk bar runs it item by item). */
export async function requestSetKitTakeState(takeId: number, state: KitSettableState): Promise<void> {
  const { error, response } = await api.PATCH("/api/lab/sound-kit/takes/{take_id}", {
    params: { path: { take_id: takeId } },
    body: { state },
  });
  if (!response.ok) {
    throw new ApiError(detailMessage(error, `The take was not changed (HTTP ${response.status}).`), response.status);
  }
}

/** Keeps or puts back one take. */
export function useSetKitTakeState() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The take was not changed", errorShownInline: true },
    mutationFn: (input: { takeId: number; state: KitSettableState }) => requestSetKitTakeState(input.takeId, input.state),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SOUND_KIT_KEY }),
  });
}

/** Drops one take for good, with no cache handling (the `DeleteDialog` runs it item by item). */
export async function requestDeleteKitTake(takeId: number): Promise<void> {
  const { error, response } = await api.DELETE("/api/lab/sound-kit/takes/{take_id}", {
    params: { path: { take_id: takeId } },
  });
  if (!response.ok) {
    throw new ApiError(detailMessage(error, `The take was not deleted (HTTP ${response.status}).`), response.status);
  }
}

/** Drops one take for good: its row and its file are deleted. */
export function useDeleteKitTake() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorTitle: "The take was not deleted", errorShownInline: true },
    mutationFn: (takeId: number) => requestDeleteKitTake(takeId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SOUND_KIT_KEY }),
  });
}
