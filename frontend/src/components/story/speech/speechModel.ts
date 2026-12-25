import type { SpeechSceneAudio, SpeechTake, SpeechUnitAudio, TakeSource } from "../../../api/speechAudio";
import { isPoorMatch } from "../../../api/speechAudio";
import type { SpeechUnitsEntry } from "../../../api/speechUnits";
import { toStatus, type StatusKey } from "../../../ui/status";

/** The three steps the speech workspace serves (`board/StepPanel.tsx`). */
export type SpeechPart = "units" | "synthesis" | "timings";

export type WordTiming = NonNullable<SpeechUnitAudio["word_timing"]>;

/** One scene of the list: its words and plan, its speech, and where it stands for the open step. */
export type SpeechScene = {
  id: string;
  index: number;
  title: string;
  entry: SpeechUnitsEntry;
  audio: SpeechSceneAudio | undefined;
  status: StatusKey;
  /** The status in a few exact words, for the tooltip ("Words timed, 62% matched"). */
  detail: string | undefined;
  /** The measured length of its speech, else the plan's estimate, in seconds. */
  seconds: number | null;
  measured: boolean;
  /** Something here waits for the owner: out of date, failed, not made, a poor match. */
  needsLook: boolean;
};

/** The recorded and the generated take of a scene of a recorded project, whichever is in use. */
export function takesOf(scene: SpeechSceneAudio | undefined): {
  recorded: SpeechTake | null;
  generated: SpeechTake | null;
  inUse: TakeSource;
} {
  if (scene === undefined || scene.take === null) {
    return { recorded: null, generated: null, inUse: "generated" };
  }
  const source = scene.take_source;
  return source === "recorded"
    ? { recorded: scene.take, generated: scene.other_take, inUse: source }
    : { recorded: scene.other_take, generated: scene.take, inUse: source };
}

/** True when a take has stored audio that can be heard. */
export function hasAudio(take: SpeechTake | null): take is SpeechTake & { audio: NonNullable<SpeechTake["audio"]> } {
  return take !== null && take.audio !== null;
}

/** Why a word timing needs a look, in a few words, or null when it is fine. */
export function timingProblem(timing: WordTiming | null): string | null {
  if (timing === null) {
    return null;
  }
  if (timing.status === "failed") {
    return "the word timing failed";
  }
  if (timing.status === "estimated") {
    return `too few words matched (${timing.match_percent ?? 0}% of ${timing.threshold ?? 0}% needed), so the times are estimated`;
  }
  if (isPoorMatch(timing)) {
    return `only ${timing.match_percent}% of the words matched (${timing.threshold}% expected); check the captions around misheard words`;
  }
  return null;
}

/** A word timing as a status: timed is done, a poor match or an estimate is a warning. */
export function timingStatus(timing: WordTiming | null): { status: StatusKey; detail?: string } {
  if (timing === null || timing.status === "none") {
    return { status: "waiting", detail: "The words are timed once the speech is made" };
  }
  const problem = timingProblem(timing);
  if (problem !== null && timing.status !== "failed") {
    return { status: "warning", detail: problem };
  }
  if (timing.status === "failed") {
    return { status: "failed", detail: timing.error ?? undefined };
  }
  return {
    status: toStatus(timing.status),
    detail: timing.match_percent !== null ? `${timing.match_percent}% of the words matched` : undefined,
  };
}

/** Where the units of a scene that speaks unit by unit stand, as one status. */
function unitsStatus(units: readonly SpeechUnitAudio[]): StatusKey {
  if (units.length === 0) {
    return "not_started";
  }
  const statuses = units.map((unit) => toStatus(unit.status));
  for (const key of ["failed", "running", "out_of_date", "not_started"] as const) {
    if (statuses.includes(key)) {
      return key;
    }
  }
  return statuses.every((status) => status === "done") ? "done" : statuses[0];
}

function speechStatus(audio: SpeechSceneAudio | undefined): { status: StatusKey; detail?: string } {
  if (audio === undefined) {
    return { status: "waiting" };
  }
  if (audio.take !== null) {
    const take = audio.take;
    return {
      status: toStatus(take.status),
      detail: take.status === "unavailable" ? (take.blocked_reason ?? undefined) : undefined,
    };
  }
  const made = audio.units.filter((unit) => unit.audio !== null).length;
  return { status: unitsStatus(audio.units), detail: `${made} of ${audio.units.length} units spoken` };
}

function wordsStatus(audio: SpeechSceneAudio | undefined): { status: StatusKey; detail?: string } {
  if (audio === undefined) {
    return { status: "waiting" };
  }
  if (audio.take !== null) {
    return timingStatus(audio.take.word_timing);
  }
  const timings = audio.units.map((unit) => timingStatus(unit.word_timing));
  for (const key of ["failed", "warning", "running", "waiting"] as const) {
    const found = timings.find((timing) => timing.status === key);
    if (found !== undefined) {
      return found;
    }
  }
  return timings[0] ?? { status: "waiting" };
}

function measuredLength(audio: SpeechSceneAudio | undefined): number | null {
  if (audio === undefined) {
    return null;
  }
  if (audio.take !== null) {
    return audio.take.audio?.measured_seconds ?? null;
  }
  const made = audio.units.filter((unit) => unit.audio !== null);
  return made.length === 0 ? null : made.reduce((sum, unit) => sum + (unit.audio?.measured_seconds ?? 0), 0);
}

function estimatedLength(entry: SpeechUnitsEntry): number | null {
  if (entry.units === null) {
    return null;
  }
  return Math.round(entry.units.units.reduce((sum, unit) => sum + unit.estimated_seconds, 0) * 10) / 10;
}

const LOOK_STATUSES: readonly StatusKey[] = ["failed", "problem", "out_of_date", "not_started", "warning", "needs_you"];

/** Every scene with where it stands for the open step, in the order of the scenes. */
export function speechScenes(
  part: SpeechPart,
  entries: readonly SpeechUnitsEntry[],
  audioByScene: Readonly<Record<string, SpeechSceneAudio>>,
): SpeechScene[] {
  return entries.map((entry) => {
    const audio = audioByScene[entry.id];
    const shown =
      part === "units"
        ? { status: toStatus(entry.status), detail: entry.blocked_reason ?? undefined }
        : part === "synthesis"
          ? speechStatus(audio)
          : wordsStatus(audio);
    const measured = measuredLength(audio);
    return {
      id: entry.id,
      index: entry.index,
      title: entry.title,
      entry,
      audio,
      status: shown.status,
      detail: shown.detail,
      seconds: measured ?? estimatedLength(entry),
      measured: measured !== null,
      needsLook: LOOK_STATUSES.includes(shown.status) && entry.blocked_reason === null,
    };
  });
}

/** The units text of a scene's plan, as one line for the search. */
export function sceneSearchText(scene: SpeechScene): string {
  return [scene.title, ...(scene.entry.units?.units.map((unit) => unit.text) ?? [])].join(" ");
}
