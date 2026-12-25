import type { EvidenceReviewItem } from "../../api/evidence";

// The flags that guard against a quote that changes meaning when it is cut. They are shown in red
// at the top of the card, and Accept asks once more when one is there (SB-017).
export const RISKY_FLAG_CODES = [
  "turn_after",
  "reported_speech",
  "hypothetical",
  "admission_words",
  "channel_not_publisher",
];

// The server checks all of these again; they only keep the Accept button honest.
export const MIN_CLIP_S = 3;
export const MAX_CLIP_S = 15;

/** A sound bite clip that can be decided on: a usable video piece of a sound bite claim. */
export function isSoundbiteClip(item: EvidenceReviewItem, want: string): boolean {
  return item.kind === "video" && want === "soundbite" && item.usable && item.soundbite !== null;
}

/**
 * Why a sound bite clip cannot be accepted in bulk, with the cut it has now (the saved one, else
 * the one the app proposed), or null when it can. A clip with a flag that guards the meaning of
 * the quote, or caption words that differ from it, needs the one-by-one check on its card.
 */
export function bulkAcceptProblem(item: EvidenceReviewItem, speaker: string | null): string | null {
  const clip = item.soundbite;
  if (clip === null || !item.usable) {
    return "cannot be used";
  }
  if ((clip.heard?.words ?? []).length === 0) {
    return "have no caption words";
  }
  const cut = clip.decision ?? clip.proposed_trim;
  if (cut === null) {
    return "have no cut";
  }
  const length = cut.out_s - cut.in_s;
  if (length < MIN_CLIP_S || length > MAX_CLIP_S) {
    return `have a cut outside ${MIN_CLIP_S}–${MAX_CLIP_S} s`;
  }
  if ((clip.decision?.speaker ?? speaker ?? "").trim() === "") {
    return "have no speaker name";
  }
  if (clip.flags.some((flag) => RISKY_FLAG_CODES.includes(flag.code))) {
    return "need a check of their meaning on the card";
  }
  if (clip.fidelity === "paraphrase" || clip.fidelity === "mismatch") {
    return "have caption words that differ from the quote";
  }
  return null;
}
