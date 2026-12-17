import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Stack, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import { Highlighted } from "../../common/SpokenSearch";
import { matchesQuery, queryWords, searchText } from "../../common/spokenMatch";
import { BulkActionBar, SelectAllHeader, SelectionCheckbox, selectableRowProps, useSelection } from "../../../ui/selection";
import {
  FoldedRow,
  ReviewProgress,
  countStates,
  inFilter,
  stateStatus,
  useReviewBulk,
  type ReviewFilter,
} from "../../../ui/review";
import { StepToolbar } from "../../../ui/step";
import { urlParam, useUrlParam } from "../../../ui/useUrlState";
import { GRAPHICS_BULK } from "./graphicsAdapter";
import classes from "./graphicsReview.module.css";
import { defaultTry, graphicName, graphicState, sceneLabel, type GraphicItem } from "./graphicItems";

/** The steps' filter, in the address (`?filter=to_review`); "All" by default. */
const LIST_FILTER = urlParam.oneOf<ReviewFilter>(["all", "to_review", "changed", "failed", "working", "decided"], "all");
/** A scene named by the Overview's scenes matrix (`?scene=`): scrolled to and tinted. */
const SCENE_PARAM = urlParam.string();

export type GraphicListProps = {
  projectId: number;
  items: GraphicItem[];
  /** "Filter the graphics". */
  label: string;
  /** What the row says after the words. */
  detail: (item: GraphicItem) => ReactNode;
  /** A click on the row: open the review at it (Graphics), or unfold its brief (Graphic briefs). */
  onOpen: (item: GraphicItem) => void;
  openHint: string;
  /** Actions at the row's right end. */
  actions?: (item: GraphicItem) => ReactNode;
  /** Shown under the row while it is open. */
  expanded?: (item: GraphicItem) => ReactNode;
  /** Items can be selected for the bulk bar (Graphics). */
  selectable?: boolean;
  /** A request runs on the item: its row shows a spinner. */
  pendingOf?: (item: GraphicItem) => boolean;
  errorOf?: (item: GraphicItem) => string | null;
};

/**
 * The compact list of the two graphics steps (UX-017): one line per graphic (its poster, name,
 * words and state), grouped by scene, with the search, the filter chips, the progress line and,
 * on the Graphics step, selection and the bulk bar. The work on one graphic happens in the review
 * screen; this list finds it.
 */
export function GraphicList({
  projectId,
  items,
  label,
  detail,
  onOpen,
  openHint,
  actions,
  expanded,
  selectable = false,
  pendingOf,
  errorOf,
}: GraphicListProps) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useUrlParam("filter", LIST_FILTER);
  const [scene] = useUrlParam("scene", SCENE_PARAM);
  const [query, setQuery] = useState("");
  const words = useMemo(() => queryWords(query), [query]);
  const [bulkPending, setBulkPending] = useState<ReadonlyMap<string, string>>(new Map());

  const counts = useMemo(() => countStates(items.map((item) => graphicState(item.graphic))), [items]);
  const listed = items.filter((item) => inFilter(graphicState(item.graphic), filter));
  const shown = listed.filter((item) =>
    matchesQuery(
      words,
      searchText(item.graphic.spoken_text, item.overlay?.note, item.ref.itemId, item.scene.title, item.brief?.words_before, item.brief?.words_after),
    ),
  );
  const selection = useSelection<string, GraphicItem>({
    orderedKeys: shown.map((item) => item.key),
    knownKeys: items.map((item) => item.key),
    items: shown,
    keyOf: (item) => item.key,
  });
  const selected = useMemo(() => {
    const byKey = new Map(items.map((item) => [item.key, item]));
    return selection.keys.map((key) => byKey.get(key)).filter((item): item is GraphicItem => item !== undefined);
  }, [items, selection.keys]);
  const bulk = useReviewBulk({
    actions: selectable ? GRAPHICS_BULK : [],
    noun: ["graphic", "graphics"],
    selected,
    keyOf: (item) => item.key,
    labelOf: graphicName,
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
  const sceneShown = scene !== "" && shown.some((item) => item.scene.id === scene);
  useEffect(() => {
    if (!sceneShown) return;
    document.getElementById(sceneAnchor(scene))?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [scene, sceneShown]);

  return (
    <Stack gap="sm">
      <StepToolbar
        search={{ value: query, onChange: setQuery, matched: shown.length, total: listed.length }}
        filters={{
          label,
          value: filter,
          onChange: setFilter,
          hideEmpty: true,
          options: [
            { value: "all", label: "All", count: counts.all },
            { value: "to_review", label: "To review", count: counts.open },
            { value: "changed", label: "Changed", count: counts.changed },
            { value: "failed", label: "Failed", count: counts.failed },
            { value: "working", label: "Being made", count: counts.working },
            { value: "decided", label: "Reviewed", count: counts.decided },
          ],
        }}
        select={selectable ? <SelectAllHeader selection={selection} noun="graphics" disabled={shown.length === 0} /> : undefined}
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
          No graphic is in this filter.
        </Text>
      )}
      <div className={classes.list}>
        {shown.map((item, index) => {
          const head =
            index === 0 || shown[index - 1].scene.id !== item.scene.id ? (
              <div id={sceneAnchor(item.scene.id)} className={classes.listScene}>
                {sceneLabel(item.scene)}
              </div>
            ) : null;
          const state = graphicState(item.graphic);
          const poster = defaultTry(item)?.attempt.poster_url ?? null;
          const open = expanded?.(item);
          return (
            <Fragment key={item.key}>
              {head}
              <FoldedRow
                id={`graphic-${item.key}`}
                status={stateStatus(state)}
                statusDetail={
                  state === "changed" ? "You marked it reviewed, and the video it uses has changed since." : undefined
                }
                label={graphicName(item)}
                text={<Highlighted text={item.graphic.spoken_text} words={words} />}
                detail={detail(item)}
                thumb={
                  poster ? (
                    <img src={poster} alt="" loading="lazy" draggable={false} className={classes.rowThumb} />
                  ) : (
                    <span className={classes.rowThumb} />
                  )
                }
                pending={bulkPending.has(item.key) || (pendingOf?.(item) ?? false)}
                error={errorOf?.(item) ?? null}
                onOpen={() => onOpen(item)}
                openHint={openHint}
                actions={actions?.(item)}
                highlighted={scene !== "" && item.scene.id === scene}
                leading={
                  selectable ? (
                    <SelectionCheckbox selection={selection} itemKey={item.key} label={`${graphicName(item)}: ${item.graphic.spoken_text}`} size="xs" />
                  ) : undefined
                }
                rowProps={selectable ? selectableRowProps(selection, item.key) : undefined}
              />
              {open && <div className={classes.rowOpen}>{open}</div>}
            </Fragment>
          );
        })}
      </div>
      {selectable && <BulkActionBar selection={selection} actions={bulk.actions} />}
      {bulk.dialog}
    </Stack>
  );
}

function sceneAnchor(sceneId: string): string {
  return `graphics-scene-${sceneId}`;
}
