import { useState } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Code,
  CopyButton,
  Group,
  Loader,
  Modal,
  ScrollArea,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import { errorText } from "../api/client";
import {
  useCases,
  useFreeze,
  useSelfTest,
  useSuite,
  type CaseFilters,
  type SuiteDetail,
} from "../api/suites";
import { Crumbs } from "../components/Crumbs";
import { StatusBadge, SuiteStatusBadge } from "../components/StatusBadge";
import { formatDate } from "../format";
import { EXPECTED_STATUSES } from "../status";

type Bucket = { key: string; label: string };

function bucketsOf(suite: SuiteDetail): Bucket[] {
  const fromSettings = suite.settings.buckets;
  if (Array.isArray(fromSettings)) {
    return fromSettings
      .filter((entry): entry is Bucket => typeof entry?.key === "string")
      .map((entry) => ({ key: entry.key, label: entry.label ?? entry.key }));
  }
  return Object.keys(suite.cases_by_bucket).map((key) => ({ key, label: key }));
}

/** A test set: its cases, the prompt, and Approve and freeze (§4.11). */
export function SuitePage() {
  const suiteId = Number(useParams().suiteId);
  const suite = useSuite(suiteId);

  if (suite.isPending) return <Loader size="sm" />;
  if (suite.isError) return <Alert color="red">{suite.error.message}</Alert>;
  return <SuiteView suite={suite.data} />;
}

function SuiteView({ suite }: { suite: SuiteDetail }) {
  const asOf = typeof suite.settings.as_of_date === "string" ? suite.settings.as_of_date : null;
  return (
    <Stack gap="md">
      <Crumbs items={[{ label: "Test sets", to: "/suites" }, { label: suite.key }]} />
      <Group justify="space-between" align="flex-start">
        <Stack gap={4}>
          <Group gap="sm">
            <Title order={2}>{suite.title}</Title>
            <SuiteStatusBadge status={suite.status} />
          </Group>
          <Text size="sm" c="dimmed">
            {suite.family_key} · version {suite.version} · {suite.case_count} cases (
            {suite.quick_count} quick) · seed {suite.seed ?? "none"}
            {asOf && ` · as of ${asOf}`} · prompt {suite.prompt_version}
          </Text>
        </Stack>
        <FreezePanel suite={suite} />
      </Group>

      <ItemCounts suite={suite} />
      <PromptPanel suite={suite} />
      <SelfTestPanel suite={suite} />
      <CaseTable suite={suite} />
    </Stack>
  );
}

