import type { ProjectCreate } from "../../../api/projects";
import type { FieldLabels } from "../../../ui/forms";
import type { NewProjectSettings } from "../lastProjectSettings";

/** Everything the new-project dialog asks: the remembered settings, the name and AI suggestions. */
export type NewProjectForm = NewProjectSettings & {
  name: string;
  /** Not remembered from the last project (VIS-001): each ask is a paid call, so it starts off. */
  aiSuggestions: boolean;
};

export type FieldName = keyof NewProjectForm;

/** The five steps of §4.6, in order. */
export const STEPS = ["Format", "Kind", "Speech and voice", "Visuals", "Review"] as const;
export type StepIndex = 0 | 1 | 2 | 3 | 4;
export const REVIEW_STEP: StepIndex = 4;

/**
 * Where each field of today's dialog lives (UX-012's field map). The Review step lists them all.
 * - Format: name, orientation.
 * - Kind: kind; for an explainer the presenter and the set.
 * - Speech and voice: a story's speech; an explainer's voice, voice source and delivery.
 * - Visuals: an explainer's staging and outfit, graphics, evidence, footage, sound effects,
 *   AI suggestions, captions, callouts and callout style.
 */
export const FIELD_STEP: Record<FieldName, StepIndex> = {
  name: 0,
  orientation: 0,
  kind: 1,
  presenterId: 1,
  setId: 1,
  speechMode: 2,
  voiceTrack: 2,
  takeSource: 2,
  delivery: 2,
  staging: 3,
  outfitId: 3,
  outfit: 3,
  graphics: 3,
  evidence: 3,
  footage: 3,
  soundEffects: 3,
  aiSuggestions: 3,
  captionMode: 3,
  callouts: 3,
  calloutStyle: 3,
};

/** How the server's messages name the fields of a new project (see `serverError`). */
export const CREATE_FIELD_LABELS: FieldLabels<FieldName> = {
  name: ["Name"],
  orientation: ["Orientation"],
  kind: ["Kind"],
  presenterId: ["An explainer needs a presenter", "There is no character"],
  setId: ["There is no environment"],
  speechMode: ["Speech mode"],
  voiceTrack: ["Voice must be"],
  takeSource: ["Voice source"],
  delivery: ["Presenter delivery", "The presenter delivery"],
  staging: ["Presenter staging", "The presenter staging"],
  outfit: ["Presenter outfit", "The presenter outfit"],
  outfitId: ["Choose one of the presenter's saved outfits", "A saved presenter outfit"],
  captionMode: ["Captions"],
  calloutStyle: ["Callouts must be drawn", "Motion callouts"],
};

export function isExplainer(form: NewProjectForm): boolean {
  return form.kind === "explainer";
}

/** Only a continuous explainer has a voice source, graphics, evidence, footage, sound and AI. */
export function isContinuousExplainer(form: NewProjectForm): boolean {
  return form.kind === "explainer" && form.voiceTrack === "continuous";
}

/** Motion callouts are only for a continuous explainer with graphics and callouts on. */
export function canChooseCalloutStyle(form: NewProjectForm): boolean {
  return isContinuousExplainer(form) && form.graphics && form.callouts;
}

/** What stops each step from going on, in the owner's words. */
export function stepProblems(form: NewProjectForm, step: StepIndex): string[] {
  const problems: string[] = [];
  if (step === 0 || step === REVIEW_STEP) {
    if (form.name.trim() === "") {
      problems.push("Give the project a name.");
    }
    if (form.orientation === null) {
      problems.push("Choose landscape or portrait.");
    }
  }
  if ((step === 1 || step === REVIEW_STEP) && isExplainer(form) && form.presenterId === null) {
    problems.push("Choose a presenter for the explainer.");
  }
  return problems;
}

/** The first step with a problem, so Next and the step headers can stop there. */
export function firstStepWithProblems(form: NewProjectForm): StepIndex | null {
  for (const step of [0, 1, 2, 3] as const) {
    if (stepProblems(form, step).length > 0) {
      return step;
    }
  }
  return null;
}

/**
 * The request, exactly as the one-page dialog sent it before UX-012: fields that do not apply to
 * the kind or the voice are left out or sent as their defaults.
 */
export function createBody(form: NewProjectForm): ProjectCreate | null {
  if (form.orientation === null) {
    return null;
  }
  const explainer = isExplainer(form);
  const continuous = isContinuousExplainer(form);
  return {
    name: form.name,
    orientation: form.orientation,
    speech_mode: explainer ? "both" : form.speechMode,
    kind: form.kind,
    presenter_character_id: explainer && form.presenterId !== null ? Number(form.presenterId) : null,
    set_environment_id: explainer && form.setId !== null ? Number(form.setId) : null,
    caption_mode: explainer ? form.captionMode : "burned",
    callouts: explainer ? form.callouts : true,
    callout_style: canChooseCalloutStyle(form) ? form.calloutStyle : "boxes",
    // A story sends neither: it is always "lines" and has no delivery text.
    voice_track: explainer ? form.voiceTrack : undefined,
    // Only a continuous explainer has a voice source; the delivery text is for generated voice.
    take_source: continuous ? form.takeSource : undefined,
    presenter_delivery:
      continuous && form.takeSource === "generated" && form.delivery.trim() !== ""
        ? form.delivery
        : undefined,
    presenter_staging: explainer && form.staging.trim() !== "" ? form.staging : undefined,
    presenter_outfit:
      explainer && form.outfitId === null && form.outfit.trim() !== "" ? form.outfit : undefined,
    presenter_named_look_id: explainer && form.outfitId !== null ? form.outfitId : undefined,
    graphics: continuous ? form.graphics : undefined,
    evidence: continuous ? form.evidence : undefined,
    sound_effects: continuous ? form.soundEffects : undefined,
    footage: continuous ? form.footage : undefined,
    ai_suggestions: continuous ? form.aiSuggestions : false,
  };
}

/** The settings the browser remembers for the next project: all but the name and AI suggestions. */
export function rememberedSettings(form: NewProjectForm): NewProjectSettings {
  return {
    orientation: form.orientation,
    kind: form.kind,
    speechMode: form.speechMode,
    presenterId: form.presenterId,
    setId: form.setId,
    staging: form.staging,
    outfitId: form.outfitId,
    outfit: form.outfit,
    voiceTrack: form.voiceTrack,
    takeSource: form.takeSource,
    delivery: form.delivery,
    graphics: form.graphics,
    evidence: form.evidence,
    soundEffects: form.soundEffects,
    footage: form.footage,
    captionMode: form.captionMode,
    callouts: form.callouts,
    calloutStyle: form.calloutStyle,
  };
}
