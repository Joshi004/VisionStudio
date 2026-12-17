import { useMemo, useState } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Checkbox,
  Collapse,
  Group,
  MultiSelect,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
} from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";

import { describeError } from "../../api/errors";
import { ErrorState } from "../../ui/ErrorState";
import { useCancelJob } from "../../api/jobs";
import { isJobActive } from "../../api/polling";
import {
  storyPipelineKey,
  useAnswerSceneReview,
  useContinueStoryPipeline,
  useStartStoryPipeline,
  useStoryPipeline,
  type PipelineScope,
  type PipelineStepProgress,
  type RejectedTarget,
  type ReviewPointKey,
} from "../../api/storyPipeline";
import { useProject, useUpdateProject } from "../../api/projects";
import { useScenes } from "../../api/scenes";
import { useStaleness } from "../../api/staleness";
import { askConfirm } from "../common/confirm";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { PipelineLaneList } from "./PipelineLaneList";
import { ReviewPointPanel } from "./ReviewPointPanel";
import { reviewChoicesKey } from "./reviewChoices";
import { runCostText, runDescription, runQuestion } from "./runText";
import { STOP_RUN } from "./stopRun";
import { CostIcon } from "../../ui/CostLine";
import { confirmAction } from "../../ui/confirmAction";
import { StatusBadge, toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { Disclosure } from "../../ui/Disclosure";
import { Icons } from "../../ui/icons";
import { InfoHint } from "../../ui/InfoHint";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, type StepNote } from "../../ui/step";
import { panelHelp, stepHelp } from "../../help";
import { stepPath } from "../board/boardSteps";

const SCOPE_PARAM = urlParam.oneOf<PipelineScope>(["all", "out_of_date"], "all");

type StoryPipelinePanelProps = {
  projectId: number;
};

/**
 * "3 of 12" for a step with several targets, nothing for a step with one (or none yet), and
 * how many a run that regenerates only what is out of date left as they are.
 */
function progressText(step: PipelineStepProgress): string {
  const parts: string[] = [];
  if (step.total > 1) {
    parts.push(`${step.done} of ${step.total}`);
  }
  if (step.left_alone > 0) {
    parts.push(`${step.left_alone} left alone`);
  }
  return parts.join(", ");
}

/**
 * One click from the story's text to the rendered video. The run goes through every stage in
 * order, makes the same jobs the stage buttons make, skips whatever is up to date, and stops
 * when nothing can go on. Before it starts the owner can tick the steps to pause after (none by
 * default), choose the project's review points (saved with the project), and, when it would
 * replace something chosen or written by hand, allow that once. While a run waits at a review
 * point, the review view takes the place of the plain pause.
 */
