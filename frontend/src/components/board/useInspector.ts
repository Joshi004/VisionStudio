import { useCallback } from "react";

import { urlParam, useUrlState } from "../../ui/useUrlState";

/** The inspector's item (`<kind>:<id>`) and tab, in the address (§4.7). */
const INSPECTOR_URL = { item: urlParam.string(), tab: urlParam.string() };

/** The inspector's address for a job. */
export function jobItem(jobId: number): string {
  return `job:${jobId}`;
}

/**
 * The inspector's item and tab in the address (`?item=job:43414&tab=data`), and the ways to change
 * them. Opening and closing add a history entry, so Back closes or reopens it.
 */
export function useInspector() {
  const [url, setUrl] = useUrlState(INSPECTOR_URL);
  const open = useCallback(
    (item: string, tab?: string) => setUrl({ item, tab: tab ?? "" }, { history: "push" }),
    [setUrl],
  );
  const close = useCallback(() => setUrl({ item: "", tab: "" }, { history: "push" }), [setUrl]);
  const setTab = useCallback((tab: string) => setUrl({ tab }), [setUrl]);
  return { item: url.item === "" ? null : url.item, tab: url.tab, open, close, setTab };
}
