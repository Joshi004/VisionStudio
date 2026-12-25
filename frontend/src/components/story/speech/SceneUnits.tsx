import { Button, Group, Stack, Text } from "@mantine/core";

import type { SpeechUnitAudio } from "../../../api/speechAudio";
import type { SpeechUnit, SpeechUnitsContent } from "../../../api/speechUnits";
import { formatSeconds } from "../../../format";
import { IconAction } from "../../../ui/IconAction";
import { Icons } from "../../../ui/icons";
import { AudioPlayer } from "../../../ui/media";
import { CostIcon } from "../../../ui/CostLine";
import { StatusBadge, toStatus } from "../../../ui/status";
import { TimingBadge } from "./TimingBadge";
import classes from "../speech.module.css";
import type { TakePlayer } from "./useTakePlayer";

export type UnitSpan = { start: number; end: number };

type SceneUnitsProps = {
  units: SpeechUnitsContent;
  /** The story's characters by id, so a speaker is shown by name. */
  characterNames: Record<string, string>;
  /** Where each unit sits in the take in use, by unit id, and the take's player. */
  spans?: ReadonlyMap<string, UnitSpan>;
  player?: TakePlayer | null;
  /** A project that speaks unit by unit: each unit's own speech, and the button to make it. */
  unitAudio?: Readonly<Record<string, SpeechUnitAudio>>;
  onMakeUnit?: (unitId: string) => void;
  /** The unit whose speech is being started. */
  startingUnit?: string | null;
  /** Nothing can be started now (another start is on its way). */
  busy?: boolean;
};

function speakerOf(unit: SpeechUnit, characterNames: Record<string, string>): string {
  if (unit.speaker_id === null) {
    return "Narrator";
  }
  return characterNames[unit.speaker_id] ?? unit.speaker_id;
}

/** One unit's own speech, in a project that speaks unit by unit. */
function UnitSpeech({
  unitId,
  audio,
  onMake,
  starting,
  busy,
}: {
  unitId: string;
  audio: SpeechUnitAudio;
  onMake?: (unitId: string) => void;
  starting: boolean;
  busy: boolean;
}) {
  const label =
    audio.status === "none" || audio.status === "unavailable"
      ? "Generate"
      : audio.status === "failed"
        ? "Retry"
        : "Regenerate";
  return (
    <Stack gap={4}>
      <Group gap="xs">
        <StatusBadge status={toStatus(audio.status)} detail={audio.blocked_reason ?? undefined} />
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
            loading={starting}
            disabled={!audio.can_run || busy}
            onClick={() => onMake(unitId)}
            rightSection={<CostIcon cost={{ remoteJobs: 1, remoteUnit: "speech unit" }} size={12} />}
          >
            {label}
          </Button>
        )}
      </Group>
      {audio.audio !== null && (
        <AudioPlayer
          src={audio.audio.url}
          duration={audio.audio.measured_seconds}
          variant="compact"
          preload="metadata"
          label={`The speech of unit ${unitId}`}
        />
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
    </Stack>
  );
}

/**
 * A scene's speech units in order, each with what it says, who says it, its estimated length and,
 * once the scene's take is timed, a play button that plays exactly that unit of the take (its
 * measured length beside the estimate). In a project that speaks unit by unit each unit has its
 * own player and Generate button instead.
 */
export function SceneUnits({
  units,
  characterNames,
  spans,
  player = null,
  unitAudio,
  onMakeUnit,
  startingUnit = null,
  busy = false,
}: SceneUnitsProps) {
  return (
    <Stack gap={2}>
      {units.warnings.map((warning) => (
        <Text key={`${warning.event_id}-${warning.message}`} size="xs" c="orange">
          {warning.message}
        </Text>
      ))}
      {units.units.map((unit, position) => {
        const span = spans?.get(unit.id) ?? null;
        const playing =
          span !== null &&
          player !== null &&
          player.playing &&
          player.time >= span.start - 0.05 &&
          player.time < span.end;
        const audio = unitAudio?.[unit.id];
        const measured = span !== null ? span.end - span.start : (audio?.audio?.measured_seconds ?? null);
        return (
          <div key={unit.id} className={classes.unit} data-playing={playing || undefined}>
            {span !== null && player !== null ? (
              <IconAction
                icon={playing ? Icons.pause : Icons.play}
                label={playing ? `Pause unit ${position + 1}` : `Play unit ${position + 1}`}
                tooltip={playing ? "Pause" : "Play this unit of the take"}
                size="sm"
                onClick={() => (playing ? player.pause() : player.playSpan(span.start, span.end))}
              />
            ) : (
              <span className={classes.unitNumber}>{position + 1}</span>
            )}
            <Stack gap={2} miw={0}>
              <Text size="xs" c="dimmed">
                <Text span size="xs" fw={600} c="var(--app-text)">
                  {speakerOf(unit, characterNames)}
                </Text>
                {unit.delivery !== null && ` · ${unit.delivery.emotion}`}
                {unit.parts > 1 && ` · part ${unit.part} of ${unit.parts}`}
              </Text>
              <Text size="sm" style={{ wordBreak: "break-word" }}>
                {unit.kind === "dialogue" ? `“${unit.text}”` : unit.text}
              </Text>
              {audio !== undefined && (
                <UnitSpeech
                  unitId={unit.id}
                  audio={audio}
                  onMake={onMakeUnit}
                  starting={startingUnit === unit.id}
                  busy={busy}
                />
              )}
            </Stack>
            <div className={classes.unitTimes}>
              <span title="Estimated from the words and the speech pace">~{formatSeconds(unit.estimated_seconds)}</span>
              {measured !== null && (
                <Text span size="xs" fw={600} c="var(--app-text)" title="Measured from the speech">
                  {formatSeconds(measured)}
                </Text>
              )}
            </div>
          </div>
        );
      })}
    </Stack>
  );
}
