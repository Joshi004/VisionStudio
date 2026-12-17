import { ORIENTATIONS } from "./orientations";
import type { Orientation } from "./orientations";

/** Words about a project's choices (UX-012), shared by the new-project dialog and the settings. */

export const ORIENTATION_DETAILS: Record<Orientation, { ratio: number; shape: string; for: string }> = {
  landscape: { ratio: 16 / 9, shape: "16:9", for: "For YouTube and the web." },
  portrait: { ratio: 9 / 16, shape: "9:16", for: "For Shorts, Reels and TikTok." },
};

/** "16:9", "9:16". */
export function orientationShape(orientation: Orientation): string {
  return ORIENTATION_DETAILS[orientation].shape;
}

export function orientationLabel(orientation: Orientation): string {
  return ORIENTATIONS.find((option) => option.value === orientation)?.label ?? orientation;
}

/** "1920 × 1080". */
export function sizeText(size: string): string {
  return size.replace(" x ", " × ");
}

/** The label of a choice's value, from any of the lists above. */
export function choiceLabel<V extends string>(options: readonly { value: V; label: string }[], value: V): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

/** The help behind ⓘ for each switch (§4.15: one line stays, the rest moves behind ⓘ). */
export const SWITCH_HELP = {
  graphics:
    "Charts, diagrams and text cards drawn by code and timed to the presenter's words, for numbers, comparisons, steps and lists.",
  evidence:
    "Proof on screen for the claims that can be checked: a price, a figure from a report, something a person said. You mark the claims, research them with Cursor or Claude, and review every piece of evidence.\n\nSwitching it off deletes nothing: what was marked, researched and reviewed is kept, and counts again when you switch it back on.",
  footage:
    "Real pictures shown full screen while the narrator talks: a few seconds of an event from an official channel, a press photo, a web page, or a file of your own. You mark the words and say what to show, research them with Cursor or Claude, and review every piece.\n\nSwitching it off deletes nothing: what was marked, researched and reviewed is kept, and counts again when you switch it back on.",
  soundEffects:
    "A soft sound at every graphic and every piece of evidence, made once for the project: you listen to the takes and choose. It only plays in projects with graphics or evidence.\n\nSwitching it off deletes nothing: the sounds that were made are kept, and used again when you switch it back on.",
  aiSuggestions:
    "The model (GLM) suggests evidence claims, footage marks and graphics before you review them. Each suggestion round is a paid call.\n\nWhen off, a run skips those three steps and the model is never asked: the visuals are marked by the visuals agent and by you. Suggestions already made are kept.",
} as const;

function greatestDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestDivisor(b, a % b);
}

/** "16:9" for 1920 × 1080; an unusual shape as "1.85:1". */
export function aspectText(width: number, height: number): string {
  if (width <= 0 || height <= 0) {
    return "";
  }
  const divisor = greatestDivisor(width, height);
  const across = width / divisor;
  const down = height / divisor;
  if (across <= 32 && down <= 32) {
    return `${across}:${down}`;
  }
  return width >= height ? `${(width / height).toFixed(2)}:1` : `1:${(height / width).toFixed(2)}`;
}

/** The video format in a few words (Appendix C.3): "16:9 · 24 fps". */
export function videoFormatText(size: { out_width: number; out_height: number; fps: number }): string {
  return `${aspectText(size.out_width, size.out_height)} · ${size.fps} fps`;
}
