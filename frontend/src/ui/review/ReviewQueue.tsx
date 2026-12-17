import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useDebouncedCallback } from "@mantine/hooks";
import { CloseButton, Loader, Skeleton, Text, TextInput, Tooltip } from "@mantine/core";

import { Highlighted } from "../../components/common/SpokenSearch";
import { FilterChips } from "../FilterChips";
import { ICON_SIZE, Icons } from "../icons";
import { PAGE_SEARCH_PROPS } from "../keyboard";
import { SelectAllHeader, SelectionCheckbox, selectableRowProps } from "../selection";
import type { SelectionOf } from "../selection";
import { StatusIcon } from "../StatusBadge";
import { VirtualRows } from "../VirtualRows";
import { SmallPicture } from "../media/SmallPicture";
import type { StatusKey } from "../status";
import classes from "./review.module.css";
import { stateStatus, type ReviewCounts, type ReviewFilter } from "./reviewModel";
import type { ReviewItemState } from "./types";

/** One row of the queue, worked out by the workspace from the adapter. */
export type ReviewQueueRow = {
  key: string;
  groupId: string;
  groupLabel: string;
  label: string;
  words: string;
  thumb: string | null;
  /** The thumbnail's width over its height. */
  ratio: number;
  state: ReviewItemState;
  detail: string | null;
  /** A decision runs on it: its words ("Marking reviewed"). */
  pending: string | null;
  error: string | null;
};

type QueueEntry =
  | { kind: "group"; key: string; label: string }
  | { kind: "row"; key: string; row: ReviewQueueRow };

export type ReviewQueueProps = {
  rows: ReviewQueueRow[];
  /** The rows are still loading. */
  loading: boolean;
  focusedKey: string | null;
  onFocus: (key: string) => void;
  selection: SelectionOf<string>;
  /** The search, and its words for marking the matches. */
  query: string;
  onQuery: (query: string) => void;
  queryWords: string[];
  filter: ReviewFilter;
  onFilter: (filter: ReviewFilter) => void;
  counts: ReviewCounts;
  /** "graphics": the select-all box's name. */
  plural: string;
  /** The status a decided item shows: reviewed (graphics), accepted (evidence)… */
  decidedStatus?: StatusKey;
  /** Under the rows: why the list is empty. */
  empty?: ReactNode;
  /** The search box's words. Default "Search the spoken words". */
  searchLabel?: string;
  /** The rows show a still (default). Without, the checkbox takes the still's place (music). */
  thumbnails?: boolean;
};

/**
 * The review's queue (§4.14): the search over the spoken words (`/`), the chips with their
 * counts, then the items grouped by scene, each with its still, its words and its state. A row
 * shows its pending decision as a spinner and its last error in red. Clicking a row focuses it;
 * its checkbox (on hover, ⌘-click, Shift-click) selects it for the bulk bar.
 */
