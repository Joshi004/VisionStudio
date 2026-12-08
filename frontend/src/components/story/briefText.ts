import type { GraphicShotBrief } from "../../api/graphicBriefs";

/*
 * The words a graphic's brief is shown with (REV-004, `Review_usability_implementation_phases.md`
 * §4.4), shared by the Graphic briefs step, the Graphics step and the brief's hover card
 * (`BriefHoverCard.tsx`, which holds the components).
 */

/** A fact's value as said: "40 million %". */
export function factText(fact: GraphicShotBrief["content"]["facts"][number]): string {
  const scale = fact.scale === "none" ? "" : ` ${fact.scale}`;
  const unit = fact.unit === "none" ? "" : ` ${fact.unit}`;
  return `${fact.value}${scale}${unit}`;
}

/** An attempt's short label, its brief's version and its number: "v3·2". */
export function attemptLabel(briefVersion: number, attempt: number): string {
  return `v${briefVersion}·${attempt}`;
}

/** Who wrote a version of a brief. */
export function briefSourceText(source: GraphicShotBrief["source"]): string {
  return source === "manual" ? "edited by you" : "written by the model";
}
