import { Badge, Button, Grid, Group, Skeleton, Stack, Text, Title } from "@mantine/core";
import { Link, useNavigate, useParams } from "react-router";

import { ApiError } from "../api/errors";
import { usePipelineBoard } from "../api/pipelineBoard";
import { isValidProjectId, useProject } from "../api/projects";
import { BoardHeader } from "../components/board/BoardHeader";
import { BoardStepDetail } from "../components/board/BoardStepDetail";
import { BoardStepList } from "../components/board/BoardStepList";
import { WORKSPACE_ITEMS, WORKSPACE_KEYS, stepPath } from "../components/board/boardSteps";
import { ErrorState } from "../ui/ErrorState";
import { SkeletonCards, SkeletonRows } from "../ui/Skeletons";
import { ProjectNotFound } from "../components/projects/ProjectNotFound";
import { capitalise } from "../format";
import { usePageTitle } from "../hooks/usePageTitle";
import { useProjectLiveUpdates } from "../hooks/useProjectLiveUpdates";

/**
 * The project's default page: every step of the pipeline at once, from one small request that
 * is made again only when the project's activity changes. The open step is in the address
 * (`/projects/:id/pipeline/:stepKey`); its panel is loaded only then. The open step follows the
 * project's activity (`useProjectLiveUpdates`).
 */
export function PipelineBoardPage() {
  const params = useParams();
  const navigate = useNavigate();
  const projectId = Number(params.projectId);
  const { data: project, isLoading, isError, error, refetch, isRefetching } =
    useProject(projectId);
  const board = usePipelineBoard(projectId);
  useProjectLiveUpdates(projectId);

  const notFound =
    !isValidProjectId(projectId) || (error instanceof ApiError && error.status === 404);
  const stepLabel =
    params.stepKey === undefined
      ? "Overview"
      : (board.data?.steps.find((step) => step.key === params.stepKey)?.label ??
        WORKSPACE_ITEMS.find((item) => item.key === params.stepKey)?.label);
  usePageTitle(...(notFound ? ["Project not found"] : [stepLabel, project?.name]));

  if (notFound) {
    return <ProjectNotFound />;
  }

  // A key that is neither a step nor a project item opens nothing. Until the board is loaded
  // every key is trusted, so a link to a step does not wait for the board.
  const requestedKey = params.stepKey ?? null;
  const steps = board.data?.steps;
  const knownKey =
    requestedKey !== null &&
    (WORKSPACE_KEYS.has(requestedKey) ||
      steps === undefined ||
      steps.some((step) => step.key === requestedKey));
  const selectedKey = knownKey ? requestedKey : null;
  const selectedStep = steps?.find((step) => step.key === selectedKey);

  function openStep(key: string) {
    void navigate(stepPath(projectId, key));
  }

  return (
    <Stack gap="md">
      {isLoading && (
        <Stack gap={6}>
          <Skeleton height={28} width={280} radius="md" />
          <Skeleton height={10} width={420} radius="sm" />
        </Stack>
      )}
      {(isLoading || board.isLoading) && !board.isError && <BoardSkeleton />}

      {isError && (
        <ErrorState
          title="Could not load the project"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      {project && (
        <>
          <Group justify="space-between" align="flex-start">
            <Stack gap={4}>
              <Group gap="sm">
                <Title order={2}>{project.name}</Title>
                <Badge variant="light">{capitalise(project.orientation)}</Badge>
              </Group>
              <Text size="sm" c="dimmed">
                Generation size {project.gen_width} x {project.gen_height}. The final video is{" "}
                {project.out_width} x {project.out_height} at {project.fps} fps.
              </Text>
            </Stack>
            <Group gap="xs">
              <Button variant="default" component={Link} to={`/projects/${project.id}/classic`}>
                Classic view
              </Button>
              <Button variant="default" component={Link} to={`/projects/${project.id}/settings`}>
                Project settings
              </Button>
            </Group>
          </Group>

          {board.isError && (
            <ErrorState
              title="Could not load the pipeline board"
              error={board.error}
              onRetry={board.refetch}
              retrying={board.isRefetching}
              extra="You can also use the classic view."
            />
          )}

          {board.data && (
            <>
              <BoardHeader projectId={project.id} board={board.data} onOpenStep={openStep} />
              <Grid gap="md">
                <Grid.Col span={{ base: 12, lg: 5, xl: 4 }}>
                  <div
                    style={{
                      position: "sticky",
                      // Below the top bar, with the page's padding above and below.
                      top: "calc(var(--app-shell-header-offset, 0px) + var(--mantine-spacing-lg))",
                      maxHeight:
                        "calc(100vh - var(--app-shell-header-offset, 0px) - 2 * var(--mantine-spacing-lg))",
                      overflowY: "auto",
                    }}
                  >
                    <BoardStepList
                      projectId={project.id}
                      board={board.data}
                      selectedKey={selectedKey}
                    />
                  </div>
                </Grid.Col>
                <Grid.Col span={{ base: 12, lg: 7, xl: 8 }}>
                  <BoardStepDetail project={project} stepKey={selectedKey} step={selectedStep} />
                </Grid.Col>
              </Grid>
            </>
          )}
        </>
      )}
    </Stack>
  );
}

/** The board's first load: the header band, the step list on the left and a step on the right. */
function BoardSkeleton() {
  return (
    <Stack gap="md">
      <Skeleton height={56} radius="lg" />
      <Grid gap="md">
        <Grid.Col span={{ base: 12, lg: 5, xl: 4 }}>
          <SkeletonRows count={10} withLeading />
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 7, xl: 8 }}>
          <SkeletonCards count={2} cols={1} lines={4} />
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
