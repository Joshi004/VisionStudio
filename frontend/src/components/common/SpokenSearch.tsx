import { useEffect, useRef, type ReactNode } from "react";
import { CloseButton, Group, Mark, Stack, Text, TextInput } from "@mantine/core";

import { highlightRanges } from "./spokenMatch";
import { PAGE_SEARCH_PROPS } from "../../ui/keyboard";

type SpokenSearchProps = {
  value: string;
  onChange: (value: string) => void;
  /** How many cards match the query, and how many there are. */
  matched: number;
  total: number;
};

/**
 * The search box of a review panel (REV-002): it keeps only the cards whose words match. The
 * query lives in the panel, so it is gone when the step closes. Escape clears it.
 */
export function SpokenSearch({ value, onChange, matched, total }: SpokenSearchProps) {
  const searching = value.trim() !== "";
  return (
    <Stack gap={4}>
      <Group gap="sm" align="center" wrap="nowrap">
        <TextInput
          size="sm"
          style={{ flex: 1 }}
          placeholder="Search the spoken words"
          aria-label="Search the spoken words"
          {...PAGE_SEARCH_PROPS}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onChange("");
            }
          }}
          rightSection={
            value !== "" ? (
              <CloseButton size="sm" aria-label="Clear the search" onClick={() => onChange("")} />
            ) : null
          }
        />
        {searching && (
          <Text size="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
            {matched} of {total}
          </Text>
        )}
      </Group>
      {searching && matched === 0 && (
        <Text size="sm" c="dimmed">
          Nothing matches &ldquo;{value.trim()}&rdquo;.
        </Text>
      )}
    </Stack>
  );
}

/**
 * `text` with the words that match the query marked. It renders only strings and marks, so it
 * sits inside the caller's `<Text>` and keeps its look.
 */
export function Highlighted({ text, words }: { text: string; words: string[] }) {
  const ranges = highlightRanges(text, words);
  if (ranges.length === 0) {
    return <>{text}</>;
  }
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) {
      parts.push(text.slice(at, start));
    }
    parts.push(<Mark key={start}>{text.slice(start, end)}</Mark>);
    at = end;
  }
  if (at < text.length) {
    parts.push(text.slice(at));
  }
  return <>{parts}</>;
}

/**
 * A card, or a group of cards, that the search may hide. It stays mounted while hidden, so its
 * unsaved edits and its polling are kept; a video or sound playing in it is paused.
 */
export function SearchHit({ visible, children }: { visible: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!visible) {
      ref.current?.querySelectorAll("video, audio").forEach((media) => {
        (media as HTMLMediaElement).pause();
      });
    }
  }, [visible]);
  return (
    <div ref={ref} data-search-hit style={visible ? undefined : { display: "none" }}>
      {children}
    </div>
  );
}
