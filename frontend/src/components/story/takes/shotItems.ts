import { useMemo } from "react";

import { useAllShotTakes, type SceneShotTakes, type ShotTakesEntry } from "../../../api/shotTakes";

/*
 * The shots of the clips step as items (UX-019): every scene's shots in story order, each with
 * its scene. Shared by the storyboard (and its list view) and the clips review, so both name,
 * order and count them the same way.
 */

export type ShotScene = { id: string; index: number; title: string };

export type ShotItem = {
  /** "scene_id/shot_4": stable; the review's `?item=` value. */
  key: string;
  scene: ShotScene;
  entry: ShotTakesEntry;
  /** The project's limit of automatic retries (Settings), for what the shot's notes say. */
  maxRetries: number;
};

/** The review key of a shot. */
export function shotKey(sceneId: string, shotId: string): string {
  return `${sceneId}/${shotId}`;
}

/** The anchor of a scene's strip in the storyboard, for `?scene=` and the Overview's links. */
export function sceneStripId(sceneId: string): string {
  return `clips-scene-${sceneId}`;
}

/** "Scene 3 · Meet Gemma 4 and Qwen4". */
export function sceneLabel(scene: { index: number; title: string }): string {
  return `Scene ${scene.index} · ${scene.title}`;
}

function itemsOf(scenes: readonly SceneShotTakes[], maxRetries: number): ShotItem[] {
  return scenes.flatMap((scene) => {
    const info: ShotScene = { id: scene.id, index: scene.index, title: scene.title };
    return scene.shots.map((entry) => ({ key: shotKey(scene.id, entry.shot.id), scene: info, entry, maxRetries }));
  });
}

/** Every shot of the project with its takes, and the step's own state (`GET /shot-takes`). */
export function useShotItems(projectId: number) {
  const takes = useAllShotTakes(projectId);
  const items = useMemo(() => itemsOf(takes.data?.entries ?? [], takes.data?.max_retries ?? 0), [takes.data]);
  return { items, takes };
}
