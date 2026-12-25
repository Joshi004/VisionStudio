/**
 * Browser storage keys began with `visiostudio.` before the app was renamed to Vision AI STD.
 * `adoptLegacyKey` moves a value saved under the old key to the new one, once, so nothing the
 * browser remembered is lost. Without storage (private mode, a full quota) it does nothing.
 */
export function adoptLegacyKey(key: string): void {
  const legacyKey = key.replace(/^visionaistd\./, "visiostudio.");
  if (legacyKey === key) return;
  try {
    const value = localStorage.getItem(legacyKey);
    if (value === null) return;
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    localStorage.removeItem(legacyKey);
  } catch {
    // Storage is not available: the defaults are used, as for a first visit.
  }
}
