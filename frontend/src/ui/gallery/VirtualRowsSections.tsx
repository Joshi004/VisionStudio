import { useCallback, useMemo, useRef, useState } from "react";
import { SimpleGrid, Text, TextInput } from "@mantine/core";

import { Highlighted } from "../../components/common/SpokenSearch";
import { matchesQuery, queryWords } from "../../components/common/spokenMatch";
import { ICON_SIZE, Icons } from "../icons";
import { VirtualRows } from "../VirtualRows";
import { GallerySection, Specimen } from "./GallerySection";

const LINES = [
  "The model reads the whole prompt at once",
  "Attention decides which words matter for the next one",
  "Every layer refines what the last one found",
  "The answer comes one token at a time",
  "A bigger context window costs more memory",
];

type Entry = { kind: "group"; key: string; label: string } | { kind: "row"; key: string; label: string; words: string };

/** `groups` scenes of `perGroup` lines each, with a heading before each scene. */
function makeEntries(groups: number, perGroup: number): Entry[] {
  const entries: Entry[] = [];
  for (let scene = 1; scene <= groups; scene += 1) {
    entries.push({ kind: "group", key: `g${scene}`, label: `Scene ${scene}` });
    for (let line = 1; line <= perGroup; line += 1) {
      entries.push({
        kind: "row",
        key: `s${scene}-${line}`,
        label: `Scene ${scene} · line ${line}`,
        words: LINES[(scene + line) % LINES.length],
      });
    }
  }
  return entries;
}

/** A list in a pane of its own, with the spoken-words search that filters the entries. */
function DemoList({ groups, perGroup }: { groups: number; perGroup: number }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const all = useMemo(() => makeEntries(groups, perGroup), [groups, perGroup]);
  const words = useMemo(() => queryWords(query), [query]);
  const entries = useMemo(() => {
    if (words.length === 0) return all;
    // Keep a heading only when one of its rows matches.
    const kept: Entry[] = [];
    let heading: Entry | null = null;
    for (const entry of all) {
      if (entry.kind === "group") heading = entry;
      else if (matchesQuery(words, `${entry.label} ${entry.words}`)) {
        if (heading) kept.push(heading);
        heading = null;
        kept.push(entry);
      }
    }
    return kept;
  }, [all, words]);
  const isSticky = useCallback((index: number) => entries[index]?.kind === "group", [entries]);
  const rows = entries.filter((entry) => entry.kind === "row").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <TextInput
        size="xs"
        placeholder="Search the spoken words"
        aria-label="Search the spoken words"
        leftSection={<Icons.search size={ICON_SIZE.inline} />}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <Text size="xs" c="dimmed" className="tabular-nums">
        {rows.toLocaleString("en")} {rows === 1 ? "row" : "rows"}
      </Text>
      <div
        ref={scrollRef}
        data-demo-list={groups * perGroup}
        style={{
          height: 320,
          overflowY: "auto",
          border: "1px solid var(--app-border)",
          borderRadius: "var(--mantine-radius-md)",
          background: "var(--app-surface)",
        }}
      >
        {entries.length === 0 ? (
          <Text size="sm" c="dimmed" ta="center" p="md">
            Nothing matches &ldquo;{query.trim()}&rdquo;.
          </Text>
        ) : (
          <VirtualRows
            count={entries.length}
            getKey={(index) => entries[index].key}
            scrollRef={scrollRef}
            estimateSize={(index) => (entries[index].kind === "group" ? 30 : 48)}
            isSticky={isSticky}
            renderRow={(index) => {
              const entry = entries[index];
              return entry.kind === "group" ? (
                <div
                  style={{
                    padding: "8px 12px 4px",
                    background: "var(--app-surface)",
                    color: "var(--app-faint)",
                    fontSize: 12,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                  }}
                >
                  {entry.label}
                </div>
              ) : (
                <div data-demo-row style={{ padding: "6px 12px", borderTop: "1px solid var(--app-border)" }}>
                  <Text size="xs" fw={600}>
                    {entry.label}
                  </Text>
                  <Text size="sm">
                    <Highlighted text={entry.words} words={words} />
                  </Text>
                </div>
              );
            }}
          />
        )}
      </div>
    </div>
  );
}

/** VirtualRows (UX-031): long lists draw only the rows near the screen. */
export function VirtualRowsSection() {
  return (
    <GallerySection
      id="long-lists"
      title="Long lists"
      description="VirtualRows: up to 100 rows a list is drawn whole, exactly as before; longer lists (the review queue, the marks) draw only the rows near the screen, measured as they appear, with the scene heading kept at the top. Rows off screen are not in the page, so the list's own search over the spoken words is how to find one."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Long" note="2,000 rows in 100 scenes, virtual">
          <DemoList groups={100} perGroup={20} />
        </Specimen>
        <Specimen label="Short" note="40 rows, drawn whole">
          <DemoList groups={4} perGroup={10} />
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}
