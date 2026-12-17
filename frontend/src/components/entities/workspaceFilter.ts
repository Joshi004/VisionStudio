import type { Cost } from "../../ui/cost";
import type { FilterChipOption } from "../../ui/FilterChips";
import type { StatusKey } from "../../ui/status";
import type { Aspect } from "./entityData";

/** The filters of the Characters and Environments workspaces, kept in the address (`?show=`). */
export const WORKSPACE_FILTERS = ["all", "needs_work", "problems", "out_of_date"] as const;
export type WorkspaceFilter = (typeof WORKSPACE_FILTERS)[number];

type Filterable = { id: string; name: string; description: string; aspects: readonly Aspect[]; status: StatusKey };

const WORK: readonly StatusKey[] = ["not_started", "out_of_date", "failed", "problem", "needs_you"];
const PROBLEMS: readonly StatusKey[] = ["failed", "problem"];

function shows(card: Filterable, filter: WorkspaceFilter): boolean {
  switch (filter) {
    case "needs_work":
      return card.aspects.some((aspect) => WORK.includes(aspect.status));
    case "problems":
      return card.aspects.some((aspect) => PROBLEMS.includes(aspect.status));
    case "out_of_date":
      return card.aspects.some((aspect) => aspect.status === "out_of_date");
    default:
      return true;
  }
}

/** The characters or places the filter shows. */
export function filterCards<T extends Filterable>(cards: readonly T[], filter: WorkspaceFilter): T[] {
  return cards.filter((card) => shows(card, filter));
}

/** True when the name, the description or the id holds the search. */
export function matchesSearch(card: Filterable, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (needle === "") {
    return true;
  }
  return [card.name, card.description, card.id].some((text) => text.toLowerCase().includes(needle));
}

/** The filter chips with their counts. */
export function workspaceFilterOptions(cards: readonly Filterable[]): FilterChipOption<WorkspaceFilter>[] {
  const count = (filter: WorkspaceFilter) => cards.filter((card) => shows(card, filter)).length;
  return [
    { value: "all", label: "All", count: cards.length },
    { value: "needs_work", label: "Needs work", count: count("needs_work") },
    { value: "problems", label: "Problems", count: count("problems") },
    { value: "out_of_date", label: "Out of date", count: count("out_of_date") },
  ];
}

/** Adds costs up; work of different kinds on the remote server is counted as jobs. */
export function addCosts(costs: readonly Cost[]): Cost {
  const units = new Set(costs.filter((cost) => (cost.remoteJobs ?? 0) > 0).map((cost) => cost.remoteUnit ?? "job"));
  return {
    paidCalls: costs.reduce((sum, cost) => sum + (cost.paidCalls ?? 0), 0),
    remoteJobs: costs.reduce((sum, cost) => sum + (cost.remoteJobs ?? 0), 0),
    remoteUnit: units.size === 1 ? [...units][0] : undefined,
  };
}
