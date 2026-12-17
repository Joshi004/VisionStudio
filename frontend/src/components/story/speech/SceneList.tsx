import { Text } from "@mantine/core";
import { useEffect, useRef, type RefObject } from "react";

import { formatClock } from "../../../format";
import { SelectionCheckbox, selectableRowProps, type SelectionOf } from "../../../ui/selection";
import { StatusDot } from "../../../ui/StatusBadge";
import classes from "../speech.module.css";
import type { SpeechScene } from "./speechModel";

type SceneListProps = {
  scenes: readonly SpeechScene[];
  openId: string | null;
  onOpen: (sceneId: string) => void;
  selection: SelectionOf<string>;
  /** The row the keyboard is on (J/K). */
  focusedId: string | null;
  containerRef: RefObject<HTMLDivElement | null>;
};

/**
 * The scenes of the speech workspace, one row each: number, status, title and length (measured,
 * or the plan's estimate in italics). A click opens the scene; the checkbox, ⌘-click and
 * Shift-click select scenes for the bulk bar.
 */
export function SceneList({ scenes, openId, onOpen, selection, focusedId, containerRef }: SceneListProps) {
  const openRow = useRef<HTMLDivElement | null>(null);

  // The open scene stays in sight when it is opened from elsewhere (J/K, a link with ?scene=).
  useEffect(() => {
    openRow.current?.scrollIntoView({ block: "nearest" });
  }, [openId]);

  return (
    <div ref={containerRef} className={classes.list} role="listbox" aria-label="Scenes">
      {scenes.length === 0 && (
        <Text size="xs" c="dimmed" p="xs">
          No scene matches.
        </Text>
      )}
      {scenes.map((scene) => {
        const open = scene.id === openId;
        const rowProps = selectableRowProps(selection, scene.id, { variant: "row", focused: focusedId === scene.id });
        return (
          <div
            key={scene.id}
            ref={open ? openRow : undefined}
            {...rowProps}
            className={`${rowProps.className} ${classes.sceneRow}`}
            data-open={open || undefined}
            role="option"
            aria-selected={open}
            onClick={() => onOpen(scene.id)}
          >
            <SelectionCheckbox selection={selection} itemKey={scene.id} label={`scene ${scene.index}`} size="xs" />
            <span className={classes.sceneIndex}>{scene.index}</span>
            <span className={classes.sceneName}>
              <StatusDot status={scene.status} detail={scene.detail} />
              <span className={classes.sceneTitle} title={scene.title}>
                {scene.title}
              </span>
            </span>
            {scene.seconds !== null && (
              <span
                className={classes.sceneLength}
                data-estimated={!scene.measured || undefined}
                title={scene.measured ? "Measured length of the speech" : "Estimated length"}
              >
                {formatClock(Math.round(scene.seconds))}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
