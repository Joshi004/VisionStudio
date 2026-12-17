import { useState } from "react";
import { Alert, Button, Group, Paper, Stack } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useRunStoryBible,
  useSaveStoryBible,
  useStoryBible,
  useStoryBibleVersion,
} from "../../api/storyBible";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { StoryBibleEditor } from "./StoryBibleEditor";
import { StoryBibleView } from "./StoryBibleView";
import { PaidButton } from "../../ui/PaidButton";
import type { Cost } from "../../ui/cost";
import { stepHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";
import { OutOfDateNotice, PanelHeader } from "../../ui/step";
import { VersionSelect } from "./VersionSelect";

/** Writing the Story Bible is one paid model job. */
const RUN_COST: Cost = { paidJobs: 1 };

type StoryBiblePanelProps = {
  projectId: number;
  /** Whether the project has a saved story. The Story Bible is written from the saved text. */
  hasStory: boolean;
};

/**
 * The Story Bible stage: a Run / Re-run button, the state of the job, the version picker and
 * the bible itself. This is the pattern every later story stage follows.
 */
export function StoryBiblePanel({ projectId, hasStory }: StoryBiblePanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useStoryBible(projectId);
  const run = useRunStoryBible(projectId);
  const save = useSaveStoryBible(projectId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // The version the user picked. Until they pick one, the newest is shown.
  const [picked, setPicked] = useState<number | null>(null);

  const latest = data?.latest ?? null;
  const shownVersion = picked ?? latest?.version ?? null;
  const viewingOlder = latest !== null && shownVersion !== latest.version;
  const olderVersion = useStoryBibleVersion(projectId, viewingOlder ? shownVersion : null);
  const shown = viewingOlder ? (olderVersion.data ?? null) : latest;
  // The version before the one shown, for "what changed".
  const [compare, setCompare] = useState(false);
  const versions = data?.versions ?? [];
  const shownIndex = versions.findIndex((item) => item.version === shownVersion);
  const previousNumber = shownIndex >= 0 && shownIndex + 1 < versions.length ? versions[shownIndex + 1].version : null;
  const previous = useStoryBibleVersion(projectId, compare ? previousNumber : null);

  const job = data?.job ?? null;
  const active = isJobActive(job);

  const startRun = (confirmReplaceManual: boolean) => {
    // A new version is on its way: show it when it arrives.
    setPicked(null);
    run.mutate({ confirmReplaceManual });
  };

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Story Bible"
        help={stepHelp("story_bible")}
        updatedAt={dataUpdatedAt}
        blocked={hasStory ? null : "Save the story text first: the Story Bible is written from it."}
        primary={
          <PaidButton
            cost={RUN_COST}
            confirm={{
              title: latest ? "Regenerate the Story Bible?" : "Generate the Story Bible?",
              body: latest
                ? "The model writes a new version from the saved story. Earlier versions stay."
                : "The model writes the Story Bible from the saved story.",
              confirmLabel: latest ? "Regenerate" : "Generate",
            }}
            askInstead={data?.needs_confirmation ? () => setConfirming(true) : undefined}
            onConfirm={() => startRun(false)}
            loading={run.isPending || active}
            disabled={!hasStory || isLoading || isError || editing}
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
          title="Could not load the Story Bible"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {((data && data.versions.length > 1) || (job && job.status !== "succeeded")) && (
        <Group gap="sm">
          {data && data.versions.length > 1 && (
            <VersionSelect
              versions={data.versions}
              value={shownVersion}
              onChange={setPicked}
            />
          )}
          {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" title="The last try failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {data?.out_of_date && !viewingOlder && (
        <OutOfDateNotice
          message="The story has changed since this version was written."
          hint="Regenerate it to write a new one."
        />
      )}

      {editing && latest && (
        <Paper withBorder p="md">
          <StoryBibleEditor
            initial={latest.content}
            saving={save.isPending}
            error={save.error}
            onSave={(content) => save.mutate(content, { onSuccess: () => setEditing(false) })}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {shown && !editing && (
        <StoryBibleView
          bible={shown}
          previous={compare && previousNumber !== null ? (previous.data ?? null) : null}
          compare={compare && previousNumber !== null}
          onCompare={setCompare}
          comparing={compare && previous.isLoading}
          canCompare={previousNumber !== null}
        />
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
        title="Regenerate the Story Bible?"
        what="The newest Story Bible"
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
