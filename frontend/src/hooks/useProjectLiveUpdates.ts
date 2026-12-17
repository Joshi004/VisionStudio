import { useEffect, useRef } from "react";
import { useQueryClient, type Query } from "@tanstack/react-query";

import { useProjectActivity, type ProjectActivity } from "../api/pipelineBoard";
import { PROJECTS_KEY } from "../api/projects";

/**
 * Whether a query belongs to the project and is reloaded when the project changes: every query
 * under `["projects", id, …]` (the project itself included), apart from the activity query,
 * which is what tells that something changed.
 */
export function isLiveProjectQuery(query: Pick<Query, "queryKey">, projectId: number): boolean {
  const [root, id, part] = query.queryKey;
  return root === PROJECTS_KEY[0] && id === projectId && part !== "activity";
}

/**
 * Keeps what the project page shows up to date without anyone pressing Refresh. Mounted once by
 * the project's pages (the board and the review screen).
 *
 * It asks for the project's activity (a revision and the job counts, every few seconds while a
 * job is going on, every 30 seconds otherwise). When the revision is not the one it saw last, it
 * marks every project query stale. TanStack Query reloads only the queries that are mounted, so
 * only the open step, the board and the project are asked again; the others reload when they are
 * next shown. A request already on its way is not started over.
 *
 * The first revision seen is only remembered: the queries were loaded at about the same time.
 */
export function useProjectLiveUpdates(projectId: number): ProjectActivity | undefined {
  const queryClient = useQueryClient();
  const activity = useProjectActivity(projectId);
  const revision = activity.data?.revision;
  const seen = useRef<{ projectId: number; revision: string } | null>(null);

  useEffect(() => {
    if (revision === undefined) {
      return;
    }
    const last = seen.current;
    seen.current = { projectId, revision };
    if (last === null || last.projectId !== projectId || last.revision === revision) {
      return;
    }
    void queryClient.invalidateQueries(
      { predicate: (query) => isLiveProjectQuery(query, projectId) },
      { cancelRefetch: false },
    );
  }, [projectId, queryClient, revision]);

  return activity.data;
}
