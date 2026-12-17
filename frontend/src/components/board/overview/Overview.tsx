import { useState, type CSSProperties } from "react";
import { Button, Tooltip } from "@mantine/core";
import { Link } from "react-router";

import { usePipelineBoard, type PipelineBoard } from "../../../api/pipelineBoard";
import { useProjectOverview } from "../../../api/projectOverview";
import type { ProjectDetail } from "../../../api/projects";
import { ErrorState } from "../../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { SectionHeader } from "../../../ui/PageHeader";
import { StatusIcon } from "../../../ui/StatusBadge";
import { TimeAgo } from "../../../ui/TimeAgo";
import { overviewPath, stepPath } from "../boardSteps";
import { boardProgress, stepStatus } from "../railModel";
import { StartRunDialog, type RunKind } from "../StartRunDialog";
import { NeedsYouCard } from "./NeedsYouCard";
import { activityText, firstOpenStep, progressStages, stageSummary } from "./overviewModel";
import { RecentActivity } from "./RecentActivity";
import { ScenesMatrix } from "./ScenesMatrix";
import { VideoCard } from "./VideoCard";
import classes from "./overview.module.css";

type OverviewProps = {
  project: ProjectDetail;
  board: PipelineBoard;
};

/**
 * What a project opens on (UI/UX revamp §4.8): how far it is by stage, what needs the owner, the
 * newest video, where each scene stands and what happened lately. Every segment, row and dot
 * opens the place it is about. It follows the project's revision: the board comes from the page,
 * and the rest (`GET /api/projects/{id}/overview`) is asked once the board has a new revision.
 */
export function Overview({ project, board }: OverviewProps) {
  const boardQuery = usePipelineBoard(project.id);
  const overview = useProjectOverview(project.id, board.revision);
  const [runKind, setRunKind] = useState<RunKind | null>(null);
  const updatedAt = Math.max(boardQuery.dataUpdatedAt, overview.dataUpdatedAt);
  // The overview answer could not be had at all: the board's parts still show.
  const failed = overview.isError && overview.data === undefined;

  return (
    <div className={classes.overview}>
      <div className={classes.head}>
        <h2 className={classes.title}>Overview</h2>
        {updatedAt > 0 && (
          <span className={classes.updated}>
            <TimeAgo time={new Date(updatedAt)} prefix="Updated" c="inherit" size="sm" />
          </span>
        )}
      </div>

      <ProgressCard projectId={project.id} board={board} onRun={setRunKind} />

      {failed && (
        <div className={classes.card}>
          <ErrorState
            size="sm"
            title="Could not load the video, the scenes and the recent activity"
            error={overview.error}
            onRetry={() => void overview.refetch()}
            retrying={overview.isFetching}
          />
        </div>
      )}

      <div className={classes.pair}>
        <div className={classes.column}>
          <NeedsYouCard
            projectId={project.id}
            board={board}
            overview={overview.data}
            loading={overview.isPending}
            onRun={() => setRunKind("everything")}
          />
          {!failed && <RecentActivity projectId={project.id} activity={overview.data?.activity} />}
        </div>
        {!failed && (
          <VideoCard project={project} board={board} overview={overview.data} loading={overview.isPending} />
        )}
      </div>

      {!failed && <ScenesMatrix projectId={project.id} board={board} scenes={overview.data?.scenes} />}

      <StartRunDialog projectId={project.id} kind={runKind} onClose={() => setRunKind(null)} />
    </div>
  );
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * One segment per stage, each a bar of its steps in their status colours; a segment opens the
 * stage's first step that is not done. Under it: "41 of 46 done · 5 out of date · nothing
 * running", and the run that would bring the project up to date.
 */
function ProgressCard({
  projectId,
  board,
  onRun,
}: {
  projectId: number;
  board: PipelineBoard;
  onRun: (kind: RunKind) => void;
}) {
  const progress = boardProgress(board);
  const stages = progressStages(board);
  const allDone = progress.total > 0 && progress.done === progress.total;
  const idle = board.mode === "idle";

  let action = null;
  if (idle && progress.outOfDate > 0) {
    action = (
      <Button variant="default" leftSection={<Icons.regenerate size={ICON_SIZE.button} />} onClick={() => onRun("out_of_date")}>
        Run only what is out of date
      </Button>
    );
  } else if (idle && !allDone && board.next_keys.length > 0) {
    action = (
      <Button variant="default" leftSection={<Icons.run size={ICON_SIZE.button} />} onClick={() => onRun("everything")}>
        Run everything
      </Button>
    );
  }

  return (
    <section className={classes.card} aria-labelledby="overview-progress">
      <SectionHeader level="card" title={<span id="overview-progress">Progress</span>} actions={action} />
      <nav className={classes.strip} aria-label="Stages">
        {stages.map((group) => {
          const target = firstOpenStep(group);
          const summary = stageSummary(group);
          return (
            <Tooltip
              key={group.key}
              label={`${group.label} · ${group.done} of ${group.total} done${group.done === group.total ? "" : ` · ${summary}`}`}
              multiline
              maw={280}
            >
              <Link
                to={target ? stepPath(projectId, target) : overviewPath(projectId)}
                className={classes.stage}
                style={{ "--steps": group.total } as CSSProperties}
                aria-label={`${group.label}: ${group.done} of ${group.total} done. ${summary}.`}
              >
                <span className={classes.stageTop}>
                  <span className={classes.stageLabel}>{group.label}</span>
                  {group.worst !== null && group.worst !== "done" && group.worst !== "ready" && group.worst !== "waiting" && (
                    <span className={classes.stageMark}>
                      <StatusIcon status={group.worst} size={ICON_SIZE.inline} />
                    </span>
                  )}
                </span>
                <span className={classes.stageBar} aria-hidden>
                  {group.steps.map((step) => (
                    <span key={step.key} className={classes.tick} data-status={stepStatus(step)} />
                  ))}
                </span>
                <span className={classes.stageCount}>
                  {group.done === group.total ? "Done" : `${group.done} of ${group.total}`}
                </span>
              </Link>
            </Tooltip>
          );
        })}
      </nav>
      <div className={classes.summary}>
        <span className={classes.summaryStrong}>
          {allDone ? "Everything is done" : `${progress.done} of ${progress.total} done`}
        </span>
        {progress.outOfDate > 0 && (
          <>
            <span className={classes.separator} aria-hidden>
              ·
            </span>
            <span>{progress.outOfDate} out of date</span>
          </>
        )}
        {progress.needsYou > 0 && (
          <>
            <span className={classes.separator} aria-hidden>
              ·
            </span>
            <span>{progress.needsYou} {progress.needsYou === 1 ? "needs" : "need"} you</span>
          </>
        )}
        {progress.problems > 0 && (
          <>
            <span className={classes.separator} aria-hidden>
              ·
            </span>
            <span>{plural(progress.problems, "problem", "problems")}</span>
          </>
        )}
        <span className={classes.separator} aria-hidden>
          ·
        </span>
        <span>{activityText(board)}</span>
      </div>
    </section>
  );
}
