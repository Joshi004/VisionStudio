import { useCallback } from "react";
import { useMatches } from "react-router";

import { useInspector } from "../../board/useInspector";
import { routeHandle } from "../../shell/routeHandle";

/*
 * The shot in the inspector (UX-020): `?item=shot:<scene id>/<shot id>&tab=<tab>`. A shot's id
 * (`shot_4`) is only unique inside its scene, so the item names both, like the clips review's
 * key (`shotKey` in `takes/shotItems.ts`).
 */

/** The tabs of a shot, in the order the shot is made. */
export const SHOT_TABS = [
  { value: "overview", label: "Overview" },
  { value: "definition", label: "Definition" },
  { value: "references", label: "References" },
  { value: "request", label: "Request" },
  { value: "prompt", label: "Prompt" },
  { value: "takes", label: "Takes" },
  { value: "checks", label: "Checks" },
] as const;

export type ShotTab = (typeof SHOT_TABS)[number]["value"];

/** A shot as the inspector names it. */
export type ShotRef = { sceneId: string; shotId: string };

/** The inspector's address of a shot: `shot:scene_cellar/shot_4`. */
export function shotInspectorItem(sceneId: string, shotId: string): string {
  return `shot:${sceneId}/${shotId}`;
}

/** The scene and the shot of an item's id (`scene_cellar/shot_4`), or null when it names none. */
export function parseShotRef(id: string): ShotRef | null {
  const at = id.lastIndexOf("/");
  if (at <= 0 || at === id.length - 1) {
    return null;
  }
  return { sceneId: id.slice(0, at), shotId: id.slice(at + 1) };
}

/**
 * Opens a shot in the inspector at one of its tabs. The project's workspace has the inspector;
 * the classic view has none, so there `inWorkspace` is false and the steps keep unfolding the
 * shot in their own rows.
 */
export function useShotOpener() {
  const inspector = useInspector();
  const matches = useMatches();
  const inWorkspace = matches.some((match) => routeHandle(match).width === "workspace");
  const open = useCallback(
    (sceneId: string, shotId: string, tab: ShotTab) => inspector.open(shotInspectorItem(sceneId, shotId), tab),
    [inspector],
  );
  const isOpen = useCallback(
    (sceneId: string, shotId: string) => inspector.item === shotInspectorItem(sceneId, shotId),
    [inspector.item],
  );
  return { inWorkspace, open, isOpen };
}
