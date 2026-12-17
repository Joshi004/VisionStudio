import { Stack, Text, Title } from "@mantine/core";
import { Link } from "react-router";

import type { PipelineBoard } from "../../api/pipelineBoard";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { StatusIcon, statusLabel, type StatusKey } from "../../ui/status";
import { GROUP_ICONS, stepPath } from "./boardSteps";
import { boardProgress, railGroups, stepStatus, type RailGroup } from "./railModel";
import classes from "./workspace.module.css";

/** The first step of a stage that is not done (or its first step): where its card leads. */
function firstOpenStep(group: RailGroup): string | undefined {
  const open = group.steps.find((step) => {
    const status = stepStatus(step);
    return status !== "done" && status !== "off";
  });
  return (open ?? group.steps[0])?.key;
}

/** What the stage's card says under its bar. */
function stageNote(group: RailGroup): string {
  const counts = new Map<StatusKey, number>();
  for (const step of group.steps) {
    const status = stepStatus(step);
    if (status !== "done" && status !== "off") {
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
  }
  if (counts.size === 0) {
    return group.total === 0 ? "Off for this project" : "Everything is done";
  }
  return [...counts.entries()]
    .map(([status, count]) => `${count} ${statusLabel(status).toLowerCase()}`)
    .join(" · ");
}

/**
 * What a project opens on until the Overview of §4.8 is built (UX-014): how far it is, and one
 * card per stage with its steps as a bar; a card opens the stage's first step that is not done.
 */
export function OverviewPlaceholder({ projectId, board }: { projectId: number; board: PipelineBoard }) {
  const progress = boardProgress(board);
  const groups = railGroups(board);
  const parts = [`${progress.done} of ${progress.total} steps done`];
  if (progress.outOfDate > 0) {
    parts.push(`${progress.outOfDate} out of date`);
  }
  if (progress.needsYou > 0) {
    parts.push(`${progress.needsYou} need you`);
  }
  if (progress.problems > 0) {
    parts.push(`${progress.problems} with a problem`);
  }

  return (
    <Stack gap="md">
      <Stack gap={2}>
        <Title order={2} fz={18} lh="26px">
          Overview
        </Title>
        <Text size="sm" c="dimmed">
          {parts.join(" · ")}
        </Text>
      </Stack>
      <div className={classes.stageGrid}>
        {groups.map((group) => {
          const Icon = GROUP_ICONS[group.key] ?? Icons.steps;
          const target = firstOpenStep(group);
          return (
            <Link
              key={group.key}
              to={target ? stepPath(projectId, target) : `/projects/${projectId}`}
              className={classes.stageCard}
            >
              <div className={classes.stageHead}>
                <span className={classes.stageIcon}>
                  <Icon size={ICON_SIZE.nav} aria-hidden />
                </span>
                {group.label}
                <span className={classes.stageCount}>
                  {group.done} of {group.total}
                </span>
              </div>
              <div className={classes.stageBar} aria-hidden>
                {group.steps.map((step) => (
                  <span key={step.key} className={classes.stageSegment} data-status={stepStatus(step)} />
                ))}
              </div>
              <div className={classes.stageNote}>
                {group.worst !== null && <StatusIcon status={group.worst} />}
                <span>{stageNote(group)}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </Stack>
  );
}
