import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Box,
  Button,
  Collapse,
  Group,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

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
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import type { Cost } from "../../ui/cost";
import { stepHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";
import { OutOfDateNotice, PanelHeader } from "../../ui/step";
import { VersionSelect } from "./VersionSelect";

/** Finding the scenes is one paid model job. */
const RUN_COST: Cost = { paidJobs: 1 };

type ScenesPanelProps = {
  projectId: number;
  /** Whether the project has a saved story. The scenes are found in the saved text. */
  hasStory: boolean;
};

/** The scene the address points at (`?scene=s4`): the command palette opens a scene with it. */
const SCENE_PARAM = urlParam.string();

/**
 * One scene: its title, id and description, and the exact slice of the story it owns. The
 * scene the address points at is scrolled to and tinted.
 */
function SceneRow({ scene, pointed }: { scene: SceneItem; pointed: boolean }) {
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (pointed) {
      row.current?.scrollIntoView({ block: "center" });
    }
  }, [pointed]);
  return (
    <Box
      ref={row}
      mx={-8}
      px={8}
      py={4}
      bdrs="md"
      bg={pointed ? "var(--mantine-color-iris-light)" : undefined}
      aria-current={pointed ? "true" : undefined}
    >
      <Stack gap={4}>
        <Group align="flex-start" wrap="nowrap" gap="sm">
          <Badge variant="light" color="gray" style={{ flexShrink: 0 }}>
            {scene.index}
          </Badge>
          <Stack gap={0} style={{ flexGrow: 1 }}>
            <Group gap="xs">
              <Text size="sm" fw={500}>
                {scene.title}
              </Text>
              <Badge variant="outline" color="gray" style={{ textTransform: "none" }}>
                {scene.id}
              </Badge>
            </Group>
            <Text size="sm" c="dimmed">
              {scene.description}
            </Text>
          </Stack>
          <Button
            size="compact-xs"
            variant="default"
            style={{ flexShrink: 0 }}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Hide the text" : "Show the text"}
          </Button>
        </Group>
        <Collapse expanded={open}>
          <Paper withBorder p="sm" radius="sm" ml={34}>
            <Stack gap={6}>
              <Text size="xs" c="dimmed">
                Opens with: {scene.starts_with}
              </Text>
              <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {scene.text.trim()}
              </Text>
            </Stack>
          </Paper>
        </Collapse>
      </Stack>
    </Box>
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
  const [pointedScene] = useUrlParam("scene", SCENE_PARAM);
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
          <Stack gap="sm">
            {shown.scenes.map((scene) => (
              <SceneRow key={scene.id} scene={scene} pointed={scene.id === pointedScene} />
            ))}
          </Stack>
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
