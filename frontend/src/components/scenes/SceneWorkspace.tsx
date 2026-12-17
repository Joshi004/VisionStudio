import { Text } from "@mantine/core";

import { useScenes } from "../../api/scenes";
import { useInspector } from "../board/useInspector";
import { useProjectIdParam } from "../entities/entityTabs";
import { LooksTab, SpeechTab } from "./otherTabs";
import { SceneStageLine } from "./SceneStageLine";
import { SCENE_TABS, useSceneStages, type SceneTab } from "./sceneStages";
import { ShotsTab } from "./ShotsTab";
import { DefinitionTab, EventsTab, StagingTab } from "./stageTabs";
import classes from "./scenes.module.css";

function asTab(value: string): SceneTab {
  return SCENE_TABS.some((tab) => tab.value === value) ? (value as SceneTab) : "definition";
}

type HeadProps = { projectId: number; sceneId: string; tab: SceneTab; onTab: (tab: SceneTab) => void };

/** The scene's one line and where it stands in each tab (B-4); a stage opens its tab. */
function SceneHead({ projectId, sceneId, tab, onTab }: HeadProps) {
  const scene = useScenes(projectId).data?.latest?.scenes.find((item) => item.id === sceneId);
  const stages = useSceneStages(projectId).stagesOf(sceneId);
  return (
    <div className={classes.head}>
      {scene && (
        <Text size="sm" c="dimmed">
          {scene.description}
        </Text>
      )}
      <SceneStageLine stages={stages} current={tab} onPick={onTab} />
    </div>
  );
}

function TabBody({ projectId, sceneId, tab }: { projectId: number; sceneId: string; tab: SceneTab }) {
  switch (tab) {
    case "definition":
      return <DefinitionTab projectId={projectId} sceneId={sceneId} />;
    case "events":
      return <EventsTab projectId={projectId} sceneId={sceneId} />;
    case "staging":
      return <StagingTab projectId={projectId} sceneId={sceneId} />;
    case "looks":
      return <LooksTab projectId={projectId} sceneId={sceneId} />;
    case "speech":
      return <SpeechTab projectId={projectId} sceneId={sceneId} />;
    case "shots":
      return <ShotsTab projectId={projectId} sceneId={sceneId} />;
  }
}

/**
 * The scene workspace (UX-026): one scene as one place, its definition, events, looks and states,
 * staging, speech and shots in tabs, with characters, places and events by name. It is the
 * project inspector's `scene:<id>` (the inspector draws the tabs).
 */
export function SceneWorkspace({
  projectId,
  sceneId,
  tab,
  onTab,
}: {
  projectId: number;
  sceneId: string;
  tab: string;
  onTab: (tab: SceneTab) => void;
}) {
  const current = asTab(tab);
  return (
    <>
      <SceneHead projectId={projectId} sceneId={sceneId} tab={current} onTab={onTab} />
      <div style={{ marginTop: "var(--mantine-spacing-md)" }}>
        <TabBody projectId={projectId} sceneId={sceneId} tab={current} />
      </div>
    </>
  );
}

/** The inspector's body for `scene:<id>`. Loaded when first opened. */
export function SceneInspectorBody({ id, tab }: { id: string; tab: string }) {
  const projectId = useProjectIdParam();
  const inspector = useInspector();
  return <SceneWorkspace projectId={projectId} sceneId={id} tab={tab} onTab={inspector.setTab} />;
}
