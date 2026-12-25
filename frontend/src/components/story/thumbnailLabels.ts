import type { ThumbnailTextArea } from "../../api/thumbnails";

/** Where a thumbnail's headline goes, in words. */
export const TEXT_AREA_LABELS: Record<ThumbnailTextArea, string> = {
  left: "Left",
  right: "Right",
  top: "Top",
  bottom: "Bottom",
  top_left: "Top left",
  top_right: "Top right",
  bottom_left: "Bottom left",
  bottom_right: "Bottom right",
};

/** A strategy id such as "curiosity_gap" as words. */
export function strategyLabel(strategy: string): string {
  return strategy.replace(/_/g, " ");
}
