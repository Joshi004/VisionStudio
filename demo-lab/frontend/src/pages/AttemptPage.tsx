import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import {
  Accordion,
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Card,
  Code,
  Flex,
  Grid,
  Group,
  Loader,
  Modal,
  Paper,
  Stack,
  Table,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";

import { useAttempt, type AttemptDetail, type ItemProof } from "../api/runs";
import { CaseViewer } from "../components/CaseViewer";
import { Crumbs } from "../components/Crumbs";
import { ExpectedDetail } from "../components/ExpectedDetail";
import { PassedMark, ResultMark } from "../components/ResultMark";
import { count, formatDate, formatDay, money, plural, rate, seconds } from "../format";
import { attemptStatusLabel, outcomeLabel } from "../status";

/** Room for the lab's header and footer and the viewer's own controls, so it all stays in view. */
const VIEWER_HEIGHT = "calc(100vh - 250px)";
/** Mantine's `md` breakpoint, where the answer sits beside the contract. */
const SIDE_BY_SIDE = "(min-width: 62em)";

/** The proof view: one attempt, with the evidence for every verdict and every cent (§4.11). */
export function AttemptPage() {
  const params = useParams();
  const runId = Number(params.runId);
  const attempt = useAttempt(Number(params.attemptId));

  if (!Number.isInteger(Number(params.attemptId))) return <Alert color="red">No such attempt.</Alert>;
  if (attempt.isPending) return <Loader size="sm" />;
  if (attempt.isError) return <Alert color="red">{attempt.error.message}</Alert>;
  if (attempt.data.run.id !== runId) {
    return (
      <Alert color="orange">
        This attempt belongs to{" "}
        <Anchor
          component={Link}
          to={`/runs/${attempt.data.run.id}/attempts/${attempt.data.id}`}
          size="sm"
        >
          run {attempt.data.run.id}
        </Anchor>
        .
      </Alert>
    );
  }
  return <Proof key={attempt.data.id} attempt={attempt.data} />;
}

function isMistake(proof: ItemProof): boolean {
  return proof.verdict !== null && !["right", "skipped"].includes(proof.verdict.result);
}

function Proof({ attempt }: { attempt: AttemptDetail }) {
  // The open field lives in the address. At first it is the first one that isn't right.
  const [params, setParams] = useSearchParams();
  const open =
    attempt.items.find((proof) => proof.item === params.get("item")) ??
    attempt.items.find(isMistake) ??
    attempt.items[0];

  // It may be far down the list, so bring it into view once. The contract beside it is sticky and
  // stays put; on a narrow screen the contract is above the list and would scroll away.
  const openCard = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia(SIDE_BY_SIDE).matches) {
      openCard.current?.scrollIntoView({ block: "nearest" });
    }
  }, []);

  return (
    <Stack gap="md">
      <ProofHeader attempt={attempt} />
      <StateAlert attempt={attempt} />
      <Grid gap="md">
        <Grid.Col span={{ base: 12, xl: 2 }}>
          <Question attempt={attempt} />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 7, xl: 5 }}>
          <Box style={{ position: "sticky", top: 76 }}>
            <CaseViewer
              caseId={attempt.case.id}
              meta={attempt.case.meta}
              files={attempt.case.files}
              sourceUrl={attempt.case.source_url}
              selectionKey={open.item}
              expected={open.expected_locations}
              quote={open.quote_location}
              height={VIEWER_HEIGHT}
              note={
                open.expected_locations.length === 0 && (
                  <Text size="sm" c="dimmed">
                    CUAD has no clause text for {open.label.toLowerCase()}.
                  </Text>
                )
              }
            />
          </Box>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 5, xl: 5 }}>
          <Stack gap="xs">
            <Text fw={600}>The answer</Text>
            {attempt.items.map((proof) => (
              <FieldCard
                key={proof.item}
                ref={proof.item === open.item ? openCard : undefined}
                proof={proof}
                open={proof.item === open.item}
                onOpen={() => setParams({ item: proof.item }, { replace: true })}
              />
            ))}
          </Stack>
        </Grid.Col>
      </Grid>
      <CostCard attempt={attempt} />
      <RawCard attempt={attempt} />
    </Stack>
  );
}

