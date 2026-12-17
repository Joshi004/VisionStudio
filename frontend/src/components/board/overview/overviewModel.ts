import type { BoardStep, PipelineBoard } from "../../../api/pipelineBoard";
import type { OverviewScene, ProjectOverview } from "../../../api/projectOverview";
import { toStatus, type StatusKey } from "../../../ui/status";
import { GROUP_LABELS, GROUP_ORDER, stepPath } from "../boardSteps";
import { railGroups, stepStatus, type RailGroup } from "../railModel";

/**
 * What the Overview shows (UI/UX revamp §4.8), worked out from the board and the overview answer.
 * No React here, so the rules are in one place.
 */

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

// --- Progress -----------------------------------------------------------------------------------

/** The first step of a stage that is not done (or its first step): where its segment leads. */
export function firstOpenStep(group: RailGroup): string | undefined {
  const open = group.steps.find((step) => {
    const status = stepStatus(step);
    return status !== "done" && status !== "off";
  });
  return (open ?? group.steps[0])?.key;
}

/** The stages, without those whose every step is off for the project. */
export function progressStages(board: PipelineBoard): RailGroup[] {
  return railGroups(board).filter((group) => group.total > 0);
}

/** "5 out of date · 1 problem": what is not done in a stage, for its tooltip. */
export function stageSummary(group: RailGroup): string {
  const counts = new Map<StatusKey, number>();
  for (const step of group.steps) {
    const status = stepStatus(step);
    if (status !== "done" && status !== "off") {
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
  }
  if (counts.size === 0) {
    return "Everything is done";
  }
  const words: Partial<Record<StatusKey, [string, string]>> = {
    problem: ["problem", "problems"],
    needs_you: ["needs you", "need you"],
    running: ["running", "running"],
    out_of_date: ["out of date", "out of date"],
    ready: ["ready to start", "ready to start"],
    waiting: ["waiting", "waiting"],
  };
  return [...counts.entries()]
    .map(([status, count]) => {
      const [one, many] = words[status] ?? [status, status];
      return plural(count, one, many);
    })
    .join(" · ");
}

/** What is going on now, for the progress line: "nothing running", "3 jobs running". */
export function activityText(board: PipelineBoard): string {
  switch (board.mode) {
    case "pipeline_running":
      return "the run is going";
    case "pipeline_paused":
      return "the run is paused";
    case "pipeline_waiting":
    case "pipeline_review":
      return "the run waits for you";
    case "manual_running": {
      const going = board.running + board.queued;
      return going > 0 ? `${plural(going, "job", "jobs")} going on` : "jobs going on";
    }
    case "idle":
      return "nothing running";
  }
}

// --- Needs you ----------------------------------------------------------------------------------

export type NeedsYouAction =
  | { kind: "link"; label: string; to: string }
  /** The run's dialog for "Run everything": the place where the owner allows overwrites. */
  | { kind: "run"; label: string };

export type NeedsYouItem = {
  key: string;
  status: StatusKey;
  title: string;
  detail: string | null;
  action: NeedsYouAction;
};

/** How many scenes waiting for review are listed one by one before they are summed up. */
const SCENE_REVIEWS_LISTED = 3;

/**
 * Everything that waits for the owner, most pressing first (§4.8): the run's review point and
 * the scenes waiting for review; the run waiting or paused, failures, the owner's own steps and
 * the consent the last run needs; then the model's suggestions to decide. Each item opens the
 * place where it is answered: the run (its review queue until UX-016), or the step.
 */
export function needsYouItems(
  projectId: number,
  board: PipelineBoard,
  overview: ProjectOverview | undefined,
): NeedsYouItem[] {
  const items: NeedsYouItem[] = [];
  const stepOf = (key: string) => board.steps.find((step) => step.key === key);
  const labelOf = (key: string) => stepOf(key)?.label ?? key;
  const runPath = stepPath(projectId, "run");
  const run = board.run;

  // 1. Review points.
  if (board.mode === "pipeline_review") {
    const review = overview?.review ?? null;
    items.push({
      key: "review",
      status: "needs_you",
      title: review ? `Review point · ${review.label.toLowerCase()}` : "The run waits for your review",
      detail:
        review !== null
          ? review.items > 0
            ? `${plural(review.items, "item", "items")} to approve`
            : "Approve to go on"
          : run?.review_at != null
            ? `After ${labelOf(run.review_at)}`
            : null,
      action: { kind: "link", label: "Review", to: runPath },
    });
  }
  const sceneReviews = overview?.scene_reviews ?? [];
  for (const scene of sceneReviews.slice(0, SCENE_REVIEWS_LISTED)) {
    items.push({
      key: `scene-review-${scene.scene_id}`,
      status: "needs_you",
      title: `${scene.index !== null ? `Scene ${scene.index}` : "Scene"} · ${scene.title}`,
      detail: [scene.label, scene.items > 0 ? `${plural(scene.items, "item", "items")} to approve` : null]
        .filter(Boolean)
        .join(" · "),
      action: { kind: "link", label: "Review", to: runPath },
    });
  }
  if (sceneReviews.length > SCENE_REVIEWS_LISTED) {
    const more = sceneReviews.length - SCENE_REVIEWS_LISTED;
    items.push({
      key: "scene-reviews-more",
      status: "needs_you",
      title: `${plural(more, "more scene waits", "more scenes wait")} for review`,
      detail: null,
      action: { kind: "link", label: "Review", to: runPath },
    });
  }

  // 2. The run waits, failures, the owner's own steps and consent.
  if (board.mode === "pipeline_waiting" && run?.waiting_for != null) {
    const step = stepOf(run.waiting_for);
    items.push({
      key: "run-waiting",
      status: "needs_you",
      title: `The run waits for you · ${labelOf(run.waiting_for)}`,
      detail: step?.blocked_reason ?? "Do your part there, and the run goes on by itself",
      action: { kind: "link", label: "Open", to: stepPath(projectId, run.waiting_for) },
    });
  }
  if (board.mode === "pipeline_paused") {
    items.push({
      key: "run-paused",
      status: "paused",
      title: run?.paused_at != null ? `The run is paused after ${labelOf(run.paused_at)}` : "The run is paused",
      detail: "Continue it from the bar above when you are ready",
      action: { kind: "link", label: "Open run", to: runPath },
    });
  }
  for (const step of board.steps) {
    const status = stepStatus(step);
    if (status === "problem") {
      items.push(problemItem(projectId, step));
    } else if (status === "needs_you" && !(board.mode === "pipeline_waiting" && run?.waiting_for === step.key)) {
      items.push({
        key: `owner-${step.key}`,
        status: "needs_you",
        title: step.label,
        detail:
          step.blocked_reason ??
          (step.awaiting > 0 ? `${plural(step.awaiting, "item waits", "items wait")} for your part` : null),
        action: { kind: "link", label: "Open", to: stepPath(projectId, step.key) },
      });
    }
  }
  const consent = (overview?.consent ?? []).filter((item) => {
    const status = stepOf(item.step) ? stepStatus(stepOf(item.step) as BoardStep) : "off";
    return status !== "done" && status !== "off";
  });
  if (consent.length > 0 && board.mode === "idle") {
    const named = [...new Set(consent.map((item) => item.target || labelOf(item.step)))];
    items.push({
      key: "consent",
      status: "needs_you",
      title: `The last run left ${plural(consent.length, "thing", "things")} as ${consent.length === 1 ? "it is" : "they are"}`,
      detail: `Replacing ${consent.length === 1 ? "it" : "them"} needs your OK: ${named.slice(0, 3).join(", ")}${
        named.length > 3 ? ` and ${named.length - 3} more` : ""
      }`,
      action: { kind: "run", label: "Run…" },
    });
  }

  // 3. Suggestions to decide.
  const suggestions = overview?.suggestions;
  if (suggestions) {
    const kinds: { key: string; count: number; one: string; many: string; step: string }[] = [
      { key: "claims", count: suggestions.claims, one: "evidence suggestion", many: "evidence suggestions", step: "evidence_claims" },
      { key: "footage", count: suggestions.footage, one: "footage suggestion", many: "footage suggestions", step: "footage_marks" },
      { key: "graphics", count: suggestions.graphics, one: "graphic suggestion", many: "graphic suggestions", step: "graphic_suggestions" },
    ];
    for (const kind of kinds) {
      if (kind.count > 0) {
        items.push({
          key: `suggestions-${kind.key}`,
          status: "to_review",
          title: `${plural(kind.count, kind.one, kind.many)} to decide`,
          detail: "Keep or drop each one in the story",
          action: { kind: "link", label: "Open", to: stepPath(projectId, kind.step) },
        });
      }
    }
  }
  return items;
}

function problemItem(projectId: number, step: BoardStep): NeedsYouItem {
  const parts: string[] = [];
  if (step.failed > 0) {
    parts.push(step.total > 1 ? `${step.failed} of ${step.total} failed` : "Failed");
  }
  if (step.blocked_reason) {
    parts.push(step.blocked_reason);
  }
  return {
    key: `problem-${step.key}`,
    status: "problem",
    title: step.label,
    detail: parts.join(": ") || "Cannot go on",
    action: { kind: "link", label: "Open", to: stepPath(projectId, step.key) },
  };
}

// --- Scenes matrix ------------------------------------------------------------------------------

export type MatrixColumn = { key: string; label: string };
export type MatrixGroup = { key: string; label: string; columns: MatrixColumn[] };

/**
 * The matrix's columns: every step that has a cell in some scene, under its stage, in the order
 * of the rail (stages in `GROUP_ORDER`, steps in the board's order).
 */
export function matrixGroups(board: PipelineBoard, scenes: readonly OverviewScene[]): MatrixGroup[] {
  const used = new Set(scenes.flatMap((scene) => scene.cells.map((cell) => cell.key)));
  const byGroup = new Map<string, MatrixColumn[]>();
  for (const step of board.steps) {
    if (used.has(step.key) && step.status !== "off") {
      byGroup.set(step.group, [...(byGroup.get(step.group) ?? []), { key: step.key, label: step.label }]);
    }
  }
  const known = GROUP_ORDER.filter((group) => byGroup.has(group));
  const unknown = [...byGroup.keys()].filter((group) => !GROUP_ORDER.includes(group));
  return [...known, ...unknown].map((group) => ({
    key: group,
    label: GROUP_LABELS[group] ?? group,
    columns: byGroup.get(group) ?? [],
  }));
}

export function cellStatus(status: OverviewScene["cells"][number]["status"]): StatusKey {
  return toStatus(status, "board");
}

/** The address of a step opened for one scene (`?scene=`; a step that cannot filter ignores it). */
export function sceneStepPath(projectId: number, stepKey: string, sceneId: string): string {
  return `${stepPath(projectId, stepKey)}?scene=${encodeURIComponent(sceneId)}`;
}

/** "Scene 3: The cellar", or the title alone when the scene has no number. */
export function sceneLabel(scene: OverviewScene): string {
  return scene.index !== null ? `Scene ${scene.index}: ${scene.title}` : scene.title;
}
