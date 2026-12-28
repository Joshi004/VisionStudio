import { useMemo, useState, type ReactNode } from "react";
import { Alert, Anchor, Box, Group, SegmentedControl, Stack, Text } from "@mantine/core";

import type { LocateOut } from "../api/suites";
import type { components } from "../api/schema";
import { PdfViewer, type Highlight } from "./PdfViewer";
import { TextFallback, type TextMark } from "./TextFallback";

type CaseFile = components["schemas"]["CaseFile"];
type View = "pdf" | "text";

/** The expected clause is green and the model's quote blue, on every screen (§4.12). */
export const EXPECTED_COLOR = "green";
export const QUOTE_COLOR = "blue";

type CaseViewerProps = {
  caseId: number;
  meta: Record<string, unknown>;
  files: CaseFile[];
  sourceUrl: string | null;
  /** What is selected. The page and the view follow it until the owner changes them. */
  selectionKey: string;
  /** Where each expected passage of the selected field is. */
  expected: LocateOut[];
  /** Where the model's quote is, on the screens that show one. */
  quote?: LocateOut | null;
  /** Shown above the contract, e.g. "Finding the clause…". */
  note?: ReactNode;
  /** With a height, the contract scrolls in a box of its own. */
  height?: string;
};

/** A case's contract, as PDF or text, with the selected passages marked (§4.11, §4.12). */
export function CaseViewer({
  caseId,
  meta,
  files,
  sourceUrl,
  selectionKey,
  expected,
  quote,
  note,
  height,
}: CaseViewerProps) {
  const pages = Number(meta.pages) || 1;
  const pdf = files.find((file) => file.kind === "pdf");
  const text = files.find((file) => file.kind === "text");
  const [pageChoice, setPageChoice] = useState<{ key: string; page: number } | null>(null);
  const [viewChoice, setViewChoice] = useState<{ key: string; view: View } | null>(null);

  const { highlights, marks, onlyText } = useMemo(() => {
    const located = [
      ...expected.map((result) => ({ result, color: EXPECTED_COLOR })),
      ...(quote ? [{ result: quote, color: QUOTE_COLOR }] : []),
    ];
    return {
      highlights: located.flatMap(({ result, color }): Highlight[] =>
        result.locations.map((location) => ({
          page: location.page,
          boxes: location.boxes as Highlight["boxes"],
          color,
        })),
      ),
      marks: located.flatMap(({ result, color }): TextMark[] =>
        result.text_spans.map(([start, end]) => ({ start, end, color })),
      ),
      onlyText:
        located.some(({ result }) => result.found === "text") &&
        !located.some(({ result }) => result.found === "pdf"),
    };
  }, [expected, quote]);

  const page = pageChoice?.key === selectionKey ? pageChoice.page : startPage(highlights);
  const view: View =
    viewChoice?.key === selectionKey ? viewChoice.view : onlyText || !pdf ? "text" : "pdf";
  const notes = [...expectedNotes(expected), ...quoteNotes(quote)];

  return (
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
          {quote !== undefined && <Legend />}
          {pdf && (
            <Anchor href={pdf.url} target="_blank" size="sm">
              Open PDF ↗
            </Anchor>
          )}
          {sourceUrl && (
            <Anchor href={sourceUrl} target="_blank" size="sm">
              Public copy ↗
            </Anchor>
          )}
        </Group>
      </Group>
      {note}
      {notes.length > 0 && (
        <Alert color="yellow" p="xs">
          <Text size="sm">{notes.join(" ")}</Text>
        </Alert>
      )}
      {view === "pdf" ? (
        <PdfViewer
          caseId={caseId}
          pages={pages}
          page={Math.min(page, pages)}
          onPage={(next) => setPageChoice({ key: selectionKey, page: next })}
          highlights={highlights}
          height={height}
        />
      ) : text ? (
        <TextFallback url={text.url} marks={marks} height={height} />
      ) : (
        <Alert color="orange">This case has no text file.</Alert>
      )}
    </Stack>
  );
}

/** A page with both the expected clause and the quote, when there is one, or else the clause's. */
function startPage(highlights: Highlight[]): number {
  const quoted = highlights.filter(({ color }) => color === QUOTE_COLOR).map(({ page }) => page);
  const both = highlights.find(
    ({ color, page }) => color === EXPECTED_COLOR && quoted.includes(page),
  );
  return (both ?? highlights[0])?.page ?? 1;
}

/** What could not be boxed for the expected clause, and what the screen shows instead. */
function expectedNotes(results: LocateOut[]): string[] {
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
  return notes;
}

function quoteNotes(quote: LocateOut | null | undefined): string[] {
  if (!quote) return [];
  if (quote.found === "none") return ["The model's quote is not in the contract."];
  if (quote.found === "text") {
    return ["The model's quote is not in the PDF's text layer; the Text view shows it."];
  }
  return quote.exact ? [] : ["Only the start of the model's quote was found."];
}

function Legend() {
  return (
    <Group gap="sm">
      {[
        { color: EXPECTED_COLOR, label: "Expected clause" },
        { color: QUOTE_COLOR, label: "Model's quote" },
      ].map(({ color, label }) => (
        <Group key={color} gap={6}>
          <Box
            w={12}
            h={12}
            style={{
              border: `2px solid var(--mantine-color-${color}-6)`,
              background: `var(--mantine-color-${color}-1)`,
              borderRadius: 2,
            }}
          />
          <Text size="xs">{label}</Text>
        </Group>
      ))}
    </Group>
  );
}
