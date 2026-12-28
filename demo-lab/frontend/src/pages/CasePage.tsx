import { useMemo } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Box,
  Grid,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { Link, useParams, useSearchParams } from "react-router";

import {
  useCase,
  useCases,
  useLocate,
  type CaseDetail,
  type ExpectedOut,
  type LocateOut,
} from "../api/suites";
import { CaseViewer } from "../components/CaseViewer";
import { Crumbs } from "../components/Crumbs";
import { ExpectedDetail } from "../components/ExpectedDetail";
import { StatusBadge } from "../components/StatusBadge";

/** What is selected: an answer, and optionally one of its clause passages. */
type Selection = { item: string; passage: number | null };

const NOTHING_FOUND: LocateOut[] = [];

/** One case: its PDF on the left, its expected answers on the right (§4.11). */
export function CasePage() {
  const params = useParams();
  const suiteId = Number(params.suiteId);
  const caseId = Number(params.caseId);
  const detail = useCase(caseId);

  if (detail.isPending) return <Loader size="sm" />;
  if (detail.isError) return <Alert color="red">{detail.error.message}</Alert>;
  if (detail.data.suite_id !== suiteId) {
    return <Alert color="orange">This case belongs to another test set.</Alert>;
  }
  // Keyed by case, so moving to the next case starts with a clean selection.
  return <CaseView key={caseId} detail={detail.data} />;
}

function CaseView({ detail }: { detail: CaseDetail }) {
  // The selected answer lives in the address (?item=…&passage=…), so a reload keeps it.
  const [params, setParams] = useSearchParams();
  const selectedItem = params.get("item");
  const passageParam = params.get("passage");
  const selection: Selection | null = selectedItem
    ? { item: selectedItem, passage: passageParam === null ? null : Number(passageParam) }
    : null;
  const setSelection = (next: Selection) => {
    const query = new URLSearchParams({ item: next.item });
    if (next.passage !== null) query.set("passage", String(next.passage));
    setParams(query, { replace: true });
  };
  const entry = detail.expected.find((candidate) => candidate.item === selection?.item) ?? null;
  const passage = selection?.passage ?? null;
  const texts = useMemo(() => {
    if (!entry) return [];
    if (passage !== null) return entry.passages[passage] ? [entry.passages[passage]] : [];
    return entry.passages;
  }, [entry, passage]);
  const located = useLocate(detail.id, texts);

  return (
    <Stack gap="md">
      <CaseHeader detail={detail} />
      <Grid gap="md">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <CaseViewer
            caseId={detail.id}
            meta={detail.meta}
            files={detail.files}
            sourceUrl={detail.source_url}
            selectionKey={selection ? `${selection.item}:${selection.passage ?? "all"}` : "none"}
            expected={located.data ?? NOTHING_FOUND}
            note={<FindNote entry={entry} located={located} />}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Stack gap="xs">
            <Text size="sm" c="dimmed">
              Click an answer to see its clause in the contract.
            </Text>
            {detail.expected.map((candidate) => (
              <AnswerCard
                key={candidate.item}
                entry={candidate}
                selection={selection?.item === candidate.item ? selection : null}
                onSelect={(passage) => setSelection({ item: candidate.item, passage })}
              />
            ))}
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}

function CaseHeader({ detail }: { detail: CaseDetail }) {
  const meta = detail.meta as Record<string, unknown>;
  const all = useCases(detail.suite_id);
  const rows = all.data ?? [];
  const at = rows.findIndex((row) => row.id === detail.id);
  const previous = at > 0 ? rows[at - 1] : null;
  const next = at >= 0 && at < rows.length - 1 ? rows[at + 1] : null;
  const facts = [
    meta.contract_type,
    meta.filer,
    meta.filing_date && `filed ${meta.filing_date}`,
    meta.pages && `${meta.pages} pages`,
    meta.estimated_tokens && `about ${Number(meta.estimated_tokens).toLocaleString()} tokens`,
    meta.bucket && `${meta.bucket} bucket`,
  ].filter(Boolean);

  return (
    <Stack gap={4}>
      <Group justify="space-between">
        <Crumbs
          items={[
            { label: "Test sets", to: "/suites" },
            { label: detail.suite_key, to: `/suites/${detail.suite_id}` },
            { label: detail.case_key },
          ]}
        />
        <Group gap="md">
          {previous ? (
            <Anchor component={Link} to={`/suites/${detail.suite_id}/cases/${previous.id}`}>
              ◀ {previous.case_key}
            </Anchor>
          ) : null}
          {at >= 0 && (
            <Text size="sm" c="dimmed">
              {at + 1} of {rows.length}
            </Text>
          )}
          {next ? (
            <Anchor component={Link} to={`/suites/${detail.suite_id}/cases/${next.id}`}>
              {next.case_key} ▶
            </Anchor>
          ) : null}
        </Group>
      </Group>
      <Group gap="sm">
        <Title order={2}>{detail.case_key}</Title>
        {detail.quick && <Badge variant="outline">quick</Badge>}
      </Group>
      <Text size="sm" c="dimmed">
        {facts.join(" · ")}
      </Text>
      <Text size="xs" c="dimmed" style={{ wordBreak: "break-all" }}>
        {detail.source_ref}
      </Text>
    </Stack>
  );
}

/** What is happening with the selected answer's clause. What was not found, the viewer says. */
function FindNote({
  entry,
  located,
}: {
  entry: ExpectedOut | null;
  located: ReturnType<typeof useLocate>;
}) {
  if (!entry) return null;
  if (entry.passages.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        No clause text in CUAD for {entry.label.toLowerCase()}.
      </Text>
    );
  }
  if (located.isFetching && !located.data) {
    return (
      <Group gap="xs">
        <Loader size="xs" />
        <Text size="sm">Finding the clause…</Text>
      </Group>
    );
  }
  if (located.isError) return <Alert color="red">{located.error.message}</Alert>;
  return null;
}

