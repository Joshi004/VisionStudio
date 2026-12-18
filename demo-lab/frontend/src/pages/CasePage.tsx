import { useMemo, useState } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Box,
  Grid,
  Group,
  List,
  Loader,
  Paper,
  SegmentedControl,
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
} from "../api/suites";
import { PdfViewer, type Highlight } from "../components/PdfViewer";
import { StatusBadge } from "../components/StatusBadge";
import { TextFallback } from "../components/TextFallback";

/** What is selected: an answer, and optionally one of its clause passages. */
type Selection = { item: string; passage: number | null };
type View = "pdf" | "text";
type LocateResult = NonNullable<ReturnType<typeof useLocate>["data"]>[number];

const EXPECTED_COLOR = "green";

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
  const meta = detail.meta as Record<string, unknown>;
  const pages = Number(meta.pages) || 1;
  const files = Object.fromEntries(detail.files.map((file) => [file.kind, file]));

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

  // The page and view follow the selection until the owner changes them.
  const selectionKey = selection ? `${selection.item}:${selection.passage ?? "all"}` : "none";
  const [pageChoice, setPageChoice] = useState<{ key: string; page: number } | null>(null);
  const [viewChoice, setViewChoice] = useState<{ key: string; view: View } | null>(null);

  const results = located.data ?? [];
  const highlights: Highlight[] = results.flatMap((result) =>
    result.locations.map((location) => ({
      page: location.page,
      boxes: location.boxes as Highlight["boxes"],
      color: EXPECTED_COLOR,
    })),
  );
  const firstPage = highlights[0]?.page ?? 1;
  const onlyText = results.length > 0 && !results.some((result) => result.found === "pdf");
  const page = pageChoice?.key === selectionKey ? pageChoice.page : firstPage;
  const view: View =
    viewChoice?.key === selectionKey ? viewChoice.view : onlyText ? "text" : "pdf";
  const spans = results.flatMap((result) => result.text_spans as [number, number][]);

  return (
    <Stack gap="md">
      <CaseHeader detail={detail} />
      <Grid gap="md">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Stack gap="xs">
            <Group justify="space-between">
              <SegmentedControl
                size="xs"
                value={view}
                onChange={(value) => setViewChoice({ key: selectionKey, view: value as View })}
                data={[
                  { value: "pdf", label: "PDF" },
                  { value: "text", label: "Text" },
                ]}
              />
              <Group gap="md">
                {files.pdf && (
                  <Anchor href={files.pdf.url} target="_blank" size="sm">
                    Open PDF ↗
                  </Anchor>
                )}
                {detail.source_url && (
                  <Anchor href={detail.source_url} target="_blank" size="sm">
                    Public copy ↗
                  </Anchor>
                )}
              </Group>
            </Group>
            <FindNote selection={selection} entry={entry} located={located} results={results} />
            {view === "pdf" ? (
              <PdfViewer
                caseId={detail.id}
                pages={pages}
                page={Math.min(page, pages)}
                onPage={(next) => setPageChoice({ key: selectionKey, page: next })}
                highlights={highlights}
              />
            ) : files.text ? (
              <TextFallback url={files.text.url} spans={spans} color={EXPECTED_COLOR} />
            ) : (
              <Alert color="orange">This case has no text file.</Alert>
            )}
          </Stack>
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
        <Group gap="xs">
          <Anchor component={Link} to="/suites" size="sm">
            Test sets
          </Anchor>
          <Text size="sm" c="dimmed">
            /
          </Text>
          <Anchor component={Link} to={`/suites/${detail.suite_id}`} size="sm">
            {detail.suite_key}
          </Anchor>
          <Text size="sm" c="dimmed">
            /
          </Text>
          <Text size="sm">{detail.case_key}</Text>
        </Group>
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

/** What the viewer is showing for the selected answer, and why. */
function FindNote({
  selection,
  entry,
  located,
  results,
}: {
  selection: Selection | null;
  entry: ExpectedOut | null;
  located: ReturnType<typeof useLocate>;
  results: LocateResult[];
}) {
  if (!selection || !entry) return null;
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

  const inPdf = results.filter((result) => result.found === "pdf").length;
  const inText = results.filter((result) => result.found === "text").length;
  const nowhere = results.filter((result) => result.found === "none").length;
  const partial = results.some((result) => result.found !== "none" && !result.exact);
  const notes: string[] = [];
  if (inText) {
    notes.push(
      `${inText === results.length ? "Not" : `${inText} passage(s) not`} found in the PDF's text layer; the Text view shows ${inText === 1 ? "it" : "them"}.`,
    );
  }
  if (nowhere) notes.push(`${nowhere} passage(s) not found in the PDF or the text.`);
  if (partial) notes.push("Only part of a passage was found, so its box covers its start.");
  if (inPdf && notes.length === 0) return null;
  return (
    <Alert color={nowhere === results.length ? "red" : "yellow"} p="xs">
      <Text size="sm">{notes.join(" ")}</Text>
    </Alert>
  );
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
      {entry.sources.length > 0 && (
        <Box>
          <Text size="xs" fw={600} c="dimmed">
            Where it comes from
          </Text>
          {entry.sources.map((source, index) => (
            <Text key={index} size="xs" ff="monospace">
              {source.label} = "{source.raw}"
            </Text>
          ))}
        </Box>
      )}
      {entry.calculation && (
        <Box>
          <Text size="xs" fw={600} c="dimmed">
            How the deadline is worked out
          </Text>
          <List size="xs" spacing={2}>
            {entry.calculation.map((step, index) => (
              <List.Item key={index}>{step}</List.Item>
            ))}
          </List>
        </Box>
      )}
      {entry.review && (
        <Text size="xs">
          <Text span fw={600} size="xs">
            Review:{" "}
          </Text>
          {entry.review}
        </Text>
      )}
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
