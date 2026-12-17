import { useMemo, useRef } from "react";
import { Button, Group, Stack, Table, Text, Title } from "@mantine/core";

import { useLabRuns } from "../../api/imageLab";
import { formatSeconds } from "../../format";
import { TimeAgo } from "../../ui/TimeAgo";
import { StatusBadge } from "../../ui/status";
import { SelectAllHeader, SelectionCheckbox, selectableRowProps, useListKeyboard, useSelection } from "../../ui/selection";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { LabSampleBulkActions } from "../lab/LabSampleBulkActions";
import { engineText, runStatus, sizeText } from "./labView";
import { ErrorState } from "../../ui/ErrorState";
import { SkeletonRows } from "../../ui/Skeletons";

/**
 * Every run, newest first, so results can be compared later. A run opens in a drawer. Reads
 * the database only, and refreshes after a run, on returning to the tab and on Refresh. It also
 * refreshes by itself while a run on the remote server is still running. Runs can be selected to
 * delete several at once (§4.10): J/K move, X selects, Enter opens.
 */
export function LabHistory({ onOpen }: { onOpen: (runId: number) => void }) {
  const runs = useLabRuns();
  const rows = useMemo(() => runs.data?.pages.flatMap((page) => page.runs) ?? [], [runs.data]);
  const ids = useMemo(() => rows.map((run) => run.id), [rows]);
  const selection = useSelection({ orderedKeys: ids, knownKeys: ids });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: ids, containerRef, selection, onOpen });

  return (
    <Stack gap="sm" ref={containerRef}>
      <Group justify="space-between">
        <Title order={4}>Runs</Title>
      </Group>
      {runs.isLoading && <SkeletonRows count={6} withLeading />}
      {runs.isError && (
        <ErrorState
          title="Could not load the runs"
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
              <Table.Th w={40}>
                <SelectAllHeader selection={selection} noun="runs" compact />
              </Table.Th>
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
                <Table.Tr
                  key={run.id}
                  {...selectableRowProps(selection, run.id, { focused: keyboard.focusedKey === run.id })}
                >
                  <Table.Td>
                    <SelectionCheckbox selection={selection} itemKey={run.id} label={`run ${run.id}`} />
                  </Table.Td>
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
                      <TimeAgo time={run.created_at} size="xs" c="inherit" />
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
                    <Text size="sm">{run.seconds !== null ? formatSeconds(run.seconds) : ""}</Text>
                    {run.status === "running" && run.phase !== null && (
                      <Text size="xs" c="dimmed">
                        {run.phase}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <StatusBadge status={runStatus(run.status)} />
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
          Load more
        </Button>
      )}
      <LabSampleBulkActions kind="image_run" selection={selection} />
    </Stack>
  );
}
