import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "react-router";

import {
  errorText,
  useImportTask,
  useStartImport,
  useSuites,
  type SuiteSummary,
  type TaskOut,
} from "../api/suites";
import { SuiteStatusBadge } from "../components/StatusBadge";
import { formatDate } from "../format";

/** Test sets: one card per suite, and the CUAD import (Demo_lab_mvp_implementation_phases.md §4.11). */
export function SuitesPage() {
  const suites = useSuites();
  const task = useImportTask();
  const start = useStartImport();

  const list = suites.data ?? [];
  const cuad = list.find((suite) => suite.key === "contracts_cuad_v1");
  const running = task.data?.status === "queued" || task.data?.status === "running";
  // Import while there is no suite, and again while it is a draft (after a label fix).
  const canImport = !cuad || cuad.status === "draft";

  return (
    <Stack gap="md" maw={1100}>
      <Title order={2}>Test sets</Title>
      <Text c="dimmed" size="sm">
        The contracts the models are tested on, with the answers they should give. Open a test
        set to check its contracts and its prompt, then approve and freeze it.
      </Text>

      {canImport && (
        <Card withBorder>
          <Stack gap="sm">
            <Group justify="space-between">
              <Stack gap={2}>
                <Text fw={600}>CUAD v1</Text>
                <Text size="sm" c="dimmed">
                  510 public contracts from The Atticus Project. The import downloads them once
                  (about 106 MB), then chooses the same 100 every time.
                </Text>
              </Stack>
              <Button
                variant={cuad ? "light" : "filled"}
                loading={start.isPending}
                disabled={running}
                onClick={() => start.mutate()}
              >
                {cuad ? "Import again" : "Import CUAD"}
              </Button>
            </Group>
            {start.isError && (
              <Alert color="red">{errorText(start.error, "The import did not start.")}</Alert>
            )}
            {task.data && <TaskState task={task.data} />}
          </Stack>
        </Card>
      )}

      {suites.isPending && <Loader size="sm" />}
      {suites.isError && <Alert color="red">{suites.error.message}</Alert>}
      {suites.isSuccess && list.length === 0 && !running && (
        <Text c="dimmed">No test set yet. Press Import CUAD to make one.</Text>
      )}
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {list.map((suite) => (
          <SuiteCard key={suite.id} suite={suite} />
        ))}
      </SimpleGrid>
    </Stack>
  );
}

function SuiteCard({ suite }: { suite: SuiteSummary }) {
  return (
    <Card withBorder component={Link} to={`/suites/${suite.id}`}>
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={600}>{suite.title}</Text>
          <SuiteStatusBadge status={suite.status} />
        </Group>
        <Text size="sm" c="dimmed">
          {suite.key} · {suite.family_key} · version {suite.version}
        </Text>
        <Group gap="xs">
          <Badge variant="default">{suite.case_count} cases</Badge>
          <Badge variant="default">{suite.quick_count} quick</Badge>
        </Group>
        <Text size="xs" c="dimmed">
          {suite.frozen_at
            ? `Frozen ${formatDate(suite.frozen_at)}`
            : `Draft, updated ${formatDate(suite.updated_at)}`}
        </Text>
      </Stack>
    </Card>
  );
}

function TaskState({ task }: { task: TaskOut }) {
  if (task.status === "queued" || task.status === "running") {
    const { done, total, step } = task.progress ?? { step: task.message ?? "Starting" };
    return (
      <Stack gap={4}>
        <Text size="sm">
          {step}
          {total ? ` (${done ?? 0} of ${total})` : "…"}
        </Text>
        <Progress value={total ? ((done ?? 0) / total) * 100 : 100} animated={!total} />
      </Stack>
    );
  }
  if (task.status === "failed" || task.status === "interrupted") {
    return (
      <Alert color="red" title="The last import did not finish">
        {task.error}
      </Alert>
    );
  }
  return (
    <Text size="sm" c="dimmed">
      Last import, {formatDate(task.finished_at ?? task.created_at)}: {task.message}
    </Text>
  );
}
