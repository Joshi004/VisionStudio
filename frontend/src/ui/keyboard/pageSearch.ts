/**
 * The page's own search box, which `/` focuses (§4.5). A page marks its search field with
 * `{...PAGE_SEARCH_PROPS}`; without a mark, a search input (`type="search"`) or a field whose
 * placeholder starts with "Search" counts. The first one on screen, outside dialogs, is used, so
 * a hidden tab's box is skipped.
 */
export const PAGE_SEARCH_PROPS = { "data-page-search": true } as const;

/** In order of preference: the marked field, then the likely ones. */
const SELECTORS = ["[data-page-search]", "input[type='search']", "input[placeholder^='Search' i]"];

function isOnScreen(element: HTMLElement): boolean {
  return (
    element.getClientRects().length > 0 && !element.closest("[aria-hidden='true'], [inert], [role='dialog']")
  );
}

/** Focuses the page's search box and selects its text. False when the page has none. */
export function focusPageSearch(): boolean {
  const candidates = SELECTORS.flatMap((selector) => [...document.querySelectorAll<HTMLElement>(selector)]);
  for (const found of candidates) {
    // The attribute may sit on a wrapper; the field is inside it.
    const field = found.matches("input, textarea") ? found : found.querySelector<HTMLElement>("input, textarea");
    if (field && isOnScreen(field)) {
      field.focus();
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        field.select();
      }
      return true;
    }
  }
  return false;
}
