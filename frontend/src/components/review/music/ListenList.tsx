import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Stack, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import { Highlighted } from "../../common/SpokenSearch";
import { matchesQuery, queryWords, searchText } from "../../common/spokenMatch";
import { AudioPlayer } from "../../../ui/media";
import { BulkActionBar, SelectAllHeader, SelectionCheckbox, selectableRowProps, useSelection } from "../../../ui/selection";
import type { BulkNoun } from "../../../ui/selection";
import {
  FoldedRow,
  ReviewProgress,
  countStates,
  inFilter,
  stateStatus,
  useReviewBulk,
  type ReviewBulkAction,
  type ReviewFilter,
} from "../../../ui/review";
import { StepToolbar } from "../../../ui/step";
import { urlParam, useUrlParam } from "../../../ui/useUrlState";
import classes from "./listen.module.css";
import { inUseText, listenState, selectedTake, type ListenItem } from "./listenItems";

/** The steps' filter, in the address (`?filter=to_review`); "All" by default. */
const LIST_FILTER = urlParam.oneOf<ReviewFilter>(["all", "to_review", "changed", "failed", "working", "decided"], "all");
/** A scene named by the Overview's scenes matrix (`?scene=`): scrolled to and tinted. */
const SCENE_PARAM = urlParam.string();

export type ListenListProps = {
  projectId: number;
  items: ListenItem[];
  noun: BulkNoun;
  /** "Filter the cues". */
  label: string;
  bulk: ReviewBulkAction<ListenItem>[];
  /** A click on the row: the review at that item. */
  onOpen: (item: ListenItem) => void;
  /** More at the row's right end (Generate for one item). */
  actions?: (item: ListenItem) => ReactNode;
};

/** What is wrong with an item, for the row's red mark, or null. */
function problemOf(item: ListenItem): string | null {
  if (item.job?.status === "failed") return `The prompt could not be written: ${item.job.error ?? "the job failed"}.`;
  if (item.outOfDate) return `Something these takes were made from has changed${item.reasons.length > 0 ? `: ${item.reasons.join(" ")}` : "."}`;
  return item.lastError;
}

/**
 * The compact list of the Music takes and Sound effects steps (UX-022): one line per cue or
 * sound (its state, name, what it should sound like, the take in use with a Play button),
 * grouped by scene, with the search, the "Needs a choice" filter, the progress line, selection
 * and the bulk bar (Lock the take in use, Use the newest take). Listening and choosing happen in
 * the review screen; a row opens it at that item.
 */
