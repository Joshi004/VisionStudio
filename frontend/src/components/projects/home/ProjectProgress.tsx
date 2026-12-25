import { Group, Progress, Skeleton, Tooltip } from "@mantine/core";

import type { ProjectSummary } from "../../../api/projects";
import { StatusDot } from "../../../ui/StatusBadge";
import { STATUS, type StatusKey } from "../../../ui/status";
import { projectSignals } from "./projectsFilter";
import classes from "./projectsHome.module.css";

type Segment = { status: StatusKey; count: number; words: string };

/**
 * Steps done of the steps that are on, as a bar with one part per status (done, out of date,
 * needs you, problems, running) and "41 of 46 steps", or "Done". A skeleton while the counts
 * are first being made on the server.
 */
export function ProjectProgress({ project }: { project: ProjectSummary }) {
  const steps = project.steps;
  if (steps === null) {
    return (
      <Tooltip label="Counting the steps…">
        <Group gap={8} wrap="nowrap" aria-busy="true" aria-label="Counting the steps">
          <Skeleton h={6} radius="xl" style={{ flex: 1 }} />
          <Skeleton h={8} w={64} radius="sm" />
        </Group>
      </Tooltip>
    );
  }
  const total = Math.max(steps.total, 1);
  const segments: Segment[] = [
    { status: "done", count: steps.done, words: "done" },
    { status: "out_of_date", count: steps.out_of_date, words: "out of date" },
    { status: "needs_you", count: steps.needs_you, words: "need you" },
    { status: "problem", count: steps.problems, words: "with problems" },
    { status: "running", count: steps.running, words: "running" },
  ];
  const allDone = steps.total > 0 && steps.done === steps.total;
  const summary = segments
    .filter((segment) => segment.count > 0)
    .map((segment) => `${segment.count} ${segment.words}`)
    .join(" · ");
  return (
    <Group gap={8} wrap="nowrap">
      <Tooltip label={`${summary || "Nothing done yet"} · ${steps.total} steps in all`} withArrow>
        <Progress.Root size={6} radius="xl" style={{ flex: 1 }} aria-label={`${steps.done} of ${steps.total} steps done`}>
          {segments.map(
            (segment) =>
              segment.count > 0 && (
                <Progress.Section
                  key={segment.status}
                  value={(segment.count / total) * 100}
                  color={STATUS[segment.status].color}
                />
              ),
          )}
        </Progress.Root>
      </Tooltip>
      <span className={classes.progressText}>{allDone ? "Done" : `${steps.done} of ${steps.total} steps`}</span>
    </Group>
  );
}

/** The project's status words with their dots: running, needs you, problems, out of date. */
export function ProjectSignals({ project, max }: { project: ProjectSummary; max?: number }) {
  const signals = projectSignals(project);
  const shown = max === undefined ? signals : signals.slice(0, max);
  return (
    <div className={classes.signals}>
      {shown.map((signal) => (
        <span key={signal.key} className={classes.signal}>
          <StatusDot status={signal.status} label={signal.label} detail={signal.detail} />
          <span>{signal.label}</span>
        </span>
      ))}
    </div>
  );
}
