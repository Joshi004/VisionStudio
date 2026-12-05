import type {
  MusicPlanAnchor,
  MusicPlanAnchorInput,
  MusicPlanCue,
  MusicPlanTimeline,
} from "../../api/musicPlan";

/** Seconds as `m:ss`. */
export function formatSeconds(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export const KIND_LABELS: Record<string, string> = {
  score: "Score",
  bed: "Ambience bed",
  point: "Point sound",
  hit: "Hit",
  silence: "Silence",
};

export const MAKER_LABELS: Record<string, string> = {
  ace_step: "ACE-Step",
  stable_audio_3: "Stable Audio 3",
  h3: "H3",
};

export const JOIN_LABELS: Record<string, string> = {
  crossfade: "crossfade",
  under_cover: "under cover",
  through_silence: "through silence",
  hard_cut: "hard cut",
};

export const START_STYLE_LABELS: Record<string, string> = {
  fade_in: "fade in",
  hard_start: "hard start",
  rise_from_ambience: "rise out of the ambience",
};

export const END_STYLE_LABELS: Record<string, string> = {
  fade_out: "fade out",
  hard_stop: "hard stop",
  musical_ending: "musical ending",
  sting: "sting",
};

export const RELATION_LABELS: Record<string, string> = {
  before: "before",
  just_before: "just before",
  on: "on",
  after: "after",
  under: "under",
};

/** Colours of the strip, by kind of cue (Mantine colour names). */
export const KIND_COLORS: Record<string, string> = {
  score: "blue",
  bed: "teal",
  point: "orange",
  hit: "red",
  silence: "gray",
};

/** A short readable name for a reference of the timeline (`unit:s1/su_2`, `shot:...`). */
export function refLabel(timeline: MusicPlanTimeline, ref: string): string {
  const scene = timeline.scenes.find((item) => item.ref === ref);
  if (scene) return `scene "${scene.title}"`;
  const unit = timeline.units.find((item) => item.ref === ref);
  if (unit) {
    const who = unit.speaker ? `${unit.speaker}: ` : "";
    return `line ${who}"${shorten(unit.text, 50)}"`;
  }
  const shot = timeline.shots.find((item) => item.ref === ref);
  if (shot) return `${shot.ref.split(":")[1]} (${shorten(shot.description, 40)})`;
  const event = timeline.events.find((item) => item.ref === ref);
  if (event) {
    return `${event.type.replace("_", " ")} ${event.ref.split(":")[1]}${
      event.description ? ` (${shorten(event.description, 40)})` : ""
    }`;
  }
  return ref;
}

export function shorten(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** The nominal second of an anchor against a timeline, as the server works it out, or null. */
export function anchorSeconds(
  timeline: MusicPlanTimeline,
  anchor: Pick<MusicPlanAnchorInput, "ref" | "edge" | "relation">,
): number | null {
  const span =
    timeline.scenes.find((item) => item.ref === anchor.ref) ??
    timeline.shots.find((item) => item.ref === anchor.ref) ??
    timeline.units.find((item) => item.ref === anchor.ref) ??
    timeline.events.find((item) => item.ref === anchor.ref);
  if (!span) return null;
  if (anchor.relation === "under") return (span.start_s + span.end_s) / 2;
  return anchor.edge === "start" ? span.start_s : span.end_s;
}

/** "under line "Arjun?" (1:02)" for the plan text. */
export function describeAnchor(timeline: MusicPlanTimeline, anchor: MusicPlanAnchor): string {
  const relation = RELATION_LABELS[anchor.relation] ?? anchor.relation;
  const edge = anchor.relation === "under" ? "" : ` the ${anchor.edge} of`;
  return `${relation}${edge} ${refLabel(timeline, anchor.ref)}`;
}

/** The first and last second a cue covers. A point sound or hit has one moment. */
export function cueSpan(cue: MusicPlanCue): { start: number; end: number } {
  const start = (cue.start ?? cue.at)?.seconds ?? 0;
  const end = (cue.end ?? cue.at)?.seconds ?? start;
  return { start, end };
}

// How far a line may stick out of a cue's span before it counts as only partly under it.
const LINE_TOLERANCE_S = 0.05;

export type CueLine = {
  ref: string;
  text: string;
  /** The line starts before the cue or ends after it. */
  partial: boolean;
  /** The plan raises the music in the pause after this line (an explainer's post). */
  riseAfter: boolean;
};

export type CueSceneLines = {
  sceneId: string;
  title: string;
  lines: CueLine[];
};

/**
 * The spoken lines a cue plays under, grouped by scene, in time order. A point sound or hit has
 * only the line that holds its moment.
 */
export function cueLines(timeline: MusicPlanTimeline, cue: MusicPlanCue): CueSceneLines[] {
  const { start, end } = cueSpan(cue);
  const postAfter = new Set((cue.posts ?? []).map((post) => post.after));
  const sceneTitles = new Map(timeline.scenes.map((scene) => [scene.id, scene.title]));

  const overlapping = timeline.units
    .filter((unit) =>
      cue.at
        ? unit.start_s <= start && start <= unit.end_s
        : unit.end_s > start + LINE_TOLERANCE_S && unit.start_s < end - LINE_TOLERANCE_S,
    )
    .sort((a, b) => a.start_s - b.start_s);

  const groups: CueSceneLines[] = [];
  for (const unit of overlapping) {
    let group = groups.find((item) => item.sceneId === unit.scene_id);
    if (!group) {
      group = {
        sceneId: unit.scene_id,
        title: sceneTitles.get(unit.scene_id) ?? unit.scene_id,
        lines: [],
      };
      groups.push(group);
    }
    group.lines.push({
      ref: unit.ref,
      text: unit.text,
      partial:
        !cue.at &&
        (unit.start_s < start - LINE_TOLERANCE_S || unit.end_s > end + LINE_TOLERANCE_S),
      riseAfter: postAfter.has(unit.ref),
    });
  }
  return groups;
}

/** The cue as one line of the plan: where it sits in time. */
export function cueTimes(cue: MusicPlanCue): string {
  const { start, end } = cueSpan(cue);
  return cue.at ? formatSeconds(start) : `${formatSeconds(start)} to ${formatSeconds(end)}`;
}
