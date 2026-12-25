import { isJobActive } from "../../../api/polling";
import type { ShotTake, ShotTakesEntry } from "../../../api/shotTakes";
import { formatSeconds } from "../../../format";
import type { ReviewItemState } from "../../../ui/review";

/*
 * The rules of the clips step, free of React (UX-019, split out of `ShotTakesPanel`): what a take
 * may be used for, what a shot's flags are, where a shot stands in the review, and how the heard
 * words set against the line. Shared by the storyboard, its list view and the clips review.
 */

/** What kind of difference "Score dialogue again" forgave, by the matching step. */
export const RULE_LABEL: Record<string, string> = {
  exact: "same words",
  numbers: "numbers",
  spelling: "UK and US spelling",
  homophones: "words that sound alike",
  short_line: "one close word on a short line",
  not_verifiable: "nothing heard on a very short line",
  warning: "with a warning, as an explainer's clip",
};

export type TakeProblem = { code: string; message: string };

/**
 * REV-001: what an explainer's take is used with although it is off: its frame count, then its
 * words heard. Empty for any other take.
 */
export function takeWarnings(take: ShotTake): TakeProblem[] {
  const frames = take.validation?.passed ? (take.validation.warnings ?? []) : [];
  const words = take.dialogue_check?.passed && take.dialogue_check.warn_only ? take.dialogue_check.problems : [];
  return [...frames, ...words];
}

/** The hover text of a warning: the problems, and what the owner can do. */
export function warningTitle(problems: TakeProblem[]): string {
  return [
    ...problems.map((problem) => problem.message),
    "On an explainer this only warns: the take is used and nothing is retried by itself. Regenerate the shot to try again.",
  ].join(" ");
}

/** The clip failed its technical check, or its dialogue did not match. */
export function failedACheck(take: ShotTake): boolean {
  return take.validation?.passed === false || take.dialogue_check?.passed === false;
}

/**
 * A take may be used once its checks are done, also one that failed a check: the owner may use
 * it anyway. A clip that passed its technical check still needs its dialogue checked.
 */
export function canSelect(take: ShotTake): boolean {
  if (take.state !== "ready" || take.selected || take.validation === null) {
    return false;
  }
  const dialoguePending = take.validation.passed && take.checks_speech && take.dialogue_check === null;
  return !dialoguePending;
}

/** Why this take cannot be used now, or null when it can. */
export function selectRefusal(take: ShotTake | undefined): string | null {
  if (take === undefined) return "There is no such take.";
  if (take.selected) return `Take ${take.take_number} is in use already.`;
  if (take.state === "generating") return `Take ${take.take_number} is being made.`;
  if (take.state === "failed") return `Take ${take.take_number} has no clip.`;
  if (take.state === "checking_dialogue") return `The speech of take ${take.take_number} is being checked.`;
  if (take.validation === null) return `Take ${take.take_number} has not been checked yet. Press Check takes.`;
  if (!canSelect(take)) return `The speech of take ${take.take_number} has not been checked yet.`;
  return null;
}

/** Whether a take can be put in use, and what its button says ("Use anyway" after a failed check). */
export function takeChoice(take: ShotTake): { label: string; anyway: boolean } | null {
  if (!canSelect(take)) return null;
  return failedACheck(take) ? { label: "Use anyway", anyway: true } : { label: "Use this take", anyway: false };
}

/** "2.33 s, 56 frames, 1344x768, with sound". */
export function clipText(take: ShotTake): string {
  const parts: string[] = [];
  if (take.duration_s !== null) parts.push(formatSeconds(take.duration_s, 2));
  if (take.frame_count !== null) parts.push(`${take.frame_count} frames`);
  if (take.width !== null && take.height !== null) parts.push(`${take.width}x${take.height}`);
  if (take.has_audio !== null) parts.push(take.has_audio ? "with sound" : "no sound");
  return parts.join(", ");
}

