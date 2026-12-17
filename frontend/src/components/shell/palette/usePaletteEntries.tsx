import { useComputedColorScheme, useMantineColorScheme } from "@mantine/core";
import { useNavigate } from "react-router";

import { usePipelineBoard, type BoardStep } from "../../../api/pipelineBoard";
import { useProject, useProjects } from "../../../api/projects";
import { useScenes } from "../../../api/scenes";
import { useSettings } from "../../../api/settings";
import { buildSettingsGroups } from "../../settings/settingsLayout";
import { ShortcutHint } from "../../../ui/ShortcutHint";
import { Icons, type AppIcon } from "../../../ui/icons";
import { reviewPath } from "../../../ui/review/reviewModel";
import { StatusIcon, toStatus } from "../../../ui/status";
import { GROUP_LABELS, WORKSPACE_ITEMS, stepPath } from "../../board/boardSteps";
import { LAB_TABS } from "../../lab/labTabs";
import { sceneSearch } from "../../scenes/sceneOpener";
import { openKeyboardShortcuts } from "../keyboardDialog";
import { orderedSteps } from "../projectSteps";
import type { PaletteEntry } from "./paletteSearch";

/** The step groups' icons (§4.3), for the steps listed in the palette. */
const GROUP_ICONS: Record<string, AppIcon> = {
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

const WORKSPACE_ICONS: Record<string, AppIcon> = {
  story_text: Icons.story,
  cast: Icons.characters,
  run: Icons.run,
  thumbnail: Icons.thumbnail,
  youtube: Icons.publish,
  out_of_date: Icons.outOfDate,
};

/**
 * "Open review" entries. `review: true` opens the review screen (UX-017); the others open their
 * step until their review kind exists (evidence and footage: UX-018).
 */
const REVIEWS = [
  { kind: "graphics", step: "graphics", review: true },
  { kind: "clips", step: "shot_generation", review: true },
  { kind: "evidence", step: "evidence", review: true },
  { kind: "footage", step: "footage", review: true },
  { kind: "music", step: "music_generation", review: true },
  { kind: "sounds", step: "sound_effects", review: true },
] as const;

export type PaletteContext = {
  /** The open project, or null. */
  projectId: number | null;
  onNewProject: () => void;
  onSystemStatus: () => void;
};

function stepEntry(projectId: number, step: BoardStep, run: () => void): PaletteEntry {
  const groupLabel = GROUP_LABELS[step.group] ?? step.group;
  return {
    id: `step:${projectId}:${step.key}`,
    group: "project",
    label: step.label,
    description: step.status === "off" ? `${groupLabel} · Switched off for this project` : groupLabel,
    keywords: [step.key.replaceAll("_", " "), "step"],
    icon: GROUP_ICONS[step.group] ?? Icons.steps,
    right: <StatusIcon status={toStatus(step.status, "board")} />,
    run,
  };
}

/**
 * Everything the command palette lists (§4.5): actions, the open project's steps and scenes,
 * every project, the pages, the Lab tabs and the Settings groups. It is used only while the
 * palette is open, so the scenes and settings are asked for only then; projects and the board
 * usually come from the cache.
 */
export function usePaletteEntries({ projectId, onNewProject, onSystemStatus }: PaletteContext): PaletteEntry[] {
  const navigate = useNavigate();
  const go = (to: string) => () => void navigate(to);
  const { setColorScheme } = useMantineColorScheme();
  const computedScheme = useComputedColorScheme("light");

  const inProject = projectId !== null;
  const id = projectId ?? 0;
  const projects = useProjects();
  const project = useProject(id);
  const board = usePipelineBoard(id);
  const scenes = useScenes(id);
  const settings = useSettings();

  const entries: PaletteEntry[] = [];
  const steps = inProject ? (board.data?.steps ?? []) : [];

  // Actions.
  entries.push({
    id: "action:new-project",
    group: "actions",
    label: "New project",
    description: "Start a story or an explainer",
    keywords: ["create", "add"],
    icon: Icons.add,
    run: onNewProject,
  });
  if (inProject) {
    const outOfDate = steps.filter((step) => step.stale > 0).length;
    entries.push({
      id: "action:run-out-of-date",
      group: "actions",
      label: "Run only what is out of date",
      // It opens the run with the choice made; the run asks before it starts anything.
      description:
        outOfDate === 0
          ? "Opens the run · nothing looks out of date now"
          : `Opens the run · ${outOfDate} ${outOfDate === 1 ? "step has" : "steps have"} out-of-date work`,
      keywords: ["regenerate", "stale", "pipeline", "run"],
      icon: Icons.outOfDate,
      run: go(`${stepPath(id, "run")}?start=out_of_date`),
    });
    for (const review of REVIEWS) {
      const step = steps.find((item) => item.key === review.step);
      if (step && step.status !== "off") {
        entries.push({
          id: `action:review-${review.kind}`,
          group: "actions",
          label: `Open review: ${review.kind}`,
          description: step.label,
          keywords: ["review", "accept", "reject"],
          icon: Icons.openReview,
          right: <StatusIcon status={toStatus(step.status, "board")} />,
          run: go(review.review ? reviewPath(id, review.kind) : stepPath(id, step.key)),
        });
      }
    }
  }
  entries.push({
    id: "action:failed-jobs",
    group: "actions",
    label: "Show failed jobs",
    description: "Activity, only the jobs that failed",
    keywords: ["errors", "problems", "activity"],
    icon: Icons.failed,
    run: go("/activity?status=failed"),
  });
  const nextScheme = computedScheme === "dark" ? "light" : "dark";
  entries.push({
    id: "action:switch-theme",
    group: "actions",
    label: "Switch theme",
    description: nextScheme === "dark" ? "To dark" : "To light",
    keywords: ["dark", "light", "mode", "colour", "color"],
    icon: nextScheme === "dark" ? Icons.themeDark : Icons.themeLight,
    run: () => setColorScheme(nextScheme),
  });
  entries.push({
    id: "action:system-theme",
    group: "actions",
    label: "Use the system theme",
    description: "Light or dark, as macOS is set",
    keywords: ["dark", "light", "mode", "auto"],
    icon: Icons.themeSystem,
    run: () => setColorScheme("auto"),
  });
  entries.push({
    id: "action:keyboard",
    group: "actions",
    label: "Keyboard shortcuts",
    keywords: ["keys", "help", "hotkeys"],
    icon: Icons.keyboard,
    right: <ShortcutHint shortcut="?" />,
    run: openKeyboardShortcuts,
  });

  // The open project: its overview, items, steps, settings and classic view.
  if (inProject) {
    entries.push({
      id: `step:${id}:overview`,
      group: "project",
      label: "Overview",
      description: project.data?.name,
      icon: Icons.overview,
      run: go(`/projects/${id}`),
    });
    for (const item of WORKSPACE_ITEMS) {
      entries.push({
        id: `step:${id}:${item.key}`,
        group: "project",
        label: item.label,
        description: "Project",
        keywords: [item.key.replaceAll("_", " ")],
        icon: WORKSPACE_ICONS[item.key] ?? Icons.steps,
        run: go(stepPath(id, item.key)),
      });
    }
    for (const step of orderedSteps(steps)) {
      entries.push(stepEntry(id, step, go(stepPath(id, step.key))));
    }
    entries.push(
      {
        id: `page:${id}:settings`,
        group: "project",
        label: "Project settings",
        description: project.data?.name,
        icon: Icons.settings,
        run: go(`/projects/${id}/settings`),
      },
      {
        id: `page:${id}:classic`,
        group: "project",
        label: "Classic view",
        description: "Every panel on one long page",
        icon: Icons.classicView,
        run: go(`/projects/${id}/classic`),
      },
    );

    // A scene opens its workspace in the inspector, over the scene list (UX-026).
    for (const scene of scenes.data?.latest?.scenes ?? []) {
      entries.push({
        id: `scene:${id}:${scene.id}`,
        group: "scenes",
        label: `Scene ${scene.index} · ${scene.title}`,
        description: scene.description,
        keywords: [scene.id, "scene"],
        icon: Icons.scenes,
        run: go(`${stepPath(id, "scene_discovery")}${sceneSearch(scene.id)}`),
      });
    }
  }

  // Every project; the open one says so.
  for (const item of projects.data ?? []) {
    entries.push({
      id: `project:${item.id}`,
      group: "projects",
      label: item.name,
      description: item.id === projectId ? "Open now" : undefined,
      keywords: ["project"],
      icon: Icons.projects,
      run: go(`/projects/${item.id}`),
    });
  }

  // Pages.
  entries.push(
    {
      id: "page:projects",
      group: "pages",
      label: "Projects",
      icon: Icons.projects,
      right: <ShortcutHint shortcut="g p" />,
      run: go("/projects"),
    },
    {
      id: "page:activity",
      group: "pages",
      label: "Activity",
      description: "Every job, running and done",
      keywords: ["jobs"],
      icon: Icons.activity,
      right: <ShortcutHint shortcut="g a" />,
      run: go("/activity"),
    },
    {
      id: "page:lab",
      group: "pages",
      label: "Lab",
      icon: Icons.lab,
      right: <ShortcutHint shortcut="g l" />,
      run: go("/lab"),
    },
    {
      id: "page:settings",
      group: "pages",
      label: "Settings",
      icon: Icons.settings,
      right: <ShortcutHint shortcut="g s" />,
      run: go("/settings"),
    },
    {
      id: "page:system-page",
      group: "pages",
      label: "System",
      description: "Checks, the remote server, background work and snapshots",
      keywords: ["health", "remote server", "gpu", "backend", "ffmpeg", "snapshots"],
      icon: Icons.systemStatus,
      run: go("/system"),
    },
    {
      id: "page:system",
      group: "pages",
      label: "System status",
      description: "Backend, files folder, FFmpeg, snapshots and the remote server",
      keywords: ["health", "remote server", "gpu", "backend"],
      icon: Icons.systemStatus,
      run: onSystemStatus,
    },
  );

  // Lab tabs.
  for (const tab of LAB_TABS) {
    entries.push({
      id: `lab:${tab.value}`,
      group: "lab",
      label: tab.label,
      description: "Lab",
      keywords: ["lab", tab.value],
      icon: Icons.lab,
      run: go(`/lab/${tab.value}`),
    });
  }

  // Settings groups, as the Settings page's navigation shows them (UX-028); the older tab names
  // and the section titles are keywords.
  for (const settingsGroup of buildSettingsGroups(settings.data?.settings ?? [])) {
    const group = settingsGroup.spec.id;
    entries.push({
      id: `settings:${group}`,
      group: "settings",
      label: group,
      description: "Settings",
      keywords: [
        "settings",
        "preferences",
        ...(settingsGroup.spec.aliases ?? []),
        ...settingsGroup.sections.map((section) => section.title),
      ],
      icon: Icons.settings,
      run: go(`/settings?tab=${encodeURIComponent(group)}`),
    });
  }

  return entries;
}
