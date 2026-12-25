import type { BoardStep } from "../../api/pipelineBoard";
import { Icons, type AppIcon } from "../../ui/icons";

/** The groups of steps in the order they are listed. A group not named here comes last. */
export const GROUP_ORDER: readonly string[] = [
  "story",
  "characters",
  "environments",
  "scenes",
  "speech",
  "music",
  "shots",
  "graphics",
  "render",
];

export const GROUP_LABELS: Record<string, string> = {
  story: "Story",
  characters: "Characters",
  environments: "Environments",
  scenes: "Scenes",
  speech: "Speech",
  music: "Music",
  shots: "Shots",
  graphics: "Graphics",
  render: "Render",
};

/** Each stage's icon (§4.3), for the rail when it is folded to icons. */
export const GROUP_ICONS: Record<string, AppIcon> = {
  story: Icons.story,
  characters: Icons.characters,
  environments: Icons.environments,
  scenes: Icons.scenes,
  speech: Icons.speech,
  music: Icons.music,
  shots: Icons.shots,
  graphics: Icons.graphics,
  render: Icons.render,
};

/**
 * Things of the project that are not pipeline steps (§4.7). The project's own items sit above the
 * steps; Thumbnail and YouTube sit in the **Publish** group at the end.
 */
export type WorkspaceItem = {
  key: string;
  label: string;
  icon: AppIcon;
  place: "project" | "publish";
};

export const WORKSPACE_ITEMS: readonly WorkspaceItem[] = [
  { key: "story_text", label: "Story text", icon: Icons.story, place: "project" },
  { key: "cast", label: "Cast", icon: Icons.characters, place: "project" },
  // Every character and place of the project on one list, each opening its card (UX-025).
  { key: "characters", label: "Characters", icon: Icons.characters, place: "project" },
  { key: "environments", label: "Environments", icon: Icons.environments, place: "project" },
  { key: "run", label: "Run", icon: Icons.run, place: "project" },
  { key: "out_of_date", label: "Out of date", icon: Icons.outOfDate, place: "project" },
  { key: "thumbnail", label: "Thumbnail", icon: Icons.thumbnail, place: "publish" },
  { key: "youtube", label: "YouTube", icon: Icons.publish, place: "publish" },
];

export const PROJECT_ITEMS = WORKSPACE_ITEMS.filter((item) => item.place === "project");
export const PUBLISH_ITEMS = WORKSPACE_ITEMS.filter((item) => item.place === "publish");

/** The label of the Publish group, at the end of the rail. */
export const PUBLISH_LABEL = "Publish";

export const WORKSPACE_KEYS: ReadonlySet<string> = new Set(WORKSPACE_ITEMS.map((item) => item.key));

export function stepPath(projectId: number, key: string): string {
  return `/projects/${projectId}/pipeline/${key}`;
}

/** The project's page with no step open: the Overview. */
export function overviewPath(projectId: number): string {
  return `/projects/${projectId}`;
}

/** The steps grouped: groups in `GROUP_ORDER` (unknown ones last), steps in the backend's order. */
export function groupSteps(steps: readonly BoardStep[]): { group: string; steps: BoardStep[] }[] {
  const byGroup = new Map<string, BoardStep[]>();
  for (const step of steps) {
    byGroup.set(step.group, [...(byGroup.get(step.group) ?? []), step]);
  }
  const known = GROUP_ORDER.filter((group) => byGroup.has(group));
  const unknown = [...byGroup.keys()].filter((group) => !GROUP_ORDER.includes(group));
  return [...known, ...unknown].map((group) => ({ group, steps: byGroup.get(group) ?? [] }));
}

/**
 * Every place of the project in the rail's order: the Overview (null), the project's items, the
 * steps by group, then Publish. `[` and `]` walk it.
 */
export function workspaceOrder(steps: readonly BoardStep[]): (string | null)[] {
  return [
    null,
    ...PROJECT_ITEMS.map((item) => item.key),
    ...groupSteps(steps).flatMap(({ steps: inGroup }) => inGroup.map((step) => step.key)),
    ...PUBLISH_ITEMS.map((item) => item.key),
  ];
}

/** The label of a step or project item, or undefined when the key is neither. */
export function workspaceLabel(key: string, steps: readonly BoardStep[] | undefined): string | undefined {
  return (
    WORKSPACE_ITEMS.find((item) => item.key === key)?.label ??
    steps?.find((step) => step.key === key)?.label
  );
}
