import { useState } from "react";
import { Link } from "react-router";
import {
  Alert,
  Button,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useLockSoundEffectTake,
  useRejectSoundEffectTake,
  useRunSoundEffects,
  useSelectSoundEffectTake,
  useSoundEffects,
  type SoundEffect,
  type SoundEffectTake,
} from "../../api/soundEffects";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { Measurements } from "../musicLab/MusicRunRating";
import { tokens } from "../../ui/theme";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { StatusBadge } from "../../ui/status";
import { Disclosure } from "../../ui/Disclosure";
import { PaidButton } from "../../ui/PaidButton";
import { AudioPlayer } from "../../ui/media";

// The longest note the server accepts (`NOTE_MAX_CHARS`).
const NOTE_MAX_CHARS = 1000;

type SoundEffectsPanelProps = {
  projectId: number;
};

/**
 * The project's sound effect (EXM-006): the sound played at every piece of evidence. The
 * graphics no longer have one of their own: since SND-007 they sound from the channel's sound
 * kit, planned from each graphic's motion. The model writes a prompt, several takes are
 * recorded, every take is checked, and the first that passes is selected. You can select another
 * take, reject one with a note (the model then rewrites the prompt), lock the selected one, or
 * make a sound again. Generating starts only from the buttons here or from a pipeline run. When
 * the switch is off the panel only says so.
 */
export function SoundEffectsPanel({ projectId }: SoundEffectsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useSoundEffects(projectId);
  const run = useRunSoundEffects(projectId);

  const switchedOff = data !== undefined && !data.sound_effects;
  const nothingNeeded = data !== undefined && data.sound_effects && !data.wanted;
  const blocked = data?.blocked_reason ?? null;
  const sounds = data?.sounds ?? [];
  const anyActive = sounds.some((sound) => sound.active);
  const anyWork = sounds.some((sound) => sound.action !== null && !sound.active);
  const toMake = sounds.filter((sound) => sound.action !== null && !sound.active).length;
  const makeOne = (role: SoundEffect["role"]) =>
    confirmThen(
      {
        title: "Generate takes for this sound?",
        body: "The model writes the prompt, then several takes are recorded and checked. The earlier takes stay.",
        cost: { paidCalls: 1, remoteJobs: 1, remoteUnit: "set of takes", remoteUnitPlural: "sets of takes" },
        confirmLabel: "Generate",
      },
      () => run.mutate({ role }),
    );

  return (
    <Stack gap="sm">
      <Paper withBorder p="md">
        <Stack gap="sm">
          <Group justify="space-between" align="flex-start">
            <Stack gap={2}>
              <Title order={4}>Sound effects</Title>
              <Text size="sm" c="dimmed">
                One soft sound for every piece of evidence, made once for the
                project. The model writes the prompt, several takes are recorded
                and checked, and the first that passes is used. The graphics
                sound from the sound kit in the Lab, planned from each graphic's
                motion, so they need nothing made here.
              </Text>
            </Stack>
            <PaidButton
              cost={{
                paidCalls: toMake,
                remoteJobs: toMake,
                remoteUnit: "set of takes",
                remoteUnitPlural: "sets of takes",
              }}
              confirm={{
                title: `Generate ${toMake} sound ${toMake === 1 ? "effect" : "effects"}?`,
                body: "For each sound the model writes the prompt, then several takes are recorded and checked; the first that passes is used.",
                confirmLabel: "Generate",
              }}
              onConfirm={() => run.mutate({})}
              loading={run.isPending || anyActive}
              disabled={
                isLoading ||
                isError ||
                switchedOff ||
                nothingNeeded ||
                blocked !== null ||
                !anyWork
              }
            >
              {sounds.every((sound) => sound.takes.length === 0)
                ? "Generate all"
                : `Generate missing (${toMake})`}
            </PaidButton>
          </Group>

          {switchedOff && (
            <Alert color="gray" title="Sound effects are switched off">
              This project is made without its own sound effects, so this step
              is skipped. Turn them on in the{" "}
              <Link to={`/projects/${projectId}/settings`}>
                project settings
              </Link>{" "}
              to make them.
            </Alert>
          )}
          {nothingNeeded && (
            <Text size="sm" c="dimmed">
              Nothing to make: the project has no evidence. Its graphics sound
              from the sound kit.
            </Text>
          )}
          {!switchedOff && !nothingNeeded && blocked !== null && (
            <Text size="sm" c="dimmed">
              {blocked}
            </Text>
          )}
          {data && data.wanted && blocked === null && (
            <Text size="xs" c="dimmed">
              {data.takes_per_prompt}{" "}
              {data.takes_per_prompt === 1 ? "take" : "takes"} of each sound,
              and up to {data.max_retries}{" "}
              {data.max_retries === 1 ? "retry" : "retries"} of a take that
              fails its check. Both can be changed in the settings.
            </Text>
          )}
          {isLoading && <Loader size="sm" />}
          {isError && (
            <ErrorState
              size="sm"
              title="Could not load the sound effects"
              error={error}
              onRetry={refetch}
              retrying={isRefetching}
            />
          )}
        </Stack>
      </Paper>

      {data?.wanted &&
        sounds.map((sound) => (
          <SoundCard
            key={sound.role}
            projectId={projectId}
            sound={sound}
            onMake={() => makeOne(sound.role)}
            making={run.isPending}
          />
        ))}
    </Stack>
  );
}

