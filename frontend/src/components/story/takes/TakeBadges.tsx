import type { ShotTake } from "../../../api/shotTakes";
import { StatusBadge } from "../../../ui/status";
import { warningTitle } from "./takeRules";

/* The checks of one take as statuses (§4.11): the technical check, and the speech check. */

/** The technical check of a take, as a status. */
export function CheckBadge({ take }: { take: ShotTake }) {
  if (take.validation === null) {
    return take.state === "ready" ? <StatusBadge status="warning" label="Not checked" /> : null;
  }
  if (take.validation.passed && (take.validation.warnings ?? []).length > 0) {
    const expected = take.validation.expected_frames ?? null;
    const off =
      expected !== null && take.frame_count !== null
        ? expected - take.frame_count
        : null;
    return (
      <StatusBadge
        status="warning"
        detail={warningTitle(take.validation.warnings ?? [])}
        label={
          off === null || off === 0
            ? "Frame count off"
            : off > 0
              ? `${off} ${off === 1 ? "frame" : "frames"} short`
              : `${-off} ${off === -1 ? "frame" : "frames"} over`
        }
      />
    );
  }
  if (take.validation.passed) {
    return <StatusBadge status="done" label="Check passed" />;
  }
  return take.validation.accepted ? (
    <StatusBadge status="warning" label="Check failed, used anyway" />
  ) : (
    <StatusBadge status="failed" label="Check failed" />
  );
}

/**
 * The dialogue check of a take whose shot carries dialogue, as a status: what the speech in the
 * clip matched against the lines. Nothing for a shot with no dialogue or a clip that has not
 * passed its technical check (it is not transcribed then).
 */
export function DialogueBadge({ take }: { take: ShotTake }) {
  if (
    (!take.checks_speech && take.dialogue_check === null) ||
    take.state === "generating" ||
    take.state === "failed" ||
    !take.validation?.passed
  ) {
    return null;
  }
  const check = take.dialogue_check;
  if (check !== null && check.mode === "silent") {
    return <SilentBadge check={check} />;
  }
  if (check === null) {
    return take.state === "checking_dialogue" ? (
      <StatusBadge status="running" label="Checking dialogue" />
    ) : (
      <StatusBadge status="warning" label="Dialogue not checked" />
    );
  }
  if (check.passed && check.warn_only) {
    return (
      <StatusBadge
        status="warning"
        detail={warningTitle(check.problems)}
        label={
          check.outcome === "no_speech"
            ? "No words heard"
            : check.outcome === "extra_speech"
              ? "Extra speech"
              : `Words heard ${check.similarity}% (${check.threshold}% wanted)`
        }
      />
    );
  }
  if (check.passed && check.outcome === "not_verifiable") {
    return (
      <StatusBadge
        status="warning"
        label="Speech not verifiable"
        detail="Nothing was heard, but the line is too short for the check to tell whether it was said, so the take is not failed."
      />
    );
  }
  if (check.passed && check.outcome === "close_match") {
    return (
      <StatusBadge
        status="done"
        label="Dialogue close match"
        detail="One word differs from the line but sounds or is spelled almost the same, on a short line."
      />
    );
  }
  if (check.passed) {
    return <StatusBadge status="done" label={`Dialogue matched (${check.similarity}%)`} />;
  }
  if (check.outcome === "extra_speech") {
    return check.accepted ? (
      <StatusBadge status="warning" label="Extra speech, used anyway" />
    ) : (
      <StatusBadge
        status="failed"
        label="Extra speech"
        detail="The lines were said, but more words were heard outside their time."
      />
    );
  }
  return check.accepted ? (
    <StatusBadge status="warning" label={`Dialogue ${check.similarity}%, used anyway`} />
  ) : (
    <StatusBadge status="failed" label={`Dialogue did not match (${check.similarity}%)`} />
  );
}

/**
 * The speech check of a shot with no dialogue (SCN-009): nothing should be heard. A result on an
 * older take is a report only, and the take is still used.
 */
export function SilentBadge({
  check,
}: {
  check: NonNullable<ShotTake["dialogue_check"]>;
}) {
  if (check.passed && check.warn_only) {
    return (
      <StatusBadge status="warning" label="Speech in a silent shot" detail={warningTitle(check.problems)} />
    );
  }
  if (check.passed) {
    return <StatusBadge status="done" label="No speech heard" />;
  }
  if (check.report_only) {
    return (
      <StatusBadge
        status="warning"
        label="Speech heard (older take, in use)"
        detail="Words were heard in this silent clip. It was made before the check existed, so it is still used. Listen to it, and regenerate it if you want."
      />
    );
  }
  return check.accepted ? (
    <StatusBadge status="warning" label="Speech in a silent shot, used anyway" />
  ) : (
    <StatusBadge status="failed" label="Speech in a silent shot" />
  );
}
