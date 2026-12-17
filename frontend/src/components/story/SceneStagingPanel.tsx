import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Collapse,
  Group,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useSaveSceneStaging,
  useSceneStaging,
  useStageAllScenes,
  useStageOneScene,
  type SceneStagingEntry,
  type StagingEnvironment,
  type StagingSaveInput,
} from "../../api/sceneStaging";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ArtifactViewer } from "./ArtifactViewer";
import { PromptHoverCard } from "./PromptHoverCard";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneStagingEditor } from "./SceneStagingEditor";
import { SceneStagingView } from "./SceneStagingView";
import { PaidButton } from "../../ui/PaidButton";
import { StatusBadge, toStatus } from "../../ui/status";
import { bulkGenerateLabel, bulkGenerateTitle } from "./bulkGenerate";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";

/** Staging one scene is one paid model call. */
const ONE_COST: Cost = { paidCalls: 1 };

type SceneStagingPanelProps = {
  projectId: number;
};

type EntryRowProps = {
  entry: SceneStagingEntry;
  characterNames: Record<string, string>;
  characters: { id: string; name: string }[];
  environments: StagingEnvironment[];
  /** True when nothing can be staged yet; the reason is shown once, above the list. */
  projectBlocked: boolean;
  busy: boolean;
  onStage: () => void;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (staging: StagingSaveInput, done: () => void) => void;
};

