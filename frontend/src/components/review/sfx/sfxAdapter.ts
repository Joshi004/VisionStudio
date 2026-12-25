import { useMemo } from "react";

import {
  requestLockSoundEffectTake,
  requestRejectSoundEffectTake,
  requestRunSoundEffects,
  requestSelectSoundEffectTake,
  useSoundEffects,
  type SoundEffect,
  type SoundEffectTake,
} from "../../../api/soundEffects";
import { SoundDetails, SoundFocus } from "../music/ListenViews";
import { makeListenAdapter, type ListenKind } from "../music/listenAdapter";
import { SOUND_TAKE_FOCUS, type ListenApi, type ListenItem, type ListenTake } from "../music/listenItems";

/*
 * The sound effects review (UX-022): the project's own sounds (the sound played at every piece
 * of evidence) with their takes (`GET /sound-effects`). The same listening focus, decisions and
 * list as the music; a sound has no place in the story of its own, so the focus leaves it out.
 */

const GROUP = { id: "sounds", label: "Sound effects" };

function toTake(take: SoundEffectTake, index: number): ListenTake {
  return {
    id: take.id,
    label: `Take ${index + 1}${take.round > 1 ? ` · round ${take.round}` : ""}`,
    url: take.run?.url ?? null,
    duration: take.run?.duration_s ?? null,
    waiting: take.status === "generating" || take.status === "checking",
    status: take.status,
    selected: take.selected,
    selectedBy: take.selected_by,
    locked: take.locked,
    rejected: take.rejected,
    rejectNote: take.reject_note,
    current: true,
    inherited: false,
    checkPassed: take.check === null ? null : take.check.passed,
    problems: take.problems,
    seed: take.seed,
    fields: take.fields,
    requestedS: take.requested_s,
    run: take.run,
  };
}

function toItem(sound: SoundEffect): ListenItem {
  const modelLabel = sound.takes.find((take) => take.run !== null)?.run?.model_label ?? null;
  return {
    key: sound.role,
    id: sound.role,
    kind: "sounds",
    label: sound.label,
    words:
      sound.role === "evidence"
        ? "The sound played as each piece of evidence comes on screen."
        : "The sound of the graphics.",
    group: GROUP,
    takes: sound.takes.map(toTake),
    selectedTakeId: sound.selected_take_id,
    locked: sound.locked,
    active: sound.active,
    outOfDate: false,
    reasons: [],
    lastError: sound.last_error,
    blockedReason: sound.blocked_reason,
    // A sound can always be made again in a new round, unless its take is locked.
    action: sound.action ?? (sound.locked ? null : "regenerate"),
    needsConfirmation: false,
    job: sound.prompt_job,
    meta: [`Round ${sound.round}`, modelLabel, sound.retries_used > 0 ? `${sound.retries_used} retries` : null]
      .filter(Boolean)
      .join(" · "),
    place: null,
    previewCueId: null,
  };
}

/** The project's sound effects as listening items (only when the project needs them). */
export function useSoundItems(projectId: number) {
  const sounds = useSoundEffects(projectId);
  const items = useMemo(
    () => (sounds.data?.wanted ? sounds.data.sounds.map(toItem) : []),
    [sounds.data],
  );
  return { items, sounds };
}

export const SOUNDS_API: ListenApi = {
  select: requestSelectSoundEffectTake,
  lock: requestLockSoundEffectTake,
  reject: requestRejectSoundEffectTake,
  run: (queryClient, projectId, item) => requestRunSoundEffects(queryClient, projectId, item.id as SoundEffect["role"]),
  rejectCost: { paidCalls: 1, remoteJobs: 1, remoteUnit: "set of takes", remoteUnitPlural: "sets of takes" },
  runCost: { paidCalls: 1, remoteJobs: 1, remoteUnit: "set of takes", remoteUnitPlural: "sets of takes" },
};

function useItems(projectId: number) {
  const { items, sounds } = useSoundItems(projectId);
  const data = sounds.data;
  return {
    items,
    isLoading: sounds.isLoading,
    error: sounds.error,
    refetch: () => void sounds.refetch(),
    empty:
      data !== undefined && !data.sound_effects
        ? { title: "Sound effects are off for this project", description: "Turn them on in the project settings to make them." }
        : data !== undefined && !data.wanted
          ? {
              title: "Nothing to review",
              description: "The project has no evidence, so it needs no sound of its own. Its graphics sound from the sound kit.",
            }
          : null,
  };
}

const SOUNDS: ListenKind = {
  kind: "sounds",
  title: "Sound effects",
  noun: ["sound", "sounds"],
  stepKey: "sound_effects",
  useItems,
  api: SOUNDS_API,
  rejectDescription:
    "Say what is wrong with the sound. The model reads your note, the prompt and what was measured, writes a new prompt, and new takes are made from it. The rejected take stays.",
  store: SOUND_TAKE_FOCUS,
  Focus: SoundFocus,
  Details: SoundDetails,
};

export const sfxAdapter = makeListenAdapter(SOUNDS);
