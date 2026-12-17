import { isPoorMatch, type SpeechUnitAudio } from "../../../api/speechAudio";
import { StatusBadge, toStatus } from "../../../ui/status";

type WordTiming = NonNullable<SpeechUnitAudio["word_timing"]>;

/** The words of the timing of an explainer speech's words (EXPLAINER-007). "none" shows nothing. */
const TIMING_WORDS: Record<Exclude<WordTiming["status"], "none">, string> = {
  in_progress: "Timing words",
  failed: "Timing failed",
  timed: "Words timed",
  estimated: "Timing estimated",
};

function timingHint(timing: WordTiming): string | null {
  if (isPoorMatch(timing)) {
    return (
      `Only ${timing.match_percent}% of the script's words matched what was heard ` +
      `(${timing.threshold}% expected). The times come from the words that were heard. ` +
      `Heard: "${timing.heard_text ?? ""}"`
    );
  }
  if (timing.status === "estimated") {
    return (
      `Only ${timing.match_percent ?? 0}% of the script's words matched what was heard ` +
      `(${timing.threshold ?? 0}% needed), so each word was given its share of the speech's ` +
      `length. Heard: "${timing.heard_text ?? ""}"`
    );
  }
  if (timing.status === "timed") {
    return `${timing.match_percent ?? 0}% of the script's words matched what was heard.`;
  }
  return timing.status === "failed" ? timing.error : null;
}

export function TimingBadge({ timing }: { timing: WordTiming }) {
  if (timing.status === "none") {
    return null;
  }
  const poor = isPoorMatch(timing);
  return (
    <StatusBadge
      status={poor ? "warning" : toStatus(timing.status)}
      label={poor ? "Words timed, low match" : TIMING_WORDS[timing.status]}
      detail={timingHint(timing) ?? undefined}
    />
  );
}
