import { Button, FileButton, Group, Stack, Text } from "@mantine/core";

import type { SpeechTake, TakeSource } from "../../../api/speechAudio";
import { formatSeconds } from "../../../format";
import { PaidButton } from "../../../ui/PaidButton";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { AudioPlayer } from "../../../ui/media";
import { StatusBadge, toStatus } from "../../../ui/status";
import { TimingBadge } from "./TimingBadge";
import { RECORDING_ACCEPT } from "../recordingFiles";
import classes from "../speech.module.css";
import { hasAudio } from "./speechModel";
import type { TakePlayer } from "./useTakePlayer";

/** One take of the scene: the recorded one or the generated one. */
type TakeCardProps = {
  kind: TakeSource;
  take: SpeechTake | null;
  /** This is the take that goes into the video. */
  inUse: boolean;
  /** A recorded project: both kinds exist and "Use this" switches between them. */
  switchable: boolean;
  switching: boolean;
  onUse: () => void;
  /** Drives the player of the take in use (unit rows play their part of it). */
  player: TakePlayer | null;
  actions: React.ReactNode;
};

function takeName(kind: TakeSource, switchable: boolean): string {
  if (!switchable) {
    return "Take";
  }
  return kind === "recorded" ? "Recorded take" : "Generated take";
}

function TakeCard({ kind, take, inUse, switchable, switching, onUse, player, actions }: TakeCardProps) {
  const made = hasAudio(take);
  const status = take === null ? "not_started" : toStatus(take.status);
  const detail =
    take === null
      ? undefined
      : kind === "recorded" && take.status === "in_progress"
        ? "Being processed"
        : take.status === "unavailable"
          ? (take.blocked_reason ?? undefined)
          : undefined;
  return (
    <div className={classes.take} data-in-use={(inUse && switchable) || undefined}>
      <Stack gap={6}>
        <Group justify="space-between" gap="xs" wrap="wrap">
          <Group gap="xs" wrap="wrap">
            <Text size="sm" fw={600}>
              {takeName(kind, switchable)}
            </Text>
            {switchable && inUse && <StatusBadge status="in_use" detail="This take goes into the video" />}
            <StatusBadge status={status} detail={detail} />
            {made && (
              <Text size="xs" c="dimmed" className="tabular-nums">
                {formatSeconds(take.audio.measured_seconds)}
              </Text>
            )}
            {kind === "generated" && take?.voice_name != null && (
              <Text size="xs" c="dimmed">
                {take.voice_name}, directed
              </Text>
            )}
            {take?.word_timing != null && <TimingBadge timing={take.word_timing} />}
          </Group>
          <Group gap="xs" wrap="nowrap">
            {switchable && !inUse && (
              <Button
                size="compact-sm"
                variant="light"
                leftSection={<Icons.useThis size={ICON_SIZE.inline} />}
                loading={switching}
                disabled={!made}
                title={made ? "Put this take into the video. The other one is kept." : "There is nothing to use yet."}
                onClick={onUse}
              >
                Use this
              </Button>
            )}
            {actions}
          </Group>
        </Group>
        {made ? (
          <AudioPlayer
            src={take.audio.url}
            duration={take.audio.measured_seconds}
            preload="metadata"
            label={takeName(kind, switchable)}
            handleRef={player?.handleRef}
            onPlayingChange={player?.onPlayingChange}
          />
        ) : (
          <Text size="xs" c="dimmed">
            {take?.blocked_reason ??
              (kind === "recorded"
                ? "Not recorded yet. Record this scene, upload a file, or record the whole video."
                : "Not made yet. The speech model speaks this scene in the presenter's voice.")}
          </Text>
        )}
        {take?.reasons.map((reason, index) => (
          <Text key={`${index}:${reason}`} size="xs" c="yellow">
            {reason}
          </Text>
        ))}
        {take?.error != null && (
          <Text size="xs" c="red">
            {take.error}
          </Text>
        )}
      </Stack>
    </div>
  );
}

