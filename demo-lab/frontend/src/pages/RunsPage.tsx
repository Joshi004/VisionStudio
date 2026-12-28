import { Alert, Anchor, Button, Card, Group, Loader, Stack, Table, Text, Title } from "@mantine/core";
import { Link, useNavigate, useSearchParams } from "react-router";

import { useRuns, type RunSummary, type RunTarget } from "../api/runs";
import { RunStatusBadge } from "../components/RunStatusBadge";
import { count, formatDate, money, plural } from "../format";
import { NewRunPanel } from "./runs/NewRunPanel";

/** Runs: the list, and New run (§4.11). */
export function RunsPage() {
  const runs = useRuns();
  const [params, setParams] = useSearchParams();
  const creating = params.get("new") === "1";
  const showNew = (open: boolean) => setParams(open ? { new: "1" } : {}, { replace: true });

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Runs</Title>
        {!creating && <Button onClick={() => showNew(true)}>New run</Button>}
      </Group>
      <Text c="dimmed" size="sm" maw={820}>
        A run sends the same contracts to several models, checks every answer by code and works out
        what each one cost.
      </Text>
      {creating && <NewRunPanel onClose={() => showNew(false)} />}
      {runs.isPending && <Loader size="sm" />}
      {runs.isError && <Alert color="red">{runs.error.message}</Alert>}
      {runs.isSuccess && runs.data.length === 0 && (
        <Text c="dimmed">No runs yet. Press New run to plan one.</Text>
      )}
      {runs.isSuccess && runs.data.length > 0 && <RunTable runs={runs.data} />}
    </Stack>
  );
}

function RunTable({ runs }: { runs: RunSummary[] }) {
  const navigate = useNavigate();
  return (
    <Card withBorder>
      <Table.ScrollContainer minWidth={900}>
        <Table highlightOnHover fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Run</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Models</Table.Th>
              <Table.Th>Contracts</Table.Th>
              <Table.Th>Calls done</Table.Th>
              <Table.Th>Spent</Table.Th>
              <Table.Th>Started</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {runs.map((run) => (
              <Table.Tr
                key={run.id}
                style={{ cursor: "pointer" }}
                onClick={() => navigate(`/runs/${run.id}`)}
              >
                <Table.Td>
                  <Anchor
                    component={Link}
                    to={`/runs/${run.id}`}
                    size="sm"
                    onClick={(event) => event.stopPropagation()}
                  >
                    Run {run.id}
                  </Anchor>
                  {run.label && (
                    <Text size="xs" c="dimmed">
                      {run.label}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>
                  <RunStatusBadge status={run.status} />
                </Table.Td>
                <Table.Td maw={320}>
                  {(run.targets as RunTarget[])
                    .map((target) => target.label ?? target.model)
                    .join(", ")}
                </Table.Td>
                <Table.Td>
                  {run.case_count} × {plural(run.repeats, "repeat")}
                </Table.Td>
                <Table.Td>
                  {count(run.finished)} of {count(run.attempts)}
                </Table.Td>
                <Table.Td>
                  {money(run.spend_usd)}
                  <Text span size="xs" c="dimmed">
                    {" "}
                    of {money(run.cap_usd)}
                  </Text>
                </Table.Td>
                <Table.Td>{formatDate(run.created_at)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Card>
  );
}