/** One scene: its status, why its staging is out of date, and the staging itself, which can be edited. */
function EntryRow({
  entry,
  characterNames,
  characters,
  environments,
  projectBlocked,
  busy,
  onStage,
  saving,
  saveError,
  onStartEdit,
  onSave,
}: EntryRowProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const job = entry.job;
  const active = isJobActive(job);
  const staged = entry.status === "staged" || entry.status === "out_of_date";
  const reason = projectBlocked || active ? null : entry.blocked_reason;
  // The editor offers the zones of the environment the staging was written for.
  const zoneIds = new Set(entry.staging?.placements.map((item) => item.zone));
  const environment =
    environments.find((item) => item.zones.some((zone) => zoneIds.has(zone.id))) ??
    environments[0] ??
    null;

  return (
    <Stack gap={6}>
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Badge variant="outline" color="gray" miw={40} style={{ flexShrink: 0, textTransform: "none" }}>
          {entry.index}
        </Badge>
        <Stack gap={4} style={{ flexGrow: 1 }}>
          <Group gap="xs">
            <Text size="sm" fw={500}>
              {entry.title}
            </Text>
            <StatusBadge status={toStatus(entry.status)} />
            {entry.version !== null && (
              <PromptHoverCard jobId={entry.version.job_id} source={entry.version.source}>
                <Badge variant="light" style={{ cursor: "help" }}>
                  v{entry.version.version}
                </Badge>
              </PromptHoverCard>
            )}
            {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
          </Group>
          <Text size="sm" c="dimmed">
            {entry.description}
          </Text>
          {reason !== null && (
            <Text size="xs" c="dimmed">
              {reason}
            </Text>
          )}
          {entry.reasons.map((text, index) => (
            <Text key={`${index}:${text}`} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {job?.status === "failed" && (
            <Alert color="red" p="xs" title="The last staging failed">
              {job.error ?? "The job failed."}
            </Alert>
          )}
        </Stack>
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          {entry.staging !== null && (
            <Button size="compact-xs" variant="default" onClick={() => setOpen((value) => !value)}>
              {open ? "Hide the staging" : "Show the staging"}
            </Button>
          )}
          {entry.staging !== null && (
            <Button
              size="compact-sm"
              variant="default"
              disabled={editing || active || busy}
              onClick={() => {
                onStartEdit();
                setOpen(false);
                setEditing(true);
              }}
            >
              Edit
            </Button>
          )}
          <Button
            size="compact-sm"
            variant="default"
            loading={active}
            disabled={!entry.can_run || busy || editing}
            onClick={onStage}
            rightSection={<CostIcon cost={ONE_COST} size={12} />}
          >
            {staged ? "Regenerate" : "Generate"}
          </Button>
        </Group>
      </Group>
      {editing && entry.staging !== null && (
        <Paper withBorder p="md" radius="sm" ml={34}>
          <SceneStagingEditor
            initial={entry.staging}
            characters={characters}
            environment={environment}
            saving={saving}
            error={saveError}
            onSave={(staging) => onSave(staging, () => setEditing(false))}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {entry.staging !== null && entry.version !== null && !editing && (
        <Collapse expanded={open}>
          <ArtifactViewer
            title="Staging"
            version={entry.version.version}
            source={entry.version.source}
            jobId={entry.version.job_id}
            createdAt={entry.version.created_at}
          >
            <SceneStagingView staging={entry.staging} characterNames={characterNames} />
          </ArtifactViewer>
        </Collapse>
      )}
    </Stack>
  );
}

/**
 * The Scene Staging stage: one model call per scene decides where each character stands, which
 * way they face, which side of the screen they are on and what is behind them, so two people in
 * one room keep their own backgrounds. A scene can be staged once it is defined and its events
 * are extracted. **Generate missing** covers every scene whose staging is missing or out of date.
 */
export function SceneStagingPanel({ projectId }: SceneStagingPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useSceneStaging(projectId);
  const stageAll = useStageAllScenes(projectId);
  const stageOne = useStageOneScene(projectId);
  const save = useSaveSceneStaging(projectId);
  // The scene whose newest staging the user wrote, waiting for "yes, regenerate it".
  const [confirming, setConfirming] = useState<SceneStagingEntry | null>(null);

  const busy = stageAll.isPending || stageOne.isPending;
  const entries = data?.entries ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const characterNames = Object.fromEntries(
    (data?.characters ?? []).map((character) => [character.id, character.name]),
  );
  const allCount = entries.filter((entry) => entry.can_run && entry.status !== "staged").length;
  const anyMade = entries.some((entry) => entry.status !== "not_staged");
  const skipped = stageAll.data?.skipped ?? [];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Scene staging"
        help={stepHelp("scene_staging")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={skipped.map((item) => ({
          key: item.scene_id,
          tone: "warning" as const,
          text: `Not started: ${item.title}: ${item.reason}`,
        }))}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: bulkGenerateTitle(anyMade, "scene stagings"),
              body: "The model stages each scene that is not staged yet or is out of date. Earlier versions stay.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => stageAll.mutate()}
            loading={stageAll.isPending}
            disabled={isLoading || isError || busy || projectBlocked || allCount === 0}
          >
            {bulkGenerateLabel(anyMade, allCount)}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the scene staging"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {entries.length > 0 && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            {entries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                characterNames={characterNames}
                characters={data?.characters ?? []}
                environments={data?.environments ?? []}
                projectBlocked={projectBlocked}
                busy={busy}
                onStage={() =>
                  entry.needs_confirmation
                    ? setConfirming(entry)
                    : confirmThen(
                        {
                          title: entry.staging !== null ? "Regenerate the scene's staging?" : "Generate the scene's staging?",
                          body: `The model writes the staging of “${entry.title}”. Earlier versions stay.`,
                          cost: ONE_COST,
                          confirmLabel: entry.staging !== null ? "Regenerate" : "Generate",
                        },
                        () => stageOne.mutate({ sceneId: entry.id, confirmReplaceManual: false }),
                      )
                }
                saving={save.isPending}
                saveError={save.error}
                onStartEdit={() => save.reset()}
                onSave={(staging, done) =>
                  save.mutate({ sceneId: entry.id, staging }, { onSuccess: done })
                }
              />
            ))}
          </Stack>
        </Paper>
      )}
      <ReplaceManualModal
        opened={confirming !== null}
        title="Regenerate the scene's staging?"
        what={`The newest staging of ${confirming?.title ?? "this scene"}`}
        confirmLabel="Regenerate"
        cost={ONE_COST}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) {
            stageOne.mutate({ sceneId: confirming.id, confirmReplaceManual: true });
          }
          setConfirming(null);
        }}
      />
    </Stack>
  );
}
