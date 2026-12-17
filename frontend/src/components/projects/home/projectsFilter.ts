import type { ProjectSummary } from "../../../api/projects";
import type { StatusKey } from "../../../ui/status";
import { urlParam } from "../../../ui/useUrlState";

/*
 * The projects home's search, filters and sort (§4.6). They live in the address, so a reload or
 * a link shows the same list. The list is small (every project is loaded), so it is filtered and
 * sorted here.
 */

export const KIND_FILTERS = ["all", "explainer", "story"] as const;
export type KindFilter = (typeof KIND_FILTERS)[number];

export const STATE_FILTERS = ["all", "needs_you", "running", "done"] as const;
export type StateFilter = (typeof STATE_FILTERS)[number];

export const SORTS = ["activity", "name", "created"] as const;
export type ProjectSort = (typeof SORTS)[number];

export const SORT_LABELS: Record<ProjectSort, string> = {
  activity: "Last activity",
  name: "Name",
  created: "Created",
};

export const STATE_LABELS: Record<StateFilter, string> = {
  all: "All",
  needs_you: "Needs you",
  running: "Running",
  done: "Done",
};

export const PROJECTS_URL = {
  q: urlParam.string(),
  kind: urlParam.oneOf(KIND_FILTERS, "all"),
  state: urlParam.oneOf(STATE_FILTERS, "all"),
  sort: urlParam.oneOf(SORTS, "activity"),
};

/** The shape of the video, as people say it. */
export function shapeLabel(orientation: ProjectSummary["orientation"]): string {
  return orientation === "portrait" ? "9:16" : "16:9";
}

/** Jobs are queued or running for the project, or a run of its pipeline is going on. */
export function isRunning(project: ProjectSummary): boolean {
  return project.running > 0 || project.queued > 0 || project.pipeline_active || (project.steps?.running ?? 0) > 0;
}

/** Something waits for the owner: a step for their own work, a review point, or a problem. */
export function needsYouCount(project: ProjectSummary): number {
  return project.steps === null ? 0 : project.steps.needs_you + project.steps.problems;
}

/** Every step that is on is done. */
export function isDone(project: ProjectSummary): boolean {
  return project.steps !== null && project.steps.total > 0 && project.steps.done === project.steps.total;
}

export function matchesState(project: ProjectSummary, state: StateFilter): boolean {
  switch (state) {
    case "all":
      return true;
    case "needs_you":
      return needsYouCount(project) > 0;
    case "running":
      return isRunning(project);
    case "done":
      return isDone(project);
  }
}

function matchesSearch(project: ProjectSummary, search: string): boolean {
  const words = search.trim().toLocaleLowerCase();
  return words === "" || project.name.toLocaleLowerCase().includes(words);
}

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function compare(sort: ProjectSort) {
  return (a: ProjectSummary, b: ProjectSummary): number => {
    switch (sort) {
      case "name":
        return byName.compare(a.name, b.name) || b.id - a.id;
      case "created":
        return b.created_at.localeCompare(a.created_at) || b.id - a.id;
      case "activity":
        return Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at) || b.id - a.id;
    }
  };
}

export type ProjectsView = {
  /** What the search and the kind leave, before the state filter: the chips count these. */
  searched: ProjectSummary[];
  /** What is shown, in order. */
  shown: ProjectSummary[];
  stateCounts: Record<StateFilter, number>;
};

export function viewProjects(
  projects: ProjectSummary[],
  { q, kind, state, sort }: { q: string; kind: KindFilter; state: StateFilter; sort: ProjectSort },
): ProjectsView {
  const searched = projects.filter((project) => matchesSearch(project, q) && (kind === "all" || project.kind === kind));
  const stateCounts = Object.fromEntries(
    STATE_FILTERS.map((each) => [each, searched.filter((project) => matchesState(project, each)).length]),
  ) as Record<StateFilter, number>;
  const shown = searched.filter((project) => matchesState(project, state)).sort(compare(sort));
  return { searched, shown, stateCounts };
}

export type ProjectSignal = { key: string; status: StatusKey; label: string; detail: string };

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** What the project's status line says, most urgent first: running, needs you, problems, out of date. */
export function projectSignals(project: ProjectSummary): ProjectSignal[] {
  const signals: ProjectSignal[] = [];
  if (isRunning(project)) {
    const parts = [
      project.pipeline_active ? "The pipeline is running." : null,
      project.running > 0 ? `${plural(project.running, "job", "jobs")} running.` : null,
      project.queued > 0 ? `${plural(project.queued, "job", "jobs")} queued.` : null,
    ].filter((part): part is string => part !== null);
    signals.push({
      key: "running",
      status: "running",
      label: "Running",
      detail: parts.length > 0 ? parts.join(" ") : "Work is going on in a step.",
    });
  }
  const steps = project.steps;
  if (steps === null) {
    return signals;
  }
  if (steps.needs_you > 0) {
    signals.push({
      key: "needs_you",
      status: "needs_you",
      label: `${steps.needs_you} needs you`,
      detail: "A run waits at a review point, or a step waits for your own work.",
    });
  }
  if (steps.problems > 0) {
    signals.push({
      key: "problems",
      status: "problem",
      label: plural(steps.problems, "problem", "problems"),
      detail: `${plural(steps.problems, "step has", "steps have")} failures or cannot go on.`,
    });
  }
  if (steps.out_of_date > 0) {
    signals.push({
      key: "out_of_date",
      status: "out_of_date",
      label: `${steps.out_of_date} out of date`,
      detail: `${plural(steps.out_of_date, "step was", "steps were")} made before their inputs changed.`,
    });
  }
  return signals;
}
