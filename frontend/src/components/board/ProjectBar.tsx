import { useState, type ReactNode } from "react";
import { ActionIcon, Button, Menu, Tooltip } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";

import { useCancelJob } from "../../api/jobs";
import { pipelineBoardKey, type PipelineBoard } from "../../api/pipelineBoard";
import type { ProjectDetail } from "../../api/projects";
import { useContinueStoryPipeline } from "../../api/storyPipeline";
import { capitalise } from "../../format";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { SplitButton } from "../../ui/SplitButton";
import { StatusIcon, type StatusKey } from "../../ui/status";
import { askConfirm } from "../common/confirm";
import { DeleteProjectModal } from "../projects/DeleteProjectModal";
import { VideoFormatChip } from "../projects/VideoFormatChip";
import { STOP_RUN } from "../story/stopRun";
import { stepPath } from "./boardSteps";
import { jobItem, useInspector } from "./useInspector";
import { boardProgress } from "./railModel";
import { StartRunDialog, type RunKind } from "./StartRunDialog";
import classes from "./workspace.module.css";

type ProjectBarProps = {
  project: ProjectDetail;
  board: PipelineBoard | undefined;
  /** The rail is a drawer (below 1200 px): the bar shows the button that opens it. */
  onOpenSteps?: () => void;
};

type RunState = {
  status: StatusKey | null;
  word: string;
  /** What exactly: the step it is on or waits at. */
  what: string | null;
};

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function runState(board: PipelineBoard): RunState {
  const labelOf = (key: string) => board.steps.find((step) => step.key === key)?.label ?? key;
  const run = board.run;
  switch (board.mode) {
    case "pipeline_running": {
      const working = board.steps.filter((step) => step.status === "running");
      const scenes = run?.scenes ?? [];
      const where = scenes.length === 1 ? scenes[0] : scenes.length > 1 ? `${scenes.length} scenes` : null;
      const what = working.length > 0 ? working[0].label + (working.length > 1 ? ` and ${working.length - 1} more` : "") : null;
      return { status: "running", word: "Running", what: [where, what].filter(Boolean).join(": ") || null };
    }
    case "pipeline_paused":
      return {
        status: "paused",
        word: "Paused",
        what: run?.paused_at != null ? `after ${labelOf(run.paused_at)}` : null,
      };
    case "pipeline_waiting":
      return {
        status: "needs_you",
        word: "Needs you",
        what: run?.waiting_for != null ? labelOf(run.waiting_for) : null,
      };
    case "pipeline_review":
      return {
        status: "needs_you",
        word: "Needs your review",
        what: run?.review_at != null ? `after ${labelOf(run.review_at)}` : null,
      };
    case "manual_running": {
      const parts: string[] = [];
      if (board.running > 0) {
        parts.push(`${board.running} running`);
      }
      if (board.queued > 0) {
        parts.push(`${board.queued} queued`);
      }
      return { status: "running", word: "Working", what: parts.length > 0 ? `${parts.join(", ")} jobs` : null };
    }
    case "idle": {
      const allDone = board.steps.every((step) => step.status === "done" || step.status === "off");
      return allDone ? { status: "done", word: "Done", what: null } : { status: null, word: "Idle", what: null };
    }
  }
}

/**
 * The project's bar under the top bar (§4.7): the name and its chips, where the run stands
 * ("Running · Make the graphics · 41 of 47 done"), and the run's actions: **Continue** and
 * **Stop** while a run goes on, **Run ▾** otherwise, and **⋯** for settings, the classic view
 * and deleting the project. "n of m" opens the running job in the inspector.
 */
