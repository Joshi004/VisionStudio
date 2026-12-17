import type { ProjectDetail, ProjectUpdate } from "../../api/projects";
import type { FieldLabels } from "../../ui/forms";
import type { CalloutStyle } from "./calloutStyles";
import type { CaptionMode } from "./captionModes";
import type { TakeSource } from "./takeSources";

export type NumberDraft = number | string;

export type Draft = {
  name: string;
  gen_width: NumberDraft;
  gen_height: NumberDraft;
  out_width: NumberDraft;
  out_height: NumberDraft;
  fps: NumberDraft;
  /** Whether the story gets planned music (MUSIC-006). */
  music_enabled: boolean;
  /** Whether a render includes the beds and the point sounds (MUSIC-012). */
  ambience_enabled: boolean;
  /** How an explainer's captions are delivered: burned in, or a caption file (CAP-001). */
  caption_mode: CaptionMode;
  /** Whether an explainer's render draws callouts (EXPLAINER-007). */
  callouts: boolean;
  /** How callouts are drawn: simple boxes or motion graphics (CMO-002). */
  callout_style: CalloutStyle;
  /** Whether a continuous explainer's takes are generated or recorded (REC-002). */
  take_source: TakeSource;
  /** Whether a continuous explainer has the evidence layer (EVD-001). */
  evidence: boolean;
  /** Whether a continuous explainer has its own graphic and evidence sound effects (EXM-006). */
  sound_effects: boolean;
  /** Whether a continuous explainer has footage (FTG-001). */
  footage: boolean;
  /** Whether GLM is asked for evidence claims, footage marks and graphic proposals (VIS-001). */
  ai_suggestions: boolean;
  /** The text that steers a continuous explainer's voice (FLOW-002). Empty means none. */
  presenter_delivery: string;
  /** How an explainer's presenter is placed and moves on camera. Empty means none. */
  presenter_staging: string;
  /** What an explainer's presenter wears. Empty means their usual outfit. */
  presenter_outfit: string;
  /** Or one of the presenter's saved outfits (a named look of the Character Lab). */
  presenter_named_look_id: number | null;
};

export const NUMBER_FIELDS = ["gen_width", "gen_height", "out_width", "out_height", "fps"] as const;

export function initialDraft(project: ProjectDetail): Draft {
  return {
    name: project.name,
    gen_width: project.gen_width,
    gen_height: project.gen_height,
    out_width: project.out_width,
    out_height: project.out_height,
    fps: project.fps,
    music_enabled: project.music_enabled,
    ambience_enabled: project.ambience_enabled,
    caption_mode: project.caption_mode,
    callouts: project.callouts,
    callout_style: project.callout_style,
    take_source: project.take_source,
    evidence: project.evidence,
    sound_effects: project.sound_effects,
    footage: project.footage,
    ai_suggestions: project.ai_suggestions,
    presenter_delivery: project.presenter_delivery ?? "",
    presenter_staging: project.presenter_staging ?? "",
    presenter_outfit: project.presenter_outfit ?? "",
    presenter_named_look_id: project.presenter_named_look_id ?? null,
  };
}

/**
 * Only the fields the owner changed: the draft against the saved values it started from
 * (`useFormDraft().base`), so a change saved elsewhere meanwhile is not sent back. An emptied
 * number box is sent as null, so the server's own "cannot be empty" message is what shows.
 */
export function changedFields(saved: Draft, draft: Draft): ProjectUpdate {
  const changes: ProjectUpdate = {};
  if (draft.name !== saved.name) {
    changes.name = draft.name;
  }
  if (draft.music_enabled !== saved.music_enabled) {
    changes.music_enabled = draft.music_enabled;
  }
  if (draft.ambience_enabled !== saved.ambience_enabled) {
    changes.ambience_enabled = draft.ambience_enabled;
  }
  if (draft.caption_mode !== saved.caption_mode) {
    changes.caption_mode = draft.caption_mode;
  }
  if (draft.callouts !== saved.callouts) {
    changes.callouts = draft.callouts;
  }
  if (draft.callout_style !== saved.callout_style) {
    changes.callout_style = draft.callout_style;
  }
  if (draft.take_source !== saved.take_source) {
    changes.take_source = draft.take_source;
  }
  if (draft.evidence !== saved.evidence) {
    changes.evidence = draft.evidence;
  }
  if (draft.sound_effects !== saved.sound_effects) {
    changes.sound_effects = draft.sound_effects;
  }
  if (draft.footage !== saved.footage) {
    changes.footage = draft.footage;
  }
  if (draft.ai_suggestions !== saved.ai_suggestions) {
    changes.ai_suggestions = draft.ai_suggestions;
  }
  const delivery = draft.presenter_delivery.trim();
  if (delivery !== saved.presenter_delivery.trim()) {
    // An emptied box clears the text, so the Story Bible's style or the default is used.
    changes.presenter_delivery = delivery === "" ? null : delivery;
  }
  const staging = draft.presenter_staging.trim();
  if (staging !== saved.presenter_staging.trim()) {
    // An emptied box clears the text, so the presenter stands.
    changes.presenter_staging = staging === "" ? null : staging;
  }
  const outfit = draft.presenter_outfit.trim();
  if (outfit !== saved.presenter_outfit.trim()) {
    // An emptied box clears the text, so the presenter wears their usual outfit.
    changes.presenter_outfit = outfit === "" ? null : outfit;
  }
  if (draft.presenter_named_look_id !== saved.presenter_named_look_id) {
    // Cleared when the default or a described outfit is chosen instead.
    changes.presenter_named_look_id = draft.presenter_named_look_id;
  }
  for (const field of NUMBER_FIELDS) {
    if (draft[field] !== saved[field]) {
      changes[field] = draft[field] === "" ? null : Number(draft[field]);
    }
  }
  return changes;
}

