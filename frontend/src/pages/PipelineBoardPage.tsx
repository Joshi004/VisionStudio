import { useState } from "react";
import { Drawer, Skeleton, Stack, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useParams } from "react-router";

import { ApiError } from "../api/errors";
import { usePipelineBoard } from "../api/pipelineBoard";
import { isValidProjectId, useProject } from "../api/projects";
import { BoardStepDetail } from "../components/board/BoardStepDetail";
import {
  WORKSPACE_KEYS,
  workspaceLabel,
} from "../components/board/boardSteps";
import { WorkspaceInspector } from "../components/board/Inspector";
import { Overview } from "../components/board/overview/Overview";
import { ProjectBar } from "../components/board/ProjectBar";
import { StepRail } from "../components/board/StepRail";
import { useRailCollapsed } from "../components/board/useRailState";
import classes from "../components/board/workspace.module.css";
import { ProjectNotFound } from "../components/projects/ProjectNotFound";
import { RunDrawerProvider } from "../components/run/RunDrawerProvider";
import {
  UnsavedScopeContext,
  useNewUnsavedScope,
  useScopeHasUnsavedChanges,
} from "../ui/forms";
import { usePageTitle } from "../hooks/usePageTitle";
import { useProjectLiveUpdates } from "../hooks/useProjectLiveUpdates";
import { ErrorState } from "../ui/ErrorState";
import { SkeletonCards, SkeletonRows } from "../ui/Skeletons";

/** The rail is docked from here up, a drawer below (§4.7, D-15). */
const RAIL_DOCKED = "(min-width: 1200px)";
/** The inspector is docked from here up, a drawer over the content below. */
const INSPECTOR_DOCKED = "(min-width: 1440px)";

/**
 * The project's page (UI/UX revamp §4.7): the project bar, the step rail, the open step and the
 * inspector. The open step is in the address (`/projects/:id/pipeline/:stepKey`); with none the
 * Overview shows. The board comes from one small request that is made again only when the
 * project's activity changes, and the open step's panel is loaded only when it is opened.
 */
export function PipelineBoardPage() {
  const params = useParams();
  const projectId = Number(params.projectId);
  const { data: project, isLoading, isError, error, refetch, isRefetching } = useProject(projectId);
  const board = usePipelineBoard(projectId);
  useProjectLiveUpdates(projectId);

  const railDocked = useMediaQuery(RAIL_DOCKED, true, { getInitialValueInEffect: false });
  const inspectorDocked = useMediaQuery(INSPECTOR_DOCKED, true, { getInitialValueInEffect: false });
  const [railCollapsed, setRailCollapsed] = useRailCollapsed();
  const [stepsOpen, setStepsOpen] = useState(false);
  // The open step's editors register here, so the rail can say "Unsaved changes" on its row.
  const stepScope = useNewUnsavedScope("step");
  const unsaved = useScopeHasUnsavedChanges(stepScope);

  const notFound = !isValidProjectId(projectId) || (error instanceof ApiError && error.status === 404);
  const steps = board.data?.steps;
  const stepLabel = params.stepKey === undefined ? "Overview" : workspaceLabel(params.stepKey, steps);
  usePageTitle(...(notFound ? ["Project not found"] : [stepLabel, project?.name]));

  // A key that is neither a step nor a project item opens nothing. Until the board is loaded
  // every key is trusted, so a link to a step does not wait for the board.
  const requestedKey = params.stepKey ?? null;
  const knownKey =
    requestedKey !== null &&
    (WORKSPACE_KEYS.has(requestedKey) || steps === undefined || steps.some((step) => step.key === requestedKey));
  const selectedKey = knownKey ? requestedKey : null;
  const selectedStep = steps?.find((step) => step.key === selectedKey);

  if (notFound) {
    return <ProjectNotFound />;
  }

  if (isLoading || (project === undefined && !isError)) {
    return <WorkspaceSkeleton railDocked={railDocked} />;
  }

  if (project === undefined) {
    return (
      <div className={classes.content}>
        <ErrorState title="Could not load the project" error={error} onRetry={refetch} retrying={isRefetching} />
      </div>
    );
  }

  const rail = board.data ? (
    <StepRail
      project={project}
      board={board.data}
      selectedKey={selectedKey}
      unsaved={unsaved}
      collapsed={railDocked && railCollapsed}
      onToggleCollapsed={railDocked ? () => setRailCollapsed((value) => !value) : undefined}
      onNavigate={railDocked ? undefined : () => setStepsOpen(false)}
    />
  ) : board.isLoading ? (
    <Stack gap="xs" p="sm">
      <Skeleton height={32} radius="md" />
      <SkeletonRows count={10} withLeading />
    </Stack>
  ) : (
    <Text size="sm" c="dimmed" p="md">
      The steps could not be loaded.
    </Text>
  );

  return (
    <RunDrawerProvider projectId={project.id}>
      <div className={classes.workspace}>
        <ProjectBar
          project={project}
          board={board.data}
          onOpenSteps={railDocked ? undefined : () => setStepsOpen(true)}
        />
        <div className={classes.body}>
          {railDocked && (
            <div className={classes.railDock} data-collapsed={railCollapsed || undefined}>
              {rail}
            </div>
          )}
          <div className={classes.content}>
            {board.isError && (
              <Stack mb="md">
                <ErrorState
                  size="sm"
                  title="Could not load the steps"
                  error={board.error}
                  onRetry={board.refetch}
                  retrying={board.isRefetching}
                  extra="You can also use the classic view."
                />
              </Stack>
            )}
            <UnsavedScopeContext.Provider value={stepScope}>
              {selectedKey !== null ? (
                <BoardStepDetail project={project} stepKey={selectedKey} step={selectedStep} />
              ) : board.data ? (
                <Overview project={project} board={board.data} />
              ) : board.isLoading ? (
                <SkeletonCards count={6} cols={3} lines={2} />
              ) : null}
            </UnsavedScopeContext.Provider>
          </div>
          <WorkspaceInspector docked={inspectorDocked} />
        </div>
        {!railDocked && (
          <Drawer
            opened={stepsOpen}
            onClose={() => setStepsOpen(false)}
            position="left"
            size={300}
            withCloseButton={false}
            aria-label="Steps"
            classNames={{ body: classes.drawerBody, content: classes.drawerContent }}
          >
            {rail}
          </Drawer>
        )}
      </div>
    </RunDrawerProvider>
  );
}

/** The first load: the bar, the rail and a step. */
function WorkspaceSkeleton({ railDocked }: { railDocked: boolean }) {
  return (
    <div className={classes.workspace}>
      <div className={classes.projectBar}>
        <Skeleton height={22} width={220} radius="sm" />
        <Skeleton height={20} width={120} radius="sm" ml="auto" />
        <Skeleton height={32} width={90} radius="md" />
      </div>
      <div className={classes.body}>
        {railDocked && (
          <div className={classes.railDock}>
            <Stack gap="xs" p="sm">
              <Skeleton height={32} radius="md" />
              <SkeletonRows count={10} withLeading />
            </Stack>
          </div>
        )}
        <div className={classes.content}>
          <SkeletonCards count={2} cols={1} lines={4} />
        </div>
      </div>
    </div>
  );
}