function ProofHeader({ attempt }: { attempt: AttemptDetail }) {
  const { case: contract, run, judgement } = attempt;
  const facts = [
    contract.meta.contract_type,
    contract.meta.pages && plural(Number(contract.meta.pages), "page"),
    `repeat ${attempt.repeat} of ${run.repeats}`,
    attempt.started_at && formatDate(attempt.started_at),
  ].filter(Boolean);
  const others = attempt.repeats.filter((repeat) => repeat.attempt_id !== attempt.id);
  return (
    <Stack gap={4}>
      <Crumbs
        items={[
          { label: "Runs", to: "/runs" },
          { label: `Run ${run.id}`, to: `/runs/${run.id}` },
          { label: "Attempts", to: `/runs/${run.id}?tab=attempts` },
          { label: `#${attempt.id}` },
        ]}
      />
      <Group justify="space-between" align="flex-start">
        <Stack gap={4}>
          <Group gap="sm">
            <Title order={2}>
              {attempt.label} on {contract.case_key}
            </Title>
            {attempt.status === "done" && (
              <PassedMark
                passed={judgement?.passed ?? null}
                right={judgement?.right ?? null}
                scored={judgement?.scored ?? null}
              />
            )}
          </Group>
          <Text size="sm" c="dimmed">
            {facts.join(" · ")}
          </Text>
        </Stack>
        <Group gap="md">
          {others.map((repeat) => (
            <Anchor
              key={repeat.attempt_id}
              component={Link}
              to={`/runs/${run.id}/attempts/${repeat.attempt_id}`}
              size="sm"
            >
              Repeat {repeat.repeat}
              {repeat.passed === null ? "" : repeat.passed ? " ✓" : " ✗"}
            </Anchor>
          ))}
          <Anchor component={Link} to={`/runs/${run.id}/cases/${contract.id}`} size="sm">
            Compare every model
          </Anchor>
        </Group>
      </Group>
    </Stack>
  );
}

/** Why there is no verdict, or why it should be read with care. */
function StateAlert({ attempt }: { attempt: AttemptDetail }) {
  const { status, judgement } = attempt;
  if (status === "waiting") return <Alert>This call has not been sent yet.</Alert>;
  if (status === "running") return <Alert>This call is in flight. The answer will show here.</Alert>;
  if (status === "interrupted") {
    return (
      <Alert color="orange">
        The lab restarted during this call, so there is no answer. Resume the run to send it again.
      </Alert>
    );
  }
  if (status === "failed") {
    return (
      <Alert color="red" title="This call failed, so there is no answer to judge">
        {attempt.error ?? "No reason was given."}
      </Alert>
    );
  }
  if (!judgement) {
    return (
      <Alert color="orange">
        This answer has not been judged yet. Press Re-check on the run's page.
      </Alert>
    );
  }
  return (
    <>
      {judgement.parse_failed && (
        <Alert color="red" title="The answer could not be read">
          It is not a JSON object, so every field counts as wrong.
          {attempt.finish_reason === "length" &&
            " It was cut off at the token limit before it was complete."}{" "}
          The raw answer is at the bottom.
        </Alert>
      )}
      {judgement.stale && (
        <Alert color="orange">
          The judge or a label changed after this answer was judged. Press Re-check on the run's
          page to judge it again.
        </Alert>
      )}
    </>
  );
}

/** What the model was asked. A column on wide screens, a strip above the contract on others. */
function Question({ attempt }: { attempt: AttemptDetail }) {
  const [shown, setShown] = useState(false);
  const { suite } = attempt;
  return (
    <Card withBorder>
      <Flex
        direction={{ base: "row", xl: "column" }}
        gap={{ base: "xl", xl: "sm" }}
        wrap="wrap"
        align={{ base: "center", xl: "flex-start" }}
      >
        <Text fw={600}>The question</Text>
        <Text size="sm">{plural(attempt.items.length, "field")} asked</Text>
        {suite.as_of_date && <Text size="sm">As of {formatDay(suite.as_of_date)}</Text>}
        <Text size="sm">Contract sent as text</Text>
        <Button size="compact-sm" variant="light" onClick={() => setShown(true)}>
          Prompt {suite.prompt_version}
        </Button>
        <Anchor component={Link} to={`/suites/${suite.id}/cases/${attempt.case.id}`} size="sm">
          Expected answers
        </Anchor>
      </Flex>
      <Modal
        opened={shown}
        onClose={() => setShown(false)}
        size="xl"
        title={`Prompt ${suite.prompt_version}, the same for every model`}
      >
        <Code block style={{ whiteSpace: "pre-wrap" }}>
          {suite.prompt_text}
        </Code>
      </Modal>
    </Card>
  );
}

