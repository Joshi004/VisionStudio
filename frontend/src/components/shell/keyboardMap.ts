/**
 * The keyboard map the help menu shows: the keys that work today, by where they work. Each entry
 * is one or more shortcuts in the `ui/shortcuts.ts` notation ("mod+a", "shift+left"), or a plain
 * gesture ("Shift + click"). UX-010 adds the global keys (⌘K, G then P, [ and ]) at the top.
 */
export type KeyboardEntry = {
  /** Alternatives that do the same: ["j", "down"]. */
  keys?: string[];
  /** A gesture that is not only keys. */
  gesture?: string;
  does: string;
};

export type KeyboardGroup = { title: string; where: string; entries: KeyboardEntry[] };

export const KEYBOARD_MAP: KeyboardGroup[] = [
  {
    title: "Lists",
    where: "Activity, Projects and the lists you can select in",
    entries: [
      { keys: ["j", "down"], does: "Next row" },
      { keys: ["k", "up"], does: "Previous row" },
      { keys: ["x"], does: "Select the row" },
      { keys: ["shift+x"], does: "Select up to the row" },
      { gesture: "Shift + click", does: "Select a range" },
      { keys: ["mod+a"], does: "Select everything shown" },
      { keys: ["enter"], does: "Open the row" },
      { keys: ["esc"], does: "Clear the selection" },
    ],
  },
  {
    title: "Video",
    where: "A video player that has the focus",
    entries: [
      { keys: ["space", "k"], does: "Play or pause" },
      { keys: ["left", "right"], does: "One frame back or on" },
      { keys: ["shift+left", "shift+right"], does: "One second back or on" },
      { keys: ["home", "end"], does: "Start or end (of the part used)" },
      { keys: ["m"], does: "Sound on or off" },
      { keys: ["f"], does: "Full screen" },
    ],
  },
  {
    title: "Sound",
    where: "A sound player that has the focus",
    entries: [
      { keys: ["space", "k"], does: "Play or pause" },
      { keys: ["left", "right"], does: "One second back or on" },
      { keys: ["shift+left", "shift+right"], does: "Five seconds back or on" },
    ],
  },
  {
    title: "Pictures",
    where: "A picture opened full screen",
    entries: [
      { keys: ["left", "right"], does: "Previous or next picture" },
      { keys: ["+", "-"], does: "Zoom in or out" },
      { keys: ["0"], does: "Fit to the screen" },
      { keys: ["esc"], does: "Close" },
    ],
  },
];
