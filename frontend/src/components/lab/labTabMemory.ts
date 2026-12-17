import type { LabTab } from "./labTabs";

/** Each Lab tab's last address parameters, for this browser tab: `visionaistd.lab.tabSearch`. */
const KEY = "visionaistd.lab.tabSearch";

function readAll(): Partial<Record<LabTab, string>> {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as Partial<Record<LabTab, string>>) : {};
  } catch {
    return {};
  }
}

/**
 * Remembers a tab's address parameters (`?run=12&status=failed`), so switching to another tab
 * and back reopens the same run, sub-tab and filters (§4.16). An empty search is remembered too:
 * a closed run stays closed.
 */
export function rememberTabSearch(tab: LabTab, search: string) {
  const all = readAll();
  if (all[tab] === search) {
    return;
  }
  all[tab] = search;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage switched off: switching tabs then starts each tab afresh.
  }
}

/** The address of a tab with its remembered parameters: `/lab/image?run=12`. */
export function labTabAddress(tab: LabTab): string {
  const search = readAll()[tab] ?? "";
  return `/lab/${tab}${search.startsWith("?") || search === "" ? search : `?${search}`}`;
}
