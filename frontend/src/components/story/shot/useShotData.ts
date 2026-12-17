import { useMemo } from "react";

import { useGenerationRequests } from "../../../api/generationRequests";
import { useSceneDefinitions } from "../../../api/sceneDefinitions";
import { useSceneEvents } from "../../../api/sceneEvents";
import { anySceneActive } from "../../../api/sceneQuery";
import { useShotContinuity } from "../../../api/shotContinuity";
import { useShotDefinitions } from "../../../api/shotDefinitions";
import { useShotPlans } from "../../../api/shotPlans";
import { useShotPrompts } from "../../../api/shotPrompts";
import { useShotReferences } from "../../../api/shotReferences";
import { useSpeechUnits } from "../../../api/speechUnits";
import { shotKey, useShotItems } from "../takes/shotItems";
import type { ShotRef } from "./shotItem";

/*
 * One shot's part of each shot step (UX-020). Every list is asked for the shot's scene only
 * (`?scene_id=`), the same query the step uses when that scene is open, so the inspector and the
 * step share what they load.
 */

/** The query's state, for the tab's loading and error states. */
type Loaded = { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown; isRefetching: boolean };

function loaded(query: Loaded): Loaded {
  return {
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
  };
}

/** The shot in its scene's newest plan: the scene, the shot, and the shots before and after it. */
export function useShotPlan(projectId: number, ref: ShotRef) {
  const query = useShotPlans(projectId);
  const scene = query.data?.entries.find((entry) => entry.id === ref.sceneId) ?? null;
  const shots = scene?.shots?.shots ?? [];
  const position = shots.findIndex((shot) => shot.id === ref.shotId);
  return {
    ...loaded(query),
    data: query.data,
    scene,
    shot: position >= 0 ? shots[position] : null,
    position,
    count: shots.length,
    previous: position > 0 ? shots[position - 1] : null,
    next: position >= 0 && position < shots.length - 1 ? shots[position + 1] : null,
    hidden: scene?.hidden_shot_ids.includes(ref.shotId) ?? false,
  };
}

/** The shot's definition, with its scene's state. */
export function useShotDefinition(projectId: number, ref: ShotRef) {
  const query = useShotDefinitions(projectId, ref.sceneId);
  const scene = query.data?.entries.find((entry) => entry.id === ref.sceneId) ?? null;
  return {
    ...loaded(query),
    data: query.data,
    scene,
    entry: scene?.shots.find((shot) => shot.shot.id === ref.shotId) ?? null,
  };
}

/** The pictures the shot is generated from. */
export function useShotReferenceEntry(projectId: number, ref: ShotRef) {
  const query = useShotReferences(projectId, ref.sceneId);
  const scene = query.data?.entries.find((entry) => entry.id === ref.sceneId) ?? null;
  return {
    ...loaded(query),
    data: query.data,
    scene,
    entry: scene?.shots.find((shot) => shot.shot.id === ref.shotId) ?? null,
  };
}

/** The request the video model is asked for. */
export function useShotRequest(projectId: number, ref: ShotRef) {
  const query = useGenerationRequests(projectId, ref.sceneId);
  const scene = query.data?.entries.find((entry) => entry.id === ref.sceneId) ?? null;
  return {
    ...loaded(query),
    data: query.data,
    scene,
    entry: scene?.shots.find((shot) => shot.shot.id === ref.shotId) ?? null,
  };
}

/** The prompt the clip is made from. */
export function useShotPromptEntry(projectId: number, ref: ShotRef) {
  const query = useShotPrompts(projectId, ref.sceneId);
  const scene = query.data?.entries.find((entry) => entry.id === ref.sceneId) ?? null;
  return {
    ...loaded(query),
    data: query.data,
    scene,
    entry: scene?.shots.find((shot) => shot.shot.id === ref.shotId) ?? null,
  };
}

/** The shot's takes, as the clips step and its review see them (`ShotItem`). */
export function useShotTakeItem(projectId: number, ref: ShotRef) {
  const { items, takes } = useShotItems(projectId);
  const key = shotKey(ref.sceneId, ref.shotId);
  return { ...loaded(takes), item: items.find((one) => one.key === key) ?? null, maxRetries: takes.data?.max_retries ?? 0 };
}

/**
 * The continuity of the shot's scene: the cuts on either side of the shot that do not line up,
 * the looks that changed since the scene before, and whether the shot was rewritten by a repair.
 */
export function useShotContinuityOf(projectId: number, ref: ShotRef) {
  // A check follows the last shot of a scene to be defined, so it is asked again meanwhile.
  const definitions = useShotDefinitions(projectId, ref.sceneId);
  const query = useShotContinuity(projectId, anySceneActive(definitions.data?.entries));
  const scene = query.data?.entries.find((entry) => entry.id === ref.sceneId) ?? null;
  const previousScene =
    scene?.previous_scene_id != null ? (query.data?.entries.find((entry) => entry.id === scene.previous_scene_id) ?? null) : null;
  return {
    ...loaded(query),
    scene,
    previousScene,
    flag: scene?.shots.find((flag) => flag.shot_id === ref.shotId) ?? null,
    definitions,
  };
}

/** The story's characters by id, so a character is shown by name. */
export function useCharacterNames(projectId: number): Record<string, string> {
  const events = useSceneEvents(projectId).data;
  return useMemo(
    () => Object.fromEntries((events?.characters ?? []).map((character) => [character.id, character.name])),
    [events],
  );
}

/** The ids of the scene's characters (the definition editor's choices). */
export function useSceneCharacterIds(projectId: number, sceneId: string): string[] {
  const definitions = useSceneDefinitions(projectId).data;
  return definitions?.entries.find((entry) => entry.id === sceneId)?.definition?.characters ?? [];
}

/** The scene's events and speech units, for what a shot shows and carries. */
export function useSceneMaterial(projectId: number, sceneId: string) {
  const events = useSceneEvents(projectId).data;
  const units = useSpeechUnits(projectId).data;
  return {
    events: events?.entries.find((entry) => entry.id === sceneId)?.events ?? null,
    units: units?.entries.find((entry) => entry.id === sceneId)?.units ?? null,
  };
}
