import { useMemo } from "react";

import { useScenes } from "../../../api/scenes";

/*
 * Which scene a claim or a footage mark sits in, for the review queue's groups (UX-018). Claims
 * and marks carry where their words start in the story; the newest scenes carry the part of the
 * story each covers. A mark whose place is not known (the scenes changed since) is found by its
 * sentence instead; failing both, it goes under "Not in a scene" at the end.
 */

export type SceneGroup = { id: string; label: string; order: number };

const NO_SCENE: SceneGroup = { id: "none", label: "Not in a scene", order: Number.MAX_SAFE_INTEGER };

type Span = { id: string; index: number; title: string; start: number; end: number; text: string };

export type SceneFinder = (start: number | null, sentence: string) => SceneGroup;

function label(span: Span): string {
  return `Scene ${span.index} · ${span.title}`;
}

/** Finds the scene of a place in the story, or of a sentence when the place is not known. */
export function useSceneFinder(projectId: number): { find: SceneFinder; isLoading: boolean } {
  const scenes = useScenes(projectId);
  const spans = useMemo<Span[]>(
    () =>
      (scenes.data?.latest?.scenes ?? []).map((scene) => ({
        id: scene.id,
        index: scene.index,
        title: scene.title,
        start: scene.start,
        end: scene.end,
        text: scene.text,
      })),
    [scenes.data],
  );
  const find = useMemo<SceneFinder>(
    () => (start, sentence) => {
      const byPlace = start !== null ? spans.find((span) => start >= span.start && start < span.end) : undefined;
      const needle = sentence.trim();
      const bySentence = byPlace ?? (needle !== "" ? spans.find((span) => span.text.includes(needle)) : undefined);
      return bySentence ? { id: bySentence.id, label: label(bySentence), order: bySentence.index } : NO_SCENE;
    },
    [spans],
  );
  return { find, isLoading: scenes.isLoading };
}