/** The frames per second of a take's clip, from its measured length; 24 when not measured. */
export function takeFps(take: ShotTake): number {
  if (take.frame_count !== null && take.duration_s !== null && take.duration_s > 0) {
    return Math.max(1, Math.round(take.frame_count / take.duration_s));
  }
  return 24;
}

/** What the newest take's failed check says, and where the automatic retries stand. */
export function failureLines(entry: ShotTakesEntry, maxRetries: number): { text: string; key: string }[] {
  const newest = entry.takes[0];
  if (entry.status !== "failed" || !newest || !newest.validation) {
    return [];
  }
  // The technical check failed, or, when it passed, the dialogue check did.
  const failed = !newest.validation.passed
    ? newest.validation
    : newest.dialogue_check?.passed === false
      ? newest.dialogue_check
      : null;
  if (failed === null) {
    return [];
  }
  const lines = failed.problems.map((problem) => ({ text: problem.message, key: problem.code }));
  if (newest.validation.kind === "plan") {
    lines.push({ text: "Another take cannot fix this. Regenerate this scene's shot plan.", key: "plan" });
  } else if (entry.needs_review) {
    lines.push({
      text: "Two takes in a row heard the same words, so no more takes are made by themselves.",
      key: "needs-review",
    });
  } else if (newest.retry_attempt >= maxRetries) {
    lines.push({
      text:
        maxRetries === 0
          ? "Automatic retries are off. Regenerate to try again."
          : `Retries used up (${newest.retry_attempt} of ${maxRetries}). Regenerate to try again.`,
      key: "retries",
    });
  }
  if (entry.takes.some(canSelect)) {
    lines.push({ text: "To use a clip as it is, press Use anyway on its take.", key: "use-anyway" });
  }
  return lines;
}

// --- A shot ------------------------------------------------------------------------------------

/** "Shot 4" for `shot_4`. */
export function shotLabel(shotId: string): string {
  return shotId.startsWith("shot_") ? `Shot ${shotId.slice("shot_".length)}` : shotId;
}

/** The take in use, or null. */
export function selectedTake(entry: ShotTakesEntry): ShotTake | null {
  return entry.takes.find((take) => take.selected) ?? null;
}

/** The take a tile or the review shows first: the one in use, else the newest with a clip. */
export function shownTake(entry: ShotTakesEntry): ShotTake | null {
  return selectedTake(entry) ?? entry.takes.find((take) => take.url !== null) ?? entry.takes[0] ?? null;
}

/** The takes oldest first: keys 1 to 9 and the take numbers then read the same way. */
export function takesInOrder(entry: ShotTakesEntry): ShotTake[] {
  return [...entry.takes].sort((a, b) => a.take_number - b.take_number);
}

/** The spoken lines of the shot (its words), or "" for a shot nobody speaks in. */
export function shotWords(entry: ShotTakesEntry): string {
  const take = shownTake(entry);
  return (take?.dialogue ?? []).map((line) => line.text).join(" ");
}

/** A take is being made, or its speech is being checked. */
export function isWorking(entry: ShotTakesEntry): boolean {
  return (
    isJobActive(entry.job) ||
    entry.takes.some((take) => take.state === "generating" || take.state === "checking_dialogue")
  );
}

/** No take in use, but one could be: the owner chooses (also "two takes heard the same words"). */
export function needsChoice(entry: ShotTakesEntry): boolean {
  return entry.needs_review || (selectedTake(entry) === null && entry.takes.some(canSelect));
}

/**
 * The words heard in the clip shown differ from the line (or words were heard in a silent shot).
 * Read from the take in use, else the newest checked take.
 */
export function heardDiffers(entry: ShotTakesEntry): boolean {
  const take = selectedTake(entry) ?? entry.takes.find((one) => one.dialogue_check !== null);
  const check = take?.dialogue_check ?? null;
  if (check === null) return false;
  if (check.mode === "silent") return check.heard_text.trim() !== "";
  return check.outcome !== "matched" && check.outcome !== "not_verifiable";
}

