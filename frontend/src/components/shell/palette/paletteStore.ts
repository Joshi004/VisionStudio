import { createSpotlight } from "@mantine/spotlight";

/** The command palette's own Spotlight store, so no other Spotlight can open it by mistake. */
const [store, actions] = createSpotlight();

export const paletteStore = store;

/** Opens the command palette (⌘K, the top bar's search). */
export const openCommandPalette = actions.open;
export const closeCommandPalette = actions.close;

export function commandPaletteOpened(): boolean {
  return store.getState().opened;
}