export function ReviewQueue({
  rows,
  loading,
  focusedKey,
  onFocus,
  selection,
  query,
  onQuery,
  queryWords,
  filter,
  onFilter,
  counts,
  plural,
  decidedStatus = "reviewed",
  empty,
  searchLabel = "Search the spoken words",
  thumbnails = true,
}: ReviewQueueProps) {
  const scroll = useRef<HTMLDivElement | null>(null);

  // The box keeps what is typed and writes the address a moment later: the address lags behind
  // fast typing, and a box fed from it would drop letters. A change from elsewhere (a reset)
  // replaces what is typed.
  const [draft, setDraft] = useState(query);
  const [sent, setSent] = useState(query);
  const [seen, setSeen] = useState(query);
  const send = useDebouncedCallback((value: string) => {
    setSent(value);
    onQuery(value);
  }, 150);
  if (query !== seen) {
    setSeen(query);
    if (query !== sent) {
      setSent(query);
      setDraft(query);
    }
  }
  const type = (value: string) => {
    setDraft(value);
    send(value);
  };
  const clear = () => {
    send.cancel();
    setDraft("");
    setSent("");
    onQuery("");
  };

  // The focused row stays in view as J and K move, without moving the page. (In a long queue the
  // row may not be drawn yet: `VirtualRows` brings it into view then.)
  useEffect(() => {
    if (focusedKey === null) return;
    const row = scroll.current?.querySelector<HTMLElement>(`[data-queue-key="${CSS.escape(focusedKey)}"]`);
    row?.scrollIntoView({ block: "nearest" });
  }, [focusedKey]);

  // The queue's rows with a heading before each group, in the order drawn. A long queue draws
  // only what is near the screen (`VirtualRows`, UX-031); the search filters the rows themselves,
  // so it finds an item wherever it is.
  const entries = useMemo(() => {
    const list: QueueEntry[] = [];
    let lastGroup: string | null = null;
    for (const row of rows) {
      if (row.groupId !== lastGroup) {
        lastGroup = row.groupId;
        list.push({ kind: "group", key: `group:${row.groupId}`, label: row.groupLabel });
      }
      list.push({ kind: "row", key: row.key, row });
    }
    return list;
  }, [rows]);
  const focusedIndex = focusedKey === null ? -1 : entries.findIndex((entry) => entry.key === focusedKey);
  const isHeading = useCallback((index: number) => entries[index]?.kind === "group", [entries]);
  const renderEntry = (index: number) => {
    const entry = entries[index];
    return entry.kind === "group" ? (
      <div className={classes.queueGroup}>{entry.label}</div>
    ) : (
      <QueueRow
        row={entry.row}
        focused={entry.row.key === focusedKey}
        onFocus={onFocus}
        selection={selection}
        queryWords={queryWords}
        decidedStatus={decidedStatus}
        thumbnails={thumbnails}
      />
    );
  };
  const body = (
    <VirtualRows
      count={entries.length}
      getKey={(index) => entries[index].key}
      renderRow={renderEntry}
      scrollRef={scroll}
      estimateSize={(index) => (entries[index].kind === "group" ? 34 : thumbnails ? 60 : 52)}
      isSticky={isHeading}
      activeIndex={focusedIndex}
    />
  );

  return (
    <div className={classes.queue}>
      <div className={classes.queueHead}>
        <TextInput
          size="sm"
          placeholder={searchLabel}
          aria-label={searchLabel}
          leftSection={<Icons.search size={ICON_SIZE.inline} />}
          {...PAGE_SEARCH_PROPS}
          value={draft}
          onChange={(event) => type(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              if (draft !== "") clear();
              else event.currentTarget.blur();
            } else if (event.key === "Enter" || event.key === "ArrowDown") {
              event.preventDefault();
              send.flush();
              event.currentTarget.blur();
            }
          }}
          rightSection={
            draft !== "" ? (
              <CloseButton size="sm" aria-label="Clear the search" onClick={clear} />
            ) : (
              <span className={classes.slashHint} aria-hidden>
                /
              </span>
            )
          }
        />
        <FilterChips
          size="xs"
          label="Filter the queue"
          value={filter}
          onChange={onFilter}
          hideEmpty
          loading={loading}
          options={[
            { value: "to_review", label: "To review", count: counts.open },
            { value: "changed", label: "Changed", count: counts.changed },
            { value: "failed", label: "Failed", count: counts.failed },
            { value: "working", label: "Being made", count: counts.working },
            { value: "decided", label: "Decided", count: counts.decided },
            { value: "all", label: "All", count: counts.all },
          ]}
        />
        <div className={classes.queueTools}>
          <SelectAllHeader selection={selection} noun={plural} disabled={rows.length === 0} />
          {query.trim() !== "" && (
            <Text size="xs" c="dimmed" className="tabular-nums">
              {rows.length} {rows.length === 1 ? "match" : "matches"}
            </Text>
          )}
        </div>
      </div>
      <div className={classes.queueScroll} ref={scroll} role="list" aria-label="Queue">
        {loading ? (
          <div className={classes.queueSkeleton}>
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} height={52} radius="md" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className={classes.queueEmpty}>
            {empty ??
              (query.trim() !== "" ? (
                <>Nothing matches &ldquo;{query.trim()}&rdquo;.</>
              ) : (
                "Nothing here."
              ))}
          </div>
        ) : (
          body
        )}
      </div>
    </div>
  );
}

function QueueRow({
  row,
  focused,
  onFocus,
  selection,
  queryWords,
  decidedStatus,
  thumbnails = true,
}: {
  row: ReviewQueueRow;
  focused: boolean;
  onFocus: (key: string) => void;
  selection: SelectionOf<string>;
  queryWords: string[];
  decidedStatus: StatusKey;
  thumbnails?: boolean;
}) {
  const status = stateStatus(row.state, decidedStatus);
  return (
    <div
      {...selectableRowProps(selection, row.key, { className: classes.queueRow })}
      data-queue-key={row.key}
      data-current={focused || undefined}
      data-decided={row.state === "decided" || undefined}
      data-no-thumb={!thumbnails || undefined}
      role="listitem"
      aria-current={focused || undefined}
      onClick={() => onFocus(row.key)}
    >
      {thumbnails ? (
        <div className={classes.queueThumb} style={{ aspectRatio: String(row.ratio) }}>
          {row.thumb !== null && <SmallPicture src={row.thumb} />}
          <SelectionCheckbox selection={selection} itemKey={row.key} label={`${row.label}: ${row.words}`} overlay size="xs" />
        </div>
      ) : (
        <div className={classes.queueCheck}>
          <SelectionCheckbox selection={selection} itemKey={row.key} label={`${row.label}: ${row.words}`} size="xs" />
        </div>
      )}
      <div className={classes.queueText}>
        <span className={classes.queueLabel}>
          {row.label}
          {row.detail && <span className={classes.queueDetail}> · {row.detail}</span>}
        </span>
        <span className={classes.queueWords}>
          <Highlighted text={row.words} words={queryWords} />
        </span>
      </div>
      <span className={classes.queueState}>
        {row.pending !== null ? (
          <Tooltip label={`${row.pending}…`}>
            <Loader size={14} aria-label={row.pending} />
          </Tooltip>
        ) : row.error !== null ? (
          <Tooltip label={row.error} multiline w={300} withArrow>
            <span className={classes.queueError} role="img" aria-label={row.error}>
              <Icons.failed size={ICON_SIZE.inline} />
            </span>
          </Tooltip>
        ) : (
          <StatusIcon status={status} />
        )}
      </span>
    </div>
  );
}

