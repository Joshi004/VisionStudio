import { useMemo } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Card,
  Grid,
  Group,
  Loader,
  Stack,
  Table,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { Link, useParams, useSearchParams } from "react-router";

import { useCompare, type Compare } from "../api/runs";
import { useLocate, type LocateOut } from "../api/suites";
import { CaseViewer } from "../components/CaseViewer";
import { Crumbs } from "../components/Crumbs";
import { ExpectedDetail } from "../components/ExpectedDetail";
import { PassedMark, ResultMark } from "../components/ResultMark";
import { StatusBadge } from "../components/StatusBadge";
import { plural } from "../format";
import { attemptStatusLabel } from "../status";

const NOTHING_FOUND: LocateOut[] = [];

/** The compare view: one contract, every model's answers side by side (§4.11). */
export function ComparePage() {
  const params = useParams();
  const runId = Number(params.runId);
  const caseId = Number(params.caseId);
  const compare = useCompare(runId, caseId);

  if (!Number.isInteger(runId) || !Number.isInteger(caseId)) {
    return <Alert color="red">No such contract in this run.</Alert>;
  }
  if (compare.isPending) return <Loader size="sm" />;
  if (compare.isError) return <Alert color="red">{compare.error.message}</Alert>;
  return <CompareView key={`${runId}/${caseId}`} compare={compare.data} />;
}

function CompareView({ compare }: { compare: Compare }) {
  const { case: contract, items, targets, run_id: runId } = compare;
  // The open field lives in the address. At first it is the first one some model got wrong.
  const [params, setParams] = useSearchParams();
  const open =
    items.find((row) => row.item === params.get("item")) ??
    items.find((row) =>
      row.answers.flat().some((answer) => answer.result && !["right", "skipped"].includes(answer.result)),
    ) ??
    items[0];
  const texts = useMemo(() => open.expected.passages, [open]);
  const located = useLocate(contract.id, texts);
  const facts = [
    contract.meta.contract_type,
    contract.meta.filer,
    contract.meta.pages && plural(Number(contract.meta.pages), "page"),
  ].filter(Boolean);

  return (
    <Stack gap="md">
      <Stack gap={4}>
        <Crumbs
          items={[
            { label: "Runs", to: "/runs" },
            { label: `Run ${runId}`, to: `/runs/${runId}` },
            { label: contract.case_key },
          ]}
        />
        <Title order={2}>{contract.case_key}: every model</Title>
        <Text size="sm" c="dimmed">
          {facts.join(" · ")}
        </Text>
      </Stack>
      <Grid gap="md">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <CaseViewer
            caseId={contract.id}
            meta={contract.meta}
            files={contract.files}
            sourceUrl={contract.source_url}
            selectionKey={open.item}
            expected={located.data ?? NOTHING_FOUND}
            height="56vh"
            note={
              located.isError ? (
                <Alert color="red">{located.error.message}</Alert>
              ) : located.isLoading ? (
                <Group gap="xs">
                  <Loader size="xs" />
                  <Text size="sm">Finding the clause…</Text>
                </Group>
              ) : (
                texts.length === 0 && (
                  <Text size="sm" c="dimmed">
                    CUAD has no clause text for {open.label.toLowerCase()}.
                  </Text>
                )
              )
            }
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Card withBorder>
            <Stack gap="xs">
              <Group justify="space-between">
                <Text fw={600}>{open.label}</Text>
                <StatusBadge status={open.expected.status} />
              </Group>
              <Text size="sm">{open.question}</Text>
              <div>
                <Text size="xs" c="dimmed">
                  Expected
                </Text>
                <Text size="sm">{open.expected.value_shown}</Text>
              </div>
              {open.expected.reason && <Text size="xs">{open.expected.reason}</Text>}
              <ExpectedDetail entry={open.expected} />
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
      <Card withBorder>
        <Text size="sm" c="dimmed" mb="sm">
          Click a field to see its clause above. Click an answer to open its proof.
        </Text>
        <Table.ScrollContainer minWidth={300 + targets.length * 190}>
          <Table fz="sm" verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Field and expected answer</Table.Th>
                {targets.map((target) => (
                  <Table.Th key={target.index} style={{ verticalAlign: "top" }}>
                    {target.label}
                    <Stack gap={4} mt={4} align="flex-start">
                      {target.attempts.map((attempt) => (
                        <Anchor
                          key={attempt.attempt_id}
                          component={Link}
                          to={`/runs/${runId}/attempts/${attempt.attempt_id}`}
                          size="xs"
                        >
                          {target.attempts.length > 1 && `Repeat ${attempt.repeat} `}
                          {attempt.status === "done" ? (
                            <PassedMark
                              passed={attempt.passed}
                              right={attempt.right}
                              scored={attempt.scored}
                            />
                          ) : (
                            attemptStatusLabel(attempt.status)
                          )}
                          {attempt.stale && " (needs a Re-check)"}
                        </Anchor>
                      ))}
                    </Stack>
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((row) => (
                <Table.Tr key={row.item} bg={row.item === open.item ? "blue.0" : undefined}>
                  <Table.Td maw={280} style={{ verticalAlign: "top" }}>
                    <UnstyledButton
                      w="100%"
                      aria-pressed={row.item === open.item}
                      onClick={() => setParams({ item: row.item }, { replace: true })}
                    >
                      <Text size="sm" fw={600}>
                        {row.label}
                      </Text>
                      <Text size="xs" c="dimmed" style={{ wordBreak: "break-word" }}>
                        {row.expected.value_shown}
                      </Text>
                    </UnstyledButton>
                  </Table.Td>
                  {row.answers.map((answers, index) => (
                    <Table.Td key={targets[index].index} style={{ verticalAlign: "top" }}>
                      <Stack gap="xs">
                        {answers.map((answer) => (
                          <Anchor
                            key={answer.attempt_id}
                            component={Link}
                            to={`/runs/${runId}/attempts/${answer.attempt_id}?item=${row.item}`}
                            title={answer.why ?? undefined}
                            underline="never"
                            c="inherit"
                          >
                            {answer.result ? (
                              <ResultMark result={answer.result} />
                            ) : (
                              <Badge color="gray" variant="light" size="sm">
                                {answer.status === "done"
                                  ? "Not judged"
                                  : attemptStatusLabel(answer.status)}
                              </Badge>
                            )}
                            <Text size="xs" mt={2} style={{ wordBreak: "break-word" }}>
                              {answer.answer_shown}
                            </Text>
                            {answer.quote_found === false && (
                              <Text size="xs" c="dimmed">
                                quote not in the contract
                              </Text>
                            )}
                          </Anchor>
                        ))}
                      </Stack>
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Card>
    </Stack>
  );
}
