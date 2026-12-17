import { useState } from "react";
import { Stack, Text } from "@mantine/core";

import { useDiscovery } from "../../api/discovery";
import { useProject } from "../../api/projects";
import { useSaveSceneDefinition, useSceneDefinitions } from "../../api/sceneDefinitions";
import { useSaveSceneEvents, useSceneEvents } from "../../api/sceneEvents";
import { useScenes } from "../../api/scenes";
import { useSaveSceneStaging, useSceneStaging } from "../../api/sceneStaging";
import { Disclosure } from "../../ui/Disclosure";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { SkeletonRows } from "../../ui/Skeletons";
import { SceneDefinitionEditor } from "../story/SceneDefinitionEditor";
import { SceneDefinitionView } from "../story/SceneDefinitionView";
import { SceneEventsEditor } from "../story/SceneEventsEditor";
import { SceneEventsView } from "../story/SceneEventsView";
import { SceneStagingEditor } from "../story/SceneStagingEditor";
import { SceneStagingView } from "../story/SceneStagingView";
import { StageSection } from "./StageSection";
import { useDefinitionRunner, useEventsRunner, useStagingRunner } from "./stageActions";
import { useStoryNames } from "./storyNamesData";
import classes from "./scenes.module.css";

type TabProps = { projectId: number; sceneId: string };

type QueryLike = {
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
  isRefetching: boolean;
};

/** The loading, error and "no such scene" states of a tab. */
function TabState({ query, what, found }: { query: QueryLike; what: string; found: boolean }) {
  if (query.isLoading) {
    return <SkeletonRows count={4} />;
  }
  if (query.isError) {
    return <ErrorState size="sm" title={`Could not load ${what}`} error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />;
  }
  if (!found) {
    return <EmptyState size="sm" title="This scene is not in the newest scenes" description="Find the scenes again, or open another scene." />;
  }
  return null;
}

/** The scene's own slice of the story, folded. */
function SceneText({ projectId, sceneId }: TabProps) {
  const scene = useScenes(projectId).data?.latest?.scenes.find((item) => item.id === sceneId);
  if (!scene) {
    return null;
  }
  return (
    <Disclosure label="The scene's text">
      <Stack gap={4}>
        <Text size="xs" c="dimmed">
          Opens with: {scene.starts_with}
        </Text>
        <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {scene.text.trim()}
        </Text>
      </Stack>
    </Disclosure>
  );
}

