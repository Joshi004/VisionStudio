/**
 * Keyboard shortcuts written as text ("mod+k", "shift+?", "g p") and turned into key names for
 * `ShortcutHint` and for tooltips. `mod` is ⌘ on a Mac and Ctrl elsewhere. A space separates the
 * keys of a sequence ("g p": G, then P); "+" joins keys pressed together.
 */

const IS_MAC =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Key legends as printed on the keys: the Mac's modifier symbols, words elsewhere. */
const KEY_NAMES: Record<string, { mac: string; other: string }> = {
  mod: { mac: "⌘", other: "Ctrl" },
  cmd: { mac: "⌘", other: "Ctrl" },
  ctrl: { mac: "⌃", other: "Ctrl" },
  shift: { mac: "⇧", other: "Shift" },
  alt: { mac: "⌥", other: "Alt" },
  option: { mac: "⌥", other: "Alt" },
  enter: { mac: "Return", other: "Enter" },
  esc: { mac: "Esc", other: "Esc" },
  escape: { mac: "Esc", other: "Esc" },
  space: { mac: "Space", other: "Space" },
  tab: { mac: "Tab", other: "Tab" },
  backspace: { mac: "Delete", other: "Backspace" },
  left: { mac: "←", other: "←" },
  right: { mac: "→", other: "→" },
  up: { mac: "↑", other: "↑" },
  down: { mac: "↓", other: "↓" },
};

/** One key's legend: "mod" gives "⌘" on a Mac, "k" gives "K". */
export function keyName(key: string): string {
  const known = KEY_NAMES[key.toLowerCase()];
  if (known) {
    return IS_MAC ? known.mac : known.other;
  }
  return key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1);
}

/** The shortcut as steps of keys: "g p" gives [["G"], ["P"]], "mod+k" gives [["⌘", "K"]]. */
export function shortcutKeys(shortcut: string): string[][] {
  return shortcut
    .trim()
    .split(/\s+/)
    .map((step) => (step === "+" ? ["+"] : step.split("+").filter(Boolean).map(keyName)));
}

/** The shortcut as plain text for a tooltip: "⌘K", "Ctrl+K", "G then P". */
export function shortcutText(shortcut: string): string {
  return shortcutKeys(shortcut)
    .map((keys) => keys.join(IS_MAC ? "" : "+"))
    .join(" then ");
}
