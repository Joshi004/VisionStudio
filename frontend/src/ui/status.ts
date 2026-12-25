/**
 * The one status dictionary (UI/UX revamp §4.11, D-6). Every status the app shows is one of
 * these keys, drawn by `StatusBadge` (the full form), `StatusDot` (dense lists) or `StatusIcon`.
 * A panel never defines its own status map: the backend's words are turned into a key here, by
 * `toStatus`.
 *
 * ```tsx
 * <StatusBadge status={toStatus(entry.status)} />
 * <StatusBadge status={toStatus(step.status, "board")} />
 * ```
 */
import { Icons } from "./icons";
import type { AppIcon } from "./icons";

export type StatusKey =
  | "done"
  | "running"
  | "queued"
  | "needs_you"
  | "problem"
  | "failed"
  | "out_of_date"
  | "ready"
  | "waiting"
  | "paused"
  | "off"
  | "cancelled"
  | "not_started"
  | "to_review"
  | "accepted"
  | "rejected"
  | "reviewed"
  | "changed"
  | "in_use"
  | "locked"
  | "warning";

/** How a key is drawn: a pale fill, an outline, or a pale fill that recedes. */
export type StatusTone = "light" | "outline" | "faint";

export type StatusSpec = {
  label: string;
  /** A Mantine colour name; its `-text` and `-light` variables follow the colour scheme. */
  color: string;
  tone: StatusTone;
  icon: AppIcon;
  /** True for `running`: the icon turns. */
  animated?: boolean;
  /** What the key means, for the gallery and the help. */
  meaning: string;
};

/** The dictionary of §4.11, in the order of the table there. */
export const STATUS: Record<StatusKey, StatusSpec> = {
  done: { label: "Done", color: "teal", tone: "light", icon: Icons.done, meaning: "finished and up to date" },
  running: {
    label: "Running",
    color: "iris",
    tone: "light",
    icon: Icons.running,
    animated: true,
    meaning: "a job is working on it",
  },
  queued: { label: "Queued", color: "gray", tone: "light", icon: Icons.queued, meaning: "waiting for a free slot" },
  needs_you: { label: "Needs you", color: "orange", tone: "light", icon: Icons.needsYou, meaning: "the owner must act" },
  problem: { label: "Problem", color: "red", tone: "light", icon: Icons.problem, meaning: "a step with failures or a block" },
  failed: { label: "Failed", color: "red", tone: "light", icon: Icons.failed, meaning: "a job or an item failed" },
  out_of_date: {
    label: "Out of date",
    color: "yellow",
    tone: "light",
    icon: Icons.outOfDate,
    meaning: "its inputs changed after it was made",
  },
  ready: { label: "Ready", color: "iris", tone: "outline", icon: Icons.ready, meaning: "can start now" },
  waiting: { label: "Waiting", color: "gray", tone: "light", icon: Icons.waiting, meaning: "waits for another step" },
  paused: { label: "Paused", color: "yellow", tone: "outline", icon: Icons.pause, meaning: "held back until someone continues it" },
  off: { label: "Off", color: "gray", tone: "faint", icon: Icons.off, meaning: "switched off for this project" },
  cancelled: { label: "Cancelled", color: "gray", tone: "faint", icon: Icons.cancelled, meaning: "a job stopped before it finished" },
  not_started: { label: "Not started", color: "gray", tone: "outline", icon: Icons.notStarted, meaning: "nothing made yet" },
  to_review: { label: "To review", color: "iris", tone: "light", icon: Icons.toReview, meaning: "waits for the owner's decision" },
  accepted: { label: "Accepted", color: "teal", tone: "light", icon: Icons.accepted, meaning: "a piece, clip or target approved" },
  rejected: { label: "Rejected", color: "red", tone: "light", icon: Icons.rejected, meaning: "a piece, clip or target turned down" },
  reviewed: { label: "Reviewed", color: "teal", tone: "outline", icon: Icons.reviewed, meaning: "a graphic the owner looked at" },
  changed: {
    label: "Changed since review",
    color: "yellow",
    tone: "light",
    icon: Icons.changed,
    meaning: "reviewed, but the thing the video uses changed",
  },
  in_use: { label: "In use", color: "teal", tone: "light", icon: Icons.inUse, meaning: "the take, try or version the video uses" },
  locked: { label: "Locked", color: "gray", tone: "light", icon: Icons.locked, meaning: "kept from automatic changes" },
  warning: { label: "Warning", color: "yellow", tone: "light", icon: Icons.warning, meaning: "usable, with a caveat" },
};

