import { useEffect } from "react";

import { ApiError } from "../../api/errors";
import { useProject } from "../../api/projects";
import { useRecentProjects } from "./recentProjects";

/**
 * Puts the open project first in Recent once its page has loaded it (the same query the page
 * uses, so no extra request), and takes out a project the address names that does not exist.
 */
export function useTrackRecentProject(projectId: number | null) {
  const project = useProject(projectId ?? 0);
  const { remember, forget } = useRecentProjects();
  const id = projectId !== null ? project.data?.id : undefined;
  const name = projectId !== null ? project.data?.name : undefined;
  const missing = projectId !== null && project.error instanceof ApiError && project.error.status === 404;

  useEffect(() => {
    if (id !== undefined && name !== undefined) {
      remember({ id, name });
    }
  }, [id, name, remember]);

  useEffect(() => {
    if (missing && projectId !== null) {
      forget(projectId);
    }
  }, [missing, projectId, forget]);
}
