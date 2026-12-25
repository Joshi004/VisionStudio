import type { MouseEvent } from "react";
import { Tooltip } from "@mantine/core";

import { ICON_SIZE } from "../../ui/icons";
import { StatusIcon } from "../../ui/StatusBadge";
import type { SceneStage, SceneTab } from "./sceneStages";
import classes from "./scenes.module.css";

type SceneStageLineProps = {
  stages: readonly SceneStage[];
  /** The tab shown now, marked. */
  current?: SceneTab;
  /** Opens a tab of the scene. */
  onPick: (tab: SceneTab) => void;
};

/**
 * Where a scene stands, stage by stage, in one line (B-4): "✓ Definition  ✓ Events  ↻ Shots".
 * Each stage says how far it is in its tooltip and opens its tab of the scene workspace.
 */
export function SceneStageLine({ stages, current, onPick }: SceneStageLineProps) {
  if (stages.length === 0) {
    return null;
  }
  return (
    <div className={classes.stages} aria-label="Where this scene stands">
      {stages.map((stage) => (
        <Tooltip key={stage.tab} label={`${stage.label}: ${stage.detail}`} withArrow multiline maw={300}>
          <button
            type="button"
            className={classes.stage}
            data-current={stage.tab === current || undefined}
            onClick={(event: MouseEvent) => {
              // The row under it opens the scene too: this click opens it at the stage's tab.
              event.preventDefault();
              onPick(stage.tab);
            }}
          >
            <StatusIcon status={stage.status} size={ICON_SIZE.inline} />
            {stage.label}
          </button>
        </Tooltip>
      ))}
    </div>
  );
}
