import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionIcon, Button, Group, Kbd, Loader, Switch, Text, Tooltip } from "@mantine/core";
import { useLocalStorage, useMediaQuery } from "@mantine/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import { describeError } from "../../api/errors";
import { matchesQuery, queryWords as toQueryWords, searchText } from "../../components/common/spokenMatch";
import { confirmAction } from "../confirmAction";
import { hasCost } from "../cost";
import { ErrorState } from "../ErrorState";
import { EmptyState } from "../EmptyState";
import { ICON_SIZE, Icons } from "../icons";
import { useShortcut } from "../keyboard";
import { notify } from "../notify";
import { BulkActionBar, useSelection } from "../selection";
import { SkeletonMedia } from "../Skeletons";
import { useUrlState } from "../useUrlState";
import { DecisionBar } from "./DecisionBar";
import { EndSummary } from "./EndSummary";
import { prefetchMedia } from "./prefetch";
import classes from "./review.module.css";
import { ReviewProgress } from "./ReviewProgress";
import { ReviewQueue, type ReviewQueueRow } from "./ReviewQueue";
import { useReviewBulk } from "./useReviewBulk";
import { REVIEW_URL, countStates, inFilter, isOpen, nextOpenKey, stepKey, type ReviewFilter } from "./reviewModel";
import type { ReviewAdapter, ReviewDecision, ReviewItemContext, ReviewItemState, ReviewPlayer, ReviewRunContext } from "./types";

/** The scope of the review keys in the `?` dialog. */
export const REVIEW_SCOPE = "review";

/** The details are a column of their own from here up; below, they follow the decision bar. */
const DETAILS_DOCKED = "(min-width: 1600px)";

/** Enter and Space keep their own meaning on these (a focused button, a checkbox). */
const NO_BULK: never[] = [];

const NATIVE_KEYS =
  "button, a[href], [role='button'], [role='checkbox'], [role='switch'], [role='slider'], summary, input, select, textarea";

type Settings = Record<string, string | boolean>;

type UndoEntry = { key: string; label: string; run: () => Promise<unknown>; order: number };
/** A decision with an inverse that is still being saved: U asks for its undo, which runs once it is. */
type InFlight = { order: number; undoWanted: boolean };

export type ReviewWorkspaceProps<Item> = {
  adapter: ReviewAdapter<Item>;
  projectId: number;
  /** Where Exit and Esc go: the step the review belongs to. */
  exitTo: string;
};

/**
 * The review screen (UI/UX revamp §4.14, D-9): a queue grouped by scene, the focused item with
 * its decisions, and its details, driven by the keys. A decision applies at once, is pending on
 * its item (never a panel-wide flag), offers Undo where an inverse exists, and moves on to the
 * next item that waits when auto-advance is on. The next item's media loads ahead. When nothing
 * waits, the end summary says what this visit did. The kind plugs in through its adapter.
 */
