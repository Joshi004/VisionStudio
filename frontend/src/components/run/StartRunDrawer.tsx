import { useMemo, useState } from "react";
import { Button, Checkbox, Drawer, Group, MultiSelect, Radio, ScrollArea, Select, Skeleton, Stack, Switch, Text } from "@mantine/core";

import { usePipelineBoard } from "../../api/pipelineBoard";
import { useProject, useUpdateProject } from "../../api/projects";
import { useScenes } from "../../api/scenes";
import { useStaleness } from "../../api/staleness";
import {
  useStartStoryPipeline,
  useStoryPipelinePreview,
  type PipelineScope,
  type ReviewPointKey,
} from "../../api/storyPipeline";
import { describeError } from "../../api/errors";
import { panelHelp } from "../../help";
import { CostIcon } from "../../ui/CostLine";
import { ErrorState } from "../../ui/ErrorState";
import { ChoiceCards } from "../../ui/forms";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { InfoHint } from "../../ui/InfoHint";
import { notify } from "../../ui/notify";
import kit from "../../ui/kit.module.css";
import { runCostText, runDescription, scenesText } from "../story/runText";
import { PausePoints } from "./PausePoints";
import type { RunKind, RunPreset } from "./runDrawer";
import { runWork } from "./runStages";
import classes from "./run.module.css";

type StartRunDrawerProps = {
  projectId: number;
  /** The way chosen; null while the drawer is closed. */
  kind: RunKind | null;
  preset: RunPreset;
  onClose: () => void;
};

/**
 * Starting a run (UI/UX revamp UX-016, §4.7): what to run (everything, only what is out of date,
 * or chosen scenes with the step to make again from), what it would replace (a clear choice),
 * where it pauses (grouped by stage), the project's review points, and, above **Start the run**,
 * what it works on and what it starts. The drawer is the one question: nothing asks again.
 */
export function StartRunDrawer({ projectId, kind, preset, onClose }: StartRunDrawerProps) {
  return (
    <Drawer
      opened={kind !== null}
      onClose={onClose}
      position="right"
      size={560}
      title="Start a run"
      classNames={{ body: classes.drawerBody }}
    >
      {/* Mounted only while open, so every opening starts from the choice it was opened with. */}
      {kind !== null && <StartRunBody projectId={projectId} initialKind={kind} preset={preset} onClose={onClose} />}
    </Drawer>
  );
}

const NO_SCENES: string[] = [];
const NO_SCENE_ROWS: { id: string; index: number; title: string }[] = [];

type Consent = "replace" | "keep" | null;

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

