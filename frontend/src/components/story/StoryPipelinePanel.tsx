import { useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Collapse,
  Group,
  Loader,
  MultiSelect,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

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
import { formatDateTime } from "../../format";
import { askConfirm } from "../common/confirm";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { PipelineLaneList } from "./PipelineLaneList";
import { ReviewPointPanel } from "./ReviewPointPanel";
import { reviewChoicesKey } from "./reviewChoices";
import { STOP_RUN } from "./stopRun";
import { CostIcon } from "../../ui/CostLine";
import { confirmAction } from "../../ui/confirmAction";

type StoryPipelinePanelProps = {
  projectId: number;
};

const STEP_STATUS: Record<
  PipelineStepProgress["status"],
  { label: string; color: string }
> = {
  pending: { label: "Waiting", color: "gray" },
  running: { label: "Running", color: "blue" },
  done: { label: "Done", color: "green" },
  skipped: { label: "Up to date", color: "teal" },
  failed: { label: "Problem", color: "red" },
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
  const { data, isLoading, isError, error, refetch, isRefetching } = useStoryPipeline(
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
  const [scope, setScope] = useState<PipelineScope>("all");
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
    const remakeText =
      remakeStep !== null
        ? ` It makes ${remakeStep.toLowerCase()} again for every target of these scenes, and everything after it that this makes out of date.`
        : "";
    const what = regenerating
      ? outOfDateCount === 0
        ? `It looks at ${sceneText}.`
        : `It makes again the ${outOfDateCount} out-of-date ${outOfDateCount === 1 ? "item" : "items"}${sceneRun ? ` of ${sceneText}` : ""}, with what that makes necessary, and renders.`
      : sceneRun
        ? `It makes the missing work of ${sceneText} (and the story-wide work that is missing), then renders each scene.`
        : "It runs every stage in order and makes whatever is missing, up to the rendered video.";
    const confirmed = await confirmAction({
      title: regenerating
        ? "Regenerate what is out of date?"
        : sceneRun
          ? `Run the pipeline for ${sceneText}?`
          : "Run the whole pipeline?",
      body: `${what}${remakeText} This starts paid model calls and clips, speech and pictures on the remote server; how many depends on what is missing, and a failed step is tried up to ${data?.max_tries ?? 3} times. You can stop the run at any time.`,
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
        title: `Remake ${rejected.length} rejected ${rejected.length === 1 ? "item" : "items"}?`,
        body: "Each rejected item is made again, which starts paid model calls or work on the remote server, and the run waits here again for your review. What you approved is kept.",
        confirmLabel: "Remake",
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

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Title order={4}>Run the whole story</Title>
            <Text size="sm" c="dimmed">
              Takes the story from its text to a rendered video with one click.
              It runs every stage in order, skips whatever is already up to
              date, and stops when nothing can go on. A failed step is tried up
              to {data?.max_tries ?? 3} times (the paid calls included).
              &quot;Only what is out of date&quot; makes again only what exists
              and is out of date, with what that makes necessary (and the
              render), and leaves everything else as it is. Earlier clips, speech
              and renders stay until a new one replaces them. Choosing scenes
              limits the run to them: it makes only their work (and the
              story-wide work that is missing), no music and no full video, and
              ends with a render of each scene.
            </Text>
          </Stack>
          {!active && (
            <Button
              onClick={() => void askThenStart()}
              rightSection={<CostIcon cost={{ paidJobs: 1, remoteJobs: 1 }} />}
              loading={start.isPending}
              disabled={
                isLoading ||
                isError ||
                !data?.can_start ||
                needsConsent ||
                (regenerating &&
                  outOfDateCount === 0 &&
                  selection.remakeFrom === null)
              }
              style={{ flexShrink: 0 }}
            >
              {regenerating
                ? `Regenerate out-of-date${sceneRun ? ` (${sceneText})` : ""}`
                : sceneRun
                  ? `Run ${sceneText}`
                  : "Run whole pipeline"}
            </Button>
          )}
          {active && run !== null && (
            <Button
              color="red"
              variant="light"
              onClick={() => void stopRun(run.job_id)}
              loading={stop.isPending}
              style={{ flexShrink: 0 }}
            >
              Stop
            </Button>
          )}
        </Group>

        {isLoading && <Loader size="sm" />}
        {isError && (
          <ErrorState
            size="sm"
            title="Could not load the pipeline"
            error={error}
            onRetry={refetch}
            retrying={isRefetching}
          />
        )}

        {data && !active && !data.can_start && data.start_block !== null && (
          <Text size="sm" c="dimmed">
            {data.start_block}
          </Text>
        )}
        {active && (
          <Text size="xs" c="dimmed">
            Stop cancels the jobs that have not started. A job that is already
            running finishes.
          </Text>
        )}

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
                    : `${outOfDateCount} out of date (open "What is out of date" below to see the list).`}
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
                label="Make again from"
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
                  ? " Making a step again uses the language model (a paid call) or the GPUs for every target of the scene in that step, and everything after it that this makes out of date."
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
            <Text size="sm" fw={600}>
              Review points
            </Text>
            <Text size="xs" c="dimmed">
              Saved with this project. None is on by default. A review point
              stops the run once, after its whole stage is made, so you can look
              at it, edit it, or reject what you want made again. The points
              about single scenes (scene definition and events, staging,
              shot planning, generated shots) stop one scene at a time: the
              other scenes go on. Whatever you change goes through the usual
              out-of-date rules. A run keeps the review points it started
              with.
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
                <Badge variant="light" color="orange">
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
                  Made again from{" "}
                  {data?.remake_steps
                    .find((step) => step.key === run.remake_from)
                    ?.label.toLowerCase() ?? run.remake_from}
                </Badge>
              )}
              <JobStatusBadge job={run} />
              <Text size="xs" c="dimmed">
                Started {formatDateTime(run.created_at)}
                {run.jobs_made > 0 ? `, ${run.jobs_made} jobs made` : ""}
              </Text>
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
              <Alert color="orange" title={`Waiting for you: ${waitingLabel.toLowerCase()}`}>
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
              <Stack gap={2}>
                {run.problems.map((problem) => (
                  <Text
                    key={`${problem.step}/${problem.target}`}
                    size="sm"
                    c="red"
                  >
                    {problem.step_label}
                    {problem.target !== "" ? `, ${problem.target}` : ""}:{" "}
                    {problem.message}
                  </Text>
                ))}
              </Stack>
            )}
            {run.warnings.map((text) => (
              <Text key={text} size="sm" c="yellow">
                {text}
              </Text>
            ))}

            <PipelineLaneList lanes={run.lanes} />

            <Stack gap={2}>
              {run.steps.map((step) => {
                const status = STEP_STATUS[step.status];
                return (
                  <Group key={step.key} gap="xs" wrap="nowrap">
                    <Badge
                      variant="light"
                      color={status.color}
                      size="sm"
                      w={92}
                      style={{ flexShrink: 0 }}
                    >
                      {status.label}
                    </Badge>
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
  );
}
