import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Collapse,
  Divider,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { useDiscovery, type DiscoveryItem } from "../../api/discovery";
import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useDefineAllScenes,
  useDefineOneScene,
  useSaveSceneDefinition,
  useSceneDefinitions,
  type SceneDefinitionEntry,
  type SceneDefinitionInput,
} from "../../api/sceneDefinitions";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ArtifactViewer } from "./ArtifactViewer";
import { PromptHoverCard } from "./PromptHoverCard";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneDefinitionEditor } from "./SceneDefinitionEditor";
import { SceneDefinitionView } from "./SceneDefinitionView";
import { PaidButton } from "../../ui/PaidButton";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";

/** Defining one scene is one paid model call. */
const ONE_COST: Cost = { paidCalls: 1 };

type SceneDefinitionsPanelProps = {
  projectId: number;
};

const STATUS: Record<
  SceneDefinitionEntry["status"],
  { label: string; color: string }
> = {
  not_defined: { label: "Not defined", color: "gray" },
  defined: { label: "Defined", color: "green" },
  out_of_date: { label: "Out of date", color: "yellow" },
};

type EntryRowProps = {
  entry: SceneDefinitionEntry;
  /** True when nothing can be defined yet; the reason is shown once, above the list. */
  projectBlocked: boolean;
  busy: boolean;
  onDefine: () => void;
  /** The story's lists, for the editor's choices. */
  characters: DiscoveryItem[];
  environments: DiscoveryItem[];
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (definition: SceneDefinitionInput, done: () => void) => void;
};

/**
 * One scene: its status, why its definition is out of date, the job's failure when the last run
 * failed, and the definition itself, which can be edited by hand.
 */
