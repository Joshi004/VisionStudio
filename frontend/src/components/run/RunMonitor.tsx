import { useState, type CSSProperties } from "react";
import { Badge, Button, Collapse, Group, Progress, Skeleton, Stack, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { useNavigate } from "react-router";

import { useJobs } from "../../api/jobs";
import type { BoardStep } from "../../api/pipelineBoard";
import { isJobActive } from "../../api/polling";
import type { PipelineLane, PipelineRun, StoryPipeline } from "../../api/storyPipeline";
import { Disclosure } from "../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { STATUS, StatusBadge, StatusDot, StatusIcon, toStatus, type StatusKey } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { stepPath } from "../board/boardSteps";
import { jobItem, useInspector } from "../board/useInspector";
import { jobTypeLabel } from "../jobs/jobFormat";
import { groupByStage, runStepStatus, stageProgress, stepProgressText } from "./runStages";
import classes from "./run.module.css";

/** The step whose panel shows a scene's own buttons and its newest scene render. */
const SCENE_STEP = "shot_generation";

type RunMonitorProps = {
  projectId: number;
  pipeline: StoryPipeline;
  run: PipelineRun;
  /** The board's steps, for the stage of each step. */
  board: readonly BoardStep[] | undefined;
};

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The run's monitor (UX-016): what it was asked to do, the job going on now, one line per stage
 * with its progress (a stage opens to its steps), the scenes as a compact matrix, and the problems.
 */
export function RunMonitor({ projectId, pipeline, run, board }: RunMonitorProps) {
  const active = isJobActive(run);
  const stages = groupByStage(run.steps, board);
  const remakeLabel =
    run.remake_from != null
      ? (pipeline.remake_steps.find((step) => step.key === run.remake_from)?.label ?? run.remake_from)
      : null;

  return (
    <section className={classes.card} aria-label={active ? "The run going on" : "The last run"}>
      <div className={classes.summary}>
        <Text fw={600} size="sm">
          {active ? "Running now" : "Last run"}
        </Text>
        <StatusBadge status={toStatus(run.status, "job")} />
        {run.scope === "out_of_date" && (
          <Badge variant="light" color="yellow">
            Only what is out of date
          </Badge>
        )}
        {run.scenes.length > 0 && (
          <Tooltip label={run.scenes.map((scene) => `${scene.index !== null ? `${scene.index}. ` : ""}${scene.title}`).join(", ")}>
            <Badge variant="light" color="gray">
              {run.scenes.length === 1
                ? `Scene ${run.scenes[0].index ?? ""}: ${run.scenes[0].title}`
                : plural(run.scenes.length, "scene")}
            </Badge>
          </Tooltip>
        )}
        {remakeLabel !== null && (
          <Badge variant="light" color="gray">
            Made again from {remakeLabel.toLowerCase()}
          </Badge>
        )}
        <Text size="sm" c="dimmed">
          ·
        </Text>
        <TimeAgo time={run.created_at} prefix="Started" size="sm" />
        {run.jobs_made > 0 && (
          <Text size="sm" c="dimmed">
            · {plural(run.jobs_made, "job")} made
          </Text>
        )}
      </div>

      {active && <CurrentJob projectId={projectId} run={run} />}

      {/* The stages come from the board: until it is read, a placeholder instead of guessed stages. */}
      {board === undefined ? (
        <Stack gap={6}>
          <Skeleton height={20} radius="sm" />
          <Skeleton height={20} radius="sm" />
          <Skeleton height={20} radius="sm" />
        </Stack>
      ) : (
        <div className={classes.stageLines} role="list" aria-label="Stages">
          {stages.map((stage) => (
            <StageLine key={stage.group} label={stage.label} steps={stage.steps} />
          ))}
        </div>
      )}

      {run.lanes.length > 0 && <SceneLanes projectId={projectId} lanes={run.lanes} />}

      {run.problems.length > 0 && (
        <Disclosure label="Problems" count={run.problems.length}>
          <Stack gap={2}>
            {run.problems.map((problem, index) => (
              <Text key={`${index}:${problem.step}/${problem.target}`} size="sm" c="red">
                {problem.step_label}
                {problem.target !== "" ? `, ${problem.target}` : ""}: {problem.message}
              </Text>
            ))}
          </Stack>
        </Disclosure>
      )}
    </section>
  );
}

/** The job the run is waiting on now (the newest that is running), opened in the inspector. */
function CurrentJob({ projectId, run }: { projectId: number; run: PipelineRun }) {
  const jobs = useJobs(projectId);
  const inspector = useInspector();
  const since = Date.parse(run.created_at);
  const going = (jobs.data ?? [])
    .filter((job) => job.id !== run.job_id && isJobActive(job) && Date.parse(job.created_at) >= since - 1000)
    .sort((a, b) => (a.status === b.status ? b.id - a.id : a.status === "running" ? -1 : 1));
  const current = going[0];

  return (
    <div className={classes.now}>
      <StatusIcon status={current?.status === "queued" ? "queued" : "running"} size={ICON_SIZE.button} />
      <span className={classes.nowText}>
        {current !== undefined ? (
          <>
            <strong>Now:</strong> {jobTypeLabel(current.type)}
            {current.phase ? ` · ${current.phase}` : ""}
            {going.length > 1 ? ` · and ${plural(going.length - 1, "more job")}` : ""}
          </>
        ) : (
          <>
            <strong>Now:</strong> {run.phase ?? "looking at what to make next"}
          </>
        )}
      </span>
      {current !== undefined && (
        <Button size="compact-sm" variant="subtle" onClick={() => inspector.open(jobItem(current.id))}>
          Open the job
        </Button>
      )}
      <Button size="compact-sm" variant="subtle" onClick={() => inspector.open(jobItem(run.job_id))}>
        The run's job
      </Button>
    </div>
  );
}

/** One stage of the run: its status, how many steps are complete, and the step it is on. */
function StageLine({ label, steps }: { label: string; steps: PipelineRun["steps"] }) {
  const progress = stageProgress(steps);
  const [open, setOpen] = useState(progress.status === "running" || progress.status === "problem");
  const current = progress.current;
  const what =
    progress.status === "done"
      ? steps.every((step) => step.status === "skipped")
        ? "Already up to date"
        : "Done"
      : current !== null
        ? [current.label, stepProgressText(current)].filter(Boolean).join(" · ")
        : "";
  const color = STATUS[progress.status].color;
  const id = `run-stage-${label.toLowerCase().replace(/\W+/g, "-")}`;

  return (
    <div role="listitem">
      <UnstyledButton
        className={classes.stageLine}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={id}
      >
        <StatusIcon status={progress.status} size={ICON_SIZE.button} />
        <span className={classes.stageLineName}>
          {label}
          {open ? <Icons.expanded size={ICON_SIZE.badge} /> : <Icons.collapsed size={ICON_SIZE.badge} />}
        </span>
        <Group gap={8} wrap="nowrap">
          <Progress
            value={progress.total === 0 ? 0 : (progress.complete / progress.total) * 100}
            color={color}
            size="sm"
            style={{ flex: 1 }}
            aria-label={`${label}: ${progress.complete} of ${progress.total} steps complete`}
          />
          <Text size="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
            {progress.complete}/{progress.total}
          </Text>
        </Group>
        <span className={classes.stageLineWhat} title={what}>
          {what}
        </span>
      </UnstyledButton>
      <Collapse expanded={open} id={id}>
        <div className={classes.stepList}>
          {steps.map((step) => (
            <div key={step.key} className={classes.stepLine}>
              <StatusDot
                status={runStepStatus(step.status)}
                detail={step.status === "skipped" ? "Already up to date" : undefined}
              />
              <span>{step.label}</span>
              <span className={classes.stepCount}>{stepProgressText(step)}</span>
            </div>
          ))}
        </div>
      </Collapse>
    </div>
  );
}

/** A scene's lane in a few words. */
function laneText(lane: PipelineLane): string {
  if (lane.status === "done") {
    return "Every step is complete";
  }
  if (lane.status === "review") {
    return lane.review_label ?? "Needs your review";
  }
  return `${lane.step_label ?? "Waiting"} · ${lane.done} of ${lane.total}`;
}

/**
 * Where every scene stands in the run (SCN-010) as a compact matrix: one cell per scene, coloured
 * by its status, with how far it got. A cell opens the step the scene is on, at that scene.
 */
function SceneLanes({ projectId, lanes }: { projectId: number; lanes: PipelineLane[] }) {
  const navigate = useNavigate();
  const counts = new Map<StatusKey, number>();
  for (const lane of lanes) {
    const status = toStatus(lane.status, "lane");
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }

  return (
    <Stack gap={6}>
      <Group justify="space-between" gap="sm">
        <Text size="sm" fw={600}>
          Scenes
        </Text>
        <div className={classes.legend}>
          {[...counts.entries()].map(([status, count]) => (
            <span key={status} className={classes.legendItem}>
              <StatusDot status={status} />
              {count} {STATUS[status].label.toLowerCase()}
            </span>
          ))}
        </div>
      </Group>
      <div className={classes.lanes}>
        {lanes.map((lane) => {
          const status = toStatus(lane.status, "lane");
          const name = `${lane.index !== null ? `Scene ${lane.index}: ` : ""}${lane.title}`;
          const target = lane.status === "done" || lane.step === null ? SCENE_STEP : lane.step;
          return (
            <Tooltip key={lane.scene_id} label={`${name} · ${laneText(lane)}`} withArrow>
              <button
                type="button"
                className={classes.lane}
                aria-label={`${name}: ${STATUS[status].label}, ${laneText(lane)}`}
                onClick={() => void navigate(`${stepPath(projectId, target)}?scene=${encodeURIComponent(lane.scene_id)}`)}
                style={{ "--lane-color": `var(--mantine-color-${STATUS[status].color}-filled)` } as CSSProperties}
              >
                <span>{lane.index ?? "·"}</span>
                <span className={classes.laneBar}>
                  <span
                    className={classes.laneFill}
                    style={{ display: "block", width: `${lane.total === 0 ? 0 : Math.round((lane.done / lane.total) * 100)}%` }}
                  />
                </span>
              </button>
            </Tooltip>
          );
        })}
      </div>
    </Stack>
  );
}
