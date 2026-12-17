// The rules of the render steps (UX-023), without React: scene markers on the finished video, the
// one-line facts of a render, and how a scene's renders stand.

import type { SceneRender, SceneRenderState } from "../../api/sceneRenders";
import type { StoryRender } from "../../api/storyRenders";
import { isJobActive } from "../../api/polling";
import { formatBytes, formatClock } from "../../format";
import type { MediaMarker } from "../../ui/media";
import { toStatus, type StatusKey } from "../../ui/status";

/**
 * Where each scene starts in a render, as markers on the player's track. The render lists the
 * take of every shot in timeline order with its frames, so a scene starts where its first shot
 * does. The frames are scaled to the video's length, so a small rounding difference cannot push
 * the last marker past the end. The first scene starts at 0 and gets no marker.
 */
export function sceneMarkers(render: StoryRender): MediaMarker[] {
  const total = render.takes.reduce((sum, take) => sum + take.frames, 0);
  const duration = render.duration_s;
  if (total <= 0 || duration === null || duration <= 0) {
    return [];
  }
  const markers: MediaMarker[] = [];
  let frames = 0;
  let scene: string | null = null;
  for (const take of render.takes) {
    if (take.scene_id !== scene) {
      if (scene !== null) {
        markers.push({ at: (frames / total) * duration, label: `Scene ${take.scene_index}` });
      }
      scene = take.scene_id;
    }
    frames += take.frames;
  }
  return markers;
}

/** "13:37 · 1920 × 1080 · 282.5 MB": a render's length, size on screen and file size. */
export function renderFacts(render: {
  duration_s: number | null;
  width: number | null;
  height: number | null;
  size_bytes: number;
}): string {
  const parts: string[] = [];
  if (render.duration_s !== null) {
    parts.push(formatClock(render.duration_s));
  }
  if (render.width !== null && render.height !== null) {
    parts.push(`${render.width} × ${render.height}`);
  }
  parts.push(formatBytes(render.size_bytes));
  return parts.join(" · ");
}

/** How a scene's renders stand, for its tile on Render the scenes. */
export function sceneRenderStatus(scene: SceneRenderState): { status: StatusKey; detail: string | null } {
  if (isJobActive(scene.job)) {
    return { status: "running", detail: "The scene is being rendered." };
  }
  if (scene.job?.status === "failed") {
    return {
      status: "failed",
      detail: `The last scene render failed: ${scene.job.error ?? "the job failed."}`,
    };
  }
  const newest: SceneRender | undefined = scene.renders[0];
  if (newest === undefined) {
    return {
      status: "not_started",
      detail: scene.can_render ? null : scene.blocked_reason,
    };
  }
  const status = toStatus(newest.status);
  if (status === "out_of_date" && newest.reasons.length > 0) {
    return {
      status,
      detail:
        newest.reasons.length === 1
          ? newest.reasons[0]
          : `${newest.reasons[0]} And ${newest.reasons.length - 1} more.`,
    };
  }
  return { status, detail: null };
}

/** A short line about why an older render is out of date, for its tooltip. */
export function reasonsDetail(reasons: readonly string[]): string | undefined {
  if (reasons.length === 0) {
    return undefined;
  }
  return reasons.length === 1
    ? reasons[0]
    : `${reasons.length} things changed since it was made, such as: ${reasons[0]}`;
}