export function StoryPipelinePanel({ projectId }: StoryPipelinePanelProps) {
  const queryClient = useQueryClient();
  // SCN-004: the scenes a run is limited to (none: the whole story), and the step it makes
  // again in them.
  const [sceneIds, setSceneIds] = useState<string[]>([]);
  const [remakeFrom, setRemakeFrom] = useState<string | null>(null);
  const selection = useMemo(
    () => ({
      scenes: sceneIds,
      remakeFrom: sceneIds.length > 0 ? remakeFrom : null,
    }),
    [sceneIds, remakeFrom],
  );
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useStoryPipeline(
    projectId,
    selection,
  );
  const sceneList = useScenes(projectId).data?.latest?.scenes ?? [];
  const start = useStartStoryPipeline(projectId);
  const resume = useContinueStoryPipeline(projectId);
  const answerScene = useAnswerSceneReview(projectId);
  const stop = useCancelJob();
  const project = useProject(projectId);
  const saveProject = useUpdateProject(projectId);
  const [pauseAfter, setPauseAfter] = useState<string[]>([]);
  const [showPauses, setShowPauses] = useState(false);
  const [allowOverwrite, setAllowOverwrite] = useState(false);
  // In the address (`?scope=out_of_date`), so the command palette can open the run with only
  // what is out of date chosen. Nothing starts until the button is pressed and confirmed.
  const [scope, setScope] = useUrlParam("scope", SCOPE_PARAM);
  const regenerating = scope === "out_of_date";
  // What is out of date is expensive to work out; it is asked only when this choice needs it.
  const staleness = useStaleness(projectId, { enabled: regenerating });
  const outOfDateCount =
    sceneIds.length > 0
      ? (staleness.data?.groups
          .flatMap((group) => group.items)
          .filter(
            (item) => item.scene_id != null && sceneIds.includes(item.scene_id),
          ).length ?? 0)
      : (staleness.data?.count ?? 0);
  const sceneRun = sceneIds.length > 0;
  const sceneText = `${sceneIds.length} ${sceneIds.length === 1 ? "scene" : "scenes"}`;

  const run = data?.run ?? null;
  const active = isJobActive(run);
  const confirmations =
    (regenerating ? data?.regenerate_confirmations : data?.confirmations) ?? [];
  const needsConsent = confirmations.length > 0 && !allowOverwrite;
  const pausedLabel =
    run?.paused_at != null
      ? (data?.steps.find((step) => step.key === run.paused_at)?.label ??
        run.paused_at)
      : null;
  const waitingLabel =
    run?.waiting_for != null
      ? (data?.steps.find((step) => step.key === run.waiting_for)?.label ??
        run.waiting_for)
      : null;

  /**
   * Asks before a run starts (§4.12). The number of paid calls and clips is not known before the
   * run: it depends on what is missing, so the question says so in words instead of a count.
   */
  async function askThenStart() {
    const remakeStep =
      selection.remakeFrom !== null
        ? (data?.remake_steps.find((step) => step.key === selection.remakeFrom)?.label ??
          selection.remakeFrom)
        : null;
    const choice = { scope, sceneCount: sceneIds.length, outOfDateCount, remakeStep };
    const confirmed = await confirmAction({
      title: runQuestion(choice),
      body: `${runDescription(choice)} ${runCostText(data?.max_tries ?? 3)}`,
      confirmLabel: "Start the run",
    });
    if (confirmed) {
      startRun();
    }
  }

  /** A review answer that rejects targets makes them again: that is new paid work, so it asks. */
  async function continueReview(rejected: RejectedTarget[], send: () => void) {
    if (
      rejected.length > 0 &&
      !(await confirmAction({
        title: `Regenerate ${rejected.length} rejected ${rejected.length === 1 ? "item" : "items"}?`,
        body: "Each rejected item is regenerated, which starts paid model calls or work on the remote server, and the run waits here again for your review. What you approved is kept.",
        confirmLabel: "Regenerate",
      }))
    ) {
      return;
    }
    send();
  }

  function startRun() {
    start.mutate(
      {
        pauseAfter,
        confirmOverwrite: allowOverwrite,
        scope,
        scenes: sceneIds,
        remakeFrom: selection.remakeFrom,
      },
      {
        onSuccess: () => {
          setAllowOverwrite(false);
          setSceneIds([]);
          setRemakeFrom(null);
        },
      },
    );
  }

  async function stopRun(jobId: number) {
    if (!(await askConfirm(STOP_RUN))) {
      return;
    }
    stop.mutate(jobId, {
      onSettled: () =>
        void queryClient.invalidateQueries({
          queryKey: storyPipelineKey(projectId),
        }),
    });
  }

  const reviewPoints = project.data?.review_points ?? [];
  const reviewPointsHelp = panelHelp("run_review_points");

  function toggleReviewPoint(key: ReviewPointKey, ticked: boolean) {
    // The whole list is saved; the server keeps it in the order of the pipeline.
    saveProject.mutate({
      review_points: ticked
        ? [...reviewPoints, key]
        : reviewPoints.filter((item) => item !== key),
    });
  }

  function togglePause(key: string, ticked: boolean) {
    setPauseAfter((current) =>
      ticked ? [...current, key] : current.filter((item) => item !== key),
    );
  }

  const runButton = !active ? (
    <Button
      onClick={() => void askThenStart()}
      rightSection={<CostIcon cost={{ paidJobs: 1, remoteJobs: 1 }} />}
      loading={start.isPending}
      disabled={
        isLoading ||
        isError ||
        !data?.can_start ||
        needsConsent ||
        (regenerating && outOfDateCount === 0 && selection.remakeFrom === null)
      }
    >
      {regenerating
        ? `${outOfDateCount > 0 ? `Regenerate ${outOfDateCount} out of date` : "Regenerate"}${sceneRun ? ` (${sceneText})` : ""}`
        : sceneRun
          ? `Run ${sceneText}`
          : "Run everything"}
    </Button>
  ) : run !== null ? (
    <Button
      color="red"
      variant="light"
      onClick={() => void stopRun(run.job_id)}
      loading={stop.isPending}
      leftSection={<Icons.stop size={16} />}
    >
      Stop
    </Button>
  ) : undefined;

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
    <Stack gap="sm">
      <PanelHeader
        title="Run the whole story"
        help={stepHelp("run")}
        updatedAt={dataUpdatedAt}
        primary={runButton}
        notes={notes}
        blocked={data && !active && !data.can_start ? data.start_block : null}
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the pipeline"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {data && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            {data && !active && (
              <Group gap="xs">
                <SegmentedControl
                  size="xs"
                  value={scope}
                  onChange={(value) => {
                    setScope(value as PipelineScope);
                    setAllowOverwrite(false);
                  }}
                  data={[
                    { value: "all", label: "Everything" },
                    { value: "out_of_date", label: "Only what is out of date" },
                  ]}
                />
                {regenerating && (
                  <Text size="xs" c="dimmed">
                    {staleness.isLoading
                      ? "Checking what is out of date..."
                      : outOfDateCount === 0
                        ? sceneRun
                          ? "Nothing is out of date in the chosen scenes."
                          : "Nothing is out of date."
                        : `${outOfDateCount} out of date.`}{" "}
                    {!staleness.isLoading && outOfDateCount > 0 && (
                      <Anchor component={Link} to={stepPath(projectId, "out_of_date")} size="xs">
                        See the list
                      </Anchor>
                    )}
                  </Text>
                )}
              </Group>
            )}

            {data && !active && sceneList.length > 0 && (
              <Stack gap="xs">
                <MultiSelect
                  size="xs"
                  label="Scenes"
                  placeholder={sceneRun ? undefined : "All scenes"}
                  data={sceneList.map((scene) => ({
                    value: scene.id,
                    label: `${scene.index}. ${scene.title}`,
                  }))}
                  value={sceneIds}
                  onChange={(value) => {
                    setSceneIds(value);
                    setAllowOverwrite(false);
                  }}
                  searchable
                  clearable
                  maxValues={200}
                />
                {sceneRun && (
                  <Select
                    size="xs"
                    label="Regenerate from"
                    placeholder="Nothing: only what is missing or out of date"
                    data={(data.remake_steps ?? []).map((step) => ({
                      value: step.key,
                      label: step.label,
                    }))}
                    value={remakeFrom}
                    onChange={(value) => {
                      setRemakeFrom(value);
                      setAllowOverwrite(false);
                    }}
                    clearable
                  />
                )}
                {sceneRun && (
                  <Text size="xs" c="dimmed">
                    Only the chosen scenes are looked at. Nothing about the other
                    scenes, the music or the full video is made.
                    {remakeFrom !== null
                      ? " Regenerating a step uses the language model (a paid call) or the remote server for every target of the scene in that step, and everything after it that this makes out of date."
                      : ""}
                  </Text>
                )}
              </Stack>
            )}

            {data && !active && data.can_start && (
              <Stack gap="xs">
                <Group gap="xs">
                  <Button
                    size="compact-xs"
                    variant="default"
                    onClick={() => setShowPauses((value) => !value)}
                  >
                    {showPauses ? "Hide the pauses" : "Pause after…"}
                  </Button>
                  <Text size="xs" c="dimmed">
                    {pauseAfter.length === 0
                      ? "Nothing is ticked: the run does not stop to be looked at."
                      : `Pauses after ${pauseAfter.length} ${
                          pauseAfter.length === 1 ? "step" : "steps"
                        }. Continue goes on.`}
                  </Text>
                </Group>
                <Collapse expanded={showPauses}>
                  <Stack gap={4} pt={4}>
                    <Text size="xs" c="dimmed">
                      The run pauses once the ticked step is complete for every
                      character, scene or shot, and only if the run made something
                      in it. Jobs that are running finish while it waits.
                    </Text>
                    {data.steps.map((step) => (
                      <Checkbox
                        key={step.key}
                        size="xs"
                        label={step.label}
                        checked={pauseAfter.includes(step.key)}
                        onChange={(event) =>
                          togglePause(step.key, event.currentTarget.checked)
                        }
                      />
                    ))}
                  </Stack>
                </Collapse>
              </Stack>
            )}

            {data && !active && project.data !== undefined && (
              <Stack gap={4}>
                <Group gap={4}>
                  <Text size="sm" fw={600}>
                    Review points
                  </Text>
                  {reviewPointsHelp?.about && (
                    <InfoHint title="Review points" label="About review points">
                      {reviewPointsHelp.about}
                    </InfoHint>
                  )}
                </Group>
                <Text size="xs" c="dimmed">
                  {reviewPointsHelp?.summary}
                </Text>
                {data.review_points.map((point) => (
                  <Checkbox
                    key={point.key}
                    size="xs"
                    label={point.label}
                    checked={reviewPoints.includes(point.key)}
                    disabled={saveProject.isPending}
                    onChange={(event) =>
                      toggleReviewPoint(point.key, event.currentTarget.checked)
                    }
                  />
                ))}
                {saveProject.isError && (
                  <Text size="xs" c="red">
                    {describeError(saveProject.error)}
                  </Text>
                )}
              </Stack>
            )}

            {confirmations.length > 0 && !active && (
              <Alert color="yellow" title="This run would replace what you chose or wrote">
                <Stack gap={4}>
                  {confirmations.map((item) => (
                    <Text key={`${item.step}/${item.target}`} size="sm">
                      {item.step_label}
                      {item.target !== "" ? `: ${item.target}` : ""}. {item.reason}
                    </Text>
                  ))}
                  <Checkbox
                    mt="xs"
                    label="Allow overwrite"
                    checked={allowOverwrite}
                    onChange={(event) =>
                      setAllowOverwrite(event.currentTarget.checked)
                    }
                  />
                </Stack>
              </Alert>
            )}

            {run !== null && (
              <Stack gap="xs">
                <Group gap="xs">
                  <Badge variant="outline" color="gray">
                    {active ? "Running now" : "Last run"}
                  </Badge>
                  {run.scope === "out_of_date" && (
                    <Badge variant="light" color="yellow">
                      Only what is out of date
                    </Badge>
                  )}
                  {run.scenes.slice(0, 3).map((scene) => (
                    <Badge
                      key={scene.id}
                      variant="light"
                      color="cyan"
                      style={{ textTransform: "none" }}
                    >
                      {scene.index !== null ? `Scene ${scene.index}: ` : ""}
                      {scene.title}
                    </Badge>
                  ))}
                  {run.scenes.length > 3 && (
                    <Badge variant="light" color="cyan">
                      +{run.scenes.length - 3} more scenes
                    </Badge>
                  )}
                  {run.remake_from != null && (
                    <Badge variant="light" color="grape">
                      Regenerated from{" "}
                      {data?.remake_steps
                        .find((step) => step.key === run.remake_from)
                        ?.label.toLowerCase() ?? run.remake_from}
                    </Badge>
                  )}
                  <JobStatusBadge job={run} />
                  <TimeAgo time={run.created_at} prefix="Started" size="xs" />
                  {run.jobs_made > 0 && (
                    <Text size="xs" c="dimmed">
                      {run.jobs_made} jobs made
                    </Text>
                  )}
                </Group>

                {run.review_at != null && data?.review != null && (
                  <ReviewPointPanel
                    review={data.review}
                    choicesKey={reviewChoicesKey(projectId, run.job_id, data.review.key)}
                    isPending={resume.isPending}
                    onContinue={(rejected, done) =>
                      void continueReview(rejected, () =>
                        resume.mutate(rejected, { onSuccess: done }),
                      )
                    }
                  />
                )}

                {(data?.scene_reviews ?? []).map((item) => (
                  <ReviewPointPanel
                    key={`${item.scene.id}/${item.key}`}
                    review={item}
                    choicesKey={reviewChoicesKey(projectId, run.job_id, item.key, item.scene.id)}
                    sceneLabel={`${item.scene.index !== null ? `scene ${item.scene.index}: ` : ""}${item.scene.title}`}
                    isPending={answerScene.isPending}
                    onContinue={(rejected, done) =>
                      void continueReview(rejected, () =>
                        answerScene.mutate(
                          { sceneId: item.scene.id, rejected },
                          { onSuccess: done },
                        ),
                      )
                    }
                  />
                ))}
                {answerScene.isError && (
                  <Text size="xs" c="red">
                    {describeError(answerScene.error)}
                  </Text>
                )}

                {pausedLabel !== null && (
                  <Alert color="blue" title={`Paused after ${pausedLabel.toLowerCase()}`}>
                    <Stack gap="xs" align="flex-start">
                      <Text size="sm">
                        Look at what the run has made, then press Continue. Nothing
                        new is started while it waits.
                      </Text>
                      <Button
                        size="xs"
                        onClick={() => resume.mutate([])}
                        loading={resume.isPending}
                      >
                        Continue
                      </Button>
                    </Stack>
                  </Alert>
                )}

                {waitingLabel !== null && (
                  <Alert color="orange" title={`Needs you: ${waitingLabel.toLowerCase()}`}>
                    <Stack gap="xs" align="flex-start">
                      <Text size="sm">
                        {run.phase ?? "The run is waiting for your work outside the app."} It goes
                        on by itself once the work is done. Press Continue to go on now.
                      </Text>
                      <Button
                        size="xs"
                        onClick={() => resume.mutate([])}
                        loading={resume.isPending}
                      >
                        Continue
                      </Button>
                    </Stack>
                  </Alert>
                )}

                {run.status === "failed" && run.error !== null && !active && (
                  <Alert color="red" title="The run stopped">
                    {run.error}
                  </Alert>
                )}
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

                <PipelineLaneList lanes={run.lanes} />

                <Stack gap={2}>
                  {run.steps.map((step) => {
                    return (
                      <Group key={step.key} gap="xs" wrap="nowrap">
                        <StatusBadge
                          status={
                            step.status === "pending"
                              ? "waiting"
                              : step.status === "failed"
                                ? "problem"
                                : toStatus(step.status)
                          }
                          detail={step.status === "skipped" ? "Already up to date" : undefined}
                          w={104}
                          style={{ flexShrink: 0 }}
                        />
                        <Text size="sm">{step.label}</Text>
                        <Text size="xs" c="dimmed">
                          {progressText(step)}
                        </Text>
                      </Group>
                    );
                  })}
                </Stack>
              </Stack>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
