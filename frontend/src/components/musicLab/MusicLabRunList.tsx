import { useMemo, useRef } from "react";
import { Alert, Badge, Button, Group, Paper, SimpleGrid, Stack, Text } from "@mantine/core";

import { useMusicCatalog, useMusicLabRuns, type LabMusicRun, type MusicCatalog } from "../../api/musicLab";
import { isJobActive } from "../../api/polling";
import { useNow } from "../../hooks/useNow";
import { SelectAllHeader, SelectionCheckbox, selectableRowProps, useListKeyboard, useSelection } from "../../ui/selection";
import type { SelectionOf } from "../../ui/selection";
import { elapsedText } from "../jobs/jobFormat";
import { JobActions } from "../jobs/JobActions";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { LabSampleBulkActions } from "../lab/LabSampleBulkActions";
import { LicenseBadge } from "./MusicLicense";
import { Measurements, OutsideWindowLine, Verdict } from "./MusicRunRating";
import { sourceLine } from "./musicEditView";
import { groupRuns, paramsLine, sentLines, stateFromRun, type MusicLabFormState } from "./musicLabView";
import { ErrorState } from "../../ui/ErrorState";
import { Disclosure } from "../../ui/Disclosure";
import { TimeAgo } from "../../ui/TimeAgo";
import { SkeletonCards } from "../../ui/Skeletons";
import { AudioPlayer } from "../../ui/media";

type RunCardProps = {
  run: LabMusicRun;
  now: number;
  catalog: MusicCatalog | undefined;
  onLoad: (state: MusicLabFormState) => void;
  onEdit: (run: LabMusicRun) => void;
  selection: SelectionOf<number>;
  /** The list's keyboard is on this run (J/K). */
  focused?: boolean;
};

function RunCard({ run, now, catalog, onLoad, onEdit, selection, focused }: RunCardProps) {
  const info = catalog?.models.find((entry) => entry.id === run.model);
  const failed = run.job?.status === "failed";
  const lines = sentLines(run, catalog);
  const operation = catalog?.operations.find((entry) => entry.id === run.operation);

  return (
    <Paper
      withBorder
      p="sm"
      {...selectableRowProps(selection, run.id, { variant: "card", focused })}
    >
      <SelectionCheckbox selection={selection} itemKey={run.id} label={`run ${run.id}`} overlay="corner" />
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start">
          <Group gap="xs">
            <Text size="sm" fw={600}>
              {run.model_label}
            </Text>
            <Badge variant="light" color="gray">
              Run {run.id}
            </Badge>
            {info && <LicenseBadge model={info} />}
          </Group>
          {run.job && (
            <Group gap="xs">
              <JobStatusBadge job={run.job} />
              <Text size="xs" c="dimmed">
                {elapsedText(run.job, now)}
              </Text>
            </Group>
          )}
        </Group>

        {run.job && <JobActions job={run.job} />}

        {run.url !== null ? (
          <AudioPlayer src={run.url} label={`Run ${run.id}`} variant="compact" />
        ) : isJobActive(run.job) ? (
          <Text size="xs" c="dimmed">
            Waiting for the sound. This page updates by itself. The first run on a model can take
            a few minutes.
          </Text>
        ) : null}

        {failed && run.job?.error && (
          <Alert color="red" title="The run failed" p="xs">
            <Text size="xs" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {run.job.error}
            </Text>
          </Alert>
        )}

        <Measurements run={run} />
        <OutsideWindowLine run={run} />

        {run.source !== null && (
          <Stack gap={2}>
            <Text size="xs" fw={600}>
              {operation?.label ?? run.operation}
            </Text>
            <Text size="xs" c="dimmed">
              {sourceLine(run.source)}
            </Text>
            {run.source.type !== "run" && run.source.url !== null && (
              <AudioPlayer src={run.source.url} label="The source" variant="compact" />
            )}
          </Stack>
        )}

        <Text size="xs" c="dimmed">
          {paramsLine(run)}
        </Text>

        <Disclosure label="Technical">
          <Stack gap={2}>
            {lines.map((line) => (
              <Text key={line} size="xs" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {line}
              </Text>
            ))}
          </Stack>
        </Disclosure>

        {run.url !== null && <Verdict run={run} />}

        <Group gap="xs">
          {catalog && run.operation === null && (
            <Button size="compact-xs" variant="subtle" onClick={() => onLoad(stateFromRun(run, catalog))}>
              Load into the form
            </Button>
          )}
          {run.url !== null && (
            <Button size="compact-xs" variant="subtle" onClick={() => onEdit(run)}>
              Edit this run
            </Button>
          )}
          <DeleteLabSampleButton kind="music_run" sampleId={run.id} />
        </Group>
      </Stack>
    </Paper>
  );
}

/**
 * The runs, newest first, grouped by the click that made them so the models can be heard one
 * after the other on the same brief. A run stays until it is deleted, and one that is still used
 * (by a take, a theme or an edit of it) is kept.
 */
export function MusicLabRunList({
  onLoad,
  onEdit,
}: {
  onLoad: (state: MusicLabFormState) => void;
  onEdit: (run: LabMusicRun) => void;
}) {
  const runs = useMusicLabRuns();
  const catalog = useMusicCatalog();
  const all = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  const ids = useMemo(() => all.map((run) => run.id), [all]);
  const groups = groupRuns(all, catalog.data);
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
      {runs.isLoading && <SkeletonCards count={4} cols={2} />}
      {runs.isError && (
        <ErrorState
          title="Could not load the runs"
          error={runs.error}
          onRetry={runs.refetch}
          retrying={runs.isRefetching}
        />
      )}
      {runs.data && groups.length === 0 && (
        <Text size="sm" c="dimmed">
          No runs yet. The runs you start appear here, and stay until you delete them.
        </Text>
      )}

      {groups.map((group) => {
        const first = group.runs[0];
        const description = typeof first.brief.description === "string" ? first.brief.description : "";
        return (
          <Stack key={group.key} gap="xs">
            <Group gap="xs">
              <Badge variant="outline">{first.kind}</Badge>
              <TimeAgo time={first.created_at} size="xs" />
            </Group>
            {description !== "" && (
              <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {description}
              </Text>
            )}
            <SimpleGrid cols={{ base: 1, md: 2 }}>
              {group.runs.map((run) => (
                <RunCard key={run.id} run={run} now={now} catalog={catalog.data} onLoad={onLoad} onEdit={onEdit} selection={selection} focused={keyboard.focusedKey === run.id} />
              ))}
            </SimpleGrid>
          </Stack>
        );
      })}

      {runs.hasNextPage && (
        <Group>
          <Button variant="default" onClick={() => runs.fetchNextPage()} loading={runs.isFetchingNextPage}>
            Load more
          </Button>
        </Group>
      )}
      <LabSampleBulkActions kind="music_run" selection={selection} />
    </Stack>
  );
}
