import { Alert, Anchor, Card, Group, Loader, Pagination, Select, Table, Text } from "@mantine/core";
import { Link, useNavigate, useSearchParams } from "react-router";

import {
  useAttempts,
  type AttemptFilters,
  type AttemptRow,
  type RunDetail,
  type RunTarget,
} from "../../api/runs";
import { useCases, useSuite } from "../../api/suites";
import { PassedMark } from "../../components/ResultMark";
import { count, money, plural, seconds } from "../../format";
import { ATTEMPT_STATUSES, attemptStatusLabel, resultInfo, RESULTS } from "../../status";

const PAGE_SIZE = 100;

/** Every call of a run, filtered from the address, each linking to its proof (§4.11). */
export function AttemptsTab({ run, active }: { run: RunDetail; active: boolean }) {
  const [params, setParams] = useSearchParams();
  const suite = useSuite(run.suite_id);
  const cases = useCases(run.suite_id);
  const targets = run.targets as RunTarget[];
  const labels = new Map(targets.map((target) => [target.model, target.label ?? target.model]));
  const fields = new Map((suite.data?.items ?? []).map((item) => [item.id, item.label]));

  const result = RESULTS.find((entry) => entry.key === params.get("result"))?.key;
  const passed = params.get("passed");
  const filters: AttemptFilters = {
    model: params.get("model") ?? undefined,
    case_id: params.get("case") ? Number(params.get("case")) : undefined,
    status: params.get("status") ?? undefined,
    passed: passed === "yes" ? true : passed === "no" ? false : undefined,
    result,
    // On its own a field narrows nothing: it says which field the result is about.
    item: result ? (params.get("item") ?? undefined) : undefined,
  };
  const attempts = useAttempts(run.id, filters, active);
  const rows = attempts.data ?? [];
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.get("page")) || 1));

  function setFilter(name: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    setParams(next, { replace: true });
  }
  const select = (name: string) => ({
    size: "xs" as const,
    clearable: true,
    placeholder: "Any",
    value: params.get(name),
    onChange: (value: string | null) => setFilter(name, value),
  });

  return (
    <Card withBorder>
      <Group gap="sm" mb="md" align="flex-end">
        <Select
          label="Model"
          w={210}
          data={targets.map((target) => ({
            value: target.model,
            label: target.label ?? target.model,
          }))}
          {...select("model")}
        />
        <Select
          label="Contract"
          searchable
          w={130}
          data={(cases.data ?? [])
            .filter((row) => run.case_ids.includes(row.id))
            .map((row) => ({ value: String(row.id), label: row.case_key }))}
          {...select("case")}
        />
        <Select
          label="Fully right"
          w={110}
          data={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
          {...select("passed")}
        />
        <Select
          label="With a field that is"
          w={140}
          data={RESULTS.map((entry) => ({ value: entry.key, label: entry.label }))}
          {...select("result")}
        />
        <Select
          label="Field"
          w={210}
          disabled={!result}
          data={[...fields].map(([value, label]) => ({ value, label }))}
          {...select("item")}
        />
        <Select
          label="Call"
          w={130}
          data={ATTEMPT_STATUSES.map((entry) => ({ value: entry.key, label: entry.label }))}
          {...select("status")}
        />
      </Group>
      {attempts.isPending && <Loader size="sm" />}
      {attempts.isError && <Alert color="red">{attempts.error.message}</Alert>}
      {attempts.isSuccess && (
        <>
          <Group justify="space-between" mb="xs">
            <Text size="xs" c="dimmed">
              {plural(rows.length, "attempt")}
              {pages > 1 &&
                `, showing ${count((page - 1) * PAGE_SIZE + 1)} to ${count(Math.min(rows.length, page * PAGE_SIZE))}`}
            </Text>
            {pages > 1 && (
              <Pagination
                size="sm"
                total={pages}
                value={page}
                onChange={(next) => setFilter("page", next > 1 ? String(next) : null)}
              />
            )}
          </Group>
          {rows.length === 0 ? (
            <Text size="sm" c="dimmed">
              No attempts match these filters.
            </Text>
          ) : (
            <AttemptTable
              runId={run.id}
              rows={rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
              labels={labels}
              fields={fields}
              item={filters.item}
            />
          )}
        </>
      )}
    </Card>
  );
}

function AttemptTable({
  runId,
  rows,
  labels,
  fields,
  item,
}: {
  runId: number;
  rows: AttemptRow[];
  labels: Map<string, string>;
  fields: Map<string, string>;
  /** The field the list is filtered on: its proof opens on that field. */
  item: string | undefined;
}) {
  const navigate = useNavigate();
  return (
    <Table.ScrollContainer minWidth={980}>
      <Table highlightOnHover fz="sm" verticalSpacing={6}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Proof</Table.Th>
            <Table.Th>Model</Table.Th>
            <Table.Th>Contract</Table.Th>
            <Table.Th>Repeat</Table.Th>
            <Table.Th>Result</Table.Th>
            <Table.Th>Not right</Table.Th>
            <Table.Th ta="right">Tokens out</Table.Th>
            <Table.Th ta="right">Cost</Table.Th>
            <Table.Th ta="right">Time</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => {
            const proof = `/runs/${runId}/attempts/${row.id}${item ? `?item=${item}` : ""}`;
            const mistakes = Object.entries(row.results).filter(
              ([, verdict]) => verdict !== "right" && verdict !== "skipped",
            );
            const output = row.tokens.completion_tokens;
            return (
              <Table.Tr key={row.id} style={{ cursor: "pointer" }} onClick={() => navigate(proof)}>
                <Table.Td>
                  <Anchor
                    component={Link}
                    to={proof}
                    size="sm"
                    onClick={(event) => event.stopPropagation()}
                  >
                    #{row.id}
                  </Anchor>
                </Table.Td>
                <Table.Td>{labels.get(row.model) ?? row.model}</Table.Td>
                <Table.Td>
                  <Anchor
                    component={Link}
                    to={`/runs/${runId}/cases/${row.case_id}`}
                    size="sm"
                    onClick={(event) => event.stopPropagation()}
                    title="Compare every model on this contract"
                  >
                    {row.case_key}
                  </Anchor>
                </Table.Td>
                <Table.Td>{row.repeat}</Table.Td>
                <Table.Td>
                  {row.status === "done" ? (
                    <PassedMark passed={row.passed} right={row.right} scored={row.scored} />
                  ) : (
                    <Text size="sm" c={row.status === "failed" ? "red" : "dimmed"}>
                      {attemptStatusLabel(row.status)}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td maw={300}>
                  <Text size="xs">
                    {row.parse_failed
                      ? "The answer was not readable as JSON"
                      : (row.error ??
                        mistakes
                          .map(
                            ([field, verdict]) =>
                              `${fields.get(field) ?? field} (${resultInfo(verdict).label.toLowerCase()})`,
                          )
                          .join(", "))}
                  </Text>
                </Table.Td>
                <Table.Td ta="right">{typeof output === "number" ? count(output) : "—"}</Table.Td>
                <Table.Td ta="right">{row.cost_usd === null ? "—" : money(row.cost_usd)}</Table.Td>
                <Table.Td ta="right">{row.total_s === null ? "—" : seconds(row.total_s)}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