/** The take in use carries a warning: frames off, or words heard off on an explainer. */
export function hasWarnings(entry: ShotTakesEntry): boolean {
  const take = selectedTake(entry);
  return take !== null && takeWarnings(take).length > 0;
}

/** Nothing has been made for this shot yet, and nothing is being made. */
export function notMadeYet(entry: ShotTakesEntry): boolean {
  return entry.takes.length === 0 && (entry.job === null || !isJobActive(entry.job));
}

/**
 * Where a shot stands in the clips review (§4.14):
 * - `working`: a take is being made or checked;
 * - `failed`: the newest take failed a check, or the last try failed with no clip;
 * - `changed`: out of date (something the clip was made from changed);
 * - `to_review`: a choice is waiting (no take in use, two takes heard the same words, not checked);
 * - `decided`: a take is in use.
 */
export function clipState(entry: ShotTakesEntry): ReviewItemState {
  if (isWorking(entry)) return "working";
  if (entry.status === "failed" || (entry.takes.length === 0 && entry.job?.status === "failed")) return "failed";
  if (entry.status === "out_of_date") return "changed";
  if (needsChoice(entry) || entry.status === "unchecked" || selectedTake(entry) === null) return "to_review";
  return "decided";
}

/** The newest take that passed its checks and is not in use: what Enter uses in the review. */
export function nextGoodTake(entry: ShotTakesEntry): ShotTake | null {
  return entry.takes.find((take) => canSelect(take) && !failedACheck(take)) ?? null;
}

/** The newest take that failed a check and could be used anyway, when no good one waits. */
export function anywayTake(entry: ShotTakesEntry): ShotTake | null {
  if (nextGoodTake(entry) !== null) return null;
  return entry.takes.find((take) => canSelect(take) && failedACheck(take)) ?? null;
}

/** Why a new take of the shot cannot be started now, or null. */
export function generateRefusal(entry: ShotTakesEntry): string | null {
  if (isWorking(entry)) return "A take of this shot is being made or checked.";
  if (!entry.can_run) return entry.blocked_reason ?? "This shot cannot be generated now.";
  return null;
}

// --- The storyboard's filters ------------------------------------------------------------------

export const SHOT_FILTERS = [
  "all",
  "needs_choice",
  "failed",
  "out_of_date",
  "heard_differs",
  "warnings",
  "working",
  "not_made",
] as const;
export type ShotFilter = (typeof SHOT_FILTERS)[number];

export function inShotFilter(entry: ShotTakesEntry, filter: ShotFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "needs_choice":
      return needsChoice(entry);
    case "failed":
      return clipState(entry) === "failed";
    case "out_of_date":
      return entry.status === "out_of_date";
    case "heard_differs":
      return heardDiffers(entry);
    case "warnings":
      return hasWarnings(entry);
    case "working":
      return isWorking(entry);
    case "not_made":
      return notMadeYet(entry);
  }
}

// --- The heard words against the line ----------------------------------------------------------

export type DiffWord = { text: string; differs: boolean };

/** A word as the check compares it: lower case, letters and digits only. */
function normal(word: string): string {
  return word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * The line's words and the heard words, each marked where it has no partner in the other
 * (a longest common run of words, compared as the check does: case and punctuation ignored).
 */
export function heardDiff(line: string, heard: string): { line: DiffWord[]; heard: DiffWord[] } {
  const a = line.split(/\s+/).filter(Boolean);
  const b = heard.split(/\s+/).filter(Boolean);
  const na = a.map(normal);
  const nb = b.map(normal);
  // The table of the longest common subsequence, from the ends.
  const table: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] =
        na[i] !== "" && na[i] === nb[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const lineMarks = a.map((text) => ({ text, differs: normal(text) !== "" }));
  const heardMarks = b.map((text) => ({ text, differs: normal(text) !== "" }));
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (na[i] !== "" && na[i] === nb[j]) {
      lineMarks[i].differs = false;
      heardMarks[j].differs = false;
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return { line: lineMarks, heard: heardMarks };
}