function FieldCard({
  ref,
  proof,
  open,
  onOpen,
}: {
  ref?: Ref<HTMLDivElement>;
  proof: ItemProof;
  open: boolean;
  onOpen: () => void;
}) {
  const { expected, verdict } = proof;
  return (
    <Paper
      ref={ref}
      withBorder
      p="sm"
      style={{
        scrollMarginBlock: 76, // clear of the header and the footer
        borderColor: open ? "var(--mantine-color-blue-6)" : undefined,
        boxShadow: open ? "0 0 0 1px var(--mantine-color-blue-6)" : undefined,
      }}
    >
      <UnstyledButton onClick={onOpen} w="100%" aria-expanded={open}>
        <Group justify="space-between" wrap="nowrap" align="flex-start" mb={4}>
          <Text fw={600} size="sm">
            {proof.label}
          </Text>
          <Group gap={4} wrap="nowrap">
            {verdict?.format_problem && (
              <Badge color="orange" variant="light" size="sm">
                Wrong format
              </Badge>
            )}
            {verdict ? (
              <ResultMark result={verdict.result} />
            ) : (
              <Badge color="gray" variant="light" size="sm">
                Not judged
              </Badge>
            )}
          </Group>
        </Group>
        <Grid gap="xs">
          <Grid.Col span={6}>
            <Side label="Model">{verdict ? verdict.answer_shown : "—"}</Side>
          </Grid.Col>
          <Grid.Col span={6}>
            <Side label="Expected">{verdict?.expected_shown || expected.value_shown}</Side>
          </Grid.Col>
        </Grid>
        {verdict?.why && (
          <Text size="xs" mt={6}>
            <Text span size="xs" fw={600}>
              Why:{" "}
            </Text>
            {verdict.why}
          </Text>
        )}
        {verdict?.quote_found === false && (
          <Text size="xs" mt={4} fw={500}>
            The model's quote is not in the contract.
          </Text>
        )}
      </UnstyledButton>
      {open && (
        <Stack gap="xs" mt="sm">
          <Text size="xs">
            <Text span size="xs" fw={600} c="dimmed">
              Asked:{" "}
            </Text>
            {proof.question}
          </Text>
          {verdict?.quote && (
            <Box>
              <Text size="xs" fw={600} c="dimmed">
                The model's quote
              </Text>
              <Text
                size="xs"
                pl={6}
                style={{ borderLeft: "3px solid var(--mantine-color-blue-6)" }}
              >
                {verdict.quote}
              </Text>
            </Box>
          )}
          {expected.reason && (
            <Text size="xs">
              <Text span size="xs" fw={600} c="dimmed">
                {expected.fixed ? "Owner fix: " : "Note: "}
              </Text>
              {expected.reason}
            </Text>
          )}
          <ExpectedDetail entry={expected} />
        </Stack>
      )}
    </Paper>
  );
}

function Side({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm" style={{ wordBreak: "break-word" }}>
        {children}
      </Text>
    </>
  );
}

/** The saved calculation of an attempt's cost (`engine/pricing.py`, `cost_of`). */
type Cost = {
  prompt_tokens: number;
  cached_tokens: number;
  input_per_m: number;
  cached_input_per_m: number | null;
  input_usd: number;
  cached_input_usd: number;
  completion_tokens: number;
  reasoning_tokens: number | null;
  output_per_m: number;
  output_usd: number;
  total_usd: number;
  estimated: boolean;
};

function CostCard({ attempt }: { attempt: AttemptDetail }) {
  const cost = attempt.cost as Cost | null;
  // Cached tokens have their own price only when the provider lists one.
  const cachedPriced = cost !== null && cost.cached_tokens > 0 && cost.cached_input_per_m !== null;
  const { price } = attempt;
  return (
    <Card withBorder>
      <Grid gap="xl">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Text fw={600} mb="xs">
            Cost
          </Text>
          {cost === null ? (
            <Text size="sm" c="dimmed">
              No cost: there is no answer.
            </Text>
          ) : (
            <Table fz="sm" verticalSpacing={4} withRowBorders={false}>
              <Table.Tbody>
                <CostRow
                  what={`${count(cost.prompt_tokens - (cachedPriced ? cost.cached_tokens : 0))} prompt tokens`}
                  perM={cost.input_per_m}
                  usd={cost.input_usd}
                />
                {cachedPriced && (
                  <CostRow
                    what={`${count(cost.cached_tokens)} cached prompt tokens`}
                    perM={cost.cached_input_per_m}
                    usd={cost.cached_input_usd}
                  />
                )}
                <CostRow
                  what={`${count(cost.completion_tokens)} completion tokens${
                    cost.reasoning_tokens
                      ? ` (${count(cost.reasoning_tokens)} of them reasoning)`
                      : ""
                  }`}
                  perM={cost.output_per_m}
                  usd={cost.output_usd}
                />
                <Table.Tr style={{ borderTop: "1px solid var(--mantine-color-gray-4)" }}>
                  <Table.Td fw={600} colSpan={2}>
                    Total for this attempt
                  </Table.Td>
                  <Table.Td ta="right" fw={600}>
                    {money(cost.total_usd)}
                  </Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
          )}
          <Text size="xs" c="dimmed" mt="xs">
            {cost?.estimated &&
              "The provider gave no token counts, so they are estimated from the characters. "}
            {price && (
              <>
                Price valid from {formatDay(price.valid_from)}
                {price.confirmed ? "" : ", not confirmed"}
                {price.source_url && (
                  <>
                    {" "}
                    (
                    <Anchor href={price.source_url} target="_blank" size="xs">
                      price page ↗
                    </Anchor>
                    )
                  </>
                )}
                .
              </>
            )}
          </Text>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Text fw={600} mb="xs">
            Time
          </Text>
          <Text size="sm">
            First token: {attempt.ttft_s === null ? "—" : seconds(attempt.ttft_s)}
          </Text>
          <Text size="sm">
            Whole call: {attempt.total_s === null ? "—" : seconds(attempt.total_s)}
          </Text>
          <Text size="sm">Ended with: {attempt.finish_reason ?? attemptStatusLabel(attempt.status)}</Text>
        </Grid.Col>
      </Grid>
    </Card>
  );
}

