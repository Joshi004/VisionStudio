import { useMemo, useState } from "react";
import { Alert, Button, Checkbox, Group, Modal, MultiSelect, SegmentedControl, Select, Skeleton, Stack, Text } from "@mantine/core";

import { useScenes } from "../../api/scenes";
import { useStaleness } from "../../api/staleness";
import {
  useStartStoryPipeline,
  useStoryPipelinePreview,
  type PipelineScope,
} from "../../api/storyPipeline";
import { CostIcon } from "../../ui/CostLine";
import { ErrorState } from "../../ui/ErrorState";
import { notify } from "../../ui/notify";
import { runCostText, runDescription, scenesText } from "../story/runText";
import kit from "../../ui/kit.module.css";

/** The three ways the project bar's Run menu starts a run (§4.7). */
export type RunKind = "everything" | "out_of_date" | "scenes";

type StartRunDialogProps = {
  projectId: number;
  /** The way chosen in the menu; null while the dialog is closed. */
  kind: RunKind | null;
  onClose: () => void;
};

/**
 * The one question before the project bar starts a run (§4.12, D-11): what the run does, what it
 * would replace (allowed here once), and what it starts. **Choose scenes…** picks the scenes and
 * the step to make again first. Pause points and review points stay with the run's own page.
 */
export function StartRunDialog({ projectId, kind, onClose }: StartRunDialogProps) {
  return (
    <Modal
      opened={kind !== null}
      onClose={onClose}
      size={kind === "scenes" ? 560 : 480}
      title={kind === "scenes" ? "Run chosen scenes" : kind === "out_of_date" ? "Run only what is out of date?" : "Run everything?"}
    >
      {/* Mounted only while open, so every question starts from a clean choice. */}
      {kind !== null && <StartRunBody projectId={projectId} kind={kind} onClose={onClose} />}
    </Modal>
  );
}

