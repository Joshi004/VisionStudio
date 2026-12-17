import { Icons, type AppIcon } from "../../../ui/icons";
import type { StatusKey } from "../../../ui/status";
import type { ShotItem } from "./shotItems";
import { clipState, hasWarnings, heardDiffers, needsChoice, shotLabel } from "./takeRules";

/** One flag of a shot: an icon with its words (never colour alone). */
export type Flag = { key: string; icon: AppIcon; label: string; tone: "warning" | "failed" | "info" };

/** What a tile says about the shot besides its status: the storyboard's filters, as icons. */
export function shotFlags(item: ShotItem): Flag[] {
  const entry = item.entry;
  const flags: Flag[] = [];
  if (needsChoice(entry)) flags.push({ key: "choice", icon: Icons.needsYou, label: "Needs a choice", tone: "warning" });
  if (clipState(entry) === "failed") flags.push({ key: "failed", icon: Icons.failed, label: "Failed a check", tone: "failed" });
  if (entry.status === "out_of_date") flags.push({ key: "ood", icon: Icons.outOfDate, label: "Out of date", tone: "warning" });
  if (heardDiffers(entry)) flags.push({ key: "heard", icon: Icons.speech, label: "Heard text differs from the line", tone: "warning" });
  if (hasWarnings(entry)) flags.push({ key: "warn", icon: Icons.warning, label: "Used with a warning", tone: "warning" });
  if (entry.continues_from != null)
    flags.push({ key: "cont", icon: Icons.link, label: `No cut: continues ${shotLabel(entry.continues_from).toLowerCase()}`, tone: "info" });
  return flags;
}

/** The status a shot's row shows for its review state. */
export function shotStatus(item: ShotItem): StatusKey {
  switch (clipState(item.entry)) {
    case "decided":
      return "in_use";
    case "working":
      return "running";
    case "failed":
      return "failed";
    case "changed":
      return "out_of_date";
    case "to_review":
      return item.entry.takes.length > 0 ? "needs_you" : "not_started";
  }
}
