import { useMemo, useRef, useState } from "react";
import { Alert, Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import { useVoiceLabRuns, type VoiceLabRun } from "../../api/voiceLab";
import { useNow } from "../../hooks/useNow";
import { SelectAllHeader, SelectionCheckbox, selectableRowProps, useListKeyboard, useSelection } from "../../ui/selection";
import type { SelectionOf } from "../../ui/selection";
import { TimeAgo } from "../../ui/TimeAgo";
import { JobActions } from "../jobs/JobActions";
import { elapsedText } from "../jobs/jobFormat";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { LabSampleBulkActions } from "../lab/LabSampleBulkActions";
import { SaveVoiceModal } from "./SaveVoiceModal";
import { paramsLine } from "./voiceLabView";
import { SkeletonRows } from "../../ui/Skeletons";
import { AudioPlayer } from "../../ui/media";

function RunCard({
  run,
  now,
  onLoad,
  selection,
  focused,
}: {
  run: VoiceLabRun;
  now: number;
  onLoad: (run: VoiceLabRun) => void;
  selection: SelectionOf<number>;
  /** The list's keyboard is on this run (J/K). */
  focused?: boolean;
}) {
  const job = run.job;
  const [saving, setSaving] = useState(false);
  return (
    <Paper
      withBorder
      p="md"
      {...selectableRowProps(selection, run.id, { variant: "card", focused })}
    >
      <SelectionCheckbox selection={selection} itemKey={run.id} label={`run ${run.id}`} overlay="corner" />
      <Stack gap={6}>
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            <Badge variant="filled" color="grape">
              {run.mode}
            </Badge>
            {job !== null && <JobStatusBadge job={job} />}
          </Group>
          <Group gap="xs" wrap="nowrap">
            {job !== null && <JobActions job={job} />}
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => {
                onLoad(run);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              Load into the form
            </Button>
            <DeleteLabSampleButton kind="voice_run" sampleId={run.id} />
          </Group>
        </Group>
        <Text size="sm" style={{ whiteSpace: "pre-wrap" }} lineClamp={6}>
          {run.text}
        </Text>
        {run.instruction !== null && (
          <Text size="xs" c="dimmed" lineClamp={3} title={run.instruction}>
            Instruction: {run.instruction}
          </Text>
        )}
        <Text size="xs" c="dimmed">
          {paramsLine(run)} · <TimeAgo time={run.created_at} size="xs" c="inherit" />
        </Text>
        {job !== null && (
          <Text size="xs" c="dimmed">
            {elapsedText(job, now)}
            {job.attempt > 1 ? ` · attempt ${job.attempt}: the same request was sent again` : ""}
          </Text>
        )}
        {job?.status === "failed" && job.error && (
          <Alert color="red" title="The run failed" p="xs">
            <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {job.error}
            </Text>
          </Alert>
        )}
        {run.url !== null ? (
          <>
            {/* Keyed by the run, so another run always loads fresh. */}
            <AudioPlayer key={run.id} src={run.url} label={`Speech ${run.id}`} duration={run.duration_s} preload="metadata" />
            <Group>
              <Button size="compact-sm" variant="default" onClick={() => setSaving(true)}>
                Save as a voice
              </Button>
            </Group>
            {saving && <SaveVoiceModal run={run} opened onClose={() => setSaving(false)} />}
          </>
        ) : (
          job !== null &&
          isJobActive(job) && (
            <Text size="sm" c="dimmed">
              The speech takes one to three minutes. This page updates by itself.
            </Text>
          )
        )}
      </Stack>
    </Paper>
  );
}

type VoiceLabRunListProps = {
  /** Puts a run's text and settings back into the form. */
  onLoad: (run: VoiceLabRun) => void;
};

/** Every run, newest first. A run stays until it is deleted, and one that is still used is kept. */
export function VoiceLabRunList({ onLoad }: VoiceLabRunListProps) {
  const runs = useVoiceLabRuns();
  const all = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  const ids = useMemo(() => all.map((run) => run.id), [all]);
  const active = all.some((run) => isJobActive(run.job));
  const now = useNow(active, runs.dataUpdatedAt);
  const selection = useSelection({ orderedKeys: ids, knownKeys: ids });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: ids, containerRef, selection });

  return (
    <Stack gap="md" ref={containerRef}>
      <Group justify="space-between">
        <Text size="sm" fw={600}>
          Runs
        </Text>
        {all.length > 0 && <SelectAllHeader selection={selection} noun="runs" />}
      </Group>
      {runs.isLoading && <SkeletonRows count={6} />}
      {runs.isError && (
        <ErrorState
          title="Could not load the runs"
          error={runs.error}
          onRetry={runs.refetch}
          retrying={runs.isRefetching}
        />
      )}
      {runs.data && all.length === 0 && (
        <Text size="sm" c="dimmed">
          No runs yet. The runs you start appear here, and stay until you delete them.
        </Text>
      )}
      {all.map((run) => (
        <RunCard key={run.id} run={run} now={now} onLoad={onLoad} selection={selection} focused={keyboard.focusedKey === run.id} />
      ))}
      {runs.hasNextPage && (
        <Button
          variant="default"
          onClick={() => void runs.fetchNextPage()}
          loading={runs.isFetchingNextPage}
        >
          Load more
        </Button>
      )}
      <LabSampleBulkActions kind="voice_run" selection={selection} />
    </Stack>
  );
}
