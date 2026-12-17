import { UnstyledButton } from "@mantine/core";

import { ShortcutHint } from "../../ui/ShortcutHint";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { openCommandPalette } from "./palette/paletteStore";
import classes from "./palette/palette.module.css";

/** The top bar's search (§4.4): it opens the command palette, like ⌘K. */
export function SearchButton() {
  return (
    <UnstyledButton className={classes.searchButton} onClick={openCommandPalette} aria-label="Search and commands">
      <Icons.search size={ICON_SIZE.button} aria-hidden />
      <span className={classes.searchButtonText}>Search…</span>
      <ShortcutHint shortcut="mod+k" />
    </UnstyledButton>
  );
}
