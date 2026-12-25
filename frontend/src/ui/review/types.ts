import type { QueryClient } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";

import type { Cost } from "../cost";
import type { AppIcon } from "../icons";
import type { BulkNoun, BulkVerb } from "../selection";

/*
 * The review screen's contract (UI/UX revamp §4.14, D-9). One screen, `ReviewWorkspace`, serves
 * every kind of review; each kind plugs in through one `ReviewAdapter`. The workspace owns the
 * queue, the focus, the keys, auto-advance, the pending state and errors per item, undo, the
 * selection and its bulk bar, and the end summary. The adapter owns what an item is, how it is
 * shown and what can be decided about it. Kinds: graphics (UX-017); evidence and footage
 * (UX-018); clips (UX-019); music and sounds (UX-022).
 */

export type ReviewKind = "graphics" | "evidence" | "footage" | "clips" | "music" | "sounds";

/**
 * Where an item stands, for the queue's chips, its icon and the progress line:
 * - `to_review`: waits for the owner;
 * - `changed`: was decided, and what it uses changed since (it counts as to review);
 * - `failed`: the item could not be made (it counts as to review: the owner decides what next);
 * - `working`: being made now: nothing to decide yet;
 * - `decided`: reviewed, accepted, rejected or used.
 */
export type ReviewItemState = "to_review" | "changed" | "decided" | "failed" | "working";

/** What the request functions of an adapter are given. */
export type ReviewRunContext = {
  projectId: number;
  queryClient: QueryClient;
};

/**
 * What a Focus or Details view of an item can do through the workspace: decide (with the same
 * pending state, undo and auto-advance as the keys), and drive the player the keys drive.
 */
export type ReviewItemContext<Item> = {
  projectId: number;
  /** Runs one of the adapter's decisions on this item (`arg`: the n of a numbered decision). */
  decide: (decisionId: string, arg?: number) => void;
  /** A decision on this item is running: its label ("Marking reviewed"), or null. */
  pending: string | null;
  /** The last error of a decision on this item, or null. */
  error: string | null;
  /** C: the focus shows the item's tries or takes side by side. */
  compare: boolean;
  setCompare: (compare: boolean) => void;
  /** The focus hands the player the keys drive (Space, ← →, Shift+← →); null when it has none. */
  setPlayer: (player: ReviewPlayer | null) => void;
  /** Shows this frame in the focus's player (a motion event in the details, a beat). */
  seekFrame: (frame: number) => void;
  /** A remembered setting of this kind (overlays, with sounds), shared by Focus and Details. */
  setting: <T extends string | boolean>(name: string, fallback: T) => [T, (value: T) => void];
  /** The item's decisions that are available on it now, for a view that offers one inline. */
  available: (decisionId: string, arg?: number) => boolean;
  /** Unused by the kit; lets a view name the item type it is given. */
  readonly itemType?: Item;
};

/** The player of the focused item, driven by the review keys. */
export type ReviewPlayer = {
  toggle: () => void;
  /** One frame back (-1) or on (1). */
  step: (direction: -1 | 1) => void;
  /** One beat back or on, or one second when there are no beats (Shift+← / Shift+→). */
  jump: (direction: -1 | 1) => void;
  seekFrame?: (frame: number) => void;
};

/**
 * One decision of a kind (§4.14: label, verb, key, icon, cost, run, inverse). A decision either
 * runs at once (`run`; after a confirmation when it costs), or opens a dialog (`Dialog`) that
 * gathers what it needs (a note) and then runs through `onRun`.
 */
export type ReviewDecision<Item> = {
  id: string;
  /** On the decision bar: "Mark reviewed", "Regenerate". */
  label: string;
  /** The bar's words for this item, when they differ ("Reviewed" once it is). */
  labelFor?: (item: Item) => string;
  /** "Mark reviewed" / "Marking reviewed" / "marked reviewed", for toasts, pending and the summary. */
  verb: BulkVerb;
  /**
   * The key, in `ui/shortcuts.ts` notation: "enter", "n", "shift+n", "e". A numbered decision
   * (`numbered`) takes 1 to 9 instead. A decision may claim C, D, X or Shift+X from the
   * workspace (compare, details, select): the workspace then leaves that key to it.
   */
  shortcut?: string;
  icon: AppIcon;
  /**
   * The kind's main decision: Enter, the filled button, then the next item. One per kind. Its
   * `shortcut`, when not "enter", is a key of its own as well (music: S and Enter, UX-022).
   */
  main?: boolean;
  /** 1 to 9: `run(item, n)` with n from 0. `numberedLabel` names what n is ("Use try 2"). */
  numbered?: { count: (item: Item) => number; label: (item: Item, index: number) => string };
  /** Paid or remote-server work for this item: confirmed with its cost before it runs. */
  cost?: (item: Item) => Cost | undefined;
  /** The confirmation's title and body for one item (paid decisions, and those that `asks`). */
  confirm?: (item: Item) => { title: string; body: string; confirmLabel: string };
  /**
   * Why it cannot be decided on this item now (shown in the tooltip, the button is disabled), or
   * null when it can. `hidden` leaves it off the bar for this item.
   */
  unavailable?: (item: Item, arg?: number) => string | null;
  hidden?: (item: Item) => boolean;
  /** In the bar's ⋯ menu instead of on it. */
  inMenu?: boolean;
  /** The request. The promise settles once the item's data has been loaded again. */
  run?: (item: Item, context: ReviewRunContext, arg?: number) => Promise<unknown>;
  /**
   * Changes only what the focus shows, not the item (music: 1–9 focus take n): it runs at once,
   * with no request, pending state, toast or undo, and the decision bar is drawn again (UX-022).
   */
  local?: (item: Item, arg?: number) => void;
  /**
   * A dialog that gathers what the decision needs. It calls `onRun` with the request to make
   * (the workspace then shows it as pending on the item) or `onClose` to give up.
   */
  Dialog?: ComponentType<ReviewDialogProps<Item>>;
  /**
   * The inverse, where one exists today (§4.14): it is offered as Undo (toast, U, ⌘Z). `before`
   * is the item as it was when the decision was made.
   */
  inverse?: (before: Item, context: ReviewRunContext, arg?: number) => Promise<unknown>;
  /** The item counts as decided as soon as this runs (auto-advance, the queue's icon). */
  decides?: boolean;
  /**
   * Like `decides`, worked out for this item when the decision is made (evidence: accepting the
   * last undecided piece of a claim decides the claim; accepting another one does not). When
   * given, it is used instead of `decides`.
   */
  decidesWhen?: (item: Item, arg?: number) => boolean;
  /**
   * Ask with `confirm` before it runs even though nothing costs (footage's "Accept anyway" for
   * file footage, deleting the owner's file).
   */
  asks?: (item: Item, arg?: number) => boolean;
  /**
   * Neither on the bar nor in its ⋯ menu: only the focus or the details run it, through
   * `context.decide` (a switch, a trimmer, a reorder button), with the same pending state and undo.
   */
  offBar?: boolean;
  /** Moves on to the next item when auto-advance is on. Default: `decides`. */
  advances?: boolean;
};

