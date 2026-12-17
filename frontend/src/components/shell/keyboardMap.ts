/**
 * The keyboard map the `?` dialog shows (§4.5): every key of the app, by where it works. Each
 * entry is one or more shortcuts in the `ui/shortcuts.ts` notation ("mod+a", "shift+left",
 * "g p" for G then P), or a plain gesture ("Shift + click").
 *
 * Shortcuts added with `useShortcut` are listed in the group of their `scope` as well, so a key
 * a component registers shows even if it is missing here; the dialog marks the groups that work
 * on the open page. Keep this map and the registered descriptions in step.
 */
export type KeyboardEntry = {
  /** Alternatives that do the same: ["j", "down"]. */
  keys?: string[];
  /** A gesture that is not only keys. */
  gesture?: string;
  does: string;
};

export type KeyboardGroup = {
  /** The `scope` that `useShortcut` uses for these keys. */
  scope: string;
  title: string;
  where: string;
  entries: KeyboardEntry[];
};

/** The scopes of the keys the app registers. */
export const KEY_SCOPES = {
  everywhere: "everywhere",
  project: "project",
  lists: "lists",
  markup: "markup",
  cut: "cut",
  video: "video",
  sound: "sound",
  pictures: "pictures",
  gallery: "gallery",
  review: "review",
} as const;

export const KEYBOARD_MAP: KeyboardGroup[] = [
  {
    scope: KEY_SCOPES.everywhere,
    title: "Everywhere",
    where: "Not while typing in a field",
    entries: [
      { keys: ["mod+k"], does: "Search and commands" },
      { keys: ["?"], does: "Keyboard shortcuts" },
      { keys: ["g p"], does: "Go to Projects" },
      { keys: ["g a"], does: "Go to Activity" },
      { keys: ["g l"], does: "Go to the Lab" },
      { keys: ["g s"], does: "Go to Settings" },
      { keys: ["/"], does: "Search on this page" },
      { keys: ["esc"], does: "Close the dialog, drawer or menu" },
    ],
  },
  {
    scope: KEY_SCOPES.project,
    title: "In a project",
    where: "A project's page",
    entries: [
      { keys: ["["], does: "Previous step" },
      { keys: ["]"], does: "Next step" },
      { keys: ["j", "down"], does: "Next row of the step rail" },
      { keys: ["k", "up"], does: "Previous row of the step rail" },
      { keys: ["enter"], does: "Open the row of the step rail" },
    ],
  },
  {
    scope: KEY_SCOPES.lists,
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
    scope: KEY_SCOPES.review,
    title: "Review",
    where: "The review screen (Open review)",
    entries: [
      { keys: ["j", "down"], does: "Next item" },
      { keys: ["k", "up"], does: "Previous item" },
      { keys: ["space"], does: "Play or pause" },
      { keys: ["left", "right"], does: "One frame back or on" },
      { keys: ["shift+left", "shift+right"], does: "One beat (or second) back or on" },
      { keys: ["enter"], does: "The main decision (Mark reviewed)" },
      { keys: ["1"], does: "Use try 1 to 9 (keys 1–9)" },
      { keys: ["n"], does: "Regenerate (asks first: it costs)" },
      { keys: ["shift+n"], does: "Regenerate with a note" },
      { keys: ["e"], does: "Edit the brief" },
      { keys: ["s"], does: "Use this take (music, sound effects; also Enter)" },
      { keys: ["l"], does: "Lock or unlock the take in use (music, sound effects)" },
      { keys: ["r"], does: "Reject the take with a note (music, sound effects; it costs)" },
      { keys: ["c"], does: "Compare tries" },
      { keys: ["u", "mod+z"], does: "Undo the last decision" },
      { keys: ["d"], does: "Show or hide the details" },
      { keys: ["x"], does: "Select the item" },
      { keys: ["/"], does: "Search the queue" },
      { keys: ["esc"], does: "Clear the selection, then leave the review" },
    ],
  },
  {
    scope: KEY_SCOPES.markup,
    title: "Mark-up",
    where: "Story text, with words selected",
    entries: [
      { keys: ["e"], does: "Mark as evidence" },
      { keys: ["g"], does: "Mark as a graphic (add a note)" },
      { keys: ["b"], does: "Mark as evidence and a graphic" },
      { keys: ["f"], does: "Mark as footage (add a note)" },
      { keys: ["esc"], does: "Clear the selection" },
    ],
  },
  {
    scope: KEY_SCOPES.cut,
    title: "Cut point",
    where: "The cut-point slider between two recordings, when it has the focus",
    entries: [
      { keys: ["left", "right"], does: "Move the cut 5 milliseconds" },
      { keys: ["shift+left", "shift+right"], does: "Move the cut 50 milliseconds" },
    ],
  },
  {
    scope: KEY_SCOPES.video,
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
    scope: KEY_SCOPES.sound,
    title: "Sound",
    where: "A sound player that has the focus",
    entries: [
      { keys: ["space", "k"], does: "Play or pause" },
      { keys: ["left", "right"], does: "One second back or on" },
      { keys: ["shift+left", "shift+right"], does: "Five seconds back or on" },
    ],
  },
  {
    scope: KEY_SCOPES.pictures,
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

/** A group's title for a scope the map does not name. */
export function scopeTitle(scope: string): string {
  return KEYBOARD_MAP.find((group) => group.scope === scope)?.title ?? scope.charAt(0).toUpperCase() + scope.slice(1);
}
