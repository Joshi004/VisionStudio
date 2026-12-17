import { useCallback } from "react";
import { useMatches } from "react-router";

import { urlParam, useUrlState } from "../../../ui/useUrlState";
import { contentWidth } from "../../shell/routeHandle";
import { markItem, parseMarkId, type MarkRef } from "./markModel";

/** The workspace inspector's address (`useInspector` in `board/` reads the same parameters). */
const INSPECTOR_URL = { item: urlParam.string(), tab: urlParam.string() };
const MARK_PREFIX = "mark:";

/** Whether this page is the project workspace, which has the inspector on its right (§4.7). */
export function useHasWorkspaceInspector(): boolean {
  return contentWidth(useMatches()) === "workspace";
}

/**
 * The mark open in the workspace inspector (`?item=mark:claim:c3`), and the ways to open one.
 * Opening the first mark adds a history entry (Back closes the inspector); moving from one mark
 * to the next replaces it, so Back does not walk through every mark looked at.
 */
export function useMarkInspector() {
  const [url, setUrl] = useUrlState(INSPECTOR_URL);
  const item = url.item;
  const markRef = item.startsWith(MARK_PREFIX) ? parseMarkId(item.slice(MARK_PREFIX.length)) : null;
  const open = useCallback(
    (ref: MarkRef) =>
      setUrl({ item: markItem(ref), tab: "" }, { history: item === "" ? "push" : "replace" }),
    [setUrl, item],
  );
  const close = useCallback(() => setUrl({ item: "", tab: "" }, { history: "push" }), [setUrl]);
  return { markRef, open, close };
}
