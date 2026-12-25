import type { ReactNode } from "react";

import type { AppIcon } from "../../../ui/icons";

/** The groups of the palette, in the order they are listed when searching. */
export const PALETTE_GROUPS = ["actions", "project", "scenes", "projects", "pages", "lab", "settings"] as const;

export type PaletteGroup = (typeof PALETTE_GROUPS)[number];

const GROUP_TITLES: Record<PaletteGroup | "recent", string> = {
  recent: "Recent",
  actions: "Actions",
  project: "This project",
  scenes: "Scenes",
  projects: "Projects",
  pages: "Pages",
  lab: "Lab",
  settings: "Settings",
};

/** One thing the palette can open or do. */
export type PaletteEntry = {
  /** Stable, remembered in the browser for "Recent": "project:12", "step:12:graphics". */
  id: string;
  group: PaletteGroup;
  label: string;
  description?: string;
  /** Other words it is found by: the step's key, the group's name. */
  keywords?: readonly string[];
  icon: AppIcon;
  /** A status icon or a shortcut, on the right. */
  right?: ReactNode;
  run: () => void;
};

export type PaletteSection = { key: string; title: string; entries: PaletteEntry[] };

/** How many recent entries are shown, with and without a search. */
const RECENT_SHOWN = 5;
/** How many entries of one group a search shows; typing more finds the others. */
const GROUP_SHOWN = 8;
/** The groups shown before anything is typed. */
const BROWSE_GROUPS: readonly PaletteGroup[] = ["actions", "pages"];

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** How well the entry matches every word typed, or null when one word is missing. */
function score(entry: PaletteEntry, query: string, words: string[]): number | null {
  const label = normalize(entry.label);
  const haystack = normalize(
    [entry.label, entry.description ?? "", GROUP_TITLES[entry.group], ...(entry.keywords ?? [])].join(" "),
  );
  if (!words.every((word) => haystack.includes(word))) {
    return null;
  }
  let points = 0;
  if (label === query) {
    points += 100;
  } else if (label.startsWith(query)) {
    points += 60;
  } else if (label.includes(query)) {
    points += 30;
  }
  const labelWords = label.split(/[^\p{L}\p{N}]+/u);
  for (const word of words) {
    if (labelWords.some((labelWord) => labelWord.startsWith(word))) {
      points += 10;
    }
  }
  return points;
}

/**
 * The sections the palette shows for a search: the recent entries that match first, then the
 * groups, the one with the best match first (ties in `PALETTE_GROUPS` order), best matches first
 * inside each. With nothing typed: the recent entries, the actions and the pages.
 */
export function paletteSections(
  entries: readonly PaletteEntry[],
  rawQuery: string,
  recentIds: readonly string[],
): PaletteSection[] {
  const query = normalize(rawQuery.trim());
  const words = query.split(/\s+/).filter(Boolean);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  const matched = new Map<string, number>();
  for (const entry of entries) {
    const points = words.length === 0 ? 0 : score(entry, query, words);
    if (points !== null) {
      matched.set(entry.id, points);
    }
  }

  const recent = recentIds
    .map((id) => byId.get(id))
    .filter((entry): entry is PaletteEntry => entry !== undefined && matched.has(entry.id))
    .slice(0, RECENT_SHOWN);
  const shownRecent = new Set(recent.map((entry) => entry.id));
  const sections: PaletteSection[] = [];
  if (recent.length > 0) {
    sections.push({ key: "recent", title: GROUP_TITLES.recent, entries: recent });
  }

  const groups = words.length === 0 ? BROWSE_GROUPS : PALETTE_GROUPS;
  const found: (PaletteSection & { best: number; order: number })[] = [];
  groups.forEach((group, order) => {
    const ranked = entries
      .filter((entry) => entry.group === group && matched.has(entry.id) && !shownRecent.has(entry.id))
      .map((entry, index) => ({ entry, index, points: matched.get(entry.id) ?? 0 }))
      .sort((a, b) => b.points - a.points || a.index - b.index);
    const shown = words.length === 0 ? ranked : ranked.slice(0, GROUP_SHOWN);
    if (shown.length > 0) {
      const best = shown[0].points;
      found.push({ key: group, title: GROUP_TITLES[group], entries: shown.map(({ entry }) => entry), best, order });
    }
  });
  // The group with the best match comes first, so Enter opens it; equal groups keep their order.
  found.sort((a, b) => b.best - a.best || a.order - b.order);
  return [...sections, ...found.map(({ key, title, entries: shown }) => ({ key, title, entries: shown }))];
}