export function ReviewWorkspace<Item>({ adapter, projectId, exitTo }: ReviewWorkspaceProps<Item>) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const runContext = useMemo<ReviewRunContext>(() => ({ projectId, queryClient }), [projectId, queryClient]);
  const { items, isLoading, error, refetch, empty } = adapter.useItems(projectId);
  const finish = adapter.useFinish ? adapter.useFinish(projectId) : null;
  const [url, setUrl] = useUrlState(REVIEW_URL);
  const detailsDocked = useMediaQuery(DETAILS_DOCKED, true, {
    getInitialValueInEffect: false,
  });

  // Remembered per kind: auto-advance, the details, and the kind's own switches (overlays…).
  const [settings, setSettings] = useLocalStorage<Settings>({
    key: `visionaistd.review.${adapter.kind}`,
    defaultValue: {},
    getInitialValueInEffect: false,
  });
  const setting = useCallback(
    <T extends string | boolean>(name: string, fallback: T): [T, (value: T) => void] => {
      const stored = settings[name];
      const value = (typeof stored === typeof fallback ? stored : fallback) as T;
      return [value, (next: T) => setSettings((now) => ({ ...now, [name]: next }))];
    },
    [settings, setSettings],
  );
  const [autoAdvance, setAutoAdvance] = setting<boolean>("autoAdvance", true);
  const [showDetails, setShowDetails] = setting<boolean>("details", true);

  // Per item: the decision running on it, its last error, and the state it shows meanwhile.
  const [pending, setPending] = useState<ReadonlyMap<string, string>>(new Map());
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const [overrides, setOverrides] = useState<ReadonlyMap<string, ReviewItemState>>(new Map());
  // Items decided during this visit stay in the queue (with their new state) until the filter or
  // the search changes, so the list never jumps under the owner's hand.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [tally, setTally] = useState<ReadonlyMap<string, number>>(new Map());
  const [failedCount, setFailedCount] = useState(0);
  const undoStack = useRef<UndoEntry[]>([]);
  const inFlight = useRef<InFlight[]>([]);
  const order = useRef(0);
  const [compare, setCompare] = useState(false);
  const player = useRef<ReviewPlayer | null>(null);
  const setPlayer = useCallback((value: ReviewPlayer | null) => {
    player.current = value;
  }, []);
  const seekFrame = useCallback((frame: number) => player.current?.seekFrame?.(frame), []);
  const [dialog, setDialog] = useState<{
    decision: ReviewDecision<Item>;
    item: Item;
    arg?: number;
  } | null>(null);
  const [ended, setEnded] = useState(false);
  // A local decision (focus take n) changes only what the focus shows: the bar is drawn again.
  const [, setLocalTick] = useState(0);

  const keyOf = adapter.key;
  const byKey = useMemo(() => new Map(items.map((item) => [keyOf(item), item])), [items, keyOf]);
  const stateOf = useCallback(
    (item: Item): ReviewItemState => overrides.get(keyOf(item)) ?? adapter.state(item),
    [overrides, keyOf, adapter],
  );
  const words = useMemo(() => toQueryWords(url.q), [url.q]);
  const counts = useMemo(() => countStates(items.map(stateOf)), [items, stateOf]);
  const shown = useMemo(
    () =>
      items.filter((item) => {
        const key = keyOf(item);
        const passes = inFilter(stateOf(item), url.filter) || kept.has(key);
        return (
          passes &&
          matchesQuery(
            words,
            searchText(adapter.words(item), adapter.label(item), adapter.searchText?.(item), adapter.group(item).label),
          )
        );
      }),
    [items, keyOf, stateOf, url.filter, kept, words, adapter],
  );
  const orderedKeys = useMemo(() => shown.map(keyOf), [shown, keyOf]);

  const selection = useSelection<string, Item>({
    orderedKeys,
    knownKeys: isLoading ? undefined : items.map(keyOf),
    items: shown,
    keyOf,
  });

  // --- Focus -----------------------------------------------------------------------------------
  const focusedItem = url.item !== "" ? byKey.get(url.item) : undefined;
  const focusedKey = focusedItem !== undefined ? url.item : null;
  const focus = useCallback(
    (key: string | null) => {
      setEnded(key === null);
      setCompare(false);
      setUrl({ item: key ?? "" });
    },
    [setUrl],
  );

  // With no item in the address, the first that waits (or the first shown) has the focus, unless
  // the queue has ended.
  useEffect(() => {
    if (isLoading || focusedKey !== null || ended) return;
    if (url.item !== "" && byKey.size === 0) return;
    const first = orderedKeys.find((key) => {
      const item = byKey.get(key);
      return item !== undefined && isOpen(stateOf(item));
    });
    const target = first ?? orderedKeys[0] ?? null;
    if (target !== null && target !== url.item) setUrl({ item: target });
  }, [isLoading, focusedKey, ended, orderedKeys, byKey, stateOf, setUrl, url.item]);

  const setFilter = (filter: ReviewFilter) => {
    setKept(new Set());
    setEnded(false);
    setUrl({ filter });
  };
  const setQuery = (q: string) => {
    setKept(new Set());
    setEnded(false);
    setUrl({ q });
  };

  // The next item's media loads ahead.
  useEffect(() => {
    if (!adapter.prefetch || focusedKey === null) return;
    const nextKey = stepKey(orderedKeys, focusedKey, 1);
    const next = nextKey !== null && nextKey !== focusedKey ? byKey.get(nextKey) : undefined;
    if (next === undefined) return;
    const handle = window.setTimeout(() => prefetchMedia(adapter.prefetch?.(next) ?? []), 400);
    return () => window.clearTimeout(handle);
  }, [adapter, focusedKey, orderedKeys, byKey]);

  // --- Deciding --------------------------------------------------------------------------------
  const setIn = <V,>(
    setter: (update: (map: ReadonlyMap<string, V>) => ReadonlyMap<string, V>) => void,
    key: string,
    value: V | null,
  ) =>
    setter((map) => {
      const next = new Map(map);
      if (value === null) next.delete(key);
      else next.set(key, value);
      return next;
    });

  const moveOn = useCallback(
    (fromKey: string) => {
      if (!autoAdvance) return;
      const next = nextOpenKey(orderedKeys, fromKey, (key) => {
        if (key === fromKey || pending.has(key)) return false;
        const item = byKey.get(key);
        return item !== undefined && isOpen(stateOf(item));
      });
      focus(next);
    },
    [autoAdvance, orderedKeys, pending, byKey, stateOf, focus],
  );

  const runUndo = useCallback(
    async (entry: UndoEntry) => {
      undoStack.current = undoStack.current.filter((item) => item !== entry);
      setIn(setPending, entry.key, "Undoing");
      // Back to the item at once; the undo is saved while it shows.
      setEnded(false);
      setUrl({ item: entry.key });
      try {
        await entry.run();
        notify.success(`${entry.label}: undone`);
      } catch (cause) {
        setIn(setErrors, entry.key, describeError(cause));
        notify.error({
          title: "Could not undo",
          message: describeError(cause),
        });
      } finally {
        setIn(setPending, entry.key, null);
      }
    },
    [setUrl],
  );

  const execute = useCallback(
    async (
      decision: ReviewDecision<Item>,
      item: Item,
      request: (context: ReviewRunContext) => Promise<unknown>,
      arg?: number,
    ) => {
      const key = keyOf(item);
      const label = adapter.label(item);
      setIn(setPending, key, decision.verb.doing);
      setIn(setErrors, key, null);
      const decides = decision.decidesWhen ? decision.decidesWhen(item, arg) : decision.decides;
      if (decides) {
        setIn(setOverrides, key, "decided");
        setKept((now) => new Set(now).add(key));
      }
      if (decision.advances ?? decides) {
        moveOn(key);
      }
      order.current += 1;
      const flight: InFlight = { order: order.current, undoWanted: false };
      if (decision.inverse) inFlight.current = [...inFlight.current, flight];
      try {
        await request(runContext);
        setTally((now) => new Map(now).set(decision.verb.done, (now.get(decision.verb.done) ?? 0) + 1));
        const inverse = decision.inverse;
        if (inverse) {
          const entry: UndoEntry = {
            key,
            label,
            run: () => inverse(item, runContext, arg),
            order: flight.order,
          };
          undoStack.current = [...undoStack.current.slice(-19), entry];
          if (flight.undoWanted) {
            // U was pressed while it was being saved.
            await runUndo(entry);
          } else {
            notify.success(`${label}: ${decision.verb.done}`, {
              undo: () => void runUndo(entry),
            });
          }
        } else {
          notify.success(`${decision.verb.doing} ${label}`);
        }
      } catch (cause) {
        setIn(setErrors, key, describeError(cause));
        setFailedCount((now) => now + 1);
        notify.error({
          title: `Could not ${decision.verb.label.toLowerCase()}`,
          message: `${label}: ${describeError(cause)}`,
        });
      } finally {
        inFlight.current = inFlight.current.filter((one) => one !== flight);
        setIn(setPending, key, null);
        setIn(setOverrides, key, null);
      }
    },
    [keyOf, adapter, moveOn, runContext, runUndo],
  );

  const decide = useCallback(
    async (decisionId: string, item: Item, arg?: number) => {
      const decision = adapter.decisions.find((candidate) => candidate.id === decisionId);
      if (decision === undefined || decision.hidden?.(item)) return;
      // A button that was clicked lets go of the focus, so Enter and Space go to the review again.
      if (document.activeElement instanceof HTMLElement && document.activeElement.closest("[role='toolbar']")) {
        document.activeElement.blur();
      }
      const key = keyOf(item);
      const reason = decision.unavailable?.(item, arg) ?? null;
      if (decision.local) {
        // It only changes what is shown, so it works while a request runs on the item too.
        if (reason === null) {
          decision.local(item, arg);
          setLocalTick((tick) => tick + 1);
        }
        return;
      }
      if (pending.has(key)) return;
      if (reason !== null) {
        notify.info(reason, { title: "Not now", id: "review-not-now" });
        return;
      }
      if (decision.Dialog) {
        setDialog({ decision, item, arg });
        return;
      }
      if (!decision.run) return;
      const cost = decision.cost?.(item);
      if ((hasCost(cost) || decision.asks?.(item, arg)) && decision.confirm) {
        const words = decision.confirm(item);
        const ok = await confirmAction({ ...words, cost: hasCost(cost) ? cost : undefined });
        if (!ok) return;
      }
      const run = decision.run;
      void execute(decision, item, (context) => run(item, context, arg), arg);
    },
    [adapter, keyOf, pending, execute],
  );

  const undoLast = () => {
    const entry = undoStack.current.at(-1);
    const flight = inFlight.current.filter((one) => !one.undoWanted).at(-1);
    if (flight && (!entry || flight.order > entry.order)) {
      // The newest decision is still being saved: it is undone as soon as it is.
      flight.undoWanted = true;
      notify.info("It is undone as soon as it is saved.", { title: "Undoing", id: "review-undo-wait" });
    } else if (entry) {
      void runUndo(entry);
    } else {
      notify.info("Nothing to undo.", { id: "review-undo-none" });
    }
  };

  // --- Bulk ------------------------------------------------------------------------------------
  const selectedItems = useMemo(
    () => selection.keys.map((key) => byKey.get(key)).filter((item): item is Item => item !== undefined),
    [selection.keys, byKey],
  );
  const bulk = useReviewBulk({
    actions: adapter.bulk ?? NO_BULK,
    noun: adapter.noun,
    selected: selectedItems,
    keyOf,
    labelOf: adapter.label,
    runContext,
    onPending: (key, doing) => setIn(setPending, key, doing),
    onDone: (done) => setTally((now) => new Map(now).set(done, (now.get(done) ?? 0) + 1)),
  });

  // --- Keys ------------------------------------------------------------------------------------
  const scope = { scope: REVIEW_SCOPE };
  // A key an adapter's decision claims (X for "Reject the rest" in evidence) is the decision's.
  const claimed = new Set(adapter.decisions.flatMap((decision) => (decision.shortcut ? [decision.shortcut] : [])));
  const free = (key: string) => !claimed.has(key);
  const nativeKey = (event: KeyboardEvent) => event.target instanceof Element && event.target.closest(NATIVE_KEYS) !== null;
  const move = (step: 1 | -1) => {
    const target = stepKey(orderedKeys, focusedKey, step);
    if (target !== null) focus(target);
  };
  useShortcut(["j", "down"], () => move(1), {
    ...scope,
    description: "Next item",
  });
  useShortcut(["k", "up"], () => move(-1), {
    ...scope,
    description: "Previous item",
  });
  useShortcut(
    "space",
    (event) => {
      if (nativeKey(event)) return;
      player.current?.toggle();
    },
    { ...scope, description: "Play or pause" },
  );
  useShortcut("left", () => player.current?.step(-1), {
    ...scope,
    description: "One frame back",
  });
  useShortcut("right", () => player.current?.step(1), {
    ...scope,
    description: "One frame on",
  });
  useShortcut("shift+left", () => player.current?.jump(-1), {
    ...scope,
    description: "One beat (or second) back",
  });
  useShortcut("shift+right", () => player.current?.jump(1), {
    ...scope,
    description: "One beat (or second) on",
  });
  useShortcut(["u", "mod+z"], undoLast, {
    ...scope,
    description: "Undo the last decision",
  });
  useShortcut("d", () => setShowDetails(!showDetails), {
    ...scope,
    description: "Show or hide the details",
    enabled: free("d"),
  });
  useShortcut(
    "c",
    () => {
      if (focusedItem !== undefined && adapter.canCompare?.(focusedItem)) setCompare(!compare);
    },
    {
      ...scope,
      description: "Compare side by side",
      enabled: adapter.canCompare !== undefined && free("c"),
    },
  );
  useShortcut(
    "x",
    () => {
      if (focusedKey !== null) selection.toggle(focusedKey);
    },
    { ...scope, description: "Select the item", enabled: free("x") },
  );
  useShortcut(
    "shift+x",
    () => {
      if (focusedKey !== null) selection.selectRange(focusedKey);
    },
    {
      ...scope,
      description: "Select up to the item",
      enabled: free("shift+x"),
    },
  );
  useShortcut("mod+a", () => selection.selectAllShown(), {
    ...scope,
    description: "Select everything shown",
  });
  useShortcut(
    "esc",
    () => {
      // A selection is cleared first (this key would otherwise keep it from the bulk bar); then
      // Esc leaves the review.
      if (selection.active) selection.clear();
      else void navigate(exitTo);
    },
    { ...scope, description: "Clear the selection, then leave the review" },
  );
  const position = focusedKey !== null ? orderedKeys.indexOf(focusedKey) : -1;
  const main = adapter.decisions.find((decision) => decision.main);
  useShortcut(
    "enter",
    (event) => {
      if (nativeKey(event) || focusedItem === undefined || main === undefined) return;
      // On an item that is decided already, Enter goes on to the next one.
      if (stateOf(focusedItem) === "decided" && (main.unavailable?.(focusedItem) ?? null) !== null) {
        move(1);
        return;
      }
      void decide(main.id, focusedItem);
    },
    {
      ...scope,
      description: main ? `${main.label}, then the next item` : "The main decision",
      enabled: main !== undefined,
    },
  );
  const numbered = adapter.decisions.find((decision) => decision.numbered);
  useShortcut(
    ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    (event) => {
      if (focusedItem === undefined || numbered === undefined) return;
      const index = Number(event.key) - 1;
      if (index < (numbered.numbered?.count(focusedItem) ?? 0)) void decide(numbered.id, focusedItem, index);
    },
    {
      ...scope,
      description: numbered ? `${numbered.label} 1 to 9` : "Pick 1 to 9",
      enabled: numbered !== undefined,
    },
  );
  // The main decision has Enter; a key of its own besides ("s" in music) is registered too.
  const keyed = adapter.decisions.filter((decision) => decision.shortcut && !(decision.main && decision.shortcut === "enter"));
  return (
    <div className={classes.workspace}>
      {keyed.map((decision) => (
        <DecisionKey
          key={decision.id}
          shortcut={decision.shortcut as string}
          description={decision.label}
          onPress={() => focusedItem !== undefined && void decide(decision.id, focusedItem)}
        />
      ))}
      <header className={classes.header}>
        <h1 className={classes.title}>
          Review <span className={classes.titleDot}>·</span> {adapter.title}
        </h1>
        {!isLoading && counts.all > 0 && <ReviewProgress counts={counts} />}
        <Group gap="md" wrap="nowrap" className={classes.headerActions}>
          {adapter.headerExtra}
          {focusedItem !== undefined && position >= 0 && (
            <Group gap={2} wrap="nowrap" className={classes.position}>
              <Tooltip label="Previous · K" withArrow openDelay={250}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  onClick={() => move(-1)}
                  disabled={position === 0}
                  aria-label="Previous item"
                >
                  <Icons.previous size={ICON_SIZE.button} />
                </ActionIcon>
              </Tooltip>
              <Text size="sm" c="dimmed" className="tabular-nums">
                {position + 1} of {orderedKeys.length}
              </Text>
              <Tooltip label="Next · J" withArrow openDelay={250}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  onClick={() => move(1)}
                  disabled={position === orderedKeys.length - 1}
                  aria-label="Next item"
                >
                  <Icons.next size={ICON_SIZE.button} />
                </ActionIcon>
              </Tooltip>
            </Group>
          )}
          <Tooltip label="Auto-advance: after a decision, go on to the next item that waits" openDelay={300}>
            <Switch
              size="xs"
              aria-label="Auto-advance"
              label={<span className={classes.autoLabel}>Auto-advance</span>}
              checked={autoAdvance}
              onChange={(event) => setAutoAdvance(event.currentTarget.checked)}
            />
          </Tooltip>
          {adapter.Details && (
            <Button
              size="compact-sm"
              variant={showDetails ? "light" : "subtle"}
              color={showDetails ? undefined : "gray"}
              onClick={() => setShowDetails(!showDetails)}
              aria-pressed={showDetails}
              rightSection={<Kbd size="xs">D</Kbd>}
            >
              Details
            </Button>
          )}
          <Button
            size="compact-sm"
            variant="default"
            onClick={() => void navigate(exitTo)}
            leftSection={<Icons.close size={ICON_SIZE.inline} />}
            rightSection={<Kbd size="xs">Esc</Kbd>}
          >
            Exit
          </Button>
        </Group>
      </header>
      <div className={classes.body}>
        <ReviewQueue
          rows={shown.map((item): ReviewQueueRow => {
            const key = keyOf(item);
            const group = adapter.group(item);
            return {
              key,
              groupId: group.id,
              groupLabel: group.label,
              label: adapter.label(item),
              words: adapter.words(item),
              thumb: adapter.thumbnail(item),
              ratio: adapter.thumbnailRatio?.(item) ?? 16 / 9,
              state: stateOf(item),
              detail: adapter.rowDetail?.(item) ?? null,
              pending: pending.get(key) ?? null,
              error: errors.get(key) ?? null,
            };
          })}
          loading={isLoading}
          focusedKey={focusedKey}
          onFocus={(key) => focus(key)}
          selection={selection}
          query={url.q}
          onQuery={setQuery}
          queryWords={words}
          filter={url.filter}
          onFilter={setFilter}
          counts={counts}
          plural={adapter.noun[1]}
          searchLabel={adapter.searchLabel}
          thumbnails={!adapter.noThumbnails}
        />
        <main className={classes.focus} aria-label="The item">
          {error !== null && error !== undefined && !isLoading && items.length === 0 ? (
            <div className={classes.focusInner}>
              <ErrorState title={`Could not load the ${adapter.noun[1]}`} error={error} onRetry={refetch} />
            </div>
          ) : isLoading ? (
            <div className={classes.focusInner}>
              <SkeletonMedia />
            </div>
          ) : empty && items.length === 0 ? (
            <div className={classes.focusInner}>
              <EmptyState
                title={empty.title}
                description={empty.description}
                action={
                  <Button variant="default" onClick={() => void navigate(exitTo)}>
                    Back to the step
                  </Button>
                }
              />
            </div>
          ) : focusedItem === undefined ? (
            <div className={classes.focusInner}>
              <EndSummary
                title={adapter.title}
                noun={adapter.noun}
                counts={counts}
                tally={tally}
                failed={failedCount}
                finish={finish}
                runContext={runContext}
                filter={url.filter}
                onShowAll={() => setFilter("all")}
                onReviewAgain={() => {
                  const first = items.find((item) => isOpen(stateOf(item)));
                  setKept(new Set());
                  setEnded(false);
                  setUrl({
                    filter: "to_review",
                    q: "",
                    item: first !== undefined ? keyOf(first) : "",
                  });
                }}
                onExit={() => void navigate(exitTo)}
              />
            </div>
          ) : (
            <FocusedItem
              key={focusedKey}
              adapter={adapter}
              item={focusedItem}
              projectId={projectId}
              pending={focusedKey !== null ? (pending.get(focusedKey) ?? null) : null}
              error={focusedKey !== null ? (errors.get(focusedKey) ?? null) : null}
              onDismissError={() => focusedKey !== null && setIn(setErrors, focusedKey, null)}
              decide={(id, arg) => void decide(id, focusedItem, arg)}
              compare={compare}
              setCompare={setCompare}
              setPlayer={setPlayer}
              seekFrame={seekFrame}
              setting={setting}
              showDetails={showDetails && !detailsDocked}
            />
          )}
        </main>
        {adapter.Details && showDetails && detailsDocked && focusedItem !== undefined && (
          <aside className={classes.details} aria-label="Details">
            <DockedDetails
              adapter={adapter}
              item={focusedItem}
              parts={{
                projectId,
                pending: pending.get(focusedKey as string) ?? null,
                error: errors.get(focusedKey as string) ?? null,
                decide: (id, arg) => void decide(id, focusedItem, arg),
                compare,
                setCompare,
                setPlayer,
                seekFrame,
                setting,
              }}
            />
          </aside>
        )}
      </div>

      <BulkActionBar selection={selection} actions={bulk.actions} />

      {dialog !== null && dialog.decision.Dialog && (
        <dialog.decision.Dialog
          item={dialog.item}
          projectId={projectId}
          onClose={() => setDialog(null)}
          onRun={(request) => {
            const { decision, item, arg } = dialog;
            setDialog(null);
            void execute(decision, item, request, arg);
          }}
        />
      )}
      {bulk.dialog}
    </div>
  );
}