function StartRunBody({
  projectId,
  initialKind,
  preset,
  onClose,
}: {
  projectId: number;
  initialKind: RunKind;
  preset: RunPreset;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<RunKind>(initialKind);
  const [sceneIds, setSceneIds] = useState<string[]>(() => [...(preset.scenes ?? [])]);
  const [remakeFrom, setRemakeFrom] = useState<string | null>(preset.remakeFrom ?? null);
  const [scenesOutOfDate, setScenesOutOfDate] = useState(preset.onlyOutOfDate ?? false);
  const [consent, setConsent] = useState<Consent>(null);
  const [pauseAfter, setPauseAfter] = useState<string[]>([]);

  const scope: PipelineScope = kind === "out_of_date" || (kind === "scenes" && scenesOutOfDate) ? "out_of_date" : "all";
  const scenes = useScenes(projectId);
  const sceneList = scenes.data?.latest?.scenes ?? NO_SCENE_ROWS;
  // A preset can name a scene that is gone; it is left out once the scenes are known.
  const pickedScenes = useMemo(() => {
    if (scenes.data === undefined) {
      return sceneIds;
    }
    const known = new Set(sceneList.map((scene) => scene.id));
    return sceneIds.filter((id) => known.has(id));
  }, [sceneIds, sceneList, scenes.data]);
  const chosenScenes = kind === "scenes" ? pickedScenes : NO_SCENES;
  const selection = useMemo(
    () => ({ scenes: chosenScenes, remakeFrom: chosenScenes.length > 0 ? remakeFrom : null }),
    [chosenScenes, remakeFrom],
  );
  const preview = useStoryPipelinePreview(projectId, selection, true);
  const staleness = useStaleness(projectId, { enabled: scope === "out_of_date" });
  const board = usePipelineBoard(projectId);
  const project = useProject(projectId);
  const saveProject = useUpdateProject(projectId);
  const start = useStartStoryPipeline(projectId);

  const data = preview.data;
  const outOfDateCount =
    chosenScenes.length > 0
      ? (staleness.data?.groups
          .flatMap((group) => group.items)
          .filter((item) => item.scene_id != null && chosenScenes.includes(item.scene_id)).length ?? 0)
      : (staleness.data?.count ?? 0);
  const remakeStep =
    selection.remakeFrom !== null
      ? (data?.remake_steps.find((step) => step.key === selection.remakeFrom)?.label ?? selection.remakeFrom)
      : null;
  const choice = { scope, sceneCount: chosenScenes.length, outOfDateCount, remakeStep };
  const confirmations = (scope === "out_of_date" ? data?.regenerate_confirmations : data?.confirmations) ?? [];
  const runActive = data?.run != null && (data.run.status === "running" || data.run.status === "queued");
  const countingOutOfDate = scope === "out_of_date" && staleness.isLoading;
  const nothingOutOfDate =
    scope === "out_of_date" && !staleness.isLoading && staleness.data !== undefined && outOfDateCount === 0 && remakeStep === null;

  // Why Start cannot be pressed now, in the words the footer shows. Null: it can.
  const blockedReason: string | null =
    data === undefined
      ? preview.isError
        ? "The run's state could not be loaded."
        : "Loading what the run would do…"
      : runActive
        ? "A run is going on already. Stop it first, or wait for it to end."
        : !data.can_start
          ? (data.start_block ?? "A run cannot start now.")
          : kind === "scenes" && pickedScenes.length === 0
            ? "Choose at least one scene."
            : countingOutOfDate
              ? "Counting what is out of date…"
              : nothingOutOfDate
                ? chosenScenes.length > 0
                  ? "Nothing is out of date in the chosen scenes."
                  : "Nothing is out of date."
                : confirmations.length > 0 && consent === null
                  ? `Choose whether the run may replace ${plural(confirmations.length, "thing")} you chose or wrote.`
                  : confirmations.length > 0 && consent === "keep"
                    ? "You chose to keep what you chose or wrote: change it in its step first, or let the run replace it."
                    : null;

  const work = board.data && kind !== "scenes" ? runWork(board.data.steps, scope === "out_of_date") : [];
  const reviewPoints = project.data?.review_points ?? [];
  const reviewHelp = panelHelp("run_review_points");
  const pauseHelp = panelHelp("run_pause_points");
  const pauseText =
    pauseAfter.length === 0 ? "It does not pause" : `It pauses after ${plural(pauseAfter.length, "step")}`;
  const reviewText =
    reviewPoints.length === 0
      ? "and stops for no review"
      : `and stops for your review at ${plural(reviewPoints.length, "point")}`;

  function choose(next: RunKind) {
    setKind(next);
    setConsent(null);
  }

  function toggleReviewPoint(key: ReviewPointKey, ticked: boolean) {
    // The whole list is saved with the project; the server keeps it in the pipeline's order.
    saveProject.mutate({
      review_points: ticked ? [...reviewPoints, key] : reviewPoints.filter((item) => item !== key),
    });
  }

  function startRun() {
    start.mutate(
      {
        pauseAfter,
        confirmOverwrite: consent === "replace",
        scope,
        scenes: chosenScenes,
        remakeFrom: selection.remakeFrom,
      },
      {
        onSuccess: () => {
          notify.started(chosenScenes.length > 0 ? `a run of ${scenesText(chosenScenes.length)}` : "the run", {
            detail: "The project bar follows it. Stop is there too.",
          });
          onClose();
        },
      },
    );
  }

  return (
    <>
      <ScrollArea className={classes.drawerScroll} type="auto" offsetScrollbars>
        <Stack gap="lg">
          <ChoiceCards<RunKind>
            label="What to run"
            value={kind}
            onChange={choose}
            options={[
              {
                value: "everything",
                label: "Everything",
                description: "Every stage in order, making whatever is missing, up to the rendered video.",
                visual: <Icons.run size={ICON_SIZE.header} />,
              },
              {
                value: "out_of_date",
                label: "Only what is out of date",
                description:
                  staleness.data !== undefined
                    ? `Regenerates the ${plural(staleness.data.count, "item")} out of date and what they make necessary, then renders.`
                    : "Regenerates what is out of date and what that makes necessary, then renders.",
                visual: <Icons.outOfDate size={ICON_SIZE.header} />,
              },
              {
                value: "scenes",
                label: "Chosen scenes",
                description: "Only their work, ending with a render of each scene. No music and no full video.",
                visual: <Icons.scenes size={ICON_SIZE.header} />,
              },
            ]}
          />

          {kind === "scenes" && (
            <Stack gap="sm">
              <MultiSelect
                label="Scenes"
                placeholder={pickedScenes.length === 0 ? "Choose one or more scenes" : undefined}
                data={sceneList.map((scene) => ({ value: scene.id, label: `${scene.index}. ${scene.title}` }))}
                value={pickedScenes}
                onChange={(value) => {
                  setSceneIds(value);
                  setConsent(null);
                }}
                searchable
                clearable
                disabled={scenes.isLoading}
                nothingFoundMessage="No scene has that name"
                comboboxProps={{ withinPortal: true, zIndex: 1100 }}
              />
              <Select
                label="Regenerate from"
                description="Every target of these scenes in that step gets a new version, and what it makes out of date is made again."
                placeholder="Nothing: only what is missing"
                data={(data?.remake_steps ?? []).map((step) => ({ value: step.key, label: step.label }))}
                value={remakeFrom}
                onChange={(value) => {
                  setRemakeFrom(value);
                  setConsent(null);
                }}
                disabled={pickedScenes.length === 0}
                clearable
                comboboxProps={{ withinPortal: true, zIndex: 1100 }}
              />
              <Switch
                label="Only what is out of date in these scenes"
                checked={scenesOutOfDate}
                onChange={(event) => {
                  setScenesOutOfDate(event.currentTarget.checked);
                  setConsent(null);
                }}
              />
            </Stack>
          )}

          <section className={classes.section} aria-labelledby="run-what">
            <h3 className={classes.sectionTitle} id="run-what">
              What it does
            </h3>
            {preview.isError ? (
              <ErrorState
                size="sm"
                title="Could not load the run's state"
                error={preview.error}
                onRetry={preview.refetch}
                retrying={preview.isRefetching}
              />
            ) : data === undefined || countingOutOfDate ? (
              <Stack gap={6}>
                <Skeleton height={14} radius="sm" />
                <Skeleton height={14} width="70%" radius="sm" />
              </Stack>
            ) : (
              <Text size="sm">
                {kind === "scenes" && pickedScenes.length === 0
                  ? "Choose the scenes to run. It makes only their work (and the story-wide work that is missing) and ends with a render of each scene."
                  : runDescription(choice)}
              </Text>
            )}
            {work.length > 0 && (
              <ul className={classes.workList} aria-label="Steps it works on">
                {work.slice(0, 8).map((item) => (
                  <li key={item.key}>
                    <span>{item.label}</span>
                    <span className={classes.workCount}>
                      {scope === "out_of_date" ? `${item.count} out of date` : `${item.count} to make`}
                    </span>
                  </li>
                ))}
                {work.length > 8 && (
                  <li>
                    <span className={classes.muted}>and {plural(work.length - 8, "more step")}</span>
                    <span />
                  </li>
                )}
              </ul>
            )}
          </section>

          {confirmations.length > 0 && (
            <div className={classes.consent}>
              <Text size="sm" fw={600}>
                It would replace {plural(confirmations.length, "thing")} you chose or wrote
              </Text>
              <Stack gap={2}>
                {confirmations.slice(0, 8).map((item, index) => (
                  <Text key={`${index}:${item.step}/${item.target}`} size="sm">
                    {item.step_label}
                    {item.target !== "" ? `: ${item.target}` : ""}. <span className={classes.muted}>{item.reason}</span>
                  </Text>
                ))}
                {confirmations.length > 8 && (
                  <Text size="sm" c="dimmed">
                    And {confirmations.length - 8} more.
                  </Text>
                )}
              </Stack>
              <Radio.Group
                value={consent ?? ""}
                onChange={(value) => setConsent(value === "replace" ? "replace" : "keep")}
                aria-label="Replace what you chose or wrote?"
              >
                <Stack gap={6} mt={4}>
                  <Radio value="replace" label="Replace them: the run makes them again" />
                  <Radio value="keep" label="Keep them: the run does not start" />
                </Stack>
              </Radio.Group>
            </div>
          )}

          {data !== undefined && (
            <section className={classes.section} aria-labelledby="run-pauses">
              <Group gap={4}>
                <h3 className={classes.sectionTitle} id="run-pauses">
                  Pause after
                </h3>
                {pauseHelp?.about && (
                  <InfoHint title="Pause after" label="About pausing">
                    {pauseHelp.about}
                  </InfoHint>
                )}
              </Group>
              <Text size="xs" c="dimmed">
                {pauseAfter.length === 0 ? pauseHelp?.summary : `${pauseText}.`}
              </Text>
              <PausePoints steps={data.steps} board={board.data?.steps} value={pauseAfter} onChange={setPauseAfter} />
            </section>
          )}

          {data !== undefined && project.data !== undefined && (
            <section className={classes.section} aria-labelledby="run-reviews">
              <Group gap={4}>
                <h3 className={classes.sectionTitle} id="run-reviews">
                  Review points
                </h3>
                {reviewHelp?.about && (
                  <InfoHint title="Review points" label="About review points">
                    {reviewHelp.about}
                  </InfoHint>
                )}
              </Group>
              <Text size="xs" c="dimmed">
                {reviewHelp?.summary}
              </Text>
              <Stack gap={6}>
                {data.review_points.map((point) => (
                  <Checkbox
                    key={point.key}
                    size="xs"
                    label={point.label}
                    checked={reviewPoints.includes(point.key)}
                    disabled={saveProject.isPending}
                    onChange={(event) => toggleReviewPoint(point.key, event.currentTarget.checked)}
                  />
                ))}
              </Stack>
              {saveProject.isError && (
                <Text size="xs" c="red">
                  {describeError(saveProject.error)}
                </Text>
              )}
            </section>
          )}
        </Stack>
      </ScrollArea>

      <div className={classes.drawerFoot}>
        <div className={kit.costLine}>
          <CostIcon cost={{ paidJobs: 1, remoteJobs: 1 }} />
          <Text size="sm" span>
            {runCostText(data?.max_tries ?? 3)}
          </Text>
        </div>
        <Text size="xs" c="dimmed">
          {pauseText} {reviewText}.
        </Text>
        <Group justify="space-between" gap="sm" wrap="nowrap">
          <Text size="xs" c={blockedReason !== null && data !== undefined ? "orange" : "dimmed"} style={{ minWidth: 0 }}>
            {blockedReason}
          </Text>
          <Group gap="sm" wrap="nowrap">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={startRun}
              disabled={blockedReason !== null}
              loading={start.isPending}
              leftSection={<Icons.run size={ICON_SIZE.button} />}
            >
              Start the run
            </Button>
          </Group>
        </Group>
      </div>
    </>
  );
}
