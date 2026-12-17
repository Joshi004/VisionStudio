import { useMemo, useRef, useState } from "react";
import { Alert, Button, Group, Menu, Paper, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useRunScenes,
  useSaveScenes,
  useSceneVersion,
  useScenes,
  type SceneItem,
} from "../../api/scenes";
import { useStoryBible } from "../../api/storyBible";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ArtifactViewer } from "./ArtifactViewer";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { ScenesEditor } from "./ScenesEditor";
import { PaidButton } from "../../ui/PaidButton";
import { useUrlParam } from "../../ui/useUrlState";
import type { Cost } from "../../ui/cost";
import { stepHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";
import { EmptyState } from "../../ui/EmptyState";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { OutOfDateNotice, PanelHeader, StepToolbar } from "../../ui/step";
import { useOptionalRunDrawer } from "../run/runDrawer";
import { RunDrawerScope } from "../run/RunDrawerProvider";
import { byId, useEntityList } from "../entities/useEntityList";
import { matchScene, SCENE_PARAM, usePointedRow } from "../scenes/sceneList";
import { useSceneOpener } from "../scenes/sceneOpener";
import { SceneStageLine } from "../scenes/SceneStageLine";
import { useSceneStages } from "../scenes/sceneStages";
import { SceneWorkspace } from "../scenes/SceneWorkspace";
import { VersionSelect } from "./VersionSelect";

/** Finding the scenes is one paid model job. */
const RUN_COST: Cost = { paidJobs: 1 };

type ScenesPanelProps = {
  projectId: number;
  /** Whether the project has a saved story. The scenes are found in the saved text. */
  hasStory: boolean;
};

/** The scene's exact slice of the story. */
function SceneText({ scene }: { scene: SceneItem }) {
  return (
    <Paper withBorder p="sm" radius="sm">
      <Stack gap={6}>
        <Text size="xs" c="dimmed">
          Opens with: {scene.starts_with}
        </Text>
        <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {scene.text.trim()}
        </Text>
      </Stack>
    </Paper>
  );
}

type SceneListProps = {
  projectId: number;
  scenes: readonly SceneItem[];
  /** An older version is shown: its rows unfold their text instead of opening the workspace. */
  older: boolean;
};

/**
 * The scene list (UX-026): one row per scene with where it stands stage by stage (B-4); a row
 * opens the scene workspace in the inspector, a stage opens it at that tab. Selected scenes can
 * be run again from the start-a-run drawer. `?scene=` scrolls to and marks a scene.
 */
function SceneList({ projectId, scenes, older }: SceneListProps) {
  const opener = useSceneOpener();
  const stages = useSceneStages(projectId);
  const runDrawer = useOptionalRunDrawer();
  const [pointed] = useUrlParam("scene", SCENE_PARAM);
  const [search, setSearch] = useState("");
  const [textOpen, setTextOpen] = useState<string | null>(null);
  const shown = useMemo(() => scenes.filter((scene) => matchScene(scene, search)), [scenes, search]);
  const listRef = useRef<HTMLDivElement>(null);
  const open = (id: string) => (older ? setTextOpen((current) => (current === id ? null : id)) : opener.open(id, "definition"));
  const list = useEntityList(listRef, shown, byId, open);
  const pointedRef = usePointedRow(pointed, shown.length > 0);

  return (
    <>
      <StepToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search the scenes", matched: shown.length, total: scenes.length }}
        select={!older && shown.length > 1 ? <SelectAllHeader selection={list.selection} noun="scenes" /> : undefined}
      />
      {shown.length === 0 && <EmptyState size="sm" title="No scene matches" description="Clear the search to see every scene." />}
      {shown.length > 0 && (
        <EntityList ref={listRef} aria-label="Scenes">
          {shown.map((scene) => (
            <EntityRow
              key={scene.id}
              ref={scene.id === pointed ? pointedRef : undefined}
              noPicture
              title={scene.title}
              subtitle={`Scene ${scene.index}`}
              description={scene.description}
              more={
                <>
                  {!older && (
                    <Menu.Item leftSection={<Icons.open size={ICON_SIZE.button} />} onClick={() => opener.open(scene.id, "definition")}>
                      Open the scene
                    </Menu.Item>
                  )}
                  <Menu.Item
                    leftSection={<Icons.preview size={ICON_SIZE.button} />}
                    onClick={() => setTextOpen((current) => (current === scene.id ? null : scene.id))}
                  >
                    {textOpen === scene.id ? "Hide the text" : "Show the text"}
                  </Menu.Item>
                  {!older && runDrawer !== null && (
                    <Menu.Item
                      leftSection={<Icons.run size={ICON_SIZE.button} />}
                      onClick={() => runDrawer.open("scenes", { scenes: [scene.id] })}
                    >
                      Run this scene…
                    </Menu.Item>
                  )}
                </>
              }
              selection={older ? undefined : { selection: list.selection, itemKey: scene.id, label: `Scene ${scene.index}: ${scene.title}` }}
              onOpen={() => open(scene.id)}
              active={opener.isActive(scene.id) || scene.id === pointed}
              focused={list.keyboard.focusedKey === scene.id}
            >
              {!older && <SceneStageLine stages={stages.stagesOf(scene.id)} onPick={(tab) => opener.open(scene.id, tab)} />}
              {textOpen === scene.id && <SceneText scene={scene} />}
              {!older && opener.inline?.id === scene.id && (
                <SceneWorkspace projectId={projectId} sceneId={scene.id} tab={opener.inline.tab} onTab={opener.setInlineTab} withTabs />
              )}
            </EntityRow>
          ))}
        </EntityList>
      )}
      {!older && (
        <BulkActionBar
          selection={list.selection}
          actions={[
            {
              id: "run",
              label: "Run these scenes…",
              icon: Icons.run,
              applies: list.selected.length,
              noneReason: runDrawer === null ? "Runs start from the project's page." : "Select scenes first.",
              onRun: () => runDrawer?.open("scenes", { scenes: list.selected.map((scene) => scene.id) }),
            },
          ]}
        />
      )}
    </>
  );
}

/**
 * The scene discovery stage: a Run / Re-run button, the state of the job, the version picker
 * and the list of scenes that was found. It follows the discovery panels (characters and
 * environments) and runs beside them. Each scene shows the exact slice of the story it owns;
 * the slices of all the scenes, joined in order, are the whole story.
 */
export function ScenesPanel({ projectId, hasStory }: ScenesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useScenes(projectId);
  const bible = useStoryBible(projectId);
  const run = useRunScenes(projectId);
  const save = useSaveScenes(projectId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // The version the user picked. Until they pick one, the newest is shown.
  const [picked, setPicked] = useState<number | null>(null);

  const latest = data?.latest ?? null;
  const shownVersion = picked ?? latest?.version ?? null;
  const viewingOlder = latest !== null && shownVersion !== latest.version;
  const olderVersion = useSceneVersion(projectId, viewingOlder ? shownVersion : null);
  const shown = viewingOlder ? (olderVersion.data ?? null) : latest;

  const job = data?.job ?? null;
  const active = isJobActive(job);

  // Why the button cannot be used yet. The server refuses the same cases.
  let blocker: string | null = null;
  if (!hasStory) {
    blocker = "Save the story text first: the scenes are found in the saved text.";
  } else if (bible.data && bible.data.latest === null) {
    blocker = "Generate the Story Bible first: the scenes are found with its help.";
  } else if (bible.data?.out_of_date) {
    blocker = "The Story Bible is out of date. Regenerate it first.";
  }

  const startRun = (confirmReplaceManual: boolean) => {
    // A new version is on its way: show it when it arrives.
    setPicked(null);
    run.mutate({ confirmReplaceManual });
  };

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Scenes"
        help={stepHelp("scene_discovery")}
        updatedAt={dataUpdatedAt}
        blocked={blocker}
        primary={
          <PaidButton
            cost={RUN_COST}
            confirm={{
              title: latest ? "Regenerate the scenes?" : "Generate the scenes?",
              body: latest
                ? "The model divides the saved story into scenes again, as a new version. Earlier versions stay."
                : "The model divides the saved story into its scenes.",
              confirmLabel: latest ? "Regenerate" : "Generate",
            }}
            askInstead={data?.needs_confirmation ? () => setConfirming(true) : undefined}
            onConfirm={() => startRun(false)}
            loading={run.isPending || active}
            disabled={
              blocker !== null || isLoading || isError || bible.isLoading || bible.isError || editing
            }
          >
            {latest ? "Regenerate" : "Generate"}
          </PaidButton>
        }
        secondary={
          <Button
            variant="default"
            onClick={() => {
              save.reset();
              setPicked(null);
              setEditing(true);
            }}
            disabled={!hasStory || editing || latest === null || active}
          >
            Edit
          </Button>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the scenes"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {((data && data.versions.length > 1) || (job && job.status !== "succeeded")) && (
        <Group gap="sm">
          {data && data.versions.length > 1 && (
            <VersionSelect versions={data.versions} value={shownVersion} onChange={setPicked} />
          )}
          {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" title="The last run failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {data?.out_of_date && !viewingOlder && (
        <OutOfDateNotice
          message="The story or the Story Bible has changed since these scenes were made."
          hint="Regenerate them to make new ones."
        />
      )}

      {editing && latest && (
        <Paper withBorder p="md">
          <ScenesEditor
            initial={latest.scenes}
            saving={save.isPending}
            error={save.error}
            onSave={(scenes) => save.mutate(scenes, { onSuccess: () => setEditing(false) })}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {shown && !editing && (
        <ArtifactViewer
          title="Scenes found"
          version={shown.version}
          source={shown.source}
          jobId={shown.job_id}
          createdAt={shown.created_at}
        >
          <RunDrawerScope projectId={projectId}>
            <SceneList projectId={projectId} scenes={shown.scenes} older={viewingOlder} />
          </RunDrawerScope>
        </ArtifactViewer>
      )}
      {viewingOlder && olderVersion.isError && (
        <ErrorState
          size="sm"
          title="Could not load the version"
          error={olderVersion.error}
          onRetry={() => void olderVersion.refetch()}
          retrying={olderVersion.isRefetching}
        />
      )}
      <ReplaceManualModal
        opened={confirming}
        title="Regenerate the scenes?"
        what="The newest list of scenes"
        confirmLabel="Regenerate"
        cost={RUN_COST}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          startRun(true);
        }}
      />
    </Stack>
  );
}
