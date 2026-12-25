import { useSyncExternalStore } from "react";

/** How often relative times move on. Under a minute they count in seconds, so 5 s is enough. */
const TICK_MS = 5_000;

let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (timer === null) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((notify) => notify());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function snapshot(): number {
  // Before the first subscriber (the first render), a time left from long ago must not be shown.
  // It moves only by whole ticks, so two calls in one render agree.
  if (timer === null && Date.now() - now >= TICK_MS) {
    now = Date.now();
  }
  return now;
}

/**
 * The time now, in milliseconds, moving on every 5 s. One timer serves every component that
 * uses it (each `TimeAgo` on a page), and it stops when none does.
 */
export function useNow(): number {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
