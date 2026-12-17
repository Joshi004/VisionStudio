import { useMemo } from "react";

import { usePipelineBoard } from "../../api/pipelineBoard";
import { useProjectOverview, type OverviewCell } from "../../api/projectOverview";
import { toStatus, type StatusKey } from "../../ui/status";
import type { Aspect } from "../entities/entityData";

/*
 * The scene workspace's tabs (UX-026) and where one scene stands in each of them. The states come
 * from B-4 (the Overview's scenes matrix, `GET /api/projects/{id}/overview`): every step that has
 * work in a scene has a cell for it, and a tab sums the cells of its steps.
 */

export type SceneTab = "definition" | "events" | "staging" | "looks" | "shots" | "speech";

/** The workspace's tabs, in the order of the pipeline. */
export const SCENE_TABS: { value: SceneTab; label: string }[] = [
  { value: "definition", label: "Definition" },
  { value: "events", label: "Events" },
  { value: "looks", label: "Looks and states" },
  { value: "staging", label: "Staging" },
  { value: "speech", label: "Speech" },
  { value: "shots", label: "Shots" },
];

/** The tab a scene step opens the workspace at. */
export const STEP_TAB: Record<string, SceneTab> = {
  scene_discovery: "definition",
  scene_definitions: "definition",
  events: "events",
  resolution: "looks",
  scene_staging: "staging",
};

/** The steps each tab sums: named steps, or every step of a board group. */
const TAB_STEPS: Record<SceneTab, { steps?: readonly string[]; group?: string; label: string }> = {
  definition: { steps: ["scene_definitions"], label: "Definition" },
  events: { steps: ["events"], label: "Events" },
  looks: { steps: ["resolution", "look_state_images"], label: "Looks" },
  staging: { steps: ["scene_staging"], label: "Staging" },
  speech: { group: "speech", label: "Speech" },
  shots: { group: "shots", label: "Shots" },
};

/** Most pressing first: the tab shows the worst of its steps. */
const ORDER: StatusKey[] = ["problem", "failed", "needs_you", "running", "out_of_date", "ready", "waiting", "not_started", "done", "off"];

function sum(tab: SceneTab, cells: readonly OverviewCell[]): Aspect | null {
  if (cells.length === 0) {
    return null;
  }
  let worst: OverviewCell = cells[0];
  for (const cell of cells) {
    if (ORDER.indexOf(toStatus(cell.status, "board")) < ORDER.indexOf(toStatus(worst.status, "board"))) {
      worst = cell;
    }
  }
  const status = toStatus(worst.status, "board");
  const done = cells.reduce((total, cell) => total + cell.done, 0);
  const total = cells.reduce((total, cell) => total + cell.total, 0);
  const counted = total > 1 ? `${done} of ${total} done` : status === "done" ? "done" : "not done";
  return {
    label: TAB_STEPS[tab].label,
    status,
    detail: worst.reason && status !== "done" ? `${counted} · ${worst.reason}` : counted,
  };
}

export type SceneStage = Aspect & { tab: SceneTab };

/**
 * Where each scene stands, tab by tab (B-4). `stagesOf(sceneId)` is empty while the overview
 * loads, and leaves out the tabs that have no work in that scene (an explainer has no looks).
 */
export function useSceneStages(projectId: number) {
  const board = usePipelineBoard(projectId).data;
  const overview = useProjectOverview(projectId, board?.revision);
  const byScene = useMemo(() => {
    const groupOf = new Map((board?.steps ?? []).filter((step) => step.status !== "off").map((step) => [step.key, step.group]));
    const result = new Map<string, SceneStage[]>();
    for (const scene of overview.data?.scenes ?? []) {
      const stages: SceneStage[] = [];
      for (const tab of SCENE_TABS) {
        const rule = TAB_STEPS[tab.value];
        const cells = scene.cells.filter((cell) =>
          groupOf.has(cell.key) && (rule.steps ? rule.steps.includes(cell.key) : groupOf.get(cell.key) === rule.group),
        );
        const aspect = sum(tab.value, cells);
        if (aspect !== null) {
          stages.push({ ...aspect, tab: tab.value });
        }
      }
      result.set(scene.id, stages);
    }
    return result;
  }, [board, overview.data]);
  return {
    stagesOf: (sceneId: string): SceneStage[] => byScene.get(sceneId) ?? [],
    isLoading: overview.isLoading || board === undefined,
  };
}
