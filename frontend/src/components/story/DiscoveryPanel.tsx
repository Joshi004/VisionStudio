import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useDiscovery,
  useDiscoveryVersion,
  useRunDiscovery,
  useSaveDiscovery,
  type DiscoveryKind,
} from "../../api/discovery";
import { useStoryBible } from "../../api/storyBible";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ArtifactViewer } from "./ArtifactViewer";
import { DiscoveryListEditor } from "./DiscoveryListEditor";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { PaidButton } from "../../ui/PaidButton";
import type { Cost } from "../../ui/cost";
import { stepHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";
import { OutOfDateNotice, PanelHeader } from "../../ui/step";
import { VersionSelect } from "./VersionSelect";

type DiscoveryPanelProps = {
  projectId: number;
  kind: DiscoveryKind;
  /** Whether the project has a saved story. The lists are found in the saved text. */
  hasStory: boolean;
};

const TEXTS: Record<DiscoveryKind, { title: string; result: string; noun: string }> = {
  characters: {
    title: "Characters",
    result: "Characters found",
    noun: "character",
  },
  environments: {
    title: "Environments",
    result: "Environments found",
    noun: "environment",
  },
};

/** Finding the characters or the environments is one model call. */
const RUN_COST: Cost = { paidCalls: 1 };

/**
 * One discovery stage (the characters, or the environments): a Run / Re-run button, the state
 * of the job, the version picker and the list that was found. It follows the Story Bible
 * panel, and is used once for each kind.
 */
export function DiscoveryPanel({ projectId, kind, hasStory }: DiscoveryPanelProps) {
  const texts = TEXTS[kind];
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useDiscovery(
    projectId,
    kind,
  );
  const bible = useStoryBible(projectId);
  const run = useRunDiscovery(projectId, kind);
  const save = useSaveDiscovery(projectId, kind);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // The version the user picked. Until they pick one, the newest is shown.
  const [picked, setPicked] = useState<number | null>(null);

  const latest = data?.latest ?? null;
  const shownVersion = picked ?? latest?.version ?? null;
  const viewingOlder = latest !== null && shownVersion !== latest.version;
  const olderVersion = useDiscoveryVersion(projectId, kind, viewingOlder ? shownVersion : null);
  const shown = viewingOlder ? (olderVersion.data ?? null) : latest;

  const job = data?.job ?? null;
  const active = isJobActive(job);

  // Why the button cannot be used yet. The server refuses the same cases.
  let blocker: string | null = null;
  if (!hasStory) {
    blocker = "Save the story text first: the list is found in the saved text.";
  } else if (bible.data && bible.data.latest === null) {
    blocker = "Generate the Story Bible first: the list is found with its help.";
  } else if (bible.data?.out_of_date) {
    blocker = "The Story Bible is out of date. Regenerate it first.";
  }

  const startRun = (confirmReplaceManual: boolean) => {
    // A new version is on its way: show it when it arrives.
    setPicked(null);
    run.mutate({ confirmReplaceManual });
  };

  return (
    <Stack gap="sm">
      <PanelHeader
        title={texts.title}
        help={stepHelp(kind === "characters" ? "character_discovery" : "environment_discovery")}
        updatedAt={dataUpdatedAt}
        blocked={blocker}
        primary={
          <PaidButton
            cost={RUN_COST}
            confirm={{
              title: latest ? `Regenerate the ${texts.noun}s?` : `Generate the ${texts.noun}s?`,
              body: `The model reads the saved story and lists its ${texts.noun}s. Earlier versions stay.`,
              confirmLabel: latest ? "Regenerate" : "Generate",
            }}
            askInstead={data?.needs_confirmation ? () => setConfirming(true) : undefined}
            onConfirm={() => startRun(false)}
            loading={run.isPending || active}
            disabled={
              blocker !== null || isLoading || isError || bible.isLoading || bible.isError || editing
            }
          >
            {latest ? "Regenerate" : "Generate"}
          </PaidButton>
        }
        secondary={
          <Button
            variant="default"
            onClick={() => {
              save.reset();
              setPicked(null);
              setEditing(true);
            }}
            disabled={!hasStory || editing || latest === null || active}
          >
            Edit
          </Button>
        }
      />
      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState
          size="sm"
          title={`Could not load the ${kind}`}
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {((data && data.versions.length > 1) || (job && job.status !== "succeeded")) && (
        <Group gap="sm">
          {data && data.versions.length > 1 && (
            <VersionSelect versions={data.versions} value={shownVersion} onChange={setPicked} />
          )}
          {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" title="The last run failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {data?.out_of_date && !viewingOlder && (
        <OutOfDateNotice
          message="The story or the Story Bible has changed since this list was made."
          hint="Regenerate it to make a new one."
        />
      )}

      {editing && latest && (
        <Paper withBorder p="md">
          <DiscoveryListEditor
            noun={texts.noun}
            initial={latest.items}
            saving={save.isPending}
            error={save.error}
            onSave={(items) => save.mutate(items, { onSuccess: () => setEditing(false) })}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {shown && !editing && (
        <ArtifactViewer
          title={texts.result}
          version={shown.version}
          source={shown.source}
          jobId={shown.job_id}
          createdAt={shown.created_at}
        >
          <Stack gap="xs">
            {shown.items.map((item) => (
              <Group key={item.id} align="flex-start" wrap="nowrap" gap="sm">
                <Badge
                  variant="outline"
                  color="gray"
                  miw={120}
                  style={{ flexShrink: 0, textTransform: "none" }}
                >
                  {item.id}
                </Badge>
                <Stack gap={0}>
                  <Text size="sm" fw={500}>
                    {item.name}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {item.description}
                  </Text>
                </Stack>
              </Group>
            ))}
          </Stack>
        </ArtifactViewer>
      )}
      {viewingOlder && olderVersion.isError && (
        <ErrorState
          size="sm"
          title="Could not load the version"
          error={olderVersion.error}
          onRetry={() => void olderVersion.refetch()}
          retrying={olderVersion.isRefetching}
        />
      )}
      <ReplaceManualModal
        opened={confirming}
        title={`Regenerate the ${texts.noun}s?`}
        what={`The newest list of ${texts.noun}s`}
        confirmLabel="Regenerate"
        cost={RUN_COST}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          startRun(true);
        }}
      />
    </Stack>
  );
}
