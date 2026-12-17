import { useCallback, useEffect } from "react";
import { useLocalStorage, useSessionStorage } from "@mantine/hooks";

import type { StatusKey } from "../../ui/status";
import type { RailFilter, RailGroup } from "./railModel";

/** The rail folded to icons, for every project (§4.7). */
const COLLAPSED_KEY = "visionaistd.railCollapsed";

/**
 * A group the owner opened or closed by hand, with the worst status it had then. When that
 * status changes (a problem appears, a run starts) the choice no longer holds and the group
 * opens or closes by itself again, so the steps that matter still show.
 */
type GroupChoice = { open: boolean; worst: StatusKey | null };
type GroupChoices = Record<string, GroupChoice>;

const NO_CHOICES: GroupChoices = {};

/** The Publish group has no status; its choice is stored under this name. */
export const PUBLISH_GROUP = "publish";

export function useRailCollapsed() {
  return useLocalStorage<boolean>({ key: COLLAPSED_KEY, defaultValue: false, getInitialValueInEffect: false });
}

/**
 * The rail's state for one project: which groups are open (remembered per project in the
 * browser), the filter chip and the search (for this tab only).
 */
export function useRailState(
  projectId: number,
  groups: RailGroup[],
  selected: { key: string | null; group: string | null },
) {
  const selectedGroup = selected.group;
  const [choices, setChoices] = useLocalStorage<GroupChoices>({
    key: `visionaistd.railGroups.${projectId}`,
    defaultValue: NO_CHOICES,
    getInitialValueInEffect: false,
  });
  const [filter, setFilter] = useSessionStorage<RailFilter>({
    key: `visionaistd.railFilter.${projectId}`,
    defaultValue: "all",
    getInitialValueInEffect: false,
  });
  const [search, setSearch] = useSessionStorage<string>({
    key: `visionaistd.railSearch.${projectId}`,
    defaultValue: "",
    getInitialValueInEffect: false,
  });

  const worstOf = useCallback(
    (key: string) => groups.find((group) => group.key === key)?.worst ?? null,
    [groups],
  );

  const isOpen = useCallback(
    (key: string): boolean => {
      const choice = choices[key];
      if (choice !== undefined && choice.worst === worstOf(key)) {
        return choice.open;
      }
      if (key === selectedGroup) {
        return true;
      }
      if (key === PUBLISH_GROUP) {
        return true;
      }
      return groups.find((group) => group.key === key)?.wantsOpen ?? false;
    },
    [choices, groups, selectedGroup, worstOf],
  );

  const toggle = useCallback(
    (key: string) => {
      const open = !isOpen(key);
      setChoices((current) => ({ ...current, [key]: { open, worst: worstOf(key) } }));
    },
    [isOpen, setChoices, worstOf],
  );

  // Opening a step (a link, the crumb's menu, `[` and `]`) shows it, even in a group closed by hand.
  useEffect(() => {
    if (selectedGroup !== null && choices[selectedGroup]?.open === false) {
      setChoices((current) => {
        const next = { ...current };
        delete next[selectedGroup];
        return next;
      });
    }
    // Only when another step is opened, not when the owner closes the open step's group.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.key]);

  return { isOpen, toggle, filter, setFilter, search, setSearch };
}
