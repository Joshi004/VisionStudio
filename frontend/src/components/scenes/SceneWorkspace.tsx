import { Paper, Tabs, Text } from "@mantine/core";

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
 * staging, speech and shots in tabs, with characters, places and events by name. In the project's
 * workspace it is the inspector's `scene:<id>` (the inspector draws the tabs); in the classic view
 * it unfolds under the scene's row with its own tabs (`withTabs`).
 */
export function SceneWorkspace({
  projectId,
  sceneId,
  tab,
  onTab,
  withTabs = false,
}: {
  projectId: number;
  sceneId: string;
  tab: string;
  onTab: (tab: SceneTab) => void;
  withTabs?: boolean;
}) {
  const current = asTab(tab);
  const body = (
    <>
      <SceneHead projectId={projectId} sceneId={sceneId} tab={current} onTab={onTab} />
      <div style={{ marginTop: "var(--mantine-spacing-md)" }}>
        <TabBody projectId={projectId} sceneId={sceneId} tab={current} />
      </div>
    </>
  );
  if (!withTabs) {
    return body;
  }
  return (
    <Paper withBorder p="md" mt="xs">
      <Tabs value={current} onChange={(value) => value !== null && onTab(asTab(value))} mb="sm">
        <Tabs.List>
          {SCENE_TABS.map((entry) => (
            <Tabs.Tab key={entry.value} value={entry.value}>
              {entry.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
      {body}
    </Paper>
  );
}

/** The inspector's body for `scene:<id>`. Loaded when first opened. */
export function SceneInspectorBody({ id, tab }: { id: string; tab: string }) {
  const projectId = useProjectIdParam();
  const inspector = useInspector();
  return <SceneWorkspace projectId={projectId} sceneId={id} tab={tab} onTab={inspector.setTab} />;
}
