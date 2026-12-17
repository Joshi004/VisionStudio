import type { BoardStep } from "../../api/pipelineBoard";
import type { OverviewScene } from "../../api/projectOverview";
import type { SceneRenders } from "../../api/sceneRenders";
import type { AcceptStage, Staleness, StalenessItem } from "../../api/staleness";

/** The stages "Accept as is" is offered for. The server decides which items can be accepted. */
const ACCEPT_STAGES: readonly string[] = [
  "story_bible",
  "character_discovery",
  "environment_discovery",
  "scene_discovery",
  "relations",
  "scene_definitions",
  "events",
  "scene_staging",
  "speech_units",
  "shot_plans",
  "shot_definitions",
  "references",
  "prompts",
];

export function isAcceptStage(stage: string): stage is AcceptStage {
  return ACCEPT_STAGES.includes(stage);
}

/** One out-of-date thing, from the staleness list or, for a step it does not cover, the board. */
export type OutOfDateItem = {
  key: string;
  /** The step it belongs to (a step of the board). */
  step: string;
  stepLabel: string;
  title: string;
  /** "4 of 6 current", for an item that stands for several things of a scene. */
  detail: string | null;
  reasons: string[];
  /** The stage "Accept as is" names, when it is offered. */
  accept: AcceptStage | null;
  sceneId: string | null;
  shotId: string | null;
};

export type OutOfDateGroup = {
  step: string;
  label: string;
  items: OutOfDateItem[];
};

function stalenessKey(item: StalenessItem): string {
  return ["staleness", item.stage, item.scene_id, item.shot_id, item.discovery_id, item.unit_id].join("/");
}

function sceneName(index: number | null, title: string): string {
  return index !== null ? `Scene ${index}: ${title}` : title;
}

/**
 * Everything out of date, by step (UX-016). The staleness list is the source; a step the board
 * counts as out of date that the list does not cover (the scene renders, the footage clips) is
 * filled in from what the page already has: each scene's newest render and its reasons, or the
 * Overview's scene cells. Steps are in the board's order. Pure.
 */
export function buildOutOfDate(
  staleness: Staleness | undefined,
  board: readonly BoardStep[] | undefined,
  sceneRenders: SceneRenders | undefined,
  scenes: readonly OverviewScene[] | undefined,
): OutOfDateGroup[] {
  const groups = new Map<string, OutOfDateGroup>();
  for (const group of staleness?.groups ?? []) {
    groups.set(group.step, {
      step: group.step,
      label: group.label,
      items: group.items.map((item) => ({
        key: stalenessKey(item),
        step: group.step,
        stepLabel: group.label,
        title: item.title,
        detail: null,
        reasons: item.reasons,
        accept: item.acceptable && isAcceptStage(item.stage) ? item.stage : null,
        sceneId: item.scene_id ?? null,
        shotId: item.shot_id ?? null,
      })),
    });
  }

  if (staleness !== undefined) {
    for (const step of board ?? []) {
      if (step.status !== "out_of_date" || groups.has(step.key)) {
        continue;
      }
      const items = boardItems(step, sceneRenders, scenes);
      if (items.length > 0) {
        groups.set(step.key, { step: step.key, label: step.label, items });
      }
    }
  }

  const order = new Map((board ?? []).map((step, index) => [step.key, index]));
  return [...groups.values()].sort(
    (a, b) => (order.get(a.step) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.step) ?? Number.MAX_SAFE_INTEGER),
  );
}

/** The items of a step the staleness list does not cover, scene by scene where possible. */
function boardItems(
  step: BoardStep,
  sceneRenders: SceneRenders | undefined,
  scenes: readonly OverviewScene[] | undefined,
): OutOfDateItem[] {
  const base = { step: step.key, stepLabel: step.label, accept: null, shotId: null };
  if (step.key === "scene_render" && sceneRenders !== undefined) {
    return sceneRenders.scenes.flatMap((scene) => {
      const newest = [...scene.renders].sort((a, b) => b.render_number - a.render_number)[0];
      if (newest === undefined || newest.status !== "out_of_date") {
        return [];
      }
      return [
        {
          ...base,
          key: `board/${step.key}/${scene.scene_id}`,
          title: sceneName(scene.index, scene.title),
          detail: `Render ${newest.render_number}`,
          reasons: [...new Set(newest.reasons)],
          sceneId: scene.scene_id,
        },
      ];
    });
  }
  const perScene = (scenes ?? []).flatMap((scene) => {
    const cell = scene.cells.find((item) => item.key === step.key && item.status === "out_of_date");
    return cell === undefined
      ? []
      : [
          {
            ...base,
            key: `board/${step.key}/${scene.id}`,
            title: sceneName(scene.index, scene.title),
            detail: cell.total > 1 ? `${cell.done} of ${cell.total} current` : null,
            reasons: [cell.reason ?? "What changed is shown in the step, at this scene."],
            sceneId: scene.id,
          },
        ];
  });
  if (perScene.length > 0) {
    return perScene;
  }
  return [
    {
      ...base,
      key: `board/${step.key}`,
      title: step.label,
      detail: null,
      reasons: [`${step.stale} out of date. What changed is shown in the step.`],
      sceneId: null,
    },
  ];
}