function CostRow({ what, perM, usd }: { what: string; perM: number | null; usd: number }) {
  return (
    <Table.Tr>
      <Table.Td>{what}</Table.Td>
      <Table.Td>× {rate(perM)} per 1M</Table.Td>
      <Table.Td ta="right">{money(usd)}</Table.Td>
    </Table.Tr>
  );
}

type Try = {
  n: number;
  at?: string;
  outcome: string;
  error?: string;
  http_status?: number;
  possibly_billed?: boolean;
  estimate_usd?: number;
};

function RawCard({ attempt }: { attempt: AttemptDetail }) {
  // The reasoning can be very long, so it is only read when it is opened.
  const [opened, setOpened] = useState<string[]>([]);
  const tries = attempt.tries as unknown as Try[];
  return (
    <Card withBorder>
      <Text fw={600} mb="xs">
        Raw
      </Text>
      <Accordion multiple value={opened} onChange={setOpened} variant="contained">
        <Raw name="answer" title="The model's answer">
          {attempt.output_text ? (
            <LongCode text={attempt.output_text} />
          ) : (
            <Text size="sm">There is no answer.</Text>
          )}
        </Raw>
        <Raw name="reasoning" title="Its reasoning">
          {!attempt.reasoning_url ? (
            <Text size="sm">The model sent no reasoning.</Text>
          ) : (
            opened.includes("reasoning") && <Reasoning url={attempt.reasoning_url} />
          )}
        </Raw>
        <Raw name="settings" title="The request settings">
          <LongCode
            text={JSON.stringify({ model: attempt.model, ...attempt.settings }, null, 2)}
          />
        </Raw>
        <Raw name="usage" title="Token counts from the provider">
          {attempt.usage ? (
            <LongCode text={JSON.stringify(attempt.usage, null, 2)} />
          ) : (
            <Text size="sm">The provider sent none.</Text>
          )}
        </Raw>
        <Raw name="tries" title={`Tries (${tries.length})`}>
          {tries.length === 0 && <Text size="sm">Not sent yet.</Text>}
          <Stack gap={4}>
            {tries.map((entry) => (
              <Text key={entry.n} size="sm">
                {entry.n}. {outcomeLabel(entry.outcome)}
                {entry.at && `, ${formatDate(entry.at)}`}
                {entry.error && `: ${entry.error}`}
                {entry.possibly_billed &&
                  entry.estimate_usd !== undefined &&
                  ` (may have been billed, up to ${money(entry.estimate_usd)})`}
              </Text>
            ))}
          </Stack>
        </Raw>
      </Accordion>
    </Card>
  );
}

function Raw({ name, title, children }: { name: string; title: string; children: ReactNode }) {
  return (
    <Accordion.Item value={name}>
      <Accordion.Control>
        <Text size="sm">{title}</Text>
      </Accordion.Control>
      <Accordion.Panel>{children}</Accordion.Panel>
    </Accordion.Item>
  );
}

function LongCode({ text }: { text: string }) {
  return (
    <Code block mah={480} style={{ whiteSpace: "pre-wrap", overflowY: "auto" }}>
      {text}
    </Code>
  );
}

function Reasoning({ url }: { url: string }) {
  const text = useQuery({
    queryKey: ["file-text", url],
    queryFn: async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`The reasoning file answered ${response.status}.`);
      return response.text();
    },
    staleTime: Infinity,
  });
  if (text.isPending) return <Loader size="sm" />;
  if (text.isError) return <Alert color="red">{text.error.message}</Alert>;
  return <LongCode text={text.data} />;
}
