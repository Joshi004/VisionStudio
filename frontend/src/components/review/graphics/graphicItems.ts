import { useMemo } from "react";

import { useGraphicBriefs, type GraphicShot } from "../../../api/graphicBriefs";
import {
  useShotGraphics,
  type GraphicRef,
  type ShotGraphic,
  type ShotGraphicAttempt,
  type ShotGraphicEngine,
  type ShotGraphicOverlay,
} from "../../../api/shotGraphics";
import type { ReviewItemState } from "../../../ui/review";
import { attemptLabel } from "../../story/briefText";
import { reviewKey } from "../../story/reviewMarks";

/*
 * The graphics review's items (UX-017): every graphic shot and every graphic over the owner's
 * words, read from the Graphics step's state (`GET /graphics`) with the words around them from
 * the Graphic briefs step (`GET /graphic-briefs`). Shared by the review screen and the two
 * graphics steps' compact lists, so both name, order and count them the same way.
 */

/** One try of a graphic: an attempt of one of its versions (engines). */
export type GraphicTry = {
  attempt: ShotGraphicAttempt;
  engine: ShotGraphicEngine;
  /** "v3·2", with the engine's name first when the graphic has more than one. */
  label: string;
  /** The video the video of the project uses. */
  inUse: boolean;
};

export type GraphicItem = {
  /** `reviewKey`: "scene_id/shot/shot_4" or "scene_id/overlay/31-41"; the `?item=` value. */
  key: string;
  ref: GraphicRef;
  scene: { id: string; index: number | null; title: string };
  /** The graphic (a shot's, or an overlay's: the same fields). */
  graphic: ShotGraphic;
  /** Set for a graphic over the owner's words: its note, split and full-screen fields. */
  overlay: ShotGraphicOverlay | null;
  /** The same graphic in the Graphic briefs step: the words around it, its brief job. */
  brief: GraphicShot | null;
  /** Every try, oldest first: keys 1 to 9 use them in this order. */
  tries: GraphicTry[];
};

/** "Scene 3 · Meet Gemma 4 and Qwen4". */
export function sceneLabel(scene: { index: number | null; title: string }): string {
  return scene.index !== null ? `Scene ${scene.index} · ${scene.title}` : scene.title;
}

/** "Shot 4", or "Over the words" for a graphic the owner asked for over some words. */
export function graphicName(item: Pick<GraphicItem, "ref">): string {
  return item.ref.overlay ? "Over the words" : item.ref.itemId.replace("shot_", "Shot ");
}

function triesOf(graphic: ShotGraphic): GraphicTry[] {
  const several = graphic.engines.length > 1;
  const tries = graphic.engines.flatMap((engine) =>
    engine.attempts.map((attempt) => ({
      attempt,
      engine,
      label: `${several ? `${engine.label} ` : ""}${attemptLabel(attempt.brief.version, attempt.attempt)}`,
      inUse: graphic.used?.attempt_id === attempt.id,
    })),
  );
  return tries.sort(
    (a, b) =>
      a.engine.key.localeCompare(b.engine.key) ||
      a.attempt.brief.version - b.attempt.brief.version ||
      a.attempt.attempt - b.attempt.attempt,
  );
}

/** Where a graphic stands in the review (§4.14). */
export function graphicState(graphic: ShotGraphic): ReviewItemState {
  if (graphic.status === "working" || graphic.brief_status === "writing") return "working";
  if (graphic.reviewed) return "decided";
  if (graphic.review_lapsed) return "changed";
  if (graphic.status === "failed" || (graphic.used === null && graphic.last_error !== null)) return "failed";
  return "to_review";
}

/** The try the focus shows first: the one the video uses, else the newest with a video. */
export function defaultTry(item: GraphicItem): GraphicTry | undefined {
  return (
    item.tries.find((one) => one.inUse) ??
    [...item.tries].reverse().find((one) => one.attempt.url !== null) ??
    item.tries.at(-1)
  );
}

/** Why the newest brief cannot be drawn from again now, or null when it can. */
export function regenerateRefusal(graphic: ShotGraphic): string | null {
  if (graphic.status === "working") return "The graphic is being made. Wait for it to finish.";
  if (graphic.brief_status === "writing") return "Its brief is being written.";
  if (graphic.brief_id === null) return "There is no brief yet.";
  if (graphic.brief_status === "out_of_date") return "The brief is out of date: regenerate it with a note first.";
  if (graphic.brief_status !== "ready") return "The brief is not ready.";
  if (!graphic.can_run) return graphic.blocked_reason ?? "It cannot be made now.";
  return null;
}

/**
 * The graphics of a project as review items, in the plan's order: each scene's shots, then its
 * overlays.
 */
export function useGraphicItems(projectId: number) {
  const graphics = useShotGraphics(projectId);
  const briefs = useGraphicBriefs(projectId);
  const items = useMemo(() => {
    const briefOf = new Map<string, GraphicShot>();
    for (const scene of briefs.data?.scenes ?? []) {
      scene.shots.forEach((shot) => briefOf.set(reviewKey(scene.id, false, shot.id), shot));
      scene.overlays.forEach((overlay) => briefOf.set(reviewKey(scene.id, true, overlay.id), overlay));
    }
    const list: GraphicItem[] = [];
    for (const scene of graphics.data?.scenes ?? []) {
      const sceneInfo = { id: scene.id, index: scene.index, title: scene.title };
      const add = (graphic: ShotGraphic, overlay: ShotGraphicOverlay | null) => {
        const key = reviewKey(scene.id, overlay !== null, graphic.id);
        list.push({
          key,
          ref: { sceneId: scene.id, itemId: graphic.id, overlay: overlay !== null },
          scene: sceneInfo,
          graphic,
          overlay,
          brief: briefOf.get(key) ?? null,
          tries: triesOf(graphic),
        });
      };
      scene.shots.forEach((shot) => add(shot, null));
      scene.overlays.forEach((overlay) => add(overlay, overlay));
    }
    return list;
  }, [graphics.data, briefs.data]);
  return { items, graphics, briefs };
}
