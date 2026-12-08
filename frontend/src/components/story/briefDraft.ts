import type { GraphicBriefScene, GraphicShot, GraphicShotBrief } from "../../api/graphicBriefs";
import { isJobActive } from "../../api/polling";
import { reviewKey } from "./reviewMarks";

/*
 * A graphic's brief while the owner edits it by hand (REV-007,
 * `Review_usability_implementation_phases.md` §4.6). The editor (`BriefEditorModal.tsx`) holds a
 * draft; the server checks the saved brief with the same rules as the model's
 * (`graphics_brief_writer.check_brief`) and answers with its sentence when one is broken. The
 * rules here only grey Save and the Add buttons early, so a mistake is seen before the round trip.
 */

type Content = GraphicShotBrief["content"];
export type BriefKind = Content["kind"];
export type FactUnit = Content["facts"][number]["unit"];
export type FactScale = Content["facts"][number]["scale"];
export type DerivedOp = Content["derived"][number]["op"];

export type FactDraft = {
  id: string;
  label: string;
  /** A number, or "" while the box is empty. */
  value: number | "";
  unit: FactUnit;
  scale: FactScale;
  said_as: string;
};
export type DerivedDraft = { id: string; label: string; op: DerivedOp; of: string[] };
export type BeatDraft = { id: string; phrase: string; shows: string; refs: string[] };
export type BriefDraft = {
  kind: BriefKind;
  intent: string;
  visual_brief: string;
  facts: FactDraft[];
  derived: DerivedDraft[];
  beats: BeatDraft[];
};

/** The limits of `graphics_brief_writer.py` (and `LIMIT_NAMES` of the shot brief writer). */
export const BRIEF_LIMITS = {
  intent: 160,
  visualBrief: 600,
  label: 60,
  saidAs: 120,
  phrase: 120,
  shows: 120,
  facts: 12,
  derived: 4,
  minBeats: 1,
  maxBeats: 8,
} as const;

export const UNIT_LABELS: Record<FactUnit, string> = {
  usd: "US dollars",
  inr: "Indian rupees",
  percent: "percent",
  points: "points",
  multiple: "times (×)",
  count: "count",
  none: "no unit",
};

export const SCALE_LABELS: Record<FactScale, string> = {
  none: "none",
  thousand: "thousand",
  lakh: "lakh",
  million: "million",
  crore: "crore",
  billion: "billion",
  trillion: "trillion",
};

/** The units a scale (million, crore…) may go with; every other unit has scale "none". */
export const SCALED_UNITS: readonly FactUnit[] = ["usd", "inr", "count"];

/** The brief as the editor starts it: a copy of the newest brief, without the beat times. */
export function toDraft(brief: GraphicShotBrief): BriefDraft {
  const content = brief.content;
  return {
    kind: content.kind,
    intent: content.intent,
    visual_brief: content.visual_brief,
    facts: content.facts.map((fact) => ({
      id: fact.id,
      label: fact.label,
      value: fact.value,
      unit: fact.unit,
      scale: fact.scale,
      said_as: fact.said_as,
    })),
    derived: content.derived.map((item) => ({
      id: item.id,
      label: item.label,
      op: item.op,
      of: [...item.of],
    })),
    beats: content.beats.map((beat) => ({
      id: beat.id,
      phrase: beat.phrase,
      shows: beat.shows,
      refs: [...beat.refs],
    })),
  };
}

/** The brief as it is sent: the shape the model answers in. */
export function toContent(draft: BriefDraft): Record<string, unknown> {
  return {
    kind: draft.kind,
    intent: draft.intent,
    visual_brief: draft.visual_brief,
    facts: draft.facts.map((fact) => ({
      ...fact,
      scale: SCALED_UNITS.includes(fact.unit) ? fact.scale : "none",
    })),
    derived: draft.derived,
    beats: draft.beats,
  };
}

/** The first free id with this prefix: "f3" when f1 and f2 are taken. Facts and derived values
 * share one set of ids on the server, so both are passed for either. */
export function nextId(prefix: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  for (let n = 1; ; n += 1) {
    const id = `${prefix}${n}`;
    if (!used.has(id)) return id;
  }
}

function numberIds(draft: BriefDraft): string[] {
  return [...draft.facts.map((fact) => fact.id), ...draft.derived.map((item) => item.id)];
}

export function newFact(draft: BriefDraft): FactDraft {
  return {
    id: nextId("f", numberIds(draft)),
    label: "",
    value: "",
    unit: "none",
    scale: "none",
    said_as: "",
  };
}

export function newDerived(draft: BriefDraft): DerivedDraft {
  return { id: nextId("d", numberIds(draft)), label: "", op: "difference", of: [] };
}

export function newBeat(draft: BriefDraft): BeatDraft {
  return {
    id: nextId(
      "b",
      draft.beats.map((beat) => beat.id),
    ),
    phrase: "",
    shows: "",
    refs: [],
  };
}

/** The draft without the fact or derived value `id`, and without every mention of it. A derived
 * value that loses a fact keeps the others, and Save waits until it has enough again. */
export function removeNumber(draft: BriefDraft, id: string): BriefDraft {
  return {
    ...draft,
    facts: draft.facts.filter((fact) => fact.id !== id),
    derived: draft.derived
      .filter((item) => item.id !== id)
      .map((item) => ({ ...item, of: item.of.filter((of) => of !== id) })),
    beats: draft.beats.map((beat) => ({ ...beat, refs: beat.refs.filter((ref) => ref !== id) })),
  };
}