function FreezePanel({ suite }: { suite: SuiteDetail }) {
  const [open, setOpen] = useState(false);
  const freeze = useFreeze(suite.id);

  if (suite.status === "frozen") {
    return (
      <Text size="sm" c="dimmed">
        Approved and frozen {suite.frozen_at ? formatDate(suite.frozen_at) : ""}
      </Text>
    );
  }
  return (
    <>
      <Button onClick={() => setOpen(true)}>Approve and freeze</Button>
      <Modal opened={open} onClose={() => setOpen(false)} title="Approve and freeze this test set?">
        <Stack gap="sm">
          <Text size="sm">
            Its {suite.case_count} cases, their expected answers and prompt {suite.prompt_version}{" "}
            will never change again, and runs can use it.
          </Text>
          <Text size="sm">
            This cannot be undone. A label fixed later makes a new version (1.1).
          </Text>
          {freeze.isError && (
            <Alert color="red">{errorText(freeze.error, "The test set was not frozen.")}</Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={freeze.isPending}
              onClick={() => freeze.mutate(undefined, { onSuccess: () => setOpen(false) })}
            >
              Approve and freeze
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

/** How many cases have each status, per field: what will be scored. */
function ItemCounts({ suite }: { suite: SuiteDetail }) {
  return (
    <Card withBorder>
      <Text fw={600} mb="xs">
        Expected answers by field
      </Text>
      <ScrollArea>
        <Table striped withRowBorders={false} fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Field</Table.Th>
              <Table.Th>Level</Table.Th>
              {EXPECTED_STATUSES.map((status) => (
                <Table.Th key={status.key}>
                  <StatusBadge status={status.key} />
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {suite.items.map((item) => {
              const counts = suite.statuses_by_item[item.id] ?? {};
              return (
                <Table.Tr key={item.id}>
                  <Table.Td>
                    <Text size="sm">{item.label}</Text>
                    <Text size="xs" c="dimmed">
                      {item.question}
                    </Text>
                  </Table.Td>
                  <Table.Td>{item.level}</Table.Td>
                  {EXPECTED_STATUSES.map((status) => (
                    <Table.Td key={status.key}>{counts[status.key] ?? 0}</Table.Td>
                  ))}
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </ScrollArea>
    </Card>
  );
}

function PromptPanel({ suite }: { suite: SuiteDetail }) {
  const [shown, setShown] = useState(false);
  const template =
    typeof suite.settings.user_template === "string" ? suite.settings.user_template : null;
  return (
    <Card withBorder>
      <Group justify="space-between">
        <Stack gap={0}>
          <Text fw={600}>Prompt {suite.prompt_version}</Text>
          <Text size="sm" c="dimmed">
            Exactly what every model is sent, word for word.
          </Text>
        </Stack>
        <Group gap="xs">
          <CopyButton value={suite.prompt_text}>
            {({ copied, copy }) => (
              <Button size="xs" variant="default" onClick={copy}>
                {copied ? "Copied" : "Copy"}
              </Button>
            )}
          </CopyButton>
          <Button size="xs" variant="light" onClick={() => setShown(!shown)}>
            {shown ? "Hide" : "Show the prompt"}
          </Button>
        </Group>
      </Group>
      {shown && (
        <Stack gap="xs" mt="sm">
          <Text size="sm" fw={500}>
            System message
          </Text>
          <Code block style={{ whiteSpace: "pre-wrap" }}>
            {suite.prompt_text}
          </Code>
          {template && (
            <>
              <Text size="sm" fw={500}>
                User message (the contract's text goes in the placeholder)
              </Text>
              <Code block style={{ whiteSpace: "pre-wrap" }}>
                {template}
              </Code>
            </>
          )}
        </Stack>
      )}
    </Card>
  );
}

/** Proves the judge on this test set before its verdicts are trusted (CL-005). */
function SelfTestPanel({ suite }: { suite: SuiteDetail }) {
  const test = useSelfTest(suite.id);
  const result = test.data;
  return (
    <Card withBorder>
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Stack gap={0}>
          <Text fw={600}>Self-test</Text>
          <Text size="sm" c="dimmed">
            Gives the judge the right answers of every case, then ten kinds of broken ones. The
            right ones must all pass, and every broken one must be caught. Free: no model is
            called.
          </Text>
        </Stack>
        <Button
          size="xs"
          variant="light"
          loading={test.isPending}
          onClick={() => test.mutate()}
          style={{ flexShrink: 0 }}
        >
          {result ? "Run again" : "Run the self-test"}
        </Button>
      </Group>
      {test.isError && (
        <Alert color="red" mt="sm">
          {errorText(test.error, "The self-test did not run.")}
        </Alert>
      )}
      {result && (
        <Stack gap="xs" mt="sm">
          <Alert color={result.passed ? "green" : "red"} p="xs">
            {result.passed ? "✓ Passed" : "✗ Failed"}: judge version {result.judge_version} on
            version {result.suite_version} of the test set.
          </Alert>
          <Table fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Check</Table.Th>
                <Table.Th>As it should be</Table.Th>
                <Table.Th>Result</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {result.checks.map((check) => (
                <Table.Tr key={check.key}>
                  <Table.Td>
                    {check.label}
                    {check.failures.length > 0 && (
                      <Code block mt={4}>
                        {JSON.stringify(check.failures.slice(0, 5), null, 2)}
                      </Code>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {check.caught} of {check.cases} cases
                  </Table.Td>
                  <Table.Td>{check.passed ? "✓ Passed" : "✗ Failed"}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Stack>
      )}
    </Card>
  );
}

function CaseTable({ suite }: { suite: SuiteDetail }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const filters: CaseFilters = {
    bucket: params.get("bucket") ?? undefined,
    item: params.get("item") ?? undefined,
    status: params.get("status") ?? undefined,
    quick: params.get("quick") === "1" ? true : undefined,
  };
  const cases = useCases(suite.id, filters);
  const buckets = bucketsOf(suite);
  const bucketLabel = Object.fromEntries(buckets.map((bucket) => [bucket.key, bucket.label]));

  function setFilter(name: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  return (
    <Card withBorder>
      <Group justify="space-between" mb="sm" align="flex-end">
        <Text fw={600}>Cases</Text>
        <Group gap="sm" align="flex-end">
          <Select
            label="Length"
            placeholder="Any"
            clearable
            size="xs"
            data={buckets.map((bucket) => ({ value: bucket.key, label: bucket.label }))}
            value={filters.bucket ?? null}
            onChange={(value) => setFilter("bucket", value)}
          />
          <Select
            label="Field"
            placeholder="Any"
            clearable
            size="xs"
            data={suite.items.map((item) => ({ value: item.id, label: item.label }))}
            value={filters.item ?? null}
            onChange={(value) => setFilter("item", value)}
          />
          <Select
            label="Status"
            placeholder="Any"
            clearable
            size="xs"
            data={EXPECTED_STATUSES.map((status) => ({ value: status.key, label: status.label }))}
            value={filters.status ?? null}
            onChange={(value) => setFilter("status", value)}
          />
          <Switch
            label="Quick 10 only"
            size="sm"
            checked={filters.quick === true}
            onChange={(event) => setFilter("quick", event.currentTarget.checked ? "1" : null)}
          />
        </Group>
      </Group>
      {cases.isPending && <Loader size="sm" />}
      {cases.isError && <Alert color="red">{cases.error.message}</Alert>}
      {cases.isSuccess && (
        <>
          <Text size="xs" c="dimmed" mb="xs">
            {cases.data.length} of {suite.case_count} cases
            {filters.item && !filters.status ? " (field filter needs a status to narrow)" : ""}
          </Text>
          <ScrollArea>
            <Table highlightOnHover fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Case</Table.Th>
                  <Table.Th>Contract</Table.Th>
                  <Table.Th>Pages</Table.Th>
                  <Table.Th>Length</Table.Th>
                  {EXPECTED_STATUSES.map((status) => (
                    <Table.Th key={status.key}>
                      <StatusBadge status={status.key} />
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {cases.data.map((row) => {
                  const meta = row.meta as Record<string, unknown>;
                  return (
                    <Table.Tr
                      key={row.id}
                      style={{ cursor: "pointer" }}
                      onClick={() => navigate(`/suites/${suite.id}/cases/${row.id}`)}
                    >
                      <Table.Td>
                        <Group gap={6} wrap="nowrap">
                          <Anchor
                            component={Link}
                            to={`/suites/${suite.id}/cases/${row.id}`}
                            onClick={(event) => event.stopPropagation()}
                          >
                            {row.case_key}
                          </Anchor>
                          {row.quick && (
                            <Badge size="xs" variant="outline">
                              quick
                            </Badge>
                          )}
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{String(meta.contract_type ?? "")}</Text>
                        <Text size="xs" c="dimmed">
                          {String(meta.filer ?? "")}
                        </Text>
                      </Table.Td>
                      <Table.Td>{String(meta.pages ?? "")}</Table.Td>
                      <Table.Td>
                        {bucketLabel[String(meta.bucket)] ?? String(meta.bucket ?? "")}
                      </Table.Td>
                      {EXPECTED_STATUSES.map((status) => (
                        <Table.Td key={status.key}>{row.status_counts[status.key] ?? 0}</Table.Td>
                      ))}
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </>
      )}
    </Card>
  );
}
