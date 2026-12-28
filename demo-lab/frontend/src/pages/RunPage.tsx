import { Alert, Group, Loader, Stack, Tabs, Text, Title } from "@mantine/core";
import { useParams, useSearchParams } from "react-router";

import { isActiveRun, useRun, type RunDetail } from "../api/runs";
import { Crumbs } from "../components/Crumbs";
import { RunStatusBadge } from "../components/RunStatusBadge";
import { formatDate, plural } from "../format";
import { AttemptsTab } from "./runs/AttemptsTab";
import { ProgressCard } from "./runs/ProgressCard";
import { ResultsTab } from "./runs/ResultsTab";
import { RunActions } from "./runs/RunActions";

/** A run: its progress, then its results and its attempts (§4.11). */
export function RunPage() {
  const runId = Number(useParams().runId);
  const run = useRun(runId);

  if (!Number.isInteger(runId)) return <Alert color="red">No such run.</Alert>;
  if (run.isPending) return <Loader size="sm" />;
  if (run.isError) return <Alert color="red">{run.error.message}</Alert>;
  return <RunView key={runId} run={run.data} />;
}

function RunView({ run }: { run: RunDetail }) {
  // The tab, its filters and the side by side's pair live in the address.
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "attempts" ? "attempts" : "results";
  const active = isActiveRun(run.status);

  return (
    <Stack gap="md">
      <Crumbs items={[{ label: "Runs", to: "/runs" }, { label: `Run ${run.id}` }]} />
      <Group justify="space-between" align="flex-start">
        <Stack gap={4}>
          <Group gap="sm">
            <Title order={2}>{run.label ?? `Run ${run.id}`}</Title>
            <RunStatusBadge status={run.status} />
          </Group>
          <Text size="sm" c="dimmed">
            Run {run.id} · {plural(run.targets.length, "model")} ×{" "}
            {plural(run.case_count, "contract")} × {plural(run.repeats, "repeat")} · test set
            version {run.suite_version} · started {formatDate(run.created_at)}
            {run.finished_at && ` · finished ${formatDate(run.finished_at)}`}
          </Text>
        </Stack>
        <RunActions run={run} />
      </Group>
      <ProgressCard run={run} />
      <Tabs
        value={tab}
        keepMounted={false}
        onChange={(value) => setParams(value === "attempts" ? { tab: "attempts" } : {})}
      >
        <Tabs.List mb="md">
          <Tabs.Tab value="results">Results</Tabs.Tab>
          <Tabs.Tab value="attempts">Attempts</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="results">
          <ResultsTab run={run} active={active} />
        </Tabs.Panel>
        <Tabs.Panel value="attempts">
          <AttemptsTab run={run} active={active} />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
