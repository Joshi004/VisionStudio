import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button, CloseButton, Group, Select, Stack, Text, TextInput } from "@mantine/core";

import type { LabSampleKind } from "../../../api/deletion";
import { EmptyState } from "../../../ui/EmptyState";
import { ErrorState } from "../../../ui/ErrorState";
import { FilterMenu, type FilterMenuOption } from "../../../ui/FilterMenu";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { SkeletonCards } from "../../../ui/Skeletons";
import { SelectAllHeader, useListKeyboard, useSelection, type BulkAction, type SelectionOf } from "../../../ui/selection";
import { urlParam, useUrlState, type UrlCodec } from "../../../ui/useUrlState";
import { DeleteLabSampleModal } from "../DeleteLabSampleModal";
import { LabSampleBulkActions } from "../LabSampleBulkActions";
import classes from "./playground.module.css";

/** One filter chip of a gallery: its value is kept in the address under `param`. */
export type GalleryFilter<T> = {
  /** The address parameter: `status`, `model`, `verdict`. */
  param: string;
  /** The chip's name: "Status". */
  name: string;
  options: FilterMenuOption<string>[];
  test: (item: T, value: string) => boolean;
};

/** What a card needs from its gallery. */
export type GalleryCardContext = {
  selection: SelectionOf<number>;
  focused: boolean;
  /** This run is open in the drawer. */
  open: boolean;
  /** Opens the dialog that asks before deleting this run. */
  askDelete: () => void;
};

/** The loading state of the runs: an infinite query's fields. */
export type GalleryQuery = {
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
  isRefetching: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  isFetchingNextPage: boolean;
};

export type RunGalleryProps<T> = {
  /** The runs loaded so far, newest first. */
  items: T[];
  keyOf: (item: T) => number;
  /** The words the search looks in: the prompt, the model, the run number. */
  searchText: (item: T) => string;
  filters?: GalleryFilter<T>[];
  renderCard: (item: T, context: GalleryCardContext) => ReactNode;
  query: GalleryQuery;
  /** Opens a run (Enter on a focused card). */
  onOpen: (key: number) => void;
  /** The run open in the drawer: its card is marked. */
  openKey?: number | null;
  /** The keys as shown (search, filters, sort), for the drawer's Previous and Next. */
  onShownKeysChange?: (keys: number[]) => void;
  /** What the delete dialogs delete. */
  deleteKind: LabSampleKind;
  /** Called after a run was deleted from its card. */
  onDeleted?: (key: number) => void;
  /** More bulk actions before Delete, for the selected runs (also the hidden ones). */
  bulkActions?: (selection: SelectionOf<number>, selected: T[]) => BulkAction[];
  /** What the runs are called: "runs", "clips". */
  noun?: string;
  /** The narrowest a card may get, in pixels. */
  minCardWidth?: number;
  /** The empty gallery's sentence and what to do. */
  emptyTitle?: string;
  emptyDescription?: string;
  /** Above the cards, below the toolbar: a note about the runs. */
  header?: ReactNode;
  /** The preview's shape while loading. */
  skeletonRatio?: number;
};

const SORTS = ["newest", "oldest"] as const;

/** Every parameter of a gallery is text: the search, each filter's value and the sort. */
function schemaOf(params: readonly string[]): Record<string, UrlCodec<string>> {
  const schema: Record<string, UrlCodec<string>> = {};
  for (const param of params) {
    schema[param] = urlParam.string("");
  }
  schema.q = urlParam.string("");
  // The sort is one of two words; a stray value reads as the default.
  schema.sort = urlParam.oneOf(SORTS, "newest") as unknown as UrlCodec<string>;
  return schema;
}

/**
 * The runs of a playground (§4.16): one gallery of identical media cards with search, filter
 * chips and sort (kept in the address, so a reload or coming back to the tab keeps them),
 * selection with the bulk bar (Delete, and Compare, Set verdict or Download where the lab gives
 * them), the list keys (J/K, X, ⌘A, Enter) and Load more. The search and filters look at the runs
 * loaded so far; Load more brings older ones.
 */