function statusBadge(sound: SoundEffect) {
  if (sound.active) {
    return <StatusBadge status="running" />;
  }
  if (sound.locked) {
    return <StatusBadge status="locked" />;
  }
  if (sound.done) {
    return <StatusBadge status="done" />;
  }
  if (sound.takes.length === 0) {
    return <StatusBadge status="not_started" />;
  }
  return <StatusBadge status="to_review" detail="Listen to the takes and use one." />;
}

function makeLabel(sound: SoundEffect) {
  if (sound.action === "retry") {
    return "Retry";
  }
  if (sound.action === "generate") {
    return "Generate";
  }
  return "Regenerate";
}

type SoundCardProps = {
  projectId: number;
  sound: SoundEffect;
  onMake: () => void;
  making: boolean;
};

function SoundCard({ projectId, sound, onMake, making }: SoundCardProps) {
  const select = useSelectSoundEffectTake(projectId);
  const lock = useLockSoundEffectTake(projectId);
  // The take the owner is writing a note for. None when closed.
  const [rejecting, setRejecting] = useState<SoundEffectTake | null>(null);
  const job = sound.prompt_job;
  const busy = sound.active || select.isPending || lock.isPending;

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Group gap="xs">
              <Title order={5}>{sound.label}</Title>
              {statusBadge(sound)}
            </Group>
            <Text size="xs" c="dimmed">
              Round {sound.round}
              {sound.retries_used > 0
                ? `. Retries used: ${sound.retries_used}`
                : ""}
            </Text>
          </Stack>
          <Button
            variant="default"
            size="xs"
            onClick={onMake}
            rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
            loading={making}
            disabled={sound.active || sound.locked || sound.blocked_reason !== null}
          >
            {makeLabel(sound)}
          </Button>
        </Group>

        {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        {job?.status === "failed" && (
          <Alert color="red" title="The prompt could not be written">
            {job.error ?? "The job failed."}
          </Alert>
        )}
        {sound.last_error !== null && !sound.done && (
          <Alert color="orange" title="No take is in use">
            {sound.last_error}
          </Alert>
        )}
        {sound.blocked_reason !== null && !sound.done && (
          <Text size="sm" c="dimmed">
            {sound.blocked_reason}
          </Text>
        )}

        {sound.takes.length > 0 && (
          <SimpleGrid cols={{ base: 1, md: 2 }}>
            {sound.takes.map((take) => (
              <TakeCard
                key={take.id}
                take={take}
                soundLocked={sound.locked}
                busy={busy}
                onSelect={() => select.mutate(take.id)}
                onReject={() => setRejecting(take)}
                onLock={(locked) => lock.mutate({ takeId: take.id, locked })}
              />
            ))}
          </SimpleGrid>
        )}

        <RejectModal
          projectId={projectId}
          take={rejecting}
          onClose={() => setRejecting(null)}
        />
      </Stack>
    </Paper>
  );
}

/** The player, or why there is none yet. */
function Recording({ run }: { run: SoundEffectTake["run"] }) {
  if (run === null) {
    return null;
  }
  if (run.url !== null) {
    return (
      <AudioPlayer src={run.url} label={`Recording ${run.id}`} duration={run.duration_s} variant="compact" />
    );
  }
  if (isJobActive(run.job)) {
    return (
      <Text size="xs" c="dimmed">
        Waiting for the sound. This page updates by itself.
      </Text>
    );
  }
  return null;
}