export function ProjectBar({ project, board, onOpenSteps }: ProjectBarProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const inspector = useInspector();
  const stop = useCancelJob();
  const resume = useContinueStoryPipeline(project.id);
  const [runKind, setRunKind] = useState<RunKind | null>(null);
  const [deleting, setDeleting] = useState(false);

  const run = board?.run ?? null;
  const pipelineActive = board !== undefined && board.mode.startsWith("pipeline_");
  const state = board ? runState(board) : null;
  const progress = board ? boardProgress(board) : null;

  function refreshBoard() {
    void queryClient.invalidateQueries({ queryKey: pipelineBoardKey(project.id) });
  }

  async function stopRun() {
    if (run !== null && (await askConfirm(STOP_RUN))) {
      stop.mutate(run.job_id, { onSettled: refreshBoard });
    }
  }

  const continueButton = (filled: boolean) => (
    <Button
      variant={filled ? "filled" : "default"}
      leftSection={<Icons.continue size={ICON_SIZE.button} />}
      onClick={() => resume.mutate([], { onSettled: refreshBoard })}
      loading={resume.isPending}
    >
      Continue
    </Button>
  );
  const stopButton = (
    <Button
      variant="default"
      leftSection={<Icons.stop size={ICON_SIZE.button} />}
      onClick={() => void stopRun()}
      loading={stop.isPending}
    >
      Stop
    </Button>
  );

  let actions: ReactNode = null;
  if (board !== undefined) {
    switch (board.mode) {
      case "pipeline_running":
        actions = stopButton;
        break;
      case "pipeline_paused":
        actions = (
          <>
            {continueButton(true)}
            {stopButton}
          </>
        );
        break;
      case "pipeline_waiting":
        actions = (
          <>
            {run?.waiting_for != null && (
              <Button component={Link} to={stepPath(project.id, run.waiting_for)}>
                Open step
              </Button>
            )}
            {continueButton(run?.waiting_for == null)}
            {stopButton}
          </>
        );
        break;
      case "pipeline_review":
        actions = (
          <>
            <Button component={Link} to={stepPath(project.id, "run")} leftSection={<Icons.openReview size={ICON_SIZE.button} />}>
              Open review
            </Button>
            {stopButton}
          </>
        );
        break;
      default:
        actions = (
          <SplitButton
            onClick={() => setRunKind("everything")}
            leftSection={<Icons.run size={ICON_SIZE.button} />}
            menuLabel="More ways to run"
            items={[
              {
                label: "Run everything",
                description: "Every stage in order, making whatever is missing",
                onClick: () => setRunKind("everything"),
              },
              {
                label: "Run only what is out of date",
                description:
                  progress !== null && progress.outOfDate > 0
                    ? `${plural(progress.outOfDate, "step is", "steps are")} out of date`
                    : "Regenerates what changed, and renders",
                onClick: () => setRunKind("out_of_date"),
              },
              {
                label: "Choose scenes…",
                description: "Only their work, ending with a render of each",
                onClick: () => setRunKind("scenes"),
              },
            ]}
          >
            Run
          </SplitButton>
        );
    }
  }

  const progressText = progress ? `${progress.done} of ${progress.total} done` : null;

  return (
    <header className={classes.projectBar}>
      {onOpenSteps && (
        <Tooltip label="Show the steps">
          <ActionIcon variant="default" size="lg" onClick={onOpenSteps} aria-label="Show the steps">
            <Icons.steps size={ICON_SIZE.nav} />
          </ActionIcon>
        </Tooltip>
      )}
      <div className={classes.identity}>
        <h1 className={classes.projectName} title={project.name}>
          {project.name}
        </h1>
        <span className={`${classes.chip} ${classes.kindChip}`}>{capitalise(project.kind)}</span>
        <span className={classes.shapeChip}>
          <VideoFormatChip format={project} />
        </span>
      </div>

      {state !== null && progress !== null && (
        <div className={classes.runState}>
          {state.status !== null && <StatusIcon status={state.status} label={state.word} size={ICON_SIZE.button} />}
          <div className={classes.runText}>
            <span className={classes.runWord}>{state.word}</span>
            {state.what !== null && (
              <>
                <span className={classes.runSeparator} aria-hidden>
                  ·
                </span>
                <span className={classes.runPart} title={state.what}>
                  {state.what}
                </span>
              </>
            )}
            <span className={classes.runSeparator} aria-hidden>
              ·
            </span>
            {pipelineActive && run !== null ? (
              <Tooltip label="Open the run's job">
                <button type="button" className={classes.progressLink} onClick={() => inspector.open(jobItem(run.job_id))}>
                  {progressText}
                </button>
              </Tooltip>
            ) : (
              <span className={classes.progress}>{progressText}</span>
            )}
            {progress.needsYou > 0 && board?.mode !== "pipeline_waiting" && (
              <>
                <span className={classes.runSeparator} aria-hidden>
                  ·
                </span>
                <span className={classes.attention}>{progress.needsYou} needs you</span>
              </>
            )}
            {progress.outOfDate > 0 && board?.mode === "idle" && (
              <span className={classes.optional}>
                <span className={classes.runSeparator} aria-hidden>
                  ·
                </span>
                <span>{progress.outOfDate} out of date</span>
              </span>
            )}
            {progress.problems > 0 && (
              <>
                <span className={classes.runSeparator} aria-hidden>
                  ·
                </span>
                <span className={classes.problem}>{plural(progress.problems, "problem", "problems")}</span>
              </>
            )}
          </div>
        </div>
      )}

      <div className={classes.barActions}>
        {actions}
        <Menu position="bottom-end" shadow="md" width={220} withinPortal>
          <Tooltip label="More">
            <Menu.Target>
              <ActionIcon variant="subtle" size="lg" aria-label="More for this project">
                <Icons.moreActions size={ICON_SIZE.nav} />
              </ActionIcon>
            </Menu.Target>
          </Tooltip>
          <Menu.Dropdown>
            <Menu.Item
              component={Link}
              to={`/projects/${project.id}/settings`}
              leftSection={<Icons.settings size={ICON_SIZE.button} />}
            >
              Project settings
            </Menu.Item>
            <Menu.Item
              component={Link}
              to={`/projects/${project.id}/classic`}
              leftSection={<Icons.classicView size={ICON_SIZE.button} />}
            >
              Classic view
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item
              color="red"
              leftSection={<Icons.delete size={ICON_SIZE.button} />}
              onClick={() => setDeleting(true)}
            >
              Delete project…
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>

      <StartRunDialog projectId={project.id} kind={runKind} onClose={() => setRunKind(null)} />
      <DeleteProjectModal
        project={deleting ? { id: project.id, name: project.name } : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => void navigate("/projects")}
      />
    </header>
  );
}