function StartRunBody({ projectId, kind, onClose }: { projectId: number; kind: RunKind; onClose: () => void }) {
  const [sceneIds, setSceneIds] = useState<string[]>([]);
  const [remakeFrom, setRemakeFrom] = useState<string | null>(null);
  const [sceneScope, setSceneScope] = useState<PipelineScope>("all");
  const [allowOverwrite, setAllowOverwrite] = useState(false);

  const scope: PipelineScope = kind === "out_of_date" ? "out_of_date" : kind === "scenes" ? sceneScope : "all";
  const selection = useMemo(
    () => ({ scenes: sceneIds, remakeFrom: sceneIds.length > 0 ? remakeFrom : null }),
    [sceneIds, remakeFrom],
  );
  const preview = useStoryPipelinePreview(projectId, selection, true);
  const scenes = useScenes(projectId);
  const sceneList = scenes.data?.latest?.scenes ?? [];
  const staleness = useStaleness(projectId, { enabled: scope === "out_of_date" });
  const start = useStartStoryPipeline(projectId);

  const data = preview.data;
  const outOfDateCount =
    sceneIds.length > 0
      ? (staleness.data?.groups
          .flatMap((group) => group.items)
          .filter((item) => item.scene_id != null && sceneIds.includes(item.scene_id)).length ?? 0)
      : (staleness.data?.count ?? 0);
  const remakeStep =
    selection.remakeFrom !== null
      ? (data?.remake_steps.find((step) => step.key === selection.remakeFrom)?.label ?? selection.remakeFrom)
      : null;
  const choice = { scope, sceneCount: sceneIds.length, outOfDateCount, remakeStep };
  const confirmations = (scope === "out_of_date" ? data?.regenerate_confirmations : data?.confirmations) ?? [];
  const runActive = data?.run != null && (data.run.status === "running" || data.run.status === "queued");

  const countingOutOfDate = scope === "out_of_date" && staleness.isLoading;
  const nothingOutOfDate = scope === "out_of_date" && !staleness.isLoading && outOfDateCount === 0 && remakeStep === null;
  const blocked =
    data === undefined ||
    !data.can_start ||
    runActive ||
    (kind === "scenes" && sceneIds.length === 0) ||
    (confirmations.length > 0 && !allowOverwrite) ||
    countingOutOfDate ||
    nothingOutOfDate;

  function startRun() {
    start.mutate(
      {
        pauseAfter: [],
        confirmOverwrite: allowOverwrite,
        scope,
        scenes: sceneIds,
        remakeFrom: selection.remakeFrom,
      },
      {
        onSuccess: () => {
          notify.started(sceneIds.length > 0 ? `a run of ${scenesText(sceneIds.length)}` : "the run", {
            detail: "The project bar follows it. Stop is there too.",
          });
          onClose();
        },
      },
    );
  }

  return (
    <Stack gap="md">
      {kind === "scenes" && (
        <Stack gap="sm">
          <MultiSelect
            label="Scenes"
            placeholder={sceneIds.length === 0 ? "Choose one or more scenes" : undefined}
            data={sceneList.map((scene) => ({ value: scene.id, label: `${scene.index}. ${scene.title}` }))}
            value={sceneIds}
            onChange={(value) => {
              setSceneIds(value);
              setAllowOverwrite(false);
            }}
            searchable
            clearable
            disabled={scenes.isLoading}
            nothingFoundMessage="No scene has that name"
            comboboxProps={{ withinPortal: true, zIndex: 1100 }}
          />
          <Group gap="sm" align="flex-end" wrap="nowrap">
            <Select
              flex={1}
              label="Regenerate from"
              placeholder="Nothing: only what is missing"
              data={(data?.remake_steps ?? []).map((step) => ({ value: step.key, label: step.label }))}
              value={remakeFrom}
              onChange={(value) => {
                setRemakeFrom(value);
                setAllowOverwrite(false);
              }}
              disabled={sceneIds.length === 0}
              clearable
              comboboxProps={{ withinPortal: true, zIndex: 1100 }}
            />
            <SegmentedControl
              value={sceneScope}
              onChange={(value) => {
                setSceneScope(value as PipelineScope);
                setAllowOverwrite(false);
              }}
              data={[
                { value: "all", label: "Everything" },
                { value: "out_of_date", label: "Only out of date" },
              ]}
            />
          </Group>
        </Stack>
      )}

      {preview.isError ? (
        <ErrorState size="sm" title="Could not load the pipeline" error={preview.error} onRetry={preview.refetch} retrying={preview.isRefetching} />
      ) : data === undefined || countingOutOfDate ? (
        <Stack gap={6}>
          <Skeleton height={14} radius="sm" />
          <Skeleton height={14} width="70%" radius="sm" />
        </Stack>
      ) : (
        <Text size="sm">
          {kind === "scenes" && sceneIds.length === 0
            ? "Choose the scenes to run. The run makes only their work (and the story-wide work that is missing), no music and no full video, and ends with a render of each scene."
            : runDescription(choice)}
        </Text>
      )}

      {data !== undefined && runActive && (
        <Text size="sm" c="dimmed">
          A run is going on already. Stop it first, or wait for it to end.
        </Text>
      )}
      {data !== undefined && !runActive && !data.can_start && data.start_block !== null && (
        <Text size="sm" c="dimmed">
          {data.start_block}
        </Text>
      )}
      {nothingOutOfDate && !countingOutOfDate && (
        <Text size="sm" c="dimmed">
          {sceneIds.length > 0 ? "Nothing is out of date in the chosen scenes." : "Nothing is out of date."}
        </Text>
      )}

      {confirmations.length > 0 && (
        <Alert color="yellow" title="This run would replace what you chose or wrote">
          <Stack gap={4}>
            {confirmations.slice(0, 8).map((item) => (
              <Text key={`${item.step}/${item.target}`} size="sm">
                {item.step_label}
                {item.target !== "" ? `: ${item.target}` : ""}. {item.reason}
              </Text>
            ))}
            {confirmations.length > 8 && (
              <Text size="sm" c="dimmed">
                And {confirmations.length - 8} more.
              </Text>
            )}
            <Checkbox
              mt="xs"
              label="Let the run replace them"
              checked={allowOverwrite}
              onChange={(event) => setAllowOverwrite(event.currentTarget.checked)}
            />
          </Stack>
        </Alert>
      )}

      <div className={kit.costLine}>
        <CostIcon cost={{ paidJobs: 1 }} />
        <Text size="sm" span>
          {runCostText(data?.max_tries ?? 3)}
        </Text>
      </div>

      <Group justify="flex-end" gap="sm">
        <Button variant="default" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={startRun} disabled={blocked} loading={start.isPending}>
          Start the run
        </Button>
      </Group>
    </Stack>
  );
}
