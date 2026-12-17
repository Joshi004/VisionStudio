import { Alert, Button, Stack, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";

import { describeError } from "../../api/errors";
import { useCancelJob } from "../../api/jobs";
import { usePipelineBoard } from "../../api/pipelineBoard";
import { isJobActive } from "../../api/polling";
import {
  storyPipelineKey,
  useAnswerSceneReview,
  useContinueStoryPipeline,
  useStoryPipeline,
} from "../../api/storyPipeline";
import { stepHelp } from "../../help";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, type StepNote } from "../../ui/step";
import { stepPath } from "../board/boardSteps";
import { askConfirm } from "../common/confirm";
import { RunMonitor } from "../run/RunMonitor";
import { ReviewPointScreen } from "../run/ReviewPointScreen";
import { RunDrawerScope } from "../run/RunDrawerProvider";
import { useRunDrawer } from "../run/runDrawer";
import { reviewChoicesKey } from "./reviewChoices";
import { STOP_RUN } from "./stopRun";

type StoryPipelinePanelProps = {
  projectId: number;
};

/**
 * The project's **Run** (UI/UX revamp UX-016): it follows the newest run and holds its review
 * points. Starting a run is the start drawer (`run/StartRunDrawer`), opened from the project bar's
 * **Run ▾**, from here, from Out of date and from the Overview. While a run waits at a review
 * point, the review screen comes first; then the run's monitor: one line per stage, the job going
 * on now, the scenes, and the problems.
 */
export function StoryPipelinePanel({ projectId }: StoryPipelinePanelProps) {
  return (
    <RunDrawerScope projectId={projectId}>
      <RunPanel projectId={projectId} />
    </RunDrawerScope>
  );
}

function RunPanel({ projectId }: StoryPipelinePanelProps) {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useStoryPipeline(projectId);
  const board = usePipelineBoard(projectId);
  const drawer = useRunDrawer();
  const resume = useContinueStoryPipeline(projectId);
  const answerScene = useAnswerSceneReview(projectId);
  const stop = useCancelJob();

  const run = data?.run ?? null;
  const active = isJobActive(run);
  const labelOf = (key: string) => data?.steps.find((step) => step.key === key)?.label ?? key;
  const pausedLabel = active && run?.paused_at != null ? labelOf(run.paused_at) : null;
  const waitingKey = active && run?.waiting_for != null ? run.waiting_for : null;
  const outOfDateSteps = board.data?.steps.filter((step) => step.status === "out_of_date").length ?? 0;

  async function stopRun(jobId: number) {
    if (!(await askConfirm(STOP_RUN))) {
      return;
    }
    stop.mutate(jobId, {
      onSettled: () => void queryClient.invalidateQueries({ queryKey: storyPipelineKey(projectId) }),
    });
  }

  const continueButton = (
    <Button
      onClick={() => resume.mutate([])}
      loading={resume.isPending}
      leftSection={<Icons.continue size={ICON_SIZE.button} />}
    >
      Continue
    </Button>
  );
  const stopButton =
    run !== null ? (
      <Button
        variant="default"
        onClick={() => void stopRun(run.job_id)}
        loading={stop.isPending}
        leftSection={<Icons.stop size={ICON_SIZE.button} />}
      >
        Stop
      </Button>
    ) : null;
  const startButton = (
    <Button onClick={() => drawer.open("everything")} leftSection={<Icons.run size={ICON_SIZE.button} />}>
      Start a run…
    </Button>
  );

  const primary = !active ? startButton : pausedLabel !== null || waitingKey !== null ? continueButton : stopButton;
  const secondary =
    !active && outOfDateSteps > 0 ? (
      <Button
        variant="default"
        onClick={() => drawer.open("out_of_date")}
        leftSection={<Icons.outOfDate size={ICON_SIZE.button} />}
      >
        Run only what is out of date
      </Button>
    ) : active && (pausedLabel !== null || waitingKey !== null) ? (
      stopButton
    ) : null;

  const notes: StepNote[] = [
    ...(active
      ? [
          {
            key: "stop",
            text: "Stop cancels the jobs that have not started. A job that is already running finishes.",
          },
        ]
      : []),
    ...(run?.warnings ?? []).map((text, index) => ({
      key: `warning:${index}`,
      tone: "warning" as const,
      text,
    })),
  ];

  return (
    <Stack gap="md">
      <PanelHeader
        title="Run"
        help={stepHelp("run")}
        updatedAt={dataUpdatedAt}
        primary={primary}
        secondary={secondary}
        notes={notes}
        blocked={data && !active && !data.can_start ? data.start_block : null}
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the run" error={error} onRetry={refetch} retrying={isRefetching} />
      )}

      {data !== undefined && run === null && (
        <EmptyState
          icon={Icons.run}
          title="No run yet"
          description="A run takes the story to a rendered video, step by step, skipping whatever is up to date."
          action={startButton}
        />
      )}

      {data !== undefined && run !== null && (
        <>
          {active && run.review_at != null && data.review != null && (
            <ReviewPointScreen
              review={data.review}
              choicesKey={reviewChoicesKey(projectId, run.job_id, data.review.key)}
              isPending={resume.isPending}
              onContinue={(rejected, done) => resume.mutate(rejected, { onSuccess: done })}
            />
          )}

          {data.scene_reviews.map((item) => (
            <ReviewPointScreen
              key={`${item.scene.id}/${item.key}`}
              review={item}
              sceneLabel={`${item.scene.index !== null ? `Scene ${item.scene.index}: ` : ""}${item.scene.title}`}
              choicesKey={reviewChoicesKey(projectId, run.job_id, item.key, item.scene.id)}
              isPending={answerScene.isPending && answerScene.variables?.sceneId === item.scene.id}
              onContinue={(rejected, done) =>
                answerScene.mutate({ sceneId: item.scene.id, rejected }, { onSuccess: done })
              }
            />
          ))}
          {answerScene.isError && (
            <Text size="xs" c="red">
              {describeError(answerScene.error)}
            </Text>
          )}

          {pausedLabel !== null && (
            <Alert color="yellow" variant="light" title={`Paused after ${pausedLabel.toLowerCase()}`}>
              Look at what the run made, then press Continue. Nothing new starts while it waits.
            </Alert>
          )}

          {waitingKey !== null && (
            <Alert color="orange" variant="light" title={`Needs you: ${labelOf(waitingKey).toLowerCase()}`}>
              <Stack gap="xs" align="flex-start">
                <Text size="sm">
                  {run.phase ?? "The run is waiting for your work outside the app."} It goes on by itself once that is
                  done; Continue looks again now.
                </Text>
                <Button component={Link} to={stepPath(projectId, waitingKey)} size="xs" variant="default">
                  Open {labelOf(waitingKey)}
                </Button>
              </Stack>
            </Alert>
          )}

          {run.status === "failed" && run.error !== null && !active && (
            <Alert color="red" variant="light" title="The run stopped">
              {run.error}
            </Alert>
          )}

          <RunMonitor projectId={projectId} pipeline={data} run={run} board={board.data?.steps} />
        </>
      )}
    </Stack>
  );
}
