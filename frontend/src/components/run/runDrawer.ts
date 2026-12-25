import { createContext, useContext } from "react";

import { urlParam, type UrlCodec } from "../../ui/useUrlState";

/** The ways a run is started (§4.7): the project bar's Run menu offers all three. */
export type RunKind = "everything" | "out_of_date" | "scenes";

/** What the drawer opens with: the scenes chosen and the step to make again from. */
export type RunPreset = {
  scenes?: readonly string[];
  remakeFrom?: string | null;
  /** For chosen scenes: only what is out of date in them. */
  onlyOutOfDate?: boolean;
};

export type RunDrawerApi = {
  open: (kind: RunKind, preset?: RunPreset) => void;
  close: () => void;
};

/** Any number of free strings, as a repeated parameter (`?startScene=a&startScene=b`). */
const STRINGS: UrlCodec<string[]> = {
  parse: (found) => found.filter((value) => value !== "").slice(0, 200),
  serialize: (value) => value,
  defaultValue: [],
};

/**
 * The drawer's address: `?start=out_of_date`, `?start=scenes&startScene=<id>&startFrom=<step>`.
 * A link (the command palette, Out of date) can open it, a reload keeps it, Back closes it.
 */
export const RUN_DRAWER_URL = {
  start: urlParam.oneOf(["", "everything", "out_of_date", "scenes"], ""),
  startScene: STRINGS,
  startFrom: urlParam.string(),
  startStale: urlParam.flag(),
};

/** The address that opens the start drawer on a project page: `?start=out_of_date`. */
export function startRunSearch(kind: RunKind): string {
  return `?start=${kind}`;
}

export const RunDrawerContext = createContext<RunDrawerApi | null>(null);

/**
 * The one way to start a run (UX-016): opens the start drawer from anywhere in a project's page.
 * Inside a `RunDrawerProvider` (the project's workspace and the review screen have one).
 */
export function useRunDrawer(): RunDrawerApi {
  const api = useContext(RunDrawerContext);
  if (api === null) {
    throw new Error("useRunDrawer needs a RunDrawerProvider above it.");
  }
  return api;
}

/** The drawer's opener when there is one (a panel shown outside a project page has none). */
export function useOptionalRunDrawer(): RunDrawerApi | null {
  return useContext(RunDrawerContext);
}