function EntryRow({
  entry,
  projectBlocked,
  busy,
  onDefine,
  characters,
  environments,
  saving,
  saveError,
  onStartEdit,
  onSave,
}: EntryRowProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const job = entry.job;
  const active = isJobActive(job);
  const status = STATUS[entry.status];
  const defined = entry.status === "defined" || entry.status === "out_of_date";
  // Why this one scene cannot be defined, when that is about the scene itself.
  const reason = projectBlocked || active ? null : entry.blocked_reason;

  return (
    <Stack gap={6}>
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Badge
          variant="outline"
          color="gray"
          miw={40}
          style={{ flexShrink: 0, textTransform: "none" }}
        >
          {entry.index}
        </Badge>
        <Stack gap={4} style={{ flexGrow: 1 }}>
          <Group gap="xs">
            <Text size="sm" fw={500}>
              {entry.title}
            </Text>
            <Badge variant="light" color={status.color}>
              {status.label}
            </Badge>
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
          {entry.reasons.map((text) => (
            <Text key={text} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {job?.status === "failed" && (
            <Alert color="red" p="xs" title="The last definition failed">
              {job.error ?? "The job failed."}
            </Alert>
          )}
        </Stack>
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          {entry.definition !== null && (
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide the definition" : "Show the definition"}
            </Button>
          )}
          {entry.definition !== null && (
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
            onClick={onDefine}
            rightSection={<CostIcon cost={ONE_COST} size={12} />}
          >
            {defined ? "Re-define" : "Define"}
          </Button>
        </Group>
      </Group>
      {editing && entry.definition !== null && (
        <Paper withBorder p="md" radius="sm" ml={34}>
          <SceneDefinitionEditor
            initial={entry.definition}
            characters={characters}
            environments={environments}
            saving={saving}
            error={saveError}
            onSave={(definition) => onSave(definition, () => setEditing(false))}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {entry.definition !== null && entry.version !== null && !editing && (
        <Collapse expanded={open}>
          <ArtifactViewer
            title="Definition"
            version={entry.version.version}
            source={entry.version.source}
            jobId={entry.version.job_id}
            createdAt={entry.version.created_at}
          >
            <SceneDefinitionView definition={entry.definition} />
          </ArtifactViewer>
        </Collapse>
      )}
    </Stack>
  );
}

/**
 * The Scene Definition stage: one model call per scene writes its story context, where and when
 * it happens, who is in it, the mood, the dramatic goal and where each character starts and
 * ends. It can only run once every character and environment is defined, because each scene
 * chooses among them. **Define all** covers every scene that is not defined and up to date.
 */
export function SceneDefinitionsPanel({
  projectId,
}: SceneDefinitionsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useSceneDefinitions(projectId);
  const defineAll = useDefineAllScenes(projectId);
  const defineOne = useDefineOneScene(projectId);
  const save = useSaveSceneDefinition(projectId);
  const characters = useDiscovery(projectId, "characters").data?.latest?.items ?? [];
  const environments = useDiscovery(projectId, "environments").data?.latest?.items ?? [];
  // The scene whose newest definition the user wrote, waiting for "yes, define it again".
  const [confirming, setConfirming] = useState<SceneDefinitionEntry | null>(null);

  const busy = defineAll.isPending || defineOne.isPending;
  const entries = data?.entries ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  // What "Define all" would start: the scenes that may run and are not defined and up to date.
  const allCount = entries.filter(
    (entry) => entry.can_run && entry.status !== "defined",
  ).length;
  const skipped = defineAll.data?.skipped ?? [];

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Title order={4}>Scene definitions</Title>
            <Text size="sm" c="dimmed">
              Writes each scene&apos;s context, place, time, characters, mood
              and goal. The place state and the looks it asks for are settled
              later.
            </Text>
          </Stack>
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: "Define all the scenes?",
              body: "The model writes a definition for each scene that is not defined or is out of date. Earlier versions stay.",
              confirmLabel: "Define all",
            }}
            onConfirm={() => defineAll.mutate()}
            loading={defineAll.isPending}
            disabled={isLoading || isError || busy || projectBlocked || allCount === 0}
          >
            Define all
          </PaidButton>
        </Group>

        {isLoading && <Loader size="sm" />}
        {isError && (
          <ErrorState
            size="sm"
            title="Could not load the scene definitions"
            error={error}
            onRetry={refetch}
            retrying={isRefetching}
          />
        )}
        {skipped.length > 0 && (
          <Alert color="blue" title="Not started">
            <Stack gap={2}>
              {skipped.map((item) => (
                <Text key={item.scene_id} size="sm">
                  {item.title}: {item.reason}
                </Text>
              ))}
            </Stack>
          </Alert>
        )}
        {data && data.blocked_reason !== null && (
          <Text size="sm" c="dimmed">
            {data.blocked_reason}
          </Text>
        )}
        {entries.length > 0 && <Divider />}

        {entries.map((entry) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            projectBlocked={projectBlocked}
            busy={busy}
            onDefine={() =>
              entry.needs_confirmation
                ? setConfirming(entry)
                : confirmThen(
                    {
                      title: entry.definition !== null ? "Define this scene again?" : "Define this scene?",
                      body: `The model writes the definition of “${entry.title}”. Earlier versions stay.`,
                      cost: ONE_COST,
                      confirmLabel: entry.definition !== null ? "Re-define" : "Define",
                    },
                    () => defineOne.mutate({ sceneId: entry.id, confirmReplaceManual: false }),
                  )
            }
            characters={characters}
            environments={environments}
            saving={save.isPending}
            saveError={save.error}
            onStartEdit={() => save.reset()}
            onSave={(definition, done) =>
              save.mutate({ sceneId: entry.id, definition }, { onSuccess: done })
            }
          />
        ))}
      </Stack>
      <ReplaceManualModal
        opened={confirming !== null}
        title="Define this scene again?"
        what={`The newest definition of ${confirming?.title ?? "this scene"}`}
        confirmLabel="Re-define"
        cost={ONE_COST}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) {
            defineOne.mutate({ sceneId: confirming.id, confirmReplaceManual: true });
          }
          setConfirming(null);
        }}
      />
    </Paper>
  );
}
