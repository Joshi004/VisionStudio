import { useMemo, useRef, useState } from "react";
import { Button, CloseButton, Loader, Text, TextInput } from "@mantine/core";

import { Highlighted } from "../../common/SpokenSearch";
import { matchesQuery, queryWords, searchText } from "../../common/spokenMatch";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { PAGE_SEARCH_PROPS } from "../../../ui/keyboard";
import { EmptyState } from "../../../ui/EmptyState";
import { SkeletonRows } from "../../../ui/Skeletons";
import { StatusBadge } from "../../../ui/StatusBadge";
import { VirtualRows } from "../../../ui/VirtualRows";
import {
  BulkActionBar,
  SelectAllHeader,
  SelectionCheckbox,
  selectableRowProps,
  useListKeyboard,
  useSelection,
} from "../../../ui/selection";
import { markBulkActions } from "./markBulk";
import {
  canDismiss,
  canKeep,
  matchesDecision,
  matchesLayer,
  proposalKindLabel,
  type DecisionFilter,
  type LayerFilter,
  type MarkEntry,
  type MarkRef,
} from "./markModel";
import type { StoryMarks } from "./useStoryMarks";
import classes from "./markup.module.css";

type Props = {
  marks: StoryMarks;
  layer: LayerFilter;
  decision: DecisionFilter;
  activeKey: string | null;
  onOpen: (ref: MarkRef) => void;
  onShowAll: () => void;
};

/** "Evidence · You", "Graphic · Suggestion · Chart". */
function metaText(entry: MarkEntry): string {
  const who = entry.origin === "owner" ? "You" : "Suggestion";
  switch (entry.ref.kind) {
    case "claim":
      return `Evidence · ${who}${entry.claim?.want === "soundbite" ? " · Sound bite" : ""}`;
    case "footage":
      return `Footage · ${who}`;
    case "proposal":
      return `Graphic · Suggestion · ${entry.proposal ? proposalKindLabel(entry.proposal) : ""}`;
    default:
      return "Graphic · You";
  }
}

