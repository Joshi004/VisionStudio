import { useCallback, useMemo } from "react";

import { JOB_COUNT_STATUSES, type JobCountStatus, type JobType, type JobsFilter } from "../../api/jobs";
import { urlParam, useUrlState, type UrlCodec } from "../../ui/useUrlState";
import { isJobType } from "./jobFormat";

/** Activity's status tabs (§4.17): one status, or every job. */
export type ActivityTab = JobCountStatus | "all";

export const ACTIVITY_TABS: readonly ActivityTab[] = [...JOB_COUNT_STATUSES, "all"];

/** The value meaning "the jobs of the labs", which belong to no project. */
const LAB_PROJECT = "lab";

/**
 * The tab, from `?status=`. An older address may repeat it (`?status=running&status=queued`):
 * the first value that is a tab wins, and a status without a tab (done, cancelled) shows All.
 */
const TAB_CODEC: UrlCodec<ActivityTab> = {
  parse: (values) => values.find(isTabStatus) ?? "all",
  serialize: (tab) => (tab === "all" ? [] : [tab]),
  defaultValue: "all",
};

function isTabStatus(value: string): value is JobCountStatus {
  return (JOB_COUNT_STATUSES as readonly string[]).includes(value);
}

/** One project's id, "lab", or null for any. A stray value never reaches the server as an id. */
const PROJECT_CODEC: UrlCodec<JobsFilter["project"]> = {
  parse: (values) => {
    const value = values[0];
    if (value === LAB_PROJECT) {
      return LAB_PROJECT;
    }
    return value !== undefined && /^[1-9][0-9]{0,15}$/.test(value) && Number.isSafeInteger(Number(value))
      ? Number(value)
      : null;
  },
  serialize: (project) => (project === null ? [] : [String(project)]),
  defaultValue: null,
};

/** The job types, each once, in the order the address has them; unknown ones are dropped. */
const TYPES_CODEC: UrlCodec<JobType[]> = {
  parse: (values) => [...new Set(values)].filter(isJobType),
  serialize: (types) => types,
  defaultValue: [],
};

const ACTIVITY_URL = {
  status: TAB_CODEC,
  project: PROJECT_CODEC,
  type: TYPES_CODEC,
  group: urlParam.oneOf(["none", "project"] as const, "none"),
  page: urlParam.page(),
};

export type ActivityFilters = {
  tab: ActivityTab;
  /** What the list asks the server for: the tab's status, the project and the types. */
  filter: JobsFilter;
  /** The project and type filters alone, for the tab counts. */
  scope: Omit<JobsFilter, "statuses">;
  /** The page of the list, from 1. */
  page: number;
  /** Rows grouped under their project. */
  groupByProject: boolean;
  /** True when the project or type filter is on (the tab is not a filter). */
  hasFilters: boolean;
  setTab: (tab: ActivityTab) => void;
  setProject: (project: JobsFilter["project"]) => void;
  setTypes: (types: JobType[]) => void;
  setGroupByProject: (on: boolean) => void;
  setPage: (page: number) => void;
  /** Turns the project and type filters off, and goes back to the first page. */
  clear: () => void;
};

/**
 * Activity's tab, filters, grouping and page, kept in the address
 * (`/activity?status=failed&project=3&type=generate_shot&group=project&page=2`), so a reload, the
 * back button or a link keeps them. Values that are not valid are ignored. Changing the tab or a
 * filter goes back to the first page. Changes replace the history entry, so Back leaves the page.
 */
export function useActivityFilters(): ActivityFilters {
  const [url, setUrl] = useUrlState(ACTIVITY_URL);
  const { status: tab, project, type: types, group, page } = url;

  const scope = useMemo(() => ({ project, types }), [project, types]);
  const filter = useMemo<JobsFilter>(
    () => ({ project, types, statuses: tab === "all" ? [] : [tab] }),
    [project, types, tab],
  );

  const setTab = useCallback((next: ActivityTab) => setUrl({ status: next, page: 1 }), [setUrl]);
  const setProject = useCallback(
    (next: JobsFilter["project"]) => setUrl({ project: next, page: 1 }),
    [setUrl],
  );
  const setTypes = useCallback((next: JobType[]) => setUrl({ type: next, page: 1 }), [setUrl]);
  const setGroupByProject = useCallback(
    (on: boolean) => setUrl({ group: on ? "project" : "none" }),
    [setUrl],
  );
  const setPage = useCallback((next: number) => setUrl({ page: Math.max(1, next) }), [setUrl]);
  const clear = useCallback(() => setUrl({ project: null, type: [], page: 1 }), [setUrl]);

  return {
    tab,
    filter,
    scope,
    page,
    groupByProject: group === "project",
    hasFilters: project !== null || types.length > 0,
    setTab,
    setProject,
    setTypes,
    setGroupByProject,
    setPage,
    clear,
  };
}
