/**
 * The palette entries used last, newest first, kept in the browser (§4.5: "Recently used entries
 * come first"). Only ids are kept; an entry that no longer exists (a deleted project, a step the
 * project does not have) is simply not shown.
 */
const STORAGE_KEY = "visionaistd.paletteRecent";
const MAX_RECENT = 12;

export function readPaletteRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** Puts the entry first. */
export function rememberPaletteEntry(id: string): string[] {
  const next = [id, ...readPaletteRecent().filter((item) => item !== id)].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be full or switched off; the palette works without it.
  }
  return next;
}
