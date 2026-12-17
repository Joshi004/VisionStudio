import { createElement } from "react";

import type { ChoiceOption } from "../../ui/forms";
import { CALLOUT_STYLES } from "./calloutStyles";
import type { CalloutStyle } from "./calloutStyles";
import { CAPTION_MODES } from "./captionModes";
import type { CaptionMode } from "./captionModes";
import { ORIENTATIONS } from "./orientations";
import type { Orientation } from "./orientations";
import { PROJECT_KINDS } from "./projectKinds";
import type { ProjectKind } from "./projectKinds";
import { KindIcon, OrientationShape, SpeechVisual } from "./projectVisuals";
import { ORIENTATION_DETAILS, sizeText } from "./projectWords";
import { SPEECH_MODES } from "./speechModes";
import type { SpeechMode } from "./speechModes";
import { TAKE_SOURCES } from "./takeSources";
import type { TakeSource } from "./takeSources";
import { VOICE_TRACKS } from "./voiceTracks";
import type { VoiceTrack } from "./voiceTracks";

/**
 * The choices of a project as cards (UX-012, §4.6), shared by the new-project dialog and the
 * project settings, so both show the same pictures and words.
 */

export const ORIENTATION_CHOICES: ChoiceOption<Orientation>[] = ORIENTATIONS.map((option) => ({
  value: option.value,
  label: `${option.label} · ${ORIENTATION_DETAILS[option.value].shape}`,
  description: `${sizeText(option.size)}. ${ORIENTATION_DETAILS[option.value].for}`,
  visual: createElement(OrientationShape, { orientation: option.value }),
}));

/** What each kind makes, as a short list on its card. */
const KIND_POINTS: Record<ProjectKind, string[]> = {
  story: [
    "Characters and places of its own",
    "A narrator, dialogue, or both",
    "Music planned for the story",
  ],
  explainer: [
    "One presenter, on camera and as a voice-over",
    "Graphics, evidence and footage over the words",
    "Captions and callouts",
  ],
};

export const KIND_CHOICES: ChoiceOption<ProjectKind>[] = PROJECT_KINDS.map((option) => ({
  value: option.value,
  label: option.label,
  description: option.description,
  points: KIND_POINTS[option.value],
  visual: createElement(KindIcon, { kind: option.value, size: 28 }),
}));

export const SPEECH_CHOICES: ChoiceOption<SpeechMode>[] = SPEECH_MODES.map((option) => ({
  value: option.value,
  label: option.label,
  description: option.description,
  visual: createElement(SpeechVisual, { mode: option.value }),
}));

export const VOICE_TRACK_CHOICES: ChoiceOption<VoiceTrack>[] = VOICE_TRACKS.map((option) => ({
  value: option.value,
  label: option.label,
  description: option.description,
}));

export const TAKE_SOURCE_CHOICES: ChoiceOption<TakeSource>[] = TAKE_SOURCES.map((option) => ({
  value: option.value,
  label: option.label,
  description: option.description,
}));

export const CAPTION_CHOICES: ChoiceOption<CaptionMode>[] = CAPTION_MODES.map((option) => ({
  value: option.value,
  label: option.label,
  description: option.description,
}));

export const CALLOUT_STYLE_CHOICES: ChoiceOption<CalloutStyle>[] = CALLOUT_STYLES.map(
  (option) => ({ value: option.value, label: option.label, description: option.description }),
);
