import { useCallback, useMemo } from "react";
import { useLocalStorage } from "@mantine/hooks";

import { useProjects } from "../../api/projects";

export type RecentProject = { id: number; name: string };

const STORAGE_KEY = "visionaistd.recentProjects";
/** How many projects the sidebar and the project crumb's menu list (§4.4). */
export const RECENT_LIMIT = 5;

function isRecentList(value: unknown): value is RecentProject[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item !== null &&
        typeof item === "object" &&
        Number.isSafeInteger((item as RecentProject).id) &&
        typeof (item as RecentProject).name === "string",
    )
  );
}

/**
 * The last projects opened, newest first, remembered in this browser. Every hook that uses it sees
 * the same list (Mantine's `useLocalStorage` keeps its users in step, in this tab and others).
 *
 * The list stores each name so it shows at once; once the projects list is loaded, a project that
 * was deleted is left out and a renamed one shows its new name.
 */
export function useRecentProjects() {
  const [stored, setStored] = useLocalStorage<RecentProject[]>({
    key: STORAGE_KEY,
    defaultValue: [],
    getInitialValueInEffect: false,
    deserialize: (raw) => {
      try {
        const parsed: unknown = raw === undefined ? [] : JSON.parse(raw);
        return isRecentList(parsed) ? parsed.slice(0, RECENT_LIMIT) : [];
      } catch {
        return [];
      }
    },
  });
  const projects = useProjects();

  const recent = useMemo(() => {
    if (!projects.data) {
      return stored;
    }
    const names = new Map(projects.data.map((project) => [project.id, project.name]));
    return stored
      .filter((item) => names.has(item.id))
      .map((item) => ({ id: item.id, name: names.get(item.id) ?? item.name }));
  }, [stored, projects.data]);

  /** Puts the project first. Called when a project's page has loaded it. */
  const remember = useCallback(
    (project: RecentProject) => {
      setStored((current) => {
        const list = Array.isArray(current) ? current : [];
        if (list[0]?.id === project.id && list[0]?.name === project.name) {
          return list;
        }
        return [
          { id: project.id, name: project.name },
          ...list.filter((item) => item.id !== project.id),
        ].slice(0, RECENT_LIMIT);
      });
    },
    [setStored],
  );

  /** Takes a project out, such as one the address names that does not exist. */
  const forget = useCallback(
    (projectId: number) => {
      setStored((current) => {
        const list = Array.isArray(current) ? current : [];
        return list.some((item) => item.id === projectId)
          ? list.filter((item) => item.id !== projectId)
          : list;
      });
    },
    [setStored],
  );

  return { recent, remember, forget };
}
