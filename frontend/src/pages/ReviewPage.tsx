import { Button } from "@mantine/core";
import { Link, useParams } from "react-router";

import { ApiError } from "../api/errors";
import { usePipelineBoard } from "../api/pipelineBoard";
import { isValidProjectId, useProject } from "../api/projects";
import { stepPath } from "../components/board/boardSteps";
import { ProjectBar } from "../components/board/ProjectBar";
import workspace from "../components/board/workspace.module.css";
import { ProjectNotFound } from "../components/projects/ProjectNotFound";
import { ReviewOfKind } from "../components/review/ReviewOfKind";
import { RunDrawerProvider } from "../components/run/RunDrawerProvider";
import { REVIEW_KINDS, isReviewKind } from "../components/review/reviewKinds";
import { usePageTitle } from "../hooks/usePageTitle";
import { useProjectLiveUpdates } from "../hooks/useProjectLiveUpdates";
import { EmptyState } from "../ui/EmptyState";
import { ErrorState } from "../ui/ErrorState";
import { Icons } from "../ui/icons";
import { SkeletonCards } from "../ui/Skeletons";

/**
 * The review screen of a project (UI/UX revamp §4.14): `/projects/:id/review/:kind?item=…`. The
 * project bar stays; the step rail is hidden, so the queue, the item and its details have the
 * width. It follows the project's live updates like the board.
 */
export function ReviewPage() {
  const params = useParams();
  const projectId = Number(params.projectId);
  const kind = params.kind;
  const { data: project, isLoading, isError, error, refetch, isRefetching } = useProject(projectId);
  const board = usePipelineBoard(projectId);
  useProjectLiveUpdates(projectId);
  const known = isReviewKind(kind);
  const notFound = !isValidProjectId(projectId) || (error instanceof ApiError && error.status === 404);
  usePageTitle(
    ...(notFound ? ["Project not found"] : [`Review · ${known ? REVIEW_KINDS[kind]?.title : "Unknown"}`, project?.name]),
  );

  if (notFound) {
    return <ProjectNotFound />;
  }
  if (isLoading || (project === undefined && !isError)) {
    return (
      <div className={workspace.content}>
        <SkeletonCards count={2} cols={2} lines={4} />
      </div>
    );
  }
  if (project === undefined) {
    return (
      <div className={workspace.content}>
        <ErrorState title="Could not load the project" error={error} onRetry={refetch} retrying={isRefetching} />
      </div>
    );
  }

  // The project bar's Run menu opens the start drawer here too (UX-016).
  return (
    <RunDrawerProvider projectId={project.id}>
      <div className={workspace.workspace}>
        <ProjectBar project={project} board={board.data} />
        {known ? (
          <ReviewOfKind kind={kind} projectId={projectId} exitTo={stepPath(projectId, REVIEW_KINDS[kind]?.stepKey ?? "")} />
        ) : (
          <div className={workspace.content}>
            <EmptyState
              icon={Icons.notFound}
              title="There is no such review"
              description="This review does not exist. Graphics can be reviewed here; the other kinds keep their steps for now."
              action={
                <Button component={Link} to={`/projects/${projectId}`}>
                  Go to the project
                </Button>
              }
            />
          </div>
        )}
      </div>
    </RunDrawerProvider>
  );
}
