/**
 * The Lab's tabs, in order, in their two groups (§4.16): the libraries (what is kept and reused:
 * Characters, Environments, Voices since UX-030, Sound kit)
 * and the playgrounds (where a model is tried by hand). The tab is in the address
 * (`/lab/characters`).
 */
export const LAB_TABS = [
  { value: "characters", label: "Characters", group: "libraries" },
  { value: "environments", label: "Environments", group: "libraries" },
  { value: "voices", label: "Voices", group: "libraries" },
  { value: "sounds", label: "Sound kit", group: "libraries" },
  { value: "image", label: "Image", group: "playgrounds" },
  { value: "video", label: "Video", group: "playgrounds" },
  { value: "voice", label: "Voice", group: "playgrounds" },
  { value: "music", label: "Music", group: "playgrounds" },
  { value: "graphics", label: "Graphics", group: "playgrounds" },
  { value: "text", label: "Text", group: "playgrounds" },
] as const;

export type LabTab = (typeof LAB_TABS)[number]["value"];

export type LabGroup = (typeof LAB_TABS)[number]["group"];

/** The groups of the tab bar, in order, with their names. */
export const LAB_GROUPS: readonly { value: LabGroup; label: string }[] = [
  { value: "libraries", label: "Libraries" },
  { value: "playgrounds", label: "Playgrounds" },
];

export const DEFAULT_LAB_TAB: LabTab = "characters";

export function isLabTab(value: string | undefined): value is LabTab {
  return LAB_TABS.some((tab) => tab.value === value);
}

/** The tab's name, or undefined for a value that is not a tab. */
export function labTabLabel(value: string | undefined): string | undefined {
  return LAB_TABS.find((tab) => tab.value === value)?.label;
}
