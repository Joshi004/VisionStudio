import { useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { Button, CloseButton, Group, Stack, Text, TextInput } from "@mantine/core";

import { EmptyState } from "../../../ui/EmptyState";
import { ErrorState } from "../../../ui/ErrorState";
import { FilterMenu } from "../../../ui/FilterMenu";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { SkeletonCards } from "../../../ui/Skeletons";
import {
  BulkActionBar,
  SelectAllHeader,
  useListKeyboard,
  useSelection,
  type BulkAction,
  type SelectionOf,
} from "../../../ui/selection";
import { urlParam, useUrlState, type UrlCodec } from "../../../ui/useUrlState";
import type { GalleryFilter, GalleryQuery } from "../playground";
import { ARCHIVED_OPTIONS, matchesArchived, type ArchivedFilter } from "./archived";
import classes from "../playground/playground.module.css";

/** What a card needs from its grid. */
export type LibraryCardContext = {
  selection: SelectionOf<number>;
  /** The grid's keyboard is on this card (J/K). */
  focused: boolean;
};

export type LibraryGridProps<T> = {
  /** Everything loaded so far, in the order the server gives (newest first). */
  items: T[];
  keyOf: (item: T) => number;
  /** The words the search looks in: the name, and what describes it. */
  searchText: (item: T) => string;
  /** "character", "characters": the toolbar, the counts and the empty states. */
  noun: readonly [string, string];
  renderCard: (item: T, context: LibraryCardContext) => ReactNode;
  query: GalleryQuery;
  /** Opens an item (Enter on a focused card). */
  onOpen: (key: number) => void;
  /** One line above the grid: what the library holds. */
  description?: ReactNode;
  /** At the right of the toolbar: **New character**, **Add a voice**. */
  actions?: ReactNode;
  /**
   * The archived filter (`?archived=`): leave out for a library that has no archive. The caller
   * reads it with `useArchivedFilter` too, to ask the server for the archived items.
   */
  archived?: { isArchived: (item: T) => boolean };
  /** More filter chips, kept in the address under their `param`. */
  filters?: GalleryFilter<T>[];
  /** The bulk bar's actions for the selected items (also those hidden by the search). */
  bulkActions: (selected: T[], selection: SelectionOf<number>) => BulkAction[];
  /** Above the cards, below the toolbar. */
  header?: ReactNode;
  /** The empty library's sentence and its way out (**New character**). */
  emptyTitle: string;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  /** The narrowest a card may get, in pixels. */
  minCardWidth?: number;
  /** The previews' shape while loading. */
  skeletonRatio?: number;
  /** The delete dialogs and drawers of the library. */
  children?: ReactNode;
};

/** Every parameter of a grid is text: the search, the archived filter, each filter chip. */
function schemaOf(params: readonly string[]): Record<string, UrlCodec<string>> {
  const schema: Record<string, UrlCodec<string>> = { q: urlParam.string(""), archived: urlParam.string("") };
  for (const param of params) {
    schema[param] = urlParam.string("");
  }
  return schema;
}

/**
 * The grid of a Lab library (§4.16, UX-030): Characters, Environments, Voices and the takes of
 * the Sound kit. One toolbar (search, the archived filter, filter chips, Select all), one grid of
 * identical cards (`MediaCard`), selection with the bulk bar (Archive, Keep, Delete…: each
 * library gives its actions, and every delete goes through `DeleteDialog`), the list keys (J/K,
 * X, ⌘A, Enter) and Load more. The search, the archived filter and the chips are kept in the
 * address, so a reload or coming back to the tab keeps them.
 */
export function LibraryGrid<T>({
  items,
  keyOf,
  searchText,
  noun,
  renderCard,
  query,
  onOpen,
  description,
  actions,
  archived,
  filters = [],
  bulkActions,
  header,
  emptyTitle,
  emptyDescription,
  emptyAction,
  minCardWidth = 200,
  skeletonRatio = 1,
  children,
}: LibraryGridProps<T>) {
  const paramKey = filters.map((filter) => filter.param).join(",");
  const schema = useMemo(() => schemaOf(paramKey === "" ? [] : paramKey.split(",")), [paramKey]);
  const [url, setUrl] = useUrlState(schema);
  const archivedFilter = (archived ? url.archived : "") as ArchivedFilter | "";

  const search = (url.q ?? "").trim().toLowerCase();
  const shown = useMemo(
    () =>
      items.filter((item) => {
        if (archived && !matchesArchived(archived.isArchived(item), archivedFilter)) {
          return false;
        }
        if (search !== "" && !searchText(item).toLowerCase().includes(search)) {
          return false;
        }
        return filters.every((filter) => {
          const value = url[filter.param];
          return value === "" || filter.test(item, value);
        });
      }),
    [items, archived, archivedFilter, search, searchText, filters, url],
  );

  const shownKeys = useMemo(() => shown.map(keyOf), [shown, keyOf]);
  const allKeys = useMemo(() => items.map(keyOf), [items, keyOf]);
  const selection = useSelection<number, T>({ orderedKeys: shownKeys, knownKeys: allKeys, items, keyOf });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: shownKeys, containerRef, selection, onOpen });

  const filtering = search !== "" || filters.some((filter) => url[filter.param] !== "");
  const loaded = items.length;
  const plural = noun[1];

  function clearFilters() {
    const patch: Record<string, string> = { q: "" };
    for (const filter of filters) {
      patch[filter.param] = "";
    }
    setUrl(patch);
  }

  return (
    <Stack gap="sm" ref={containerRef}>
      {description !== undefined && (
        <Text size="sm" c="dimmed" maw={760}>
          {description}
        </Text>
      )}
      <div className={classes.toolbar}>
        <TextInput
          size="xs"
          w={220}
          placeholder={`Search ${plural}…`}
          aria-label={`Search ${plural}`}
          leftSection={<Icons.search size={ICON_SIZE.inline} />}
          value={url.q}
          onChange={(event) => setUrl({ q: event.currentTarget.value })}
          rightSection={
            url.q !== "" ? (
              <CloseButton size="xs" aria-label="Clear the search" onClick={() => setUrl({ q: "" })} />
            ) : undefined
          }
        />
        {archived && (
          <FilterMenu
            name="Archived"
            options={ARCHIVED_OPTIONS}
            value={archivedFilter === "" ? null : archivedFilter}
            onChange={(value) => setUrl({ archived: value ?? "" })}
          />
        )}
        {filters.map((filter) => (
          <FilterMenu
            key={filter.param}
            name={filter.name}
            options={filter.options}
            value={url[filter.param] || null}
            onChange={(value) => setUrl({ [filter.param]: value ?? "" })}
          />
        ))}
        <Group gap="sm" ml="auto" wrap="nowrap">
          {shown.length > 0 && <SelectAllHeader selection={selection} noun={plural} />}
          {actions}
        </Group>
      </div>

      {filtering && loaded > 0 && (
        <Text size="xs" c="dimmed">
          {shown.length} of the {loaded} {plural} loaded
          {query.hasNextPage ? ". Load more to search older ones." : "."}
        </Text>
      )}

      {header}

      {query.isLoading && <SkeletonCards count={8} cols={4} mediaRatio={skeletonRatio} lines={1} />}
      {query.isError && (
        <ErrorState
          title={`Could not load the ${plural}`}
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      )}
      {!query.isLoading && !query.isError && loaded === 0 && (
        <EmptyState size="sm" framed title={emptyTitle} description={emptyDescription} action={emptyAction} />
      )}
      {loaded > 0 && shown.length === 0 && (
        <EmptyState
          size="sm"
          title={
            archivedFilter === "only" && !filtering ? `No archived ${plural}.` : `No ${plural} match.`
          }
          description={query.hasNextPage ? "Older ones are not loaded yet." : undefined}
          action={
            filtering ? (
              <Button size="xs" variant="default" onClick={clearFilters}>
                Clear the filters
              </Button>
            ) : undefined
          }
        />
      )}

      {shown.length > 0 && (
        <div className={classes.grid} style={{ "--card-min": `${minCardWidth}px` } as CSSProperties}>
          {shown.map((item) => {
            const key = keyOf(item);
            return (
              <div key={key} style={{ display: "contents" }}>
                {renderCard(item, { selection, focused: keyboard.focusedKey === key })}
              </div>
            );
          })}
        </div>
      )}

      {query.hasNextPage && (
        <Group>
          <Button
            variant="default"
            size="xs"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Load more
          </Button>
        </Group>
      )}

      <BulkActionBar
        selection={selection}
        hiddenHint={`Selected, but hidden by the search or a filter now. Actions apply to these ${plural} too.`}
        actions={bulkActions(selection.items, selection)}
      />
      {children}
    </Stack>
  );
}