/** A decision's own key ("n", "shift+n", "e"), registered while the review is open. */
function DecisionKey({ shortcut, description, onPress }: { shortcut: string; description: string; onPress: () => void }) {
  useShortcut(shortcut, onPress, { scope: REVIEW_SCOPE, description });
  return null;
}

type ContextParts<Item> = Omit<ReviewItemContext<Item>, "available" | "itemType">;

function itemContext<Item>(adapter: ReviewAdapter<Item>, item: Item, parts: ContextParts<Item>): ReviewItemContext<Item> {
  return {
    ...parts,
    available: (decisionId, arg) => {
      const decision = adapter.decisions.find((candidate) => candidate.id === decisionId);
      return decision !== undefined && !decision.hidden?.(item) && (decision.unavailable?.(item, arg) ?? null) === null;
    },
  };
}

type FocusedItemProps<Item> = {
  adapter: ReviewAdapter<Item>;
  item: Item;
  projectId: number;
  pending: string | null;
  error: string | null;
  onDismissError: () => void;
  decide: (decisionId: string, arg?: number) => void;
  compare: boolean;
  setCompare: (compare: boolean) => void;
  setPlayer: (player: ReviewPlayer | null) => void;
  seekFrame: (frame: number) => void;
  setting: ReviewItemContext<Item>["setting"];
  /** The details follow the decision bar (a narrow window). */
  showDetails: boolean;
};