/** The Definition tab: the scene's story context, place, time, characters and mood; editable. */
export function DefinitionTab({ projectId, sceneId }: TabProps) {
  const query = useSceneDefinitions(projectId);
  const runner = useDefinitionRunner(projectId);
  const save = useSaveSceneDefinition(projectId);
  const names = useStoryNames(projectId);
  const characters = useDiscovery(projectId, "characters").data?.latest?.items ?? [];
  const environments = useDiscovery(projectId, "environments").data?.latest?.items ?? [];
  const [editing, setEditing] = useState(false);
  const entry = query.data?.entries.find((item) => item.id === sceneId);

  const state = <TabState query={query} what="the scene definitions" found={entry !== undefined} />;
  if (!entry) {
    return state;
  }
  return (
    <Stack gap="md">
      <StageSection
        title="Definition"
        entry={entry}
        runner={runner}
        editable={entry.definition !== null}
        editing={editing}
        onEdit={() => {
          save.reset();
          setEditing(true);
        }}
        onClose={() => setEditing(false)}
        projectBlocked={query.data?.blocked_reason ?? null}
      >
        {editing && entry.definition !== null ? (
          <div className={classes.editor}>
            <SceneDefinitionEditor
              initial={entry.definition}
              characters={characters}
              environments={environments}
              saving={save.isPending}
              error={save.error}
              onSave={(definition) => save.mutate({ sceneId, definition }, { onSuccess: () => setEditing(false) })}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : entry.definition !== null ? (
          <SceneDefinitionView definition={entry.definition} names={names} />
        ) : (
          <Text size="sm" c="dimmed">
            Not defined yet.
          </Text>
        )}
      </StageSection>
      <SceneText projectId={projectId} sceneId={sceneId} />
    </Stack>
  );
}

/** The Events tab: what happens in the scene, in order; editable and sortable. */
export function EventsTab({ projectId, sceneId }: TabProps) {
  const query = useSceneEvents(projectId);
  const runner = useEventsRunner(projectId);
  const save = useSaveSceneEvents(projectId);
  const names = useStoryNames(projectId);
  const speechMode = useProject(projectId).data?.speech_mode ?? "both";
  const [editing, setEditing] = useState(false);
  const entry = query.data?.entries.find((item) => item.id === sceneId);

  const state = <TabState query={query} what="the scene events" found={entry !== undefined} />;
  if (!entry) {
    return state;
  }
  const count = entry.events?.events.length ?? 0;
  return (
    <StageSection
      title={entry.events !== null ? `Events · ${count}` : "Events"}
      entry={entry}
      runner={runner}
      editable={entry.events !== null}
      editing={editing}
      onEdit={() => {
        save.reset();
        setEditing(true);
      }}
      onClose={() => setEditing(false)}
      projectBlocked={query.data?.blocked_reason ?? null}
    >
      {editing && entry.events !== null ? (
        <div className={classes.editor}>
          <SceneEventsEditor
            speechMode={speechMode}
            initial={entry.events.events}
            characters={query.data?.characters ?? []}
            saving={save.isPending}
            error={save.error}
            onSave={(events) => save.mutate({ sceneId, events }, { onSuccess: () => setEditing(false) })}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : entry.events !== null ? (
        <SceneEventsView events={entry.events} names={names} />
      ) : (
        <Text size="sm" c="dimmed">
          No events yet.
        </Text>
      )}
    </StageSection>
  );
}

/** The Staging tab: who stands where, with names, zones and events by name; editable. */
export function StagingTab({ projectId, sceneId }: TabProps) {
  const query = useSceneStaging(projectId);
  const runner = useStagingRunner(projectId);
  const save = useSaveSceneStaging(projectId);
  const names = useStoryNames(projectId);
  const events = useSceneEvents(projectId).data?.entries.find((item) => item.id === sceneId)?.events?.events ?? [];
  const [editing, setEditing] = useState(false);
  const entry = query.data?.entries.find((item) => item.id === sceneId);

  const state = <TabState query={query} what="the scene staging" found={entry !== undefined} />;
  if (!entry) {
    return state;
  }
  const environments = query.data?.environments ?? [];
  // The editor offers the zones of the place the staging was written for.
  const zoneIds = new Set(entry.staging?.placements.map((item) => item.zone));
  const environment = environments.find((item) => item.zones.some((zone) => zoneIds.has(zone.id))) ?? environments[0] ?? null;
  return (
    <StageSection
      title="Staging"
      entry={entry}
      runner={runner}
      editable={entry.staging !== null}
      editing={editing}
      onEdit={() => {
        save.reset();
        setEditing(true);
      }}
      onClose={() => setEditing(false)}
      projectBlocked={query.data?.blocked_reason ?? null}
    >
      {editing && entry.staging !== null ? (
        <div className={classes.editor}>
          <SceneStagingEditor
            initial={entry.staging}
            characters={query.data?.characters ?? []}
            environment={environment}
            events={events}
            saving={save.isPending}
            error={save.error}
            onSave={(staging) => save.mutate({ sceneId, staging }, { onSuccess: () => setEditing(false) })}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : entry.staging !== null ? (
        <SceneStagingView staging={entry.staging} names={names} environments={environments} events={events} />
      ) : (
        <Text size="sm" c="dimmed">
          Not staged yet.
        </Text>
      )}
    </StageSection>
  );
}