export const STATUS_KEYS = Object.keys(STATUS) as StatusKey[];

export function statusLabel(key: StatusKey): string {
  return STATUS[key].label;
}

// --- The backend's words ----------------------------------------------------------------------

/**
 * The words the API uses for an item's state, each onto its key. A word here means the same thing
 * wherever it appears; words that mean different things in different places are in `CONTEXTS`.
 */
const WORDS = {
  // Nothing made yet.
  none: "not_started",
  new: "not_started",
  todo: "not_started",
  not_started: "not_started",
  not_defined: "not_started",
  not_planned: "not_started",
  not_compiled: "not_started",
  not_extracted: "not_started",
  not_staged: "not_started",
  not_generated: "not_started",
  not_selected: "not_started",
  not_checked: "not_started",
  // Finished.
  done: "done",
  ready: "done",
  defined: "done",
  planned: "done",
  compiled: "done",
  extracted: "done",
  staged: "done",
  generated: "done",
  selected: "done",
  current: "done",
  processed: "done",
  succeeded: "done",
  completed: "done",
  timed: "done",
  consistent: "done",
  skipped: "done",
  brief_ready: "done",
  // Being made.
  running: "running",
  in_progress: "running",
  generating: "running",
  making: "running",
  working: "running",
  writing: "running",
  rendering: "running",
  checking: "running",
  checking_dialogue: "running",
  reconciling: "running",
  slicing: "running",
  speaking: "running",
  timing: "running",
  clips: "running",
  uploading: "running",
  processing: "running",
  finishing: "running",
  going: "running",
  making_voice: "running",
  writing_brief: "running",
  writing_prompt: "running",
  // Failed.
  failed: "failed",
  voice_failed: "failed",
  brief_failed: "failed",
  // Other states.
  out_of_date: "out_of_date",
  queued: "queued",
  pending: "queued",
  waiting: "waiting",
  paused: "paused",
  cancelled: "cancelled",
  off: "off",
  review: "to_review",
  to_review: "to_review",
  imported: "to_review",
  reviewed: "reviewed",
  accepted: "accepted",
  rejected: "rejected",
  locked: "locked",
  problem: "problem",
  mismatches: "problem",
  estimated: "warning",
  gave_up: "warning",
  unchecked: "warning",
  // Cannot start until something else exists (a voice with no character definition, a character
  // not linked to the library, a research round whose results have not come back).
  unavailable: "waiting",
  unlinked: "waiting",
  brief_written: "waiting",
} as const satisfies Record<string, StatusKey>;

