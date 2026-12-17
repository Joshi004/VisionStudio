import { useMemo } from "react";
import { Button, Group, Menu, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";

import { useRenderScene, useSceneRenders } from "../../api/sceneRenders";
import { useCheckSilentSpeech, useGenerateSceneShots, usePushScene, useStopPush } from "../../api/shotTakes";
import { confirmThen } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { reviewPath, useReviewBulk } from "../../ui/review";
import { BulkActionBar, useSelection } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { stepPath } from "../board/boardSteps";
import { CLIPS_BULK } from "../review/clips/clipsAdapter";
import { useShotOpener } from "../story/shot/shotItem";
import { SceneStrip } from "../story/takes/SceneStrip";
import { ShotCard } from "../story/takes/ShotCard";
import { useShotItems, type ShotItem } from "../story/takes/shotItems";
import { itemName, retriesNote, useShotTakesActions } from "../story/takes/useShotTakesActions";
import classes from "./scenes.module.css";

type ShotsTabProps = { projectId: number; sceneId: string };

/** A shot is in the clips review when it has a take or a job: then it has something to watch. */
function reviewable(item: ShotItem): boolean {
  return item.entry.takes.length > 0 || item.entry.job !== null;
}

/**
 * The Shots tab of the scene workspace (UX-026): the scene's strip from the storyboard (UX-019),
 * with its counts, its video and its ⋯ (run, regenerate failed, generate missing, push, render),
 * and the shots as tiles that play a take where they are. A tile opens the shot in the inspector
 * (UX-020), its ⋯ the clips review; selecting tiles offers the storyboard's bulk actions.
 */
export function ShotsTab({ projectId, sceneId }: ShotsTabProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { items: allItems, takes } = useShotItems(projectId);
  const maxRetries = takes.data?.max_retries ?? 0;
  const actions = useShotTakesActions(projectId, maxRetries);
  const sceneRender = useSceneRenders(projectId).data?.scenes.find((one) => one.scene_id === sceneId);
  const renderScene = useRenderScene(projectId);
  const generateScene = useGenerateSceneShots(projectId);
  const pushScene = usePushScene(projectId);
  const stopPush = useStopPush(projectId);
  const checkSilentSpeech = useCheckSilentSpeech(projectId);
  const shotOpener = useShotOpener();

  const scene = takes.data?.entries.find((one) => one.id === sceneId);
  const items = useMemo(() => allItems.filter((item) => item.scene.id === sceneId), [allItems, sceneId]);
  const keys = useMemo(() => items.map((item) => item.key), [items]);
  const selection = useSelection<string, ShotItem>({ orderedKeys: keys, knownKeys: keys, items, keyOf: (item) => item.key });
  const selected = items.filter((item) => selection.has(item.key));
  const bulk = useReviewBulk({
    actions: CLIPS_BULK,
    noun: ["shot", "shots"],
    selected,
    keyOf: (item) => item.key,
    labelOf: itemName,
    runContext: { projectId, queryClient },
    onPending: (key, doing) => actions.mark(key, doing),
  });

  if (takes.isLoading) {
    return <SkeletonRows count={3} />;
  }
  if (takes.isError) {
    return <ErrorState size="sm" title="Could not load the shots" error={takes.error} onRetry={() => void takes.refetch()} retrying={takes.isRefetching} />;
  }
  if (!scene) {
    return (
      <EmptyState
        size="sm"
        title="No shots for this scene yet"
        description={takes.data?.blocked_reason ?? "The shots are planned in Plan the shots."}
        action={
          <Button component={Link} to={stepPath(projectId, "shot_plans")} variant="default" size="compact-sm">
            Open Plan the shots
          </Button>
        }
      />
    );
  }

  const pushed = takes.data?.pushed_scene_id === sceneId;
  let busy: string | null = null;
  if (generateScene.isPending) busy = "Starting its clips";
  else if (pushScene.isPending) busy = "Pushing";
  else if (stopPush.isPending) busy = "Ending the push";
  else if (renderScene.isPending) busy = "Starting the render";
  else if (checkSilentSpeech.isPending) busy = "Starting the speech check";

  const openInReview = (item: ShotItem) => void navigate(`${reviewPath(projectId, "clips", item.key)}&filter=all`);
  // As on the storyboard (UX-020): in the workspace a tile opens the shot in the inspector at its
  // takes (Back returns to this scene); the review stays in its ⋯. The classic view opens the review.
  const openShot = (item: ShotItem) => shotOpener.open(item.scene.id, item.entry.shot.id, "takes");
  const reviewItem = (item: ShotItem) =>
    reviewable(item) ? (
      <Menu.Item leftSection={<Icons.openReview size={ICON_SIZE.inline} />} onClick={() => openInReview(item)}>
        Open in the review
      </Menu.Item>
    ) : null;

  return (
    <>
      <Group justify="flex-end" mb="xs">
        <Button
          size="compact-sm"
          variant="default"
          component={Link}
          to={`${stepPath(projectId, "shot_generation")}?scene=${encodeURIComponent(sceneId)}`}
          leftSection={<Icons.open size={ICON_SIZE.inline} />}
        >
          Open in the storyboard
        </Button>
      </Group>
      <SceneStrip
        projectId={projectId}
        scene={scene}
        sceneItems={items}
        actions={actions}
        sceneRender={sceneRender}
        pushed={pushed}
        busy={busy}
        onGenerateMissing={() =>
          confirmThen(
            {
              title: `Generate the clips of scene ${scene.index}?`,
              body: `The video model makes a clip of each shot of “${scene.title}” that has no good clip yet, on the remote server, and the scene moves to the front of the queue. Earlier takes stay.${retriesNote(maxRetries)}`,
              cost: { remoteJobs: scene.summary.todo, remoteUnit: "clip" },
              confirmLabel: "Generate",
            },
            () => generateScene.mutate(scene.id),
          )
        }
        onPush={() => {
          stopPush.reset();
          pushScene.mutate(scene.id);
        }}
        onStopPush={() => {
          pushScene.reset();
          stopPush.mutate();
        }}
        onRender={() => renderScene.mutate(scene.id)}
        onCheckSilent={(count) =>
          confirmThen(
            {
              title: `Check the silent takes of scene ${scene.index} for speech?`,
              body: "Listens for speech in this scene's silent clips made before the check existed. It is a report: no clip is changed or made again.",
              cost: { remoteJobs: count, remoteUnit: "transcription" },
              confirmLabel: "Check",
            },
            () => checkSilentSpeech.mutate(scene.id),
          )
        }
      >
        {items.length === 0 ? (
          <Text size="sm" c="dimmed">
            No shots are planned for this scene yet.
          </Text>
        ) : (
          <div className={classes.shotGrid}>
            {items.map((item) => (
              <ShotCard
                key={item.key}
                item={item}
                actions={actions}
                selection={selection}
                words={[]}
                {...(shotOpener.inWorkspace
                  ? { onOpen: openShot, openHint: "Open the shot", openIcon: Icons.open, menuExtra: reviewItem(item) }
                  : { onOpen: reviewable(item) ? openInReview : undefined, openHint: "Open in the review" })}
              />
            ))}
          </div>
        )}
      </SceneStrip>
      <BulkActionBar selection={selection} actions={bulk.actions} />
      {bulk.dialog}
    </>
  );
}