function takeBadge(take: SoundEffectTake) {
  if (take.rejected) {
    return <StatusBadge status="rejected" />;
  }
  if (take.selected) {
    const by = take.selected_by === "owner" ? "Picked by you" : "Picked by the checks";
    return take.locked ? (
      <StatusBadge status="locked" detail={`In use. ${by}.`} />
    ) : (
      <StatusBadge status="in_use" detail={by} />
    );
  }
  switch (take.status) {
    case "generating":
      return <StatusBadge status="running" detail="Recording" />;
    case "checking":
      return <StatusBadge status="running" detail="Checking" />;
    case "failed":
      return <StatusBadge status="failed" />;
    case "check_failed":
      return <StatusBadge status="warning" label="Did not pass" />;
    default:
      return <StatusBadge status="done" label="Passed" />;
  }
}

type TakeCardProps = {
  take: SoundEffectTake;
  soundLocked: boolean;
  busy: boolean;
  onSelect: () => void;
  onReject: () => void;
  onLock: (locked: boolean) => void;
};

function TakeCard({
  take,
  soundLocked,
  busy,
  onSelect,
  onReject,
  onLock,
}: TakeCardProps) {
  const { run } = take;
  const hasSound = run?.url != null;
  const canSelect = hasSound && !take.rejected && !take.selected && !soundLocked;
  const canReject = hasSound && !take.rejected && !soundLocked;
  const canLock = take.selected && !take.locked && hasSound;

  return (
    <Paper
      withBorder
      p="sm"
      style={
        take.selected
          ? { borderColor: tokens.brand }
          : undefined
      }
    >
      <Stack gap="xs">
        <Group justify="space-between">
          <Text size="sm" fw={600}>
            Round {take.round}, {take.requested_s} s
          </Text>
          {takeBadge(take)}
        </Group>
        <Recording run={run} />
        {run !== null && <Measurements run={run} />}
        {take.check !== null && take.check.passed && (
          <Text size="xs" c="green">
            Passed the checks.
          </Text>
        )}
        {take.problems.length > 0 && (
          <Text size="xs" c="orange">
            {take.problems.join(" ")}
          </Text>
        )}
        {take.rejected && take.reject_note !== null && (
          <Text
            size="xs"
            c="dimmed"
            style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
          >
            Your note: {take.reject_note}
          </Text>
        )}
        <Disclosure label="Technical">
          <Text
            size="xs"
            ff="monospace"
            style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
          >
            {`What was sent, seed ${take.seed}:\n${JSON.stringify(take.fields, null, 2)}`}
          </Text>
        </Disclosure>
        <Group gap="xs">
          {canSelect && (
            <Button
              variant="default"
              size="xs"
              disabled={busy}
              onClick={onSelect}
            >
              Use this
            </Button>
          )}
          {canReject && (
            <Button
              variant="default"
              size="xs"
              color="red"
              disabled={busy}
              onClick={onReject}
              rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
            >
              Reject
            </Button>
          )}
          {canLock && (
            <Button
              variant="default"
              size="xs"
              disabled={busy}
              onClick={() => onLock(true)}
            >
              Lock
            </Button>
          )}
          {take.locked && (
            <Button
              variant="default"
              size="xs"
              disabled={busy}
              onClick={() => onLock(false)}
            >
              Unlock
            </Button>
          )}
        </Group>
      </Stack>
    </Paper>
  );
}

function RejectModal({
  projectId,
  take,
  onClose,
}: {
  projectId: number;
  take: SoundEffectTake | null;
  onClose: () => void;
}) {
  const reject = useRejectSoundEffectTake(projectId);
  return (
    <RegenerateDialog
      opened={take !== null}
      onClose={onClose}
      title="Reject this take and regenerate"
      description="Say what is wrong with the sound. The model reads your note, the prompt and what was measured, writes a new prompt, and a new take is made from it. The rejected take stays."
      note="required"
      noteLabel="What is wrong"
      noteDescription="It is used once, for this new prompt."
      maxLength={NOTE_MAX_CHARS}
      cost={{ paidCalls: 1, remoteJobs: 1, remoteUnit: "set of takes", remoteUnitPlural: "sets of takes" }}
      onSubmit={(note = "") =>
        take === null ? undefined : reject.mutateAsync({ takeId: take.id, note })
      }
    />
  );
}
