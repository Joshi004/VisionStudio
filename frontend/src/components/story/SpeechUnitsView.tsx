import { Alert, Badge, Button, Group, Stack, Text } from "@mantine/core";

import { isPoorMatch } from "../../api/speechAudio";
import type { SpeechUnitAudio } from "../../api/speechAudio";
import type { SpeechUnit, SpeechUnitsContent } from "../../api/speechUnits";
import { formatSeconds } from "../../format";
import { StatusBadge, toStatus } from "../../ui/status";
import { AudioPlayer } from "../../ui/media";

const KIND_LABEL: Record<SpeechUnit["kind"], string> = {
  narration: "Narration",
  dialogue: "Dialogue",
};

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

type SpeechUnitsViewProps = {
  units: SpeechUnitsContent;
  /** The story's characters by id, so a speaker is shown by name. */
  characterNames: Record<string, string>;
  /**
   * Where the audio of each unit stands, by unit id (PHASE-019). Left out, the units are shown
   * with their estimates only.
   */
  audio?: Record<string, SpeechUnitAudio>;
  /** True while a speech is being started, so no second press is made. */
  busy?: boolean;
  onMake?: (unitId: string) => void;
};

type AudioLineProps = {
  unitId: string;
  audio: SpeechUnitAudio;
  busy: boolean;
  onMake?: (unitId: string) => void;
};

/**
 * What is known of one unit's speech: its status, the voice and mode, the player with the
 * measured length, why it is out of date or cannot be made, and the button to make it.
 */
function AudioLine({ unitId, audio, busy, onMake }: AudioLineProps) {
  const label =
    audio.status === "none" || audio.status === "unavailable"
      ? "Generate"
      : audio.status === "failed"
        ? "Retry"
        : "Regenerate";
  return (
    <Stack gap={4} pl={146}>
      <Group gap="xs" align="center">
        <StatusBadge status={toStatus(audio.status)} />
        {audio.word_timing !== null && <TimingBadge timing={audio.word_timing} />}
        {audio.voice_name !== null && (
          <Text size="xs" c="dimmed">
            {audio.voice_name}
            {audio.mode === "direction" ? ", directed" : ", cloned"}
          </Text>
        )}
        {onMake && (
          <Button
            size="compact-xs"
            variant="default"
            disabled={!audio.can_run || busy}
            onClick={() => onMake(unitId)}
          >
            {label}
          </Button>
        )}
      </Group>
      {audio.audio !== null && (
        <div style={{ maxWidth: 420 }}>
          <AudioPlayer src={audio.audio.url} duration={audio.audio.measured_seconds} variant="compact" label="The speech" />
        </div>
      )}
      {audio.reasons.map((reason, index) => (
        <Text key={`${index}:${reason}`} size="xs" c="yellow">
          {reason}
        </Text>
      ))}
      {audio.error !== null && (
        <Text size="xs" c="red">
          {audio.error}
        </Text>
      )}
      {audio.blocked_reason !== null && audio.status !== "in_progress" && (
        <Text size="xs" c="dimmed">
          {audio.blocked_reason}
        </Text>
      )}
    </Stack>
  );
}

function UnitRow({
  unit,
  characterNames,
  audio,
  busy,
  onMake,
}: {
  unit: SpeechUnit;
  characterNames: Record<string, string>;
  audio: SpeechUnitAudio | undefined;
  busy: boolean;
  onMake?: (unitId: string) => void;
}) {
  const speaker =
    unit.speaker_id !== null
      ? (characterNames[unit.speaker_id] ?? unit.speaker_id)
      : "Narrator";
  const measured = audio?.audio?.measured_seconds ?? null;
  return (
    <Stack gap={4}>
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Badge
          variant="outline"
          color="gray"
          miw={56}
          style={{ flexShrink: 0, textTransform: "none" }}
        >
          {unit.id}
        </Badge>
        <Badge
          variant="light"
          color={unit.kind === "dialogue" ? "teal" : "blue"}
          miw={90}
          style={{ flexShrink: 0 }}
        >
          {KIND_LABEL[unit.kind]}
        </Badge>
        <Stack gap={0} style={{ flexGrow: 1 }}>
          <Text size="sm" fw={600}>
            {speaker}
            {unit.delivery && (
              <Text size="sm" c="dimmed" component="span" fw={400}>
                {" "}
                ({unit.delivery.emotion})
              </Text>
            )}
            {unit.parts > 1 && (
              <Text size="xs" c="dimmed" component="span" fw={400}>
                {" "}
                part {unit.part} of {unit.parts} of {unit.event_id}
              </Text>
            )}
          </Text>
          <Text size="sm" style={{ wordBreak: "break-word" }}>
            {unit.kind === "dialogue" ? `\u201C${unit.text}\u201D` : unit.text}
          </Text>
        </Stack>
        <Stack gap={2} align="flex-end" style={{ flexShrink: 0 }}>
          <Badge
            variant="light"
            color="gray"
            style={{ textTransform: "none" }}
            title="Estimated from the words and the speech pace; the real length is measured when the speech is made"
          >
            ~{formatSeconds(unit.estimated_seconds)}
          </Badge>
          {measured !== null && (
            <Badge
              variant="filled"
              color="green"
              style={{ textTransform: "none" }}
              title="Measured from the speech that was made"
            >
              {formatSeconds(measured)}
            </Badge>
          )}
        </Stack>
      </Group>
      {audio !== undefined && (
        <AudioLine unitId={unit.id} audio={audio} busy={busy} onMake={onMake} />
      )}
    </Stack>
  );
}

/**
 * One scene's speech units in order (`Path_ahead.md` Section 19), with the estimate of each. A
 * warning is shown when a piece could not be cut under its limit. With `audio`, each unit also
 * shows its speech (`Path_ahead.md` Section 20): the player and the measured length.
 */
export function SpeechUnitsView({
  units,
  characterNames,
  audio,
  busy = false,
  onMake,
}: SpeechUnitsViewProps) {
  return (
    <Stack gap="xs">
      {units.warnings.length > 0 && (
        <Alert color="yellow" p="xs" title="Over the limit">
          <Stack gap={2}>
            {units.warnings.map((warning) => (
              <Text key={`${warning.event_id}-${warning.message}`} size="sm">
                {warning.event_id}: {warning.message}
              </Text>
            ))}
          </Stack>
        </Alert>
      )}
      {units.units.map((unit) => (
        <UnitRow
          key={unit.id}
          unit={unit}
          characterNames={characterNames}
          audio={audio?.[unit.id]}
          busy={busy}
          onMake={onMake}
        />
      ))}
    </Stack>
  );
}
