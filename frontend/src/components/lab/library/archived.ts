import { urlParam, useUrlParam } from "../../../ui/useUrlState";
import type { FilterMenuOption } from "../../../ui/FilterMenu";

/** The archived filter of a library (`?archived=`): hidden (no value), shown too, or only them. */
export type ArchivedFilter = "include" | "only";

export const ARCHIVED_OPTIONS: FilterMenuOption<ArchivedFilter>[] = [
  { value: "include", label: "Show archived too" },
  { value: "only", label: "Only archived" },
];

const ARCHIVED_PARAM = urlParam.oneOf(["", "include", "only"] as const, "");

/** Whether an item passes the archived filter. */
export function matchesArchived(archived: boolean, filter: ArchivedFilter | ""): boolean {
  if (filter === "only") {
    return archived;
  }
  return filter === "include" || !archived;
}

/**
 * The library's archived filter, read from the address: `includeArchived` is what to ask the
 * server for (the grid itself hides or keeps them).
 */
export function useArchivedFilter() {
  const [value] = useUrlParam("archived", ARCHIVED_PARAM);
  return { filter: value, includeArchived: value !== "" };
}