export type SceneTakesProps = {
  /** The take in use, and the other take of a recorded project. */
  recorded: SpeechTake | null;
  generated: SpeechTake | null;
  inUse: TakeSource;
  /** A recorded project: both takes are shown, side by side in turn, with Use this. */
  recordedProject: boolean;
  player: TakePlayer;
  switching: boolean;
  onUse: (source: TakeSource) => void;
  /** Generate (or Regenerate, Retry) the generated take. */
  making: boolean;
  onMake: () => void;
  /** Recording: whether the scene's plan is current, and its two ways in. */
  canRecord: boolean;
  recordDisabledReason: string | null;
  uploading: boolean;
  onRecord: () => void;
  onUpload: (file: File) => void;
};

function makeLabel(take: SpeechTake | null): string {
  if (take === null || take.status === "none" || take.status === "unavailable") {
    return "Generate";
  }
  return take.status === "failed" ? "Retry" : "Regenerate";
}

/**
 * The takes of one scene (§6 UX-021, "Speak the lines"): in a recorded project the recorded and
 * the generated take one under the other, **both playable** for A/B, each with **Use this** to put
 * it into the video (the other is kept); otherwise the one take. The take in use drives the unit
 * rows below it.
 */
export function SceneTakes({
  recorded,
  generated,
  inUse,
  recordedProject,
  player,
  switching,
  onUse,
  making,
  onMake,
  canRecord,
  recordDisabledReason,
  uploading,
  onRecord,
  onUpload,
}: SceneTakesProps) {
  const generateButton = (
    <PaidButton
      size="compact-sm"
      variant="default"
      cost={{ remoteJobs: 1, remoteUnit: "scene take" }}
      confirm={{
        title: "Generate this scene's take?",
        body: recordedProject
          ? "The speech model speaks this scene in the presenter's voice, on the remote server, and the scene switches to it. Your recording is kept, and you can switch back at any time."
          : "The speech model speaks this scene as one take, on the remote server. The earlier take stays.",
        confirmLabel: makeLabel(generated),
      }}
      onConfirm={onMake}
      loading={making}
      disabled={generated === null || !generated.can_run}
      disabledReason={generated?.blocked_reason ?? null}
      tooltip={generated !== null ? `Delivery: ${generated.instruction}` : undefined}
    >
      {makeLabel(generated)}
    </PaidButton>
  );

  const generatedCard = (
    <TakeCard
      key="generated"
      kind="generated"
      take={generated}
      inUse={inUse === "generated"}
      switchable={recordedProject}
      switching={switching}
      onUse={() => onUse("generated")}
      player={inUse === "generated" ? player : null}
      actions={generateButton}
    />
  );
  if (!recordedProject) {
    return generatedCard;
  }

  const recordedCard = (
    <TakeCard
      key="recorded"
      kind="recorded"
      take={recorded}
      inUse={inUse === "recorded"}
      switchable
      switching={switching}
      onUse={() => onUse("recorded")}
      player={inUse === "recorded" ? player : null}
      actions={
        <>
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<Icons.record size={ICON_SIZE.inline} />}
            disabled={!canRecord}
            title={recordDisabledReason ?? undefined}
            onClick={onRecord}
          >
            {hasAudio(recorded) ? "Record again" : "Record"}
          </Button>
          <FileButton onChange={(file) => file !== null && onUpload(file)} accept={RECORDING_ACCEPT}>
            {(props) => (
              <Button
                {...props}
                size="compact-sm"
                variant="default"
                leftSection={<Icons.upload size={ICON_SIZE.inline} />}
                loading={uploading}
                disabled={!canRecord}
                title={recordDisabledReason ?? "Upload a recording of this scene"}
              >
                Upload
              </Button>
            )}
          </FileButton>
        </>
      }
    />
  );

  // The take in use comes first.
  return (
    <Stack gap="xs">{inUse === "recorded" ? [recordedCard, generatedCard] : [generatedCard, recordedCard]}</Stack>
  );
}