/** Limits the server checks (`backend/app/services/projects.py`), checked here first. */
const NAME_MAX_CHARS = 200;
const SIZE_MIN = 256;
const SIZE_MAX = 3840;
const GENERATION_SIZE_MULTIPLE = 64;
const FPS_MIN = 12;
const FPS_MAX = 60;

export type DraftField = keyof Draft;

/** How the server's messages name the settings (see `serverError`). */
export const SETTINGS_FIELD_LABELS: FieldLabels<DraftField> = {
  name: ["Name"],
  gen_width: ["Generation width", "Generation size"],
  gen_height: ["Generation height", "Generation size"],
  out_width: ["Output width", "Output size"],
  out_height: ["Output height", "Output size"],
  fps: ["Frame rate"],
  music_enabled: ["Music"],
  ambience_enabled: ["Ambience"],
  caption_mode: ["Captions"],
  callouts: ["Callouts must be on"],
  callout_style: ["Callout style", "Callouts must be drawn", "Motion callouts"],
  take_source: ["Voice source", "Only a continuous explainer can have a recorded voice"],
  evidence: ["Evidence"],
  sound_effects: ["Sound effects"],
  footage: ["Footage"],
  ai_suggestions: ["AI suggestions"],
  presenter_delivery: ["Presenter delivery", "The presenter delivery"],
  presenter_staging: ["Presenter staging", "The presenter staging"],
  presenter_outfit: ["Presenter outfit", "The presenter outfit"],
  presenter_named_look_id: [
    "Presenter saved outfit",
    "The saved outfit",
    "A saved presenter outfit",
    "Choose one of the presenter's saved outfits",
  ],
};

export type DraftCheck = {
  /** At each field, in the field's words. */
  fieldErrors: Partial<Record<DraftField, string>>;
  /** Every problem once, for the save bar ("why Save is disabled"). */
  problems: string[];
};

function wholeNumber(value: NumberDraft): number | null {
  if (value === "") {
    return null;
  }
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

/**
 * The checks the server makes on the name, the sizes and the frame rate, run in the browser so
 * the message shows at the field before Save (§4.15).
 */
export function checkDraft(draft: Draft, orientation: ProjectDetail["orientation"]): DraftCheck {
  const fieldErrors: Partial<Record<DraftField, string>> = {};
  const problems: string[] = [];
  function fail(fields: DraftField[], message: string) {
    for (const field of fields) {
      fieldErrors[field] ??= message;
    }
    if (!problems.includes(message)) {
      problems.push(message);
    }
  }

  if (draft.name.trim() === "") {
    fail(["name"], "Name cannot be empty.");
  } else if (draft.name.length > NAME_MAX_CHARS) {
    fail(["name"], `Name must be at most ${NAME_MAX_CHARS} characters.`);
  }

  const sizes: [DraftField, string, number][] = [
    ["gen_width", "Generation width", GENERATION_SIZE_MULTIPLE],
    ["gen_height", "Generation height", GENERATION_SIZE_MULTIPLE],
    ["out_width", "Output width", 2],
    ["out_height", "Output height", 2],
  ];
  const valid: Partial<Record<DraftField, number>> = {};
  for (const [field, label, multiple] of sizes) {
    const value = wholeNumber(draft[field] as NumberDraft);
    if (value === null) {
      fail([field], `${label} must be a whole number.`);
    } else if (value < SIZE_MIN || value > SIZE_MAX) {
      fail([field], `${label} must be from ${SIZE_MIN} to ${SIZE_MAX}.`);
    } else if (value % multiple !== 0) {
      fail(
        [field],
        multiple === 2 ? `${label} must be an even number.` : `${label} must be a multiple of ${multiple}.`,
      );
    } else {
      valid[field] = value;
    }
  }
  const pairs: [DraftField, DraftField, string][] = [
    ["gen_width", "gen_height", "Generation size"],
    ["out_width", "out_height", "Output size"],
  ];
  for (const [widthField, heightField, what] of pairs) {
    const width = valid[widthField];
    const height = valid[heightField];
    if (width === undefined || height === undefined) {
      continue;
    }
    if (orientation === "landscape" && width <= height) {
      fail([widthField, heightField], `${what} must be wider than tall for a landscape project.`);
    }
    if (orientation === "portrait" && height <= width) {
      fail([widthField, heightField], `${what} must be taller than wide for a portrait project.`);
    }
  }

  const fps = wholeNumber(draft.fps);
  if (fps === null || fps < FPS_MIN || fps > FPS_MAX) {
    fail(["fps"], `Frame rate must be a whole number from ${FPS_MIN} to ${FPS_MAX}.`);
  }
  return { fieldErrors, problems };
}