/** The focus column: the kind's view of the item, its pending state or error, and the decision bar. */
function FocusedItem<Item>({
  adapter,
  item,
  projectId,
  pending,
  error,
  onDismissError,
  decide,
  compare,
  setCompare,
  setPlayer,
  seekFrame,
  setting,
  showDetails,
}: FocusedItemProps<Item>) {
  const context = itemContext(adapter, item, {
    projectId,
    pending,
    error,
    decide,
    compare,
    setCompare,
    setPlayer,
    seekFrame,
    setting,
  });
  // The player belongs to the item shown: it goes when the item does.
  useEffect(() => () => setPlayer(null), [setPlayer]);
  const { Focus, Details } = adapter;
  return (
    <>
      <div className={classes.focusInner}>
        <Focus item={item} context={context} />
      </div>
      <div className={classes.decisionDock}>
        {(pending !== null || error !== null) && (
          <div className={classes.itemStatus} data-tone={error !== null ? "error" : undefined} role="status">
            {pending !== null ? (
              <>
                <Loader size={14} />
                <Text size="sm">{pending}…</Text>
              </>
            ) : (
              <>
                <Icons.failed size={ICON_SIZE.inline} />
                <Text size="sm" className={classes.itemStatusText}>
                  {error}
                </Text>
                <Button size="compact-xs" variant="subtle" color="gray" onClick={onDismissError}>
                  Dismiss
                </Button>
              </>
            )}
          </div>
        )}
        <DecisionBar item={item} decisions={adapter.decisions} onDecide={(id) => decide(id)} pending={pending !== null} />
      </div>
      {showDetails && Details && (
        <div className={classes.detailsStacked}>
          <Details item={item} context={context} />
        </div>
      )}
    </>
  );
}

/** The details docked beside the focus (wide screens): the adapter's `Details` with the item's context. */
function DockedDetails<Item>({ adapter, item, parts }: { adapter: ReviewAdapter<Item>; item: Item; parts: ContextParts<Item> }) {
  const Details = adapter.Details;
  if (!Details) return null;
  return <Details item={item} context={itemContext(adapter, item, parts)} />;
}