function MarkRow({
  entry,
  marks,
  selection,
  active,
  focused,
  words,
  onOpen,
}: {
  entry: MarkEntry;
  marks: StoryMarks;
  /** The search's words, marked in the row's text. */
  words: string[];
  selection: ReturnType<typeof useSelection<string, MarkEntry>>;
  active: boolean;
  focused: boolean;
  onOpen: () => void;
}) {
  const pending = marks.pending.has(entry.key);
  const locked = marks.locked[entry.layer];
  const toReview = entry.decision === "to_review";
  const busy = pending || locked;
  return (
    <div
      {...selectableRowProps(selection, entry.key, { focused, className: classes.row })}
      data-active={active || undefined}
      data-dismissed={entry.decision === "dismissed" || undefined}
      role="button"
      tabIndex={-1}
      aria-label={`${metaText(entry)}: ${entry.text}`}
      onClick={onOpen}
    >
      <SelectionCheckbox selection={selection} itemKey={entry.key} label={entry.text} />
      <span
        className={classes.rowLayer}
        data-layer={entry.layer}
        data-review={toReview || undefined}
        aria-hidden
      />
      <div className={classes.rowBody}>
        <div className={classes.rowMeta}>
          <span>{metaText(entry)}</span>
          {toReview && <StatusBadge status="to_review" size="xs" />}
          {entry.decision === "dismissed" && <StatusBadge status="off" label="Dismissed" size="xs" />}
          {entry.wordsChanged && entry.decision !== "dismissed" && (
            <StatusBadge status="warning" label="Words changed" detail="Its words are no longer in the story." size="xs" />
          )}
          {pending && <Loader size={12} aria-label="Saving" />}
        </div>
        <div className={classes.rowWords}>
          <Highlighted text={entry.text} words={words} />
        </div>
        {entry.note !== "" && (
          <div className={classes.rowNote}>
            <Highlighted text={entry.note} words={words} />
          </div>
        )}
        {entry.note === "" && entry.reason !== "" && toReview && (
          <div className={classes.rowNote}>{entry.reason}</div>
        )}
        {toReview && (
          <div className={classes.rowActions} onClick={(event) => event.stopPropagation()}>
            <Button
              size="compact-xs"
              variant="light"
              disabled={busy || !canKeep(entry)}
              title={
                locked
                  ? (marks.lockReason(entry.layer) ?? undefined)
                  : entry.wordsChanged
                    ? "Its words are no longer in the story."
                    : undefined
              }
              onClick={() => marks.setKept(entry, true)}
            >
              Keep
            </Button>
            <Button
              size="compact-xs"
              variant="default"
              disabled={busy || !canDismiss(entry)}
              title={locked ? (marks.lockReason(entry.layer) ?? undefined) : undefined}
              onClick={() => marks.setKept(entry, false)}
            >
              Dismiss
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The list of marks beside the story (UX-024), filtered by layer and decision (the toolbar's
 * choices, kept in the address). Rows select like every list (§4.10: the box on hover, ⌘-click,
 * Shift-click, J/K/X), and the bulk bar keeps, dismisses or removes the selection. A click opens
 * the mark in the inspector.
 */
export function MarkList({ marks, layer, decision, activeKey, onOpen, onShowAll }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  // The search over the marked words and notes. It filters the marks themselves, so it finds a
  // mark in a long list even where the rows off screen are not drawn (UX-031).
  const [query, setQuery] = useState("");
  const words = useMemo(() => queryWords(query), [query]);
  const shown = useMemo(
    () =>
      marks.entries.filter(
        (entry) =>
          matchesLayer(entry, layer) &&
          matchesDecision(entry, decision) &&
          matchesQuery(words, searchText(entry.text, entry.note, metaText(entry))),
      ),
    [marks.entries, layer, decision, words],
  );
  const shownKeys = useMemo(() => shown.map((entry) => entry.key), [shown]);
  const allKeys = useMemo(() => marks.entries.map((entry) => entry.key), [marks.entries]);
  const selection = useSelection<string, MarkEntry>({
    orderedKeys: shownKeys,
    knownKeys: allKeys,
    items: marks.entries,
    keyOf: (entry) => entry.key,
  });
  const keyboard = useListKeyboard({
    keys: shownKeys,
    containerRef: listRef,
    selection,
    onOpen: (key) => {
      const entry = marks.entries.find((item) => item.key === key);
      if (entry) {
        onOpen(entry.ref);
      }
    },
  });

  const selected = selection.keys
    .map((key) => marks.entries.find((entry) => entry.key === key))
    .filter((entry): entry is MarkEntry => entry !== undefined);
  const actions = markBulkActions(marks, selected, (keys) => selection.remove(keys));

  let body;
  if (marks.loading) {
    body = <SkeletonRows count={8} />;
  } else if (marks.entries.length === 0) {
    body = (
      <EmptyState
        size="sm"
        title="Nothing is marked yet"
        description="Select words in the story, then choose Evidence, Graphic or Footage in the bar that appears."
      />
    );
  } else if (shown.length === 0 && words.length > 0) {
    body = (
      <EmptyState
        size="sm"
        title={`Nothing matches \u201c${query.trim()}\u201d`}
        description="Search the marked words and notes, or clear the search."
        action={
          <Button size="xs" variant="default" onClick={() => setQuery("")}>
            Clear the search
          </Button>
        }
      />
    );
  } else if (shown.length === 0) {
    body = (
      <EmptyState
        size="sm"
        title={decision === "to_review" ? "Nothing to review" : "Nothing matches these filters"}
        description={
          decision === "to_review"
            ? "Every suggestion here is decided."
            : "Choose another layer or decision, or show every mark."
        }
        action={
          <Button size="xs" variant="default" onClick={onShowAll}>
            Show every mark
          </Button>
        }
      />
    );
  } else {
    // A long list draws only the rows near the screen (UX-031).
    body = (
      <VirtualRows
        count={shown.length}
        getKey={(index) => shown[index].key}
        scrollRef={listRef}
        estimateSize={(index) => (shown[index].decision === "to_review" ? 112 : 64)}
        gap={2}
        activeIndex={keyboard.focusedKey === null ? undefined : shownKeys.indexOf(keyboard.focusedKey)}
        renderRow={(index) => {
          const entry = shown[index];
          return (
            <MarkRow
              entry={entry}
              marks={marks}
              selection={selection}
              active={entry.key === activeKey}
              focused={keyboard.focusedKey === entry.key}
              words={words}
              onOpen={() => {
                keyboard.setFocusedKey(entry.key);
                onOpen(entry.ref);
              }}
            />
          );
        }}
      />
    );
  }

  return (
    <div className={classes.listPane}>
      {marks.entries.length > 0 && (
        <div className={classes.listSearch}>
          <TextInput
            size="xs"
            placeholder="Search the marked words"
            aria-label="Search the marked words"
            leftSection={<Icons.search size={ICON_SIZE.inline} />}
            {...PAGE_SEARCH_PROPS}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query !== "") {
                event.stopPropagation();
                setQuery("");
              }
            }}
            rightSection={
              query !== "" ? <CloseButton size="xs" aria-label="Clear the search" onClick={() => setQuery("")} /> : null
            }
          />
        </div>
      )}
      <div className={classes.listHead}>
        <SelectAllHeader selection={selection} noun="marks" disabled={shown.length === 0} />
        {!selection.active && (
          <Text size="xs" c="dimmed">
            {shown.length === marks.entries.length
              ? `${shown.length} ${shown.length === 1 ? "mark" : "marks"}`
              : `${shown.length} of ${marks.entries.length}`}
          </Text>
        )}
      </div>
      <div ref={listRef} className={classes.listScroll} aria-label="Marks">
        {body}
      </div>
      <BulkActionBar selection={selection} actions={actions} />
    </div>
  );
}