export type ReviewDialogProps<Item> = {
  item: Item;
  projectId: number;
  onClose: () => void;
  /** Starts the request; the dialog closes and the item shows it as pending. */
  onRun: (request: (context: ReviewRunContext) => Promise<unknown>) => void;
};

/**
 * A bulk action of a kind (§4.10): run on every selected item it applies to, through the
 * runner (three at a time, one toast, Undo where an inverse exists).
 */
export type ReviewBulkAction<Item> = {
  id: string;
  label: string;
  icon: AppIcon;
  verb: BulkVerb;
  /** Whether it applies to this item; the bar says how many it skips and why. */
  applies: (item: Item) => boolean;
  skipReason: string;
  /** The cost for one item (paid): the confirmation and the bar give the total. */
  cost?: (item: Item) => Cost | undefined;
  /** It needs a note first: the one note dialog asks for it, with the count and the cost. */
  note?: { title: string; description: string };
  run: (item: Item, context: ReviewRunContext, note?: string) => Promise<unknown>;
  inverse?: { verb: BulkVerb; run: (before: Item, context: ReviewRunContext) => Promise<unknown> };
  /** The confirmation (paid actions without a note): title, body and button. */
  confirm?: (count: number) => { title: string; body: string; confirmLabel: string };
  /**
   * How many run at once (default 3). One for a kind whose saves write a whole versioned record
   * (evidence: each save writes the whole claim's review), so they never overlap.
   */
  concurrency?: number;
};

/** The finishing action of a kind's step, shown in the end summary ("Review done"). */
export type ReviewFinish = {
  label: string;
  /** Why it cannot be pressed yet, or null. */
  unavailable: string | null;
  run: (context: ReviewRunContext) => Promise<unknown>;
};

/**
 * One kind of review (§4.14 "Adapters"). An adapter is a plain object made once per kind: its
 * hooks (`useItems`, `useFinish`) are called by the workspace on every render, its views are
 * components, and its requests are plain functions given the project and the query client.
 */
export type ReviewAdapter<Item> = {
  kind: ReviewKind;
  /** "Graphics": the review's title and the end summary. */
  title: string;
  /** What one item is called, for counts and toasts: ["graphic", "graphics"]. */
  noun: BulkNoun;
  /** The step the review belongs to: Esc and Exit go back to it. */
  stepKey: string;
  useItems: (projectId: number) => {
    items: Item[];
    isLoading: boolean;
    error: unknown;
    refetch: () => void;
    /** Why there is nothing to review (the step is off, nothing made yet), when that is so. */
    empty?: { title: string; description: string } | null;
  };
  /** Stable; used in `?item=`. */
  key: (item: Item) => string;
  /** The scene: the queue's groups, in the order the items come. */
  group: (item: Item) => { id: string; label: string };
  /** The spoken words: the search and the queue row. */
  words: (item: Item) => string;
  /** What else the search looks in (the scene title, a note). */
  searchText?: (item: Item) => string;
  /** A short name before the words in the row and in toasts: "Shot 4", "Over the words". */
  label: (item: Item) => string;
  /** A still for the queue row (a poster frame), or null. */
  thumbnail: (item: Item) => string | null;
  /** The items have no still (music, sound effects): the queue's rows leave the frame out. */
  noThumbnails?: boolean;
  /** The queue's search box. Default "Search the spoken words". */
  searchLabel?: string;
  /** The thumbnail's shape, for the row's frame. Default 16:9. */
  thumbnailRatio?: (item: Item) => number;
  state: (item: Item) => ReviewItemState;
  /** A word or two on the row after the words ("2 tries", "v3"). */
  rowDetail?: (item: Item) => string | null;
  decisions: ReviewDecision<Item>[];
  bulk?: ReviewBulkAction<Item>[];
  /** The URLs to load ahead for the next item (its poster and its video). */
  prefetch?: (item: Item) => string[];
  /** Whether C (compare) has anything to compare on this item. */
  canCompare?: (item: Item) => boolean;
  Focus: ComponentType<{ item: Item; context: ReviewItemContext<Item> }>;
  Details?: ComponentType<{ item: Item; context: ReviewItemContext<Item> }>;
  /** The step's finishing action (evidence and footage: **Review done**). */
  useFinish?: (projectId: number) => ReviewFinish | null;
  /** More for the header, at its right (a kind's own switch). */
  headerExtra?: ReactNode;
};
