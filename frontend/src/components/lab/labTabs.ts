/** The Lab's tabs, in order. The tab is in the address (`/lab/characters`). */
export const LAB_TABS = [
  { value: "characters", label: "Characters" },
  { value: "environments", label: "Environments" },
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
  { value: "voice", label: "Voice" },
  { value: "music", label: "Music" },
  { value: "sounds", label: "Sound kit" },
  { value: "graphics", label: "Graphics" },
  { value: "text", label: "Text" },
] as const;

export type LabTab = (typeof LAB_TABS)[number]["value"];

export const DEFAULT_LAB_TAB: LabTab = "characters";

export function isLabTab(value: string | undefined): value is LabTab {
  return LAB_TABS.some((tab) => tab.value === value);
}

/** The tab's name, or undefined for a value that is not a tab. */
export function labTabLabel(value: string | undefined): string | undefined {
  return LAB_TABS.find((tab) => tab.value === value)?.label;
}