function AnswerCard({
  entry,
  selection,
  onSelect,
}: {
  entry: ExpectedOut;
  selection: Selection | null;
  onSelect: (passage: number | null) => void;
}) {
  const selected = selection !== null;
  return (
    <Paper
      withBorder
      p="sm"
      style={{
        borderColor: selected ? "var(--mantine-color-green-6)" : undefined,
        borderWidth: selected ? 2 : undefined,
      }}
    >
      <UnstyledButton onClick={() => onSelect(null)} w="100%">
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Stack gap={2}>
            <Group gap={6}>
              <Text fw={600} size="sm">
                {entry.label}
              </Text>
              <Text size="xs" c="dimmed">
                level {entry.level}
              </Text>
            </Group>
            <Text size="sm">{entry.value_shown}</Text>
          </Stack>
          <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
            {entry.fixed && (
              <Badge color="grape" variant="light" size="sm">
                Fixed
              </Badge>
            )}
            <StatusBadge status={entry.status} />
          </Group>
        </Group>
      </UnstyledButton>
      {entry.reason && (
        <Text size="xs" c="dimmed" mt={4}>
          {entry.reason}
        </Text>
      )}
      {selected && <AnswerDetail entry={entry} selection={selection} onSelect={onSelect} />}
    </Paper>
  );
}

function AnswerDetail({
  entry,
  selection,
  onSelect,
}: {
  entry: ExpectedOut;
  selection: Selection;
  onSelect: (passage: number | null) => void;
}) {
  return (
    <Stack gap="xs" mt="xs">
      <ExpectedDetail entry={entry} />
      {entry.passages.length > 0 && (
        <Box>
          <Text size="xs" fw={600} c="dimmed">
            Clause text in CUAD ({entry.passages.length}) · click one to find only that
          </Text>
          <Stack gap={4} mt={4}>
            {entry.passages.map((passage, index) => (
              <UnstyledButton key={index} onClick={() => onSelect(index)}>
                <Text
                  size="xs"
                  p={6}
                  style={{
                    borderLeft: `3px solid var(--mantine-color-${selection.passage === index ? "green-6" : "gray-3"})`,
                    whiteSpace: "pre-wrap",
                  }}
                  lineClamp={selection.passage === index ? undefined : 4}
                >
                  {passage}
                </Text>
              </UnstyledButton>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
