import { useState } from "react";
import { Checkbox, Collapse, Skeleton, Stack, UnstyledButton } from "@mantine/core";

import type { BoardStep } from "../../api/pipelineBoard";
import type { PipelineStep } from "../../api/storyPipeline";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { groupByStage } from "./runStages";
import classes from "./run.module.css";

type PausePointsProps = {
  /** The pipeline's steps, in its order. */
  steps: readonly PipelineStep[];
  /** The board's steps, for the stage of each. */
  board: readonly BoardStep[] | undefined;
  /** The keys of the steps to pause after. */
  value: readonly string[];
  onChange: (value: string[]) => void;
};

/**
 * The steps a run pauses after, grouped by stage (UX-016): a row per stage with a box that ticks
 * all of its steps (half-ticked when some are), and the stage's steps folded under it. A stage
 * with ticked steps starts open.
 */
export function PausePoints({ steps, board, value, onChange }: PausePointsProps) {
  const stages = groupByStage(steps, board);
  const [opened, setOpened] = useState<ReadonlySet<string>>(
    () => new Set(stages.filter((stage) => stage.steps.some((step) => value.includes(step.key))).map((stage) => stage.group)),
  );

  function toggleOpen(group: string) {
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(group)) {
        next.delete(group);
      } else {
        next.add(group);
      }
      return next;
    });
  }

  function setSteps(keys: readonly string[], ticked: boolean) {
    const without = value.filter((key) => !keys.includes(key));
    // Kept in the pipeline's order, so the summary reads in order.
    const wanted = new Set(ticked ? [...without, ...keys] : without);
    onChange(steps.map((step) => step.key).filter((key) => wanted.has(key)));
  }

  // The stages come from the board; until it is read there is nothing honest to group by.
  if (board === undefined) {
    return (
      <Stack gap={6}>
        <Skeleton height={28} radius="sm" />
        <Skeleton height={28} radius="sm" />
      </Stack>
    );
  }

  return (
    <div className={classes.stages}>
      {stages.map((stage) => {
        const keys = stage.steps.map((step) => step.key);
        const ticked = keys.filter((key) => value.includes(key)).length;
        const open = opened.has(stage.group);
        const regionId = `pause-stage-${stage.group}`;
        return (
          <div key={stage.group} className={classes.stageRow}>
            <div className={classes.stageHead}>
              <Checkbox
                size="xs"
                aria-label={`Pause after every step of ${stage.label}`}
                checked={ticked === keys.length}
                indeterminate={ticked > 0 && ticked < keys.length}
                onChange={() => setSteps(keys, ticked < keys.length)}
              />
              <UnstyledButton
                className={classes.stageToggle}
                onClick={() => toggleOpen(stage.group)}
                aria-expanded={open}
                aria-controls={regionId}
              >
                {open ? <Icons.expanded size={ICON_SIZE.inline} /> : <Icons.collapsed size={ICON_SIZE.inline} />}
                <span className={classes.stageName}>{stage.label}</span>
                <span className={classes.stageCount}>
                  {ticked > 0 ? `${ticked} of ${keys.length}` : `${keys.length} ${keys.length === 1 ? "step" : "steps"}`}
                </span>
              </UnstyledButton>
            </div>
            <Collapse expanded={open} id={regionId}>
              <div className={classes.stageSteps}>
                {stage.steps.map((step) => (
                  <Checkbox
                    key={step.key}
                    size="xs"
                    label={step.label}
                    checked={value.includes(step.key)}
                    onChange={(event) => setSteps([step.key], event.currentTarget.checked)}
                  />
                ))}
              </div>
            </Collapse>
          </div>
        );
      })}
    </div>
  );
}
