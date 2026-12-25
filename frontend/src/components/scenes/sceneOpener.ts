import { useCallback } from "react";

import { useInspector } from "../board/useInspector";
import type { SceneTab } from "./sceneStages";

/** The inspector's address of a scene (`?item=scene:<id>&tab=events`). */
export function sceneItem(sceneId: string): string {
  return `scene:${sceneId}`;
}

/** The address (search part) that opens a scene's workspace on a project page, at a tab. */
export function sceneSearch(sceneId: string, tab: SceneTab = "definition"): string {
  return `?scene=${encodeURIComponent(sceneId)}&item=${encodeURIComponent(sceneItem(sceneId))}&tab=${tab}`;
}

/** Opens a scene's workspace (UX-026) in the project's inspector, where Back closes it. */
export function useSceneOpener() {
  const inspector = useInspector();
  const open = useCallback(
    (sceneId: string, tab: SceneTab) => inspector.open(sceneItem(sceneId), tab),
    [inspector],
  );
  return {
    open,
    isActive: (sceneId: string) => inspector.item === sceneItem(sceneId),
  };
}
