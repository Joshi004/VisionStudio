import { useCallback, useState } from "react";
import { useMatches } from "react-router";

import { useInspector } from "../board/useInspector";
import { routeHandle } from "../shell/routeHandle";
import type { SceneTab } from "./sceneStages";

/** The inspector's address of a scene (`?item=scene:<id>&tab=events`). */
export function sceneItem(sceneId: string): string {
  return `scene:${sceneId}`;
}

/** The address (search part) that opens a scene's workspace on a project page, at a tab. */
export function sceneSearch(sceneId: string, tab: SceneTab = "definition"): string {
  return `?scene=${encodeURIComponent(sceneId)}&item=${encodeURIComponent(sceneItem(sceneId))}&tab=${tab}`;
}

/**
 * Opens a scene's workspace (UX-026). In the project's workspace it opens in the inspector, where
 * Back closes it. The classic view has no inspector: there the row unfolds the workspace under
 * itself, and opening it again folds it.
 */
export function useSceneOpener() {
  const inspector = useInspector();
  const inWorkspace = useMatches().some((match) => routeHandle(match).width === "workspace");
  const [inline, setInline] = useState<{ id: string; tab: SceneTab } | null>(null);

  const open = useCallback(
    (sceneId: string, tab: SceneTab) => {
      if (inWorkspace) {
        inspector.open(sceneItem(sceneId), tab);
      } else {
        setInline((current) => (current?.id === sceneId ? null : { id: sceneId, tab }));
      }
    },
    [inWorkspace, inspector],
  );

  return {
    inWorkspace,
    open,
    isActive: (sceneId: string) => (inWorkspace ? inspector.item === sceneItem(sceneId) : inline?.id === sceneId),
    /** Outside the workspace: the scene unfolded under its row, and the tab it shows. */
    inline: inWorkspace ? null : inline,
    /** Outside the workspace: shows another tab of the unfolded scene. */
    setInlineTab: (tab: SceneTab) => setInline((current) => (current === null ? null : { ...current, tab })),
  };
}
