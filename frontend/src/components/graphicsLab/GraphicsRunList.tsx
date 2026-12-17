import { useMemo, useRef } from "react";
import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { useGraphicsRuns } from "../../api/graphicsLab";
import { SelectAllHeader, SelectionCheckbox, selectableRowProps, useListKeyboard, useSelection } from "../../ui/selection";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { LabSampleBulkActions } from "../lab/LabSampleBulkActions";
import { ORIENTATION_LABELS, runStatus, snippet, stateText } from "./graphicsLabView";
import { StatusBadge } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { SkeletonRows } from "../../ui/Skeletons";

/**
 * The runs, newest first. A run stays until it is deleted. Each shows its line, its orientation
 * and what it is doing in words. Runs can be selected to delete several at once (§4.10): J/K
 * move, X selects, Enter opens.
 */
export function GraphicsRunList({ onOpen }: { onOpen: (runId: number) => void }) {
  const runs = useGraphicsRuns();
  const all = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  const ids = useMemo(() => all.map((run) => run.id), [all]);
  const selection = useSelection({ orderedKeys: ids, knownKeys: ids });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: ids, containerRef, selection, onOpen });

  return (
    <Stack gap="sm" ref={containerRef}>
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
          No runs yet. The runs you make appear here, and stay until you delete them.
        </Text>
      )}

      {all.map((run) => (
        <Paper
          key={run.id}
          withBorder
          p="sm"
          {...selectableRowProps(selection, run.id, { variant: "card", focused: keyboard.focusedKey === run.id })}
        >
          <SelectionCheckbox selection={selection} itemKey={run.id} label={`run ${run.id}`} overlay="corner" />
          <Stack gap="xs">
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              <Group gap="sm" align="flex-start" wrap="nowrap">
                <Text size="sm" style={{ wordBreak: "break-word" }}>
                  {snippet(run.line_text)}
                </Text>
              </Group>
              <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                <Badge variant="light" color="gray">
                  Run {run.id}
                </Badge>
                <Badge variant="outline">{ORIENTATION_LABELS[run.orientation]}</Badge>
              </Group>
            </Group>
            <Group justify="space-between">
              <Group gap={6}>
                <StatusBadge status={runStatus(run.state)} size="xs" detail={stateText(run.state)} />
                <TimeAgo time={run.created_at} size="xs" />
              </Group>
              <Group gap="xs">
                <Button size="compact-xs" variant="subtle" onClick={() => onOpen(run.id)}>
                  Open
                </Button>
                <DeleteLabSampleButton kind="graphic_run" sampleId={run.id} />
              </Group>
            </Group>
          </Stack>
        </Paper>
      ))}

      {runs.hasNextPage && (
        <Group>
          <Button variant="default" onClick={() => runs.fetchNextPage()} loading={runs.isFetchingNextPage}>
            Load more
          </Button>
        </Group>
      )}
      <LabSampleBulkActions kind="graphic_run" selection={selection} />
    </Stack>
  );
}
