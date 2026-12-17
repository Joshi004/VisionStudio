import { useMemo } from "react";

import { useMusicPlan, type MusicPlanCue, type MusicPlanTimeline } from "../../../api/musicPlan";
import {
  requestLockMusicTake,
  requestRejectMusicTake,
  requestRunMusicTakes,
  requestSelectMusicTake,
  useMusicTakes,
  type MusicTake,
  type MusicTakeItem,
} from "../../../api/musicTakes";
import { KIND_LABELS, cueLines, cueSpan } from "../../music/musicPlanView";
import { MusicDetails, MusicFocus } from "./ListenViews";
import { makeListenAdapter, type ListenKind } from "./listenAdapter";
import { MUSIC_TAKE_FOCUS, type ListenApi, type ListenItem, type ListenTake } from "./listenItems";

/*
 * The music review (UX-022): every cue and hit of the newest music plan with its takes
 * (`GET /music-takes`), placed in the story by the plan (`GET /music-plan`). Shared by the review
 * screen and the Music takes step's list.
 */

/** "cue_3" → "Cue 3". */
export function cueName(id: string): string {
  return id.replace(/^cue_/, "Cue ").replaceAll("_", " ");
}

function takeLabel(take: MusicTake): string {
  const base = take.wording !== null ? `Wording ${take.wording}` : "Rewritten prompt";
  return take.round > 1 ? `${base} · round ${take.round}` : base;
}

function toTake(take: MusicTake): ListenTake {
  return {
    id: take.id,
    label: takeLabel(take),
    url: take.run?.url ?? null,
    duration: take.run?.duration_s ?? null,
    waiting: take.status === "generating" || take.status === "checking",
    status: take.status,
    selected: take.selected,
    selectedBy: take.selected_by,
    locked: take.locked,
    rejected: take.rejected,
    rejectNote: take.reject_note,
    current: take.current,
    inherited: take.inherited,
    checkPassed: take.check === null ? null : take.check.passed,
    problems: take.problems,
    seed: take.seed,
    fields: take.fields,
    requestedS: take.requested_s,
    run: take.run,
  };
}

/** The scene a second falls in: the queue's group. */
function sceneAt(timeline: MusicPlanTimeline | null, seconds: number): { id: string; label: string } {
  const scenes = timeline?.scenes ?? [];
  const index = scenes.findIndex((scene) => seconds >= scene.start_s && seconds < scene.end_s);
  const at = index >= 0 ? index : scenes.length - 1;
  if (at < 0) return { id: "music", label: "Music" };
  return { id: scenes[at].id, label: `Scene ${at + 1} · ${scenes[at].title}` };
}

function toItem(item: MusicTakeItem, cue: MusicPlanCue | null, timeline: MusicPlanTimeline | null): ListenItem {
  const span = cue !== null ? cueSpan(cue) : null;
  const modelLabel = item.takes.find((take) => take.run !== null)?.run?.model_label ?? item.model;
  const kind = KIND_LABELS[item.kind] ?? item.kind;
  const meta = [kind, modelLabel, item.requested_s !== null ? `${Math.round(item.requested_s)} s asked for` : null, item.retries_used > 0 ? `${item.retries_used} retries` : null]
    .filter(Boolean)
    .join(" · ");
  return {
    key: item.id,
    id: item.id,
    kind: "music",
    label: item.role === "hit" ? `Hit · ${cueName(item.cue_id)}` : `${cueName(item.cue_id)} · ${kind}`,
    words: item.summary,
    group: span !== null ? sceneAt(timeline, span.start) : { id: "music", label: "Music" },
    takes: item.takes.map(toTake),
    selectedTakeId: item.selected_take_id,
    locked: item.locked,
    active: item.active,
    outOfDate: item.out_of_date,
    reasons: item.reasons,
    lastError: item.last_error,
    blockedReason: item.blocked_reason,
    action: item.action,
    needsConfirmation: item.needs_confirmation,
    job: item.rewrite_job,
    meta,
    place:
      span !== null && timeline !== null && cue !== null
        ? { start: span.start, end: span.end, moment: Boolean(cue.at), total: timeline.total_s, lines: cueLines(timeline, cue) }
        : null,
    previewCueId: item.role === "hit" ? null : item.cue_id,
  };
}

/** The music takes of a project as listening items, in story order. */
export function useMusicItems(projectId: number) {
  const takes = useMusicTakes(projectId);
  const plan = useMusicPlan(projectId);
  const items = useMemo(() => {
    const data = takes.data;
    if (data === undefined) return [];
    const latest = plan.data?.latest ?? null;
    // The plan places the cues only when it is the version the takes were made for.
    const matches = latest !== null && latest.version === data.plan_version;
    const timeline = matches ? latest.timeline : null;
    const list = data.items.map((item) =>
      toItem(item, matches ? (latest.content.cues.find((cue) => cue.id === item.cue_id) ?? null) : null, timeline),
    );
    return list
      .map((item, index) => ({ item, index }))
      .sort((a, b) => (a.item.place?.start ?? 0) - (b.item.place?.start ?? 0) || a.index - b.index)
      .map(({ item }) => item);
  }, [takes.data, plan.data]);
  return { items, takes, plan };
}

export const MUSIC_API: ListenApi = {
  select: requestSelectMusicTake,
  lock: requestLockMusicTake,
  reject: requestRejectMusicTake,
  run: (queryClient, projectId, item) =>
    requestRunMusicTakes(queryClient, projectId, { itemId: item.id, confirmReplaceOwner: item.needsConfirmation }),
  rejectCost: { paidCalls: 1, remoteJobs: 1, remoteUnit: "take" },
  runCost: { remoteJobs: 1, remoteUnit: "set of takes", remoteUnitPlural: "sets of takes" },
};

function useItems(projectId: number) {
  const { items, takes } = useMusicItems(projectId);
  const off = takes.data !== undefined && !takes.data.music_enabled;
  return {
    items,
    isLoading: takes.isLoading,
    error: takes.error,
    refetch: () => void takes.refetch(),
    empty: off
      ? { title: "Music is off for this project", description: "Turn it on in the project settings to make it." }
      : items.length === 0 && takes.data !== undefined
        ? {
            title: "No music takes yet",
            description: "Takes are recorded for each cue once the cues are detailed. Generate them from the Music takes step.",
          }
        : null,
  };
}

const MUSIC: ListenKind = {
  kind: "music",
  title: "Music",
  noun: ["cue", "cues"],
  stepKey: "music_generation",
  useItems,
  api: MUSIC_API,
  rejectDescription:
    "Say what is wrong with the sound. The model reads your note, the prompt and what was measured, writes a new prompt, and a new take is made from it. The rejected take stays in the Music lab.",
  store: MUSIC_TAKE_FOCUS,
  Focus: MusicFocus,
  Details: MusicDetails,
};

export const musicAdapter = makeListenAdapter(MUSIC);
