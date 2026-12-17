import { useSyncExternalStore } from "react";
import type { QueryClient } from "@tanstack/react-query";

import type { LabMusicRun } from "../../../api/musicLab";
import type { Cost } from "../../../ui/cost";
import type { ReviewItemState, ReviewKind } from "../../../ui/review";
import type { CueSceneLines } from "../../music/musicPlanView";

/*
 * The listening review's model (UX-022, §4.14 "Music and sounds"): a music cue or hit, or a
 * sound effect, with its takes. The music and sound-effect adapters both map their state onto
 * this, so one focus, one details view, one step list and one set of decisions serve both.
 */

/** One take of a cue or a sound: a recording, its check and what was sent for it. */
export type ListenTake = {
  id: number;
  /** "Wording 2", "Rewritten prompt · round 2", "Take 3". */
  label: string;
  url: string | null;
  duration: number | null;
  /** Being recorded or checked now. */
  waiting: boolean;
  status: "generating" | "checking" | "passed" | "check_failed" | "failed";
  selected: boolean;
  selectedBy: "auto" | "owner" | null;
  locked: boolean;
  rejected: boolean;
  rejectNote: string | null;
  /** Made for the cue as it is now (music); always true for a sound effect. */
  current: boolean;
  /** Locked in an earlier plan and carried over (music). */
  inherited: boolean;
  checkPassed: boolean | null;
  problems: string[];
  seed: number;
  /** What was sent to the model, field by field. */
  fields: Record<string, unknown>;
  requestedS: number;
  run: LabMusicRun | null;
};

/** Where a cue sits in the story (music only). */
export type ListenPlace = {
  start: number;
  end: number;
  /** A point sound or a hit: one moment. */
  moment: boolean;
  total: number;
  lines: CueSceneLines[];
};

export type ListenItem = {
  /** Stable; the `?item=` value. */
  key: string;
  /** The id the requests take (the item id of a cue, the role of a sound effect). */
  id: string;
  kind: Extract<ReviewKind, "music" | "sounds">;
  /** "Cue 3 · Score", "Evidence sound". */
  label: string;
  /** What it should sound like: the plan's summary. */
  words: string;
  group: { id: string; label: string };
  takes: ListenTake[];
  selectedTakeId: number | null;
  locked: boolean;
  /** A take is being made or checked, or a prompt rewritten. */
  active: boolean;
  outOfDate: boolean;
  reasons: string[];
  lastError: string | null;
  blockedReason: string | null;
  /** What "Generate" would do now, or null when nothing can be made. */
  action: "generate" | "regenerate" | "retry" | null;
  /** Making it again replaces a take the owner chose: the request needs that consent. */
  needsConfirmation: boolean;
  /** The prompt job (a rewrite after a reject, or the sound's prompt). */
  job: { status: "queued" | "running" | "succeeded" | "failed" | "cancelled"; error: string | null; phase: string | null } | null;
  /** "Score · ACE-Step 1.5 · 73 s asked for". */
  meta: string;
  place: ListenPlace | null;
  /** For "Hear it in the story" (music cues only). */
  previewCueId: string | null;
};

/** The requests of a kind, as plain functions (they refresh what they change). */
export type ListenApi = {
  select: (queryClient: QueryClient, projectId: number, takeId: number) => Promise<unknown>;
  lock: (queryClient: QueryClient, projectId: number, takeId: number, locked: boolean) => Promise<unknown>;
  reject: (queryClient: QueryClient, projectId: number, takeId: number, note: string) => Promise<unknown>;
  run: (queryClient: QueryClient, projectId: number, item: ListenItem) => Promise<unknown>;
  /** Reject starts a rewrite of the prompt (paid) and a new take on the remote server. */
  rejectCost: Cost;
  /** One item made again. */
  runCost: Cost;
};

export function hasSound(take: ListenTake): boolean {
  return take.url !== null;
}

/** The take in use, or null. */
export function selectedTake(item: ListenItem): ListenTake | null {
  return item.takes.find((take) => take.id === item.selectedTakeId) ?? null;
}

/** The take the focus shows first: the one in use, else the first with a recording. */
export function defaultTake(item: ListenItem): ListenTake | null {
  return selectedTake(item) ?? item.takes.find(hasSound) ?? item.takes[0] ?? null;
}

/** The newest take that could be used now, or null. */
export function newestUsable(item: ListenItem): ListenTake | null {
  return [...item.takes].reverse().find((take) => hasSound(take) && !take.rejected && take.current && !take.inherited) ?? null;
}

/**
 * Where an item stands (§4.14): decided once the owner picked its take or locked it; changed when
 * the owner's pick was made for something that has changed since; to review otherwise (the take
 * the checks picked waits to be heard).
 */
export function listenState(item: ListenItem): ReviewItemState {
  if (item.active) return "working";
  if (item.locked) return "decided";
  const chosen = selectedTake(item);
  const ownerPick = chosen !== null && chosen.selectedBy === "owner";
  if (item.outOfDate && ownerPick) return "changed";
  if (ownerPick && !item.outOfDate) return "decided";
  if (!item.takes.some(hasSound) && (item.lastError !== null || item.job?.status === "failed")) return "failed";
  return "to_review";
}

/** "Picked by you" / "Picked by the checks". */
export function pickedBy(take: ListenTake): string {
  return take.selectedBy === "owner" ? "Picked by you" : "Picked by the checks";
}

/** What the step's row says after the words: the take in use and how many there are. */
export function inUseText(item: ListenItem): string {
  const chosen = selectedTake(item);
  const count = item.takes.length;
  if (item.active) return "Being made";
  if (count === 0) return item.action === null ? "No take" : "Not made yet";
  const of = count > 1 ? ` of ${count}` : "";
  if (chosen === null) return `No take in use${of ? ` · ${count} takes` : ""}`;
  const by = item.locked ? " · locked" : chosen.selectedBy === "owner" ? " · your pick" : "";
  return `${chosen.label}${of}${by}`;
}

// --- The focused take --------------------------------------------------------------------------

/**
 * Which take of each item the focus shows (1–9), kept outside React so the decisions (S, L, R,
 * which act on it) can read it. One store per kind. `beforeChange` lets the focus note where the
 * transport was, so the next take plays on from the same second.
 */
export function makeTakeFocus() {
  const chosen = new Map<string, number>();
  const listeners = new Set<() => void>();
  let beforeChange: (() => void) | null = null;
  return {
    get: (key: string): number | null => chosen.get(key) ?? null,
    set(key: string, takeId: number) {
      if (chosen.get(key) === takeId) return;
      beforeChange?.();
      chosen.set(key, takeId);
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** The focus registers what to do just before the take changes. */
    onBeforeChange(callback: (() => void) | null) {
      beforeChange = callback;
    },
  };
}

export type TakeFocus = ReturnType<typeof makeTakeFocus>;

/** The take the focus shows for this item. */
export function focusedTake(store: TakeFocus, item: ListenItem): ListenTake | null {
  const id = store.get(item.key);
  return item.takes.find((take) => take.id === id) ?? defaultTake(item);
}

/** The focused take, kept up to date in a component. */
export function useFocusedTake(store: TakeFocus, item: ListenItem): ListenTake | null {
  const id = useSyncExternalStore(store.subscribe, () => store.get(item.key));
  return item.takes.find((take) => take.id === id) ?? defaultTake(item);
}

/** The focused takes of the music review and of the sound effects review. */
export const MUSIC_TAKE_FOCUS = makeTakeFocus();
export const SOUND_TAKE_FOCUS = makeTakeFocus();
