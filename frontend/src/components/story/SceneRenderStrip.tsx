import { useEffect, useRef } from "react";
import { Group, Text } from "@mantine/core";
import { Link, useSearchParams } from "react-router";

import { useSceneRenders, type SceneRenderState } from "../../api/sceneRenders";
import { formatClock } from "../../format";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { SkeletonCards } from "../../ui/Skeletons";
import { StatusDot } from "../../ui/StatusBadge";
import { statusLabel } from "../../ui/status";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { stepPath } from "../board/boardSteps";
import { sceneRenderStatus } from "./renderModel";
import classes from "./finish.module.css";

type SceneRenderStripProps = {
  projectId: number;
  /** Draw a "Scene renders" heading (the classic view, under the video). */
  withTitle?: boolean;
};

/** Where a scene's tile leads: its row in the storyboard (Generate the clips). */
function storyboardPath(projectId: number, sceneId: string): string {
  return `${stepPath(projectId, "shot_generation")}?scene=${encodeURIComponent(sceneId)}`;
}

/** "14 of 14 scenes rendered · 2 out of date". */
function summary(scenes: readonly SceneRenderState[]): string {
  const statuses = scenes.map((scene) => sceneRenderStatus(scene).status);
  const rendered = scenes.filter((scene) => scene.renders.length > 0).length;
  const parts = [`${rendered} of ${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"} rendered`];
  const count = (key: string) => statuses.filter((status) => status === key).length;
  if (count("out_of_date") > 0) parts.push(`${count("out_of_date")} out of date`);
  if (count("running") > 0) parts.push(`${count("running")} rendering`);
  if (count("failed") > 0) parts.push(`${count("failed")} failed`);
  return parts.join(" · ");
}

function SceneTile({ projectId, scene, focused }: { projectId: number; scene: SceneRenderState; focused: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null);
  // Opened from the Overview's scene matrix (`?scene=`): this scene is brought into view.
  useEffect(() => {
    if (focused) {
      ref.current?.scrollIntoView({ block: "center" });
    }
  }, [focused]);
  const newest = scene.renders[0];
  const { status, detail } = sceneRenderStatus(scene);
  const length = newest?.duration_s ?? scene.planned_seconds;
  const label = statusLabel(status);
  return (
    <Link
      ref={ref}
      to={storyboardPath(projectId, scene.scene_id)}
      className={classes.sceneTile}
      data-focused={focused || undefined}
      aria-label={`Scene ${scene.index}, ${scene.title}: ${label}. Open it in Generate the clips.`}
    >
      <div className={classes.sceneFrame}>
        {newest?.poster_url ? (
          <img src={newest.poster_url} alt="" loading="lazy" className={classes.poster} />
        ) : (
          <span className={classes.posterEmpty}>
            <Icons.render size={ICON_SIZE.header} />
          </span>
        )}
        {newest?.duration_s != null && (
          <span className={`${classes.sceneLength} ${classes.timeStamp}`}>{formatClock(newest.duration_s)}</span>
        )}
      </div>
      <div className={classes.sceneTileBody}>
        <span className={classes.sceneTitle}>
          <span className={classes.sceneIndex}>{scene.index}</span>
          <span className={classes.sceneTitleText} title={scene.title}>
            {scene.title}
          </span>
        </span>
        <Group gap={6} wrap="nowrap">
          <StatusDot status={status} detail={detail ?? undefined} />
          <span className={classes.sceneMeta}>
            {newest === undefined
              ? label
              : `${label} · render ${newest.render_number}${scene.renders.length > 1 ? ` of ${scene.renders.length}` : ""}`}
            {newest === undefined && length !== null ? ` · ${formatClock(length)} planned` : ""}
          </span>
        </Group>
      </div>
    </Link>
  );
}

/**
 * The scene renders as one strip of tiles, in the story's order (UX-023): each scene's newest
 * poster, length and status. A tile opens the scene in the storyboard (Generate the clips), where
 * it is played and rendered again, so there is no second set of players here.
 */
export function SceneRenderStrip({ projectId, withTitle = false }: SceneRenderStripProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useSceneRenders(projectId);
  const [params] = useSearchParams();
  const focusedScene = params.get("scene");
  if (isError) {
    return (
      <ErrorState
        size="sm"
        title="Could not load the scene renders"
        error={error}
        onRetry={refetch}
        retrying={isRefetching}
      />
    );
  }
  if (isLoading || data === undefined) {
    return <SkeletonCards count={8} cols={4} mediaRatio={16 / 9} lines={1} />;
  }
  const scenes = data.scenes;
  const anyRendered = scenes.some((scene) => scene.renders.length > 0 || scene.job !== null);
  if (!anyRendered) {
    return withTitle ? null : (
      <EmptyState
        icon={Icons.render}
        title="No scene renders yet"
        description="A scene is rendered from its row in Generate the clips, to watch it before the whole video."
        framed
      />
    );
  }
  return (
    <section aria-label="Scene renders">
      <Group justify={withTitle ? "space-between" : "flex-start"} mb="xs" gap="xs">
        {withTitle && <Text fw={600}>Scene renders</Text>}
        <Text size="sm" c="dimmed">
          {summary(scenes)}
        </Text>
      </Group>
      <div className={classes.sceneStrip}>
        {scenes.map((scene) => (
          <SceneTile key={scene.scene_id} projectId={projectId} scene={scene} focused={scene.scene_id === focusedScene} />
        ))}
      </div>
    </section>
  );
}
