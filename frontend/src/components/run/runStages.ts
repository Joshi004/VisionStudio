import type { BoardStep } from "../../api/pipelineBoard";
import type { PipelineStepProgress } from "../../api/storyPipeline";
import type { StatusKey } from "../../ui/status";
import { GROUP_LABELS, GROUP_ORDER } from "../board/boardSteps";

/** The pipeline's steps of one stage (the rail's groups), in the pipeline's order. */
export type StageGroup<T extends { key: string }> = {
  group: string;
  label: string;
  steps: T[];
};

/**
 * Groups the pipeline's steps by stage, as the rail does (§4.7): stages in the rail's order, steps
 * in the pipeline's order. The stage of each step comes from the board; a step the board does
 * not list joins the stage of the step before it, so nothing is dropped. Pure.
 */
export function groupByStage<T extends { key: string }>(
  steps: readonly T[],
  board: readonly BoardStep[] | undefined,
): StageGroup<T>[] {
  const groupOf = new Map((board ?? []).map((step) => [step.key, step.group]));
  const byGroup = new Map<string, T[]>();
  let previous = GROUP_ORDER[0] ?? "story";
  for (const step of steps) {
    const group = groupOf.get(step.key) ?? previous;
    previous = group;
    byGroup.set(group, [...(byGroup.get(group) ?? []), step]);
  }
  const known = GROUP_ORDER.filter((group) => byGroup.has(group));
  const unknown = [...byGroup.keys()].filter((group) => !GROUP_ORDER.includes(group));
  return [...known, ...unknown].map((group) => ({
    group,
    label: GROUP_LABELS[group] ?? group,
    steps: byGroup.get(group) ?? [],
  }));
}

/** A run's step as a status of the dictionary (§4.11). */
export function runStepStatus(status: PipelineStepProgress["status"]): StatusKey {
  switch (status) {
    case "pending":
      return "waiting";
    case "failed":
      return "problem";
    case "skipped":
      return "done";
    case "running":
      return "running";
    case "done":
      return "done";
  }
}

export type StageProgress = {
  status: StatusKey;
  /** Steps complete (done or already up to date), of the stage's steps. */
  complete: number;
  total: number;
  /** The step being worked on now, or the first that is not complete. */
  current: PipelineStepProgress | null;
};

/** Where one stage of a run stands: its worst status and how many of its steps are complete. */
export function stageProgress(steps: readonly PipelineStepProgress[]): StageProgress {
  const complete = steps.filter((step) => step.status === "done" || step.status === "skipped").length;
  const failed = steps.find((step) => step.status === "failed");
  const running = steps.find((step) => step.status === "running");
  const open = steps.find((step) => step.status !== "done" && step.status !== "skipped");
  let status: StatusKey;
  if (failed !== undefined) {
    status = "problem";
  } else if (running !== undefined) {
    status = "running";
  } else if (complete === steps.length) {
    status = "done";
  } else if (complete > 0) {
    // Some steps are complete and the rest wait: the stage is under way.
    status = "running";
  } else {
    status = "waiting";
  }
  return { status, complete, total: steps.length, current: failed ?? running ?? open ?? null };
}

/** "3 of 12" for a step with several targets, and how many a run of what is out of date left alone. */
export function stepProgressText(step: PipelineStepProgress): string {
  const parts: string[] = [];
  if (step.total > 1) {
    parts.push(`${step.done} of ${step.total}`);
  }
  if (step.left_alone > 0) {
    parts.push(`${step.left_alone} left alone`);
  }
  return parts.join(" · ");
}

/**
 * What a run would work on, from the board (§4.12: say what it starts): each step that is not
 * done and is on, with how many of its items it would make. For a run of what is out of date,
 * only the steps with items out of date, and only those items. Pure.
 */
export function runWork(board: readonly BoardStep[], onlyOutOfDate: boolean): { key: string; label: string; count: number }[] {
  return board
    .filter((step) => step.status !== "done" && step.status !== "off")
    .map((step) => ({
      key: step.key,
      label: step.label,
      count: onlyOutOfDate ? step.stale : Math.max(step.total - step.done, step.total === 0 ? 1 : 0),
    }))
    .filter((item) => item.count > 0);
}