function blank(text: string): boolean {
  return text.trim() === "";
}

/** Why the draft cannot be saved yet, in a sentence, or null when it can be sent. */
export function draftProblem(draft: BriefDraft): string | null {
  if (blank(draft.intent)) return "Write the intent.";
  if (draft.intent.trim().length > BRIEF_LIMITS.intent) return "The intent is too long.";
  if (blank(draft.visual_brief)) return "Write the visual brief.";
  if (draft.visual_brief.trim().length > BRIEF_LIMITS.visualBrief) {
    return "The visual brief is too long.";
  }
  for (const fact of draft.facts) {
    if (blank(fact.label)) return `Give the number ${fact.id} a label.`;
    if (fact.value === "" || !Number.isFinite(fact.value)) {
      return `Give the number ${fact.id} a value.`;
    }
    if (blank(fact.said_as)) {
      return `Say where the number ${fact.id} is said ("said as": the words of the script).`;
    }
  }
  const facts = new Map(draft.facts.map((fact) => [fact.id, fact]));
  for (const item of draft.derived) {
    if (blank(item.label)) return `Give the worked-out value ${item.id} a label.`;
    const enough = item.op === "sum" ? item.of.length >= 2 : item.of.length === 2;
    if (!enough) {
      return item.op === "sum"
        ? `The sum ${item.id} needs two numbers or more.`
        : `The ${item.id} needs exactly two numbers.`;
    }
    const units = new Set(item.of.map((id) => facts.get(id)?.unit));
    if (units.size > 1) return `The numbers of ${item.id} must have the same unit.`;
  }
  if (draft.beats.length < BRIEF_LIMITS.minBeats) return "Add at least one beat.";
  for (const beat of draft.beats) {
    if (blank(beat.phrase)) return `Give the beat ${beat.id} its phrase from the shot's words.`;
    if (blank(beat.shows)) return `Say what the beat ${beat.id} shows.`;
  }
  return null;
}

/** Moves the beat at `index` one place up (-1) or down (+1). */
export function moveBeat(draft: BriefDraft, index: number, step: -1 | 1): BriefDraft {
  const to = index + step;
  if (to < 0 || to >= draft.beats.length) return draft;
  const beats = [...draft.beats];
  [beats[index], beats[to]] = [beats[to], beats[index]];
  return { ...draft, beats };
}

/** The hover text of **Edit the brief…** on both graphics steps (§4.4). */
export const EDIT_BRIEF_HOVER =
  "Change the brief by hand, like a video prompt. It is checked the same way as the model's, saved as the next version, and asks no model. The graphics of the earlier brief stay and can still be used.";

/** The brief being edited by hand: which graphic, its newest brief and the words around it. */
export type BriefEditTarget = {
  sceneId: string;
  /** The shot's id, or the overlay's `{first}-{last}`. */
  itemId: string;
  overlay: boolean;
  label: string;
  brief: GraphicShotBrief;
  wordsBefore: string;
  spokenText: string;
  wordsAfter: string;
};

/** What the editor's title calls a graphic: "Shot 4", or "the graphic over “costs fell…”". */
export function editLabel(itemId: string, overlay: boolean, spokenText: string): string {
  if (!overlay) return itemId.replace("shot_", "Shot ");
  const words = spokenText.split(/\s+/).filter(Boolean);
  const start = words.slice(0, 6).join(" ");
  return `the graphic over “${start}${words.length > 6 ? "…" : ""}”`;
}

/** What the brief editor needs for one graphic, from the Graphic briefs step's state. */
export function briefEditTarget(
  sceneId: string,
  shot: GraphicShot,
  overlay: boolean,
): BriefEditTarget | null {
  if (shot.brief === null) return null;
  return {
    sceneId,
    itemId: shot.id,
    overlay,
    label: editLabel(shot.id, overlay, shot.spoken_text),
    brief: shot.brief,
    wordsBefore: shot.words_before,
    spokenText: shot.spoken_text,
    wordsAfter: shot.words_after,
  };
}

/** Whether a graphic's brief can be edited now, and why not. */
export type BriefEditOption = { target: BriefEditTarget | null; blocked: string | null };

/**
 * The brief editor of every graphic of the Graphic briefs step, by `reviewKey`: the Graphics step
 * reads the same state the save is checked against, words around the shot included.
 */
export function briefEditOptions(
  scenes: readonly GraphicBriefScene[] | undefined,
): Map<string, BriefEditOption> {
  const options = new Map<string, BriefEditOption>();
  for (const scene of scenes ?? []) {
    const add = (shot: GraphicShot, overlay: boolean) => {
      const target = briefEditTarget(scene.id, shot, overlay);
      const blocked = isJobActive(shot.job)
        ? "The brief is being written."
        : !shot.can_run
          ? (shot.blocked_reason ?? "The brief cannot be edited now.")
          : target === null
            ? "There is no brief to edit yet."
            : null;
      options.set(reviewKey(scene.id, overlay, shot.id), { target, blocked });
    };
    scene.shots.forEach((shot) => add(shot, false));
    scene.overlays.forEach((overlay) => add(overlay, true));
  }
  return options;
}
