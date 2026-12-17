import type { SettingItem } from "../../api/settings";
import { firstSentence, type SettingsGroup } from "./settingsLayout";

/** One thing the Settings search can find: a setting, or a part of a group that is not a setting. */
export type SettingsSearchEntry = {
  id: string;
  label: string;
  /** Where it is: "Music · Cues", "Limits · Advanced". */
  place: string;
  /** One line of description. */
  line: string;
  /** The navigation group it is in. */
  tab: string;
  /** The setting to scroll to, when it is one. */
  key: string | null;
  /** Lower-case text the words are looked for in. */
  text: string;
  /** Lower-case name, ranked first. */
  name: string;
};

function entry(
  base: Omit<SettingsSearchEntry, "text" | "name">,
  more: string[] = [],
): SettingsSearchEntry {
  return {
    ...base,
    name: base.label.toLowerCase(),
    text: [base.label, base.line, base.place, ...more].join(" \n ").toLowerCase(),
  };
}

/** Every setting of every group, plus the parts of a group that are not settings (`extras`). */
export function buildSearchEntries(
  groups: readonly SettingsGroup[],
  extras: readonly Omit<SettingsSearchEntry, "text" | "name">[],
): SettingsSearchEntry[] {
  const entries: SettingsSearchEntry[] = [];
  const add = (group: SettingsGroup, place: string, setting: SettingItem) =>
    entries.push(
      entry(
        {
          id: setting.key,
          label: setting.label,
          place: `${group.spec.id} · ${place}`,
          line: firstSentence(setting.help),
          tab: group.spec.id,
          key: setting.key,
        },
        // The whole description, the old group name and the .env name are searched too.
        [setting.help, setting.group, setting.key.replace(/_/g, " "), setting.env_var ?? ""],
      ),
    );
  for (const group of groups) {
    for (const section of group.sections) {
      for (const setting of section.settings) {
        add(group, section.title, setting);
      }
    }
    for (const setting of group.advanced) {
      add(group, "Advanced", setting);
    }
  }
  for (const extra of extras) {
    entries.push(entry(extra));
  }
  return entries;
}

/** The words of a search, lower case. */
export function searchWords(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * The entries in which every word appears (in the name, the description or the place), the ones
 * whose name holds the words first, then in page order.
 */
export function searchSettings(
  entries: readonly SettingsSearchEntry[],
  query: string,
): SettingsSearchEntry[] {
  const words = searchWords(query);
  if (words.length === 0) {
    return [];
  }
  const phrase = words.join(" ");
  const scored: { entry: SettingsSearchEntry; score: number; index: number }[] = [];
  entries.forEach((candidate, index) => {
    if (!words.every((word) => candidate.text.includes(word))) {
      return;
    }
    const score = candidate.name.includes(phrase)
      ? 0
      : words.every((word) => candidate.name.includes(word))
        ? 1
        : 2;
    scored.push({ entry: candidate, score, index });
  });
  scored.sort((a, b) => a.score - b.score || a.index - b.index);
  return scored.map((item) => item.entry);
}