export function ListenList({ projectId, items, noun, label, bulk: bulkActions, onOpen, actions }: ListenListProps) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useUrlParam("filter", LIST_FILTER);
  const [scene] = useUrlParam("scene", SCENE_PARAM);
  const [query, setQuery] = useState("");
  const words = useMemo(() => queryWords(query), [query]);
  const [bulkPending, setBulkPending] = useState<ReadonlyMap<string, string>>(new Map());

  const counts = useMemo(() => countStates(items.map(listenState)), [items]);
  const listed = items.filter((item) => inFilter(listenState(item), filter));
  const shown = listed.filter((item) => matchesQuery(words, searchText(item.words, item.label, item.meta, item.group.label)));
  const selection = useSelection<string, ListenItem>({
    orderedKeys: shown.map((item) => item.key),
    knownKeys: items.map((item) => item.key),
    items: shown,
    keyOf: (item) => item.key,
  });
  const selected = useMemo(() => {
    const byKey = new Map(items.map((item) => [item.key, item]));
    return selection.keys.map((key) => byKey.get(key)).filter((item): item is ListenItem => item !== undefined);
  }, [items, selection.keys]);
  const bulk = useReviewBulk({
    actions: bulkActions,
    noun,
    selected,
    keyOf: (item) => item.key,
    labelOf: (item) => item.label,
    runContext: { projectId, queryClient },
    onPending: (key, doing) =>
      setBulkPending((now) => {
        const next = new Map(now);
        if (doing === null) next.delete(key);
        else next.set(key, doing);
        return next;
      }),
  });

  // The scene named in the address is scrolled to once the list is there.
  const sceneShown = scene !== "" && shown.some((item) => item.group.id === scene);
  useEffect(() => {
    if (!sceneShown) return;
    document.getElementById(groupAnchor(scene))?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [scene, sceneShown]);

  const several = new Set(items.map((item) => item.group.id)).size > 1;

  return (
    <Stack gap="sm">
      <StepToolbar
        search={{
          value: query,
          onChange: setQuery,
          matched: shown.length,
          total: listed.length,
          placeholder: `Search the ${noun[1]}`,
        }}
        filters={{
          label,
          value: filter,
          onChange: setFilter,
          hideEmpty: true,
          options: [
            { value: "all", label: "All", count: counts.all },
            { value: "to_review", label: "Needs a choice", count: counts.open },
            { value: "changed", label: "Changed", count: counts.changed },
            { value: "failed", label: "Failed", count: counts.failed },
            { value: "working", label: "Being made", count: counts.working },
            { value: "decided", label: "Chosen", count: counts.decided },
          ],
        }}
        select={<SelectAllHeader selection={selection} noun={noun[1]} disabled={shown.length === 0} />}
      >
        <ReviewProgress counts={counts} size="xs" withBar={false} />
      </StepToolbar>
      {query.trim() !== "" && shown.length === 0 && (
        <Text size="sm" c="dimmed">
          Nothing matches &ldquo;{query.trim()}&rdquo;.
        </Text>
      )}
      {query.trim() === "" && shown.length === 0 && items.length > 0 && (
        <Text size="sm" c="dimmed">
          No {noun[0]} is in this filter.
        </Text>
      )}
      <div className={classes.list}>
        {shown.map((item, index) => {
          const head =
            several && (index === 0 || shown[index - 1].group.id !== item.group.id) ? (
              <div id={groupAnchor(item.group.id)} className={classes.listGroup}>
                {item.group.label}
              </div>
            ) : null;
          const state = listenState(item);
          const chosen = selectedTake(item);
          return (
            <Fragment key={item.key}>
              {head}
              <FoldedRow
                id={`listen-${item.key}`}
                status={state === "decided" && item.locked ? "locked" : stateStatus(state, "in_use")}
                statusDetail={
                  state === "decided"
                    ? item.locked
                      ? "The take in use is locked."
                      : "You chose the take in use."
                    : state === "changed"
                      ? "You chose a take, and what the cue is made from has changed since."
                      : state === "to_review"
                        ? "Listen to the takes and use one."
                        : undefined
                }
                label={item.label}
                text={<Highlighted text={item.words} words={words} />}
                detail={inUseText(item)}
                pending={bulkPending.has(item.key)}
                error={problemOf(item)}
                onOpen={() => onOpen(item)}
                openHint="Listen in the review"
                actions={
                  <span className={classes.rowActions}>
                    {chosen?.url && (
                      <AudioPlayer
                        src={chosen.url}
                        variant="button"
                        buttonLabel="Play"
                        label={`${item.label}, ${chosen.label}`}
                        duration={chosen.duration}
                      />
                    )}
                    {actions?.(item)}
                  </span>
                }
                highlighted={scene !== "" && item.group.id === scene}
                leading={<SelectionCheckbox selection={selection} itemKey={item.key} label={`${item.label}: ${item.words}`} size="xs" />}
                rowProps={selectableRowProps(selection, item.key)}
              />
            </Fragment>
          );
        })}
      </div>
      <BulkActionBar selection={selection} actions={bulk.actions} />
      {bulk.dialog}
    </Stack>
  );
}

function groupAnchor(groupId: string): string {
  return `listen-group-${groupId}`;
}
