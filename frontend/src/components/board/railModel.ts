import type { BoardStep, PipelineBoard } from "../../api/pipelineBoard";
import { toStatus, type StatusKey } from "../../ui/status";
import { GROUP_LABELS, groupSteps } from "./boardSteps";

/**
 * What the step rail shows (UI/UX revamp §4.7), worked out from the board alone: the groups with
 * "done of total" and their worst status, which groups open by themselves, the filters and their
 * counts. No React here, so the rules are in one place.
 */

/** The rail's filter chips. */
export type RailFilter = "all" | "needs_you" | "problem" | "running" | "out_of_date";

export const RAIL_FILTERS: readonly { value: RailFilter; label: string }[] = [
  { value: "needs_you", label: "Needs you" },
  { value: "problem", label: "Problems" },
  { value: "running", label: "Running" },
  { value: "out_of_date", label: "Out of date" },
  { value: "all", label: "All" },
];

/** Worst first: a group shows the first of these that any of its steps has. */
const SEVERITY: readonly StatusKey[] = [
  "problem",
  "needs_you",
  "running",
  "out_of_date",
  "ready",
  "waiting",
  "done",
  "off",
];

/** Statuses that ask for attention: a group with one of them opens by itself. */
const OPEN_WORK: ReadonlySet<StatusKey> = new Set(["problem", "needs_you", "running", "out_of_date"]);

export function stepStatus(step: BoardStep): StatusKey {
  return toStatus(step.status, "board");
}

export function worstStatus(statuses: readonly StatusKey[]): StatusKey | null {
  let worst: StatusKey | null = null;
  let rank = Number.POSITIVE_INFINITY;
  for (const status of statuses) {
    const index = SEVERITY.indexOf(status);
    const at = index === -1 ? SEVERITY.length : index;
    if (at < rank) {
      rank = at;
      worst = status;
    }
  }
  return worst;
}

export type RailGroup = {
  key: string;
  label: string;
  steps: BoardStep[];
  /** Steps that are done, of the steps that are not switched off. */
  done: number;
  total: number;
  worst: StatusKey | null;
  /** It has a problem, something for the owner, a running job, out-of-date work, or the next step. */
  wantsOpen: boolean;
};

export function railGroups(board: PipelineBoard): RailGroup[] {
  const nextKey = board.next_keys[0];
  return groupSteps(board.steps).map(({ group, steps }) => {
    const statuses = steps.map(stepStatus);
    const counted = statuses.filter((status) => status !== "off");
    return {
      key: group,
      label: GROUP_LABELS[group] ?? group,
      steps,
      done: counted.filter((status) => status === "done").length,
      total: counted.length,
      worst: worstStatus(statuses),
      wantsOpen:
        statuses.some((status) => OPEN_WORK.has(status)) || steps.some((step) => step.key === nextKey),
    };
  });
}

export function matchesFilter(step: BoardStep, filter: RailFilter): boolean {
  return filter === "all" || stepStatus(step) === filter;
}

/** How many steps each chip would show. */
export function filterCounts(steps: readonly BoardStep[]): Record<RailFilter, number> {
  const counts: Record<RailFilter, number> = {
    all: steps.length,
    needs_you: 0,
    problem: 0,
    running: 0,
    out_of_date: 0,
  };
  for (const step of steps) {
    const status = stepStatus(step);
    if (status === "needs_you" || status === "problem" || status === "running" || status === "out_of_date") {
      counts[status] += 1;
    }
  }
  return counts;
}

/** Whether a name matches the search: every word of the search, anywhere, in any case. */
export function matchesSearch(label: string, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const text = label.toLowerCase();
  return words.every((word) => text.includes(word));
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The second line of a step that is not done: "62 of 64 · 2 out of date". Empty for a step that
 * is done or off, whose row stays one line.
 */
export function stepDetail(step: BoardStep, labelOf: (key: string) => string): string {
  const status = stepStatus(step);
  if (status === "done" || status === "off") {
    return "";
  }
  const parts: string[] = [];
  if (step.total > 1) {
    parts.push(`${step.done} of ${step.total}`);
  }
  if (step.active > 0) {
    parts.push(`${step.active} running`);
  }
  if (step.not_started > 0 && (step.status === "running" || step.status === "ready")) {
    // Ready to go, but no job exists yet: work the pipeline has not queued.
    parts.push(`${step.not_started} not queued yet`);
  }
  if (step.stale > 0) {
    parts.push(`${step.stale} out of date`);
  }
  if (step.failed > 0) {
    parts.push(`${step.failed} failed`);
  }
  if (step.awaiting > 0) {
    parts.push(plural(step.awaiting, "waits for you", "wait for you"));
  }
  if (status === "waiting" && step.blocked_by.length > 0) {
    parts.push(`after ${step.blocked_by.map(labelOf).join(", ")}`);
  }
  return parts.join(" · ");
}

/** The overall progress: steps done of the steps that are on. */
export function boardProgress(board: PipelineBoard): {
  done: number;
  total: number;
  needsYou: number;
  problems: number;
  outOfDate: number;
} {
  const statuses = board.steps.map(stepStatus).filter((status) => status !== "off");
  return {
    done: statuses.filter((status) => status === "done").length,
    total: statuses.length,
    needsYou: statuses.filter((status) => status === "needs_you").length,
    problems: statuses.filter((status) => status === "problem").length,
    outOfDate: statuses.filter((status) => status === "out_of_date").length,
  };
}
