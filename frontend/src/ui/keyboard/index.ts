// The keyboard kit (UI/UX revamp §4.5, UX-010): shortcuts with a registry, and the page's search.
export { useRegisteredShortcuts, useShortcut } from "./useShortcut";
export type { UseShortcutOptions } from "./useShortcut";
export { registerShortcut } from "./registry";
export type { RegisteredShortcut, ShortcutOptions } from "./registry";
export { PAGE_SEARCH_PROPS, focusPageSearch } from "./pageSearch";