/** Words whose meaning depends on where they appear. */
const CONTEXTS = {
  /** The board's step statuses (§4.11: `attention` is a problem, `owner` needs the owner). */
  board: {
    attention: "problem",
    owner: "needs_you",
    running: "running",
    out_of_date: "out_of_date",
    done: "done",
    ready: "ready",
    waiting: "waiting",
    off: "off",
  },
  /** Stored job statuses. */
  job: {
    queued: "queued",
    running: "running",
    succeeded: "done",
    failed: "failed",
    cancelled: "cancelled",
  },
  /** A job's stage, finer than its status. The stage's own words are a detail next to it. */
  jobStage: {
    waiting: "queued",
    paused: "paused",
    resubmitting: "queued",
    starting: "running",
    waiting_to_upload: "queued",
    uploading: "running",
    waiting_for_gpu: "queued",
    running_on_server: "running",
    fetching_result: "running",
    server_unreachable: "warning",
    not_found: "problem",
    running: "running",
    completed: "done",
    failed: "failed",
    cancelled: "cancelled",
  },
  /** A music trial: `ready` means made and waiting for the owner's verdict. */
  trial: {
    not_started: "not_started",
    running: "running",
    ready: "to_review",
    reviewed: "reviewed",
  },
  /** A sound kit source: `waiting` means made, and waiting for a free slot to be cut. */
  soundSource: {
    generating: "running",
    waiting: "queued",
    slicing: "running",
    done: "done",
    failed: "failed",
  },
  /** An AV test: `ready` means the clips are made and the render can start. */
  avTest: {
    speaking: "running",
    timing: "running",
    clips: "running",
    ready: "ready",
    rendering: "running",
    done: "done",
    failed: "failed",
  },
  /** A run of the whole story pipeline, lane by lane. */
  lane: {
    waiting: "waiting",
    going: "running",
    review: "needs_you",
    problem: "problem",
    done: "done",
  },
  /** A footage or evidence round: the owner's review is next once results are imported. */
  round: {
    brief_written: "waiting",
    imported: "to_review",
    reviewed: "reviewed",
  },
  /** A footage mark in a round. */
  footageMark: {
    owner_file: "done",
    reviewed: "reviewed",
    no_footage: "off",
    waiting: "waiting",
  },
  /** A full recording, or one part recorded again: `tight` waits for the owner's decisions. */
  recording: {
    transcribing: "running",
    transcription_failed: "failed",
    refused: "failed",
    tight: "needs_you",
    splitting: "running",
    split_failed: "failed",
    split: "done",
    accepted: "done",
  },
} as const satisfies Record<string, Record<string, StatusKey>>;

export type StatusWord = keyof typeof WORDS;
export type StatusContext = keyof typeof CONTEXTS;
export type ContextWord<C extends StatusContext> = keyof (typeof CONTEXTS)[C] & string;

/**
 * The key for a word the API uses. With a context, the context's meaning wins (the board's
 * `ready` can start, a take's `ready` is done). Typed so that a word the dictionary does not know
 * fails the type check; at run time an unknown word shows as `warning`.
 */
export function toStatus(word: StatusWord): StatusKey;
export function toStatus<C extends StatusContext>(word: ContextWord<C>, context: C): StatusKey;
export function toStatus(word: string, context?: StatusContext): StatusKey {
  if (context !== undefined) {
    const table = CONTEXTS[context] as Record<string, StatusKey>;
    if (Object.hasOwn(table, word)) {
      return table[word];
    }
  }
  const words = WORDS as Record<string, StatusKey>;
  return Object.hasOwn(words, word) ? words[word] : "warning";
}

// --- Research outcomes ------------------------------------------------------------------------

/**
 * What a research agent reported for an evidence claim or a footage mark. These say *what was
 * found*, so they keep their own words, each drawn as the key of the same meaning.
 */
const OUTCOMES = {
  found: { status: "done", label: "Found" },
  partial: { status: "warning", label: "Partly found" },
  not_found: { status: "off", label: "Nothing found" },
  contradicted: { status: "failed", label: "Contradicted" },
  blocked: { status: "problem", label: "Blocked" },
  no_result: { status: "off", label: "No result" },
  invalid: { status: "failed", label: "Unusable result" },
} as const satisfies Record<string, { status: StatusKey; label: string }>;

export type ResearchOutcome = { status: StatusKey; label: string };

/** A research outcome's key and words; an unknown outcome shows its own word as a warning. */
export function researchOutcome(word: string): ResearchOutcome {
  const outcomes = OUTCOMES as Record<string, ResearchOutcome>;
  return Object.hasOwn(outcomes, word) ? outcomes[word] : { status: "warning", label: word };
}

/** Every research outcome's words, for filters. */
export const RESEARCH_OUTCOME_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(OUTCOMES).map(([word, outcome]) => [word, outcome.label]),
);

export { StatusBadge, StatusDot, StatusIcon } from "./StatusBadge";
export type { StatusBadgeProps, StatusDotProps, StatusIconProps } from "./StatusBadge";
