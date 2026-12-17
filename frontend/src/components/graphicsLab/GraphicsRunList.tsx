import { Badge, Button, Checkbox, Group, Paper, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { useGraphicsRuns } from "../../api/graphicsLab";
import { useSelection } from "../../hooks/useSelection";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { LabSampleBulkBar } from "../lab/LabSampleBulkBar";
import { ORIENTATION_LABELS, runStatus, snippet, stateText } from "./graphicsLabView";
import { StatusBadge } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { SkeletonRows } from "../../ui/Skeletons";

/**
 * The runs, newest first. A run stays until it is deleted. Each shows its line, its orientation
 * and what it is doing in words.
 */
export function GraphicsRunList({ onOpen }: { onOpen: (runId: number) => void }) {
  const runs = useGraphicsRuns();
  const all = runs.data?.pages.flat() ?? [];
  const selection = useSelection();

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Text size="sm" fw={600}>
          Runs
        </Text>
        {all.length > 0 && (
          <LabSampleBulkBar
            kind="graphic_run"
            shownIds={all.map((run) => run.id)}
            selection={selection}
          />
        )}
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
        <Paper key={run.id} withBorder p="sm">
          <Stack gap="xs">
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              <Group gap="sm" align="flex-start" wrap="nowrap">
                {selection.selecting && (
                  <Checkbox
                    aria-label={`Select run ${run.id}`}
                    checked={selection.selected.has(run.id)}
                    onChange={() => selection.toggle(run.id)}
                  />
                )}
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
    </Stack>
  );
}
