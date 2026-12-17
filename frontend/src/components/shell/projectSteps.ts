import type { BoardStep } from "../../api/pipelineBoard";
import { GROUP_ORDER, workspaceOrder } from "../board/boardSteps";

/** The steps as the board lists them: groups in `GROUP_ORDER`, steps in the backend's order. */
export function orderedSteps(steps: readonly BoardStep[]): BoardStep[] {
  const byGroup = new Map<string, BoardStep[]>();
  for (const step of steps) {
    byGroup.set(step.group, [...(byGroup.get(step.group) ?? []), step]);
  }
  const known = GROUP_ORDER.filter((group) => byGroup.has(group));
  const unknown = [...byGroup.keys()].filter((group) => !GROUP_ORDER.includes(group));
  return [...known, ...unknown].flatMap((group) => byGroup.get(group) ?? []);
}

/**
 * The places `[` and `]` move through in a project (§4.5), in the step rail's order: the Overview
 * (null), the project's items, every step that is not switched off, then Publish.
 */
export function stepSequence(steps: readonly BoardStep[]): (string | null)[] {
  const off = new Set(steps.filter((step) => step.status === "off").map((step) => step.key));
  return workspaceOrder(steps).filter((key) => key === null || !off.has(key));
}