export function RunGallery<T>({
  items,
  keyOf,
  searchText,
  filters = [],
  renderCard,
  query,
  onOpen,
  openKey = null,
  onShownKeysChange,
  deleteKind,
  onDeleted,
  bulkActions,
  noun = "runs",
  minCardWidth = 200,
  emptyTitle = "No runs yet.",
  emptyDescription = "The runs you start appear here, and stay until you delete them.",
  header,
  skeletonRatio = 1,
}: RunGalleryProps<T>) {
  const paramKey = filters.map((filter) => filter.param).join(",");
  // The schema changes only when the list of filters does.
  const schema = useMemo(() => schemaOf(paramKey === "" ? [] : paramKey.split(",")), [paramKey]);
  const [url, setUrl] = useUrlState(schema);
  const [deleting, setDeleting] = useState<number | null>(null);

  const search = (url.q ?? "").trim().toLowerCase();
  const shown = useMemo(() => {
    const kept = items.filter((item) => {
      if (search !== "" && !searchText(item).toLowerCase().includes(search)) {
        return false;
      }
      return filters.every((filter) => {
        const value = url[filter.param];
        return value === "" || filter.test(item, value);
      });
    });
    return url.sort === "oldest" ? [...kept].reverse() : kept;
  }, [items, search, searchText, filters, url]);

  const shownKeys = useMemo(() => shown.map(keyOf), [shown, keyOf]);
  const allKeys = useMemo(() => items.map(keyOf), [items, keyOf]);
  const shownSignature = shownKeys.join(",");
  useEffect(() => {
    onShownKeysChange?.(shownSignature === "" ? [] : shownSignature.split(",").map(Number));
  }, [shownSignature, onShownKeysChange]);
  const selection = useSelection<number, T>({ orderedKeys: shownKeys, knownKeys: allKeys, items, keyOf });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: shownKeys, containerRef, selection, onOpen });

  const filtering = search !== "" || filters.some((filter) => url[filter.param] !== "");
  const selectedItems = selection.items;

  function clearFilters() {
    const patch: Record<string, string> = { q: "" };
    for (const filter of filters) {
      patch[filter.param] = "";
    }
    setUrl(patch);
  }

  const loaded = items.length;

  return (
    <Stack gap="sm" ref={containerRef}>
      <div className={classes.toolbar}>
        <TextInput
          size="xs"
          w={220}
          placeholder={`Search ${noun}…`}
          aria-label={`Search ${noun}`}
          leftSection={<Icons.search size={ICON_SIZE.inline} />}
          value={url.q}
          onChange={(event) => setUrl({ q: event.currentTarget.value })}
          rightSection={
            url.q !== "" ? (
              <CloseButton size="xs" aria-label="Clear the search" onClick={() => setUrl({ q: "" })} />
            ) : undefined
          }
        />
        {filters.map((filter) => (
          <FilterMenu
            key={filter.param}
            name={filter.name}
            options={filter.options}
            value={url[filter.param] || null}
            onChange={(value) => setUrl({ [filter.param]: value ?? "" })}
          />
        ))}
        <Select
          size="xs"
          w={130}
          aria-label="Sort"
          leftSection={<Icons.sort size={ICON_SIZE.inline} />}
          data={[
            { value: "newest", label: "Newest first" },
            { value: "oldest", label: "Oldest first" },
          ]}
          value={url.sort}
          onChange={(value) => setUrl({ sort: value ?? "newest" })}
          allowDeselect={false}
        />
        <Group gap="xs" ml="auto" wrap="nowrap">
          {shown.length > 0 && <SelectAllHeader selection={selection} noun={noun} />}
        </Group>
      </div>

      {filtering && loaded > 0 && (
        <Text size="xs" c="dimmed">
          {shown.length} of the {loaded} {noun} loaded
          {query.hasNextPage ? ". Load more to search older ones." : "."}
        </Text>
      )}

      {header}

      {query.isLoading && <SkeletonCards count={6} cols={3} mediaRatio={skeletonRatio} />}
      {query.isError && (
        <ErrorState
          title={`Could not load the ${noun}`}
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      )}
      {!query.isLoading && !query.isError && loaded === 0 && (
        <EmptyState size="sm" framed title={emptyTitle} description={emptyDescription} />
      )}
      {loaded > 0 && shown.length === 0 && (
        <EmptyState
          size="sm"
          title={`No ${noun} match.`}
          description={query.hasNextPage ? "Older ones are not loaded yet." : undefined}
          action={
            <Button size="xs" variant="default" onClick={clearFilters}>
              Clear the filters
            </Button>
          }
        />
      )}

      {shown.length > 0 && (
        <div className={classes.grid} style={{ "--card-min": `${minCardWidth}px` } as CSSProperties}>
          {shown.map((item) => {
            const key = keyOf(item);
            return (
              <div key={key} style={{ display: "contents" }}>
                {renderCard(item, {
                  selection,
                  focused: keyboard.focusedKey === key,
                  open: openKey === key,
                  askDelete: () => setDeleting(key),
                })}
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

      <LabSampleBulkActions
        kind={deleteKind}
        selection={selection}
        actions={bulkActions ? bulkActions(selection, selectedItems) : []}
      />
      {deleting !== null && (
        <DeleteLabSampleModal
          kind={deleteKind}
          sampleId={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            selection.remove([deleting]);
            onDeleted?.(deleting);
          }}
        />
      )}
    </Stack>
  );
}
