import { Badge, Button, Checkbox, Group, Stack, Table, Text, Title } from "@mantine/core";

import { useLabRuns } from "../../api/imageLab";
import { formatDateTime } from "../../format";
import { useSelection } from "../../hooks/useSelection";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { LabSampleBulkBar } from "../lab/LabSampleBulkBar";
import { engineText, runStatusColor, sizeText } from "./labView";
import { ErrorState } from "../../ui/ErrorState";
import { SkeletonRows } from "../../ui/Skeletons";

/**
 * Every run, newest first, so results can be compared later. A run opens in a drawer. Reads
 * the database only, and refreshes after a run, on returning to the tab and on Refresh. It also
 * refreshes by itself while a run on the remote server is still running.
 */
export function LabHistory({ onOpen }: { onOpen: (runId: number) => void }) {
  const runs = useLabRuns();
  const rows = runs.data?.pages.flatMap((page) => page.runs) ?? [];
  const selection = useSelection();

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Title order={4}>History</Title>
        {rows.length > 0 && (
          <LabSampleBulkBar
            kind="image_run"
            shownIds={rows.map((run) => run.id)}
            selection={selection}
          />
        )}
      </Group>
      {runs.isLoading && <SkeletonRows count={6} withLeading />}
      {runs.isError && (
        <ErrorState
          title="Could not load the history"
          error={runs.error}
          onRetry={runs.refetch}
          retrying={runs.isRefetching}
        />
      )}
      {runs.data && rows.length === 0 && <Text c="dimmed">No runs yet.</Text>}
      {rows.length > 0 && (
        <Table verticalSpacing="xs" highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              {selection.selecting && <Table.Th w={40} />}
              <Table.Th>Result</Table.Th>
              <Table.Th>Run</Table.Th>
              <Table.Th>Model</Table.Th>
              <Table.Th>Prompt</Table.Th>
              <Table.Th>Size</Table.Th>
              <Table.Th>Time</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((run) => {
              const first = run.images[0];
              return (
                <Table.Tr key={run.id}>
                  {selection.selecting && (
                    <Table.Td>
                      <Checkbox
                        aria-label={`Select run ${run.id}`}
                        checked={selection.selected.has(run.id)}
                        onChange={() => selection.toggle(run.id)}
                      />
                    </Table.Td>
                  )}
                  <Table.Td style={{ width: 64 }}>
                    {first ? (
                      <img
                        src={first.url}
                        alt={`Run ${run.id}`}
                        loading="lazy"
                        style={{ width: 48, height: 64, objectFit: "cover", borderRadius: 4 }}
                      />
                    ) : (
                      <Text size="xs" c="dimmed">
                        none
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{run.id}</Text>
                    <Text size="xs" c="dimmed">
                      {formatDateTime(run.created_at)}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{engineText(run)}</Text>
                    {run.references.length > 0 && (
                      <Text size="xs" c="dimmed">
                        {run.references.length} {run.references.length === 1 ? "reference" : "references"}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td style={{ maxWidth: 360 }}>
                    <Text size="sm" lineClamp={2}>
                      {run.prompt}
                    </Text>
                  </Table.Td>
                  <Table.Td style={{ whiteSpace: "nowrap" }}>
                    <Text size="sm">{sizeText(run)}</Text>
                  </Table.Td>
                  <Table.Td style={{ whiteSpace: "nowrap" }}>
                    <Text size="sm">{run.seconds !== null ? `${run.seconds.toFixed(1)} s` : ""}</Text>
                    {run.status === "running" && run.phase !== null && (
                      <Text size="xs" c="dimmed">
                        {run.phase}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Badge color={runStatusColor(run.status)} variant="light">
                      {run.status}
                    </Badge>
                    {run.http_status !== null && run.status === "failed" && (
                      <Text size="xs" c="dimmed">
                        HTTP {run.http_status}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap">
                      <Button size="compact-xs" variant="default" onClick={() => onOpen(run.id)}>
                        Open
                      </Button>
                      <DeleteLabSampleButton kind="image_run" sampleId={run.id} />
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      )}
      {runs.hasNextPage && (
        <Button
          variant="default"
          size="xs"
          loading={runs.isFetchingNextPage}
          onClick={() => void runs.fetchNextPage()}
          style={{ alignSelf: "flex-start" }}
        >
          Show older runs
        </Button>
      )}
    </Stack>
  );
}
