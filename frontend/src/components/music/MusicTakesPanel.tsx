import { useState } from "react";
import { Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import type { LabMusicRun } from "../../api/musicLab";
import {
  useLockMusicTake,
  useMusicTakes,
  useRejectMusicTake,
  useRunMusicTakes,
  useSelectMusicTake,
  type MusicTake,
  type MusicTakeItem,
} from "../../api/musicTakes";
import {
  useMusicPlan,
  type MusicPlanCue,
  type MusicPlanTimeline,
} from "../../api/musicPlan";
import { isJobActive } from "../../api/polling";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { Measurements } from "../musicLab/MusicRunRating";
import { MusicPreviewPlayer } from "./MusicPreviewPlayer";
import { cueLines, cueTimes } from "./musicPlanView";
import { tokens } from "../../ui/theme";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon, CostLine } from "../../ui/CostLine";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { StatusBadge } from "../../ui/status";
import { Disclosure } from "../../ui/Disclosure";
import type { Cost } from "../../ui/cost";
import { AudioPlayer } from "../../ui/media";

// The longest note the server accepts (`NOTE_MAX_CHARS`).
const NOTE_MAX_CHARS = 1000;

type MusicTakesPanelProps = {
  projectId: number;
};

/**
 * The recordings (takes) of every cue and hit of the music plan: one take for each wording, a
 * check of each, and the first that passes selected. You can select another take, reject one
 * with a note (the model then rewrites its prompt) or lock the selected one. Generating starts
 * only from the buttons here or from a pipeline run. When music is switched off the panel only
 * says so.
 */
export function MusicTakesPanel({ projectId }: MusicTakesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useMusicTakes(projectId);
  const run = useRunMusicTakes(projectId);
  const plan = useMusicPlan(projectId);
  // The plan's cues and timeline give the script lines of each cue. They are used only when
  // they are of the same plan version as the takes.
  const latestPlan = plan.data?.latest ?? null;
  const planMatches =
    latestPlan !== null && data !== undefined && latestPlan.version === data.plan_version;
  const timeline = planMatches ? latestPlan.timeline : null;
  // What the confirmation is for: every item (no id) or one item id. None when closed.
  const [confirming, setConfirming] = useState<{ itemId?: string } | null>(
    null,
  );

  const musicOff = data !== undefined && !data.music_enabled;
  const blocked = data?.blocked_reason ?? null;
  const items = data?.items ?? [];
  const anyActive = items.some((item) => item.active);
  const anyWork = items.some((item) => item.action !== null && !item.active);
  const toMake = items.filter((item) => item.action !== null && !item.active).length;

  const start = (itemId: string | undefined, confirmReplaceOwner: boolean) => {
    run.mutate({ itemId, confirmReplaceOwner });
  };
  const costOf = (itemId: string | undefined): Cost => ({
    remoteJobs: items.filter(
      (item) =>
        (itemId === undefined || item.id === itemId) &&
        item.action !== null &&
        !item.active,
    ).length,
    remoteUnit: "set of takes",
    remoteUnitPlural: "sets of takes",
  });
  const ask = (itemId: string | undefined) => {
    const targets = items.filter(
      (item) => itemId === undefined || item.id === itemId,
    );
    if (targets.some((item) => item.needs_confirmation)) {
      setConfirming({ itemId });
    } else {
      confirmThen(
        {
          title: itemId === undefined ? "Generate the music?" : "Generate takes for this cue?",
          body: "Each cue and hit is recorded once for every prompt wording, and every take is checked. A take that fails its check is regenerated, up to the limit in the settings.",
          cost: costOf(itemId),
          confirmLabel: "Generate",
        },
        () => start(itemId, false),
      );
    }
  };

  return (
    <Stack gap="sm">
      <Paper withBorder p="md">
        <Stack gap="sm">
          <Group justify="space-between" align="flex-start">
            <Stack gap={2}>
              <Title order={4}>Music takes</Title>
              <Text size="sm" c="dimmed">
                Each cue and hit is recorded once for every prompt wording.
                Every take is checked, and the first that passes is used. A
                take that fails its check is regenerated with a new seed, up to
                the limit in the settings.
              </Text>
            </Stack>
            <Button
              onClick={() => ask(undefined)}
              rightSection={<CostIcon cost={{ remoteJobs: 1 }} />}
              loading={run.isPending || anyActive}
              disabled={
                isLoading || isError || musicOff || blocked !== null || !anyWork
              }
            >
              {items.every((item) => item.takes.length === 0)
                ? "Generate all"
                : `Generate missing (${toMake})`}
            </Button>
          </Group>

          {musicOff && (
            <Alert color="gray" title="Music is switched off">
              This project is made without music, so this step is skipped. Turn
              music on in the{" "}
              <Link to={`/projects/${projectId}/settings`}>
                project settings
              </Link>{" "}
              to make it.
            </Alert>
          )}
          {!musicOff && blocked !== null && (
            <Text size="sm" c="dimmed">
              {blocked}
            </Text>
          )}
          {data && !musicOff && blocked === null && (
            <Text size="xs" c="dimmed">
              {data.wordings} {data.wordings === 1 ? "wording" : "wordings"} for
              each cue, and up to {data.max_retries}{" "}
              {data.max_retries === 1 ? "retry" : "retries"} of a take that
              fails its check. Both can be changed in the settings.
            </Text>
          )}
          {isLoading && <Loader size="sm" />}
          {isError && (
            <ErrorState
              size="sm"
              title="Could not load the music takes"
              error={error}
              onRetry={refetch}
              retrying={isRefetching}
            />
          )}
        </Stack>
      </Paper>

      {items.map((item) => (
        <ItemCard
          key={item.id}
          projectId={projectId}
          item={item}
          cue={
            planMatches
              ? (latestPlan.content.cues.find((cue) => cue.id === item.cue_id) ?? null)
              : null
          }
          timeline={timeline}
          onMake={() => ask(item.id)}
          making={run.isPending}
        />
      ))}

      <Modal
        opened={confirming !== null}
        onClose={() => setConfirming(null)}
        title="Regenerate the music?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            You picked a take of a cue that has changed since. Regenerating it
            records new takes, and a new take that passes its checks replaces
            your choice. The earlier takes stay in the Music lab.
          </Text>
          <CostLine cost={costOf(confirming?.itemId)} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirming(null)}>
              Cancel
            </Button>
            <Button
              data-autofocus
              onClick={() => {
                const itemId = confirming?.itemId;
                setConfirming(null);
                start(itemId, true);
              }}
            >
              Regenerate
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

function statusBadge(item: MusicTakeItem) {
  if (item.active) {
    return <StatusBadge status="running" />;
  }
  if (item.locked) {
    return <StatusBadge status="locked" />;
  }
  if (item.done) {
    return <StatusBadge status="done" />;
  }
  if (item.out_of_date) {
    return <StatusBadge status="out_of_date" />;
  }
  if (item.takes.length === 0) {
    return <StatusBadge status="not_started" />;
  }
  return <StatusBadge status="to_review" detail="Listen to the takes and use one." />;
}

function makeLabel(item: MusicTakeItem) {
  if (item.action === "retry") {
    return "Retry";
  }
  if (item.action === "regenerate") {
    return "Regenerate";
  }
  return "Generate";
}

type ItemCardProps = {
  projectId: number;
  item: MusicTakeItem;
  // The cue and timeline of the plan the takes belong to, or null when they are not known.
  cue: MusicPlanCue | null;
  timeline: MusicPlanTimeline | null;
  onMake: () => void;
  making: boolean;
};

/** The spoken lines the cue plays under, grouped by scene. */
function PlaysUnder({
  cue,
  timeline,
}: {
  cue: MusicPlanCue;
  timeline: MusicPlanTimeline;
}) {
  const groups = cueLines(timeline, cue);
  return (
    <Stack gap={4}>
      <Text size="xs" fw={600}>
        Plays under {cueTimes(cue)}
      </Text>
      {groups.length === 0 ? (
        <Text size="xs" c="dimmed">
          No spoken line under this cue.
        </Text>
      ) : (
        <Stack gap={4} style={{ maxHeight: 220, overflowY: "auto" }}>
          {groups.map((group) => (
            <Stack key={group.sceneId} gap={2}>
              <Text size="xs" c="dimmed">
                {group.title}
              </Text>
              {group.lines.map((line) => (
                <div key={line.ref}>
                  <Text size="sm" c={line.partial ? "dimmed" : undefined}>
                    {line.text}
                    {line.partial ? " (partly)" : ""}
                  </Text>
                  {line.riseAfter && (
                    <Text size="xs" c="dimmed">
                      music rises here
                    </Text>
                  )}
                </div>
              ))}
            </Stack>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

function ItemCard({ projectId, item, cue, timeline, onMake, making }: ItemCardProps) {
  const select = useSelectMusicTake(projectId);
  const lock = useLockMusicTake(projectId);
  // The take the owner is writing a note for. None when closed.
  const [rejecting, setRejecting] = useState<MusicTake | null>(null);
  const job = item.rewrite_job;
  const busy = item.active || select.isPending || lock.isPending;

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Group gap="xs">
              <Title order={5}>{item.summary}</Title>
              {item.role === "hit" && <Badge size="sm">Hit</Badge>}
              {statusBadge(item)}
            </Group>
            <Text size="xs" c="dimmed">
              {item.kind}, {item.model}
              {item.requested_s !== null
                ? `, ${item.requested_s} s asked for`
                : ""}
              {item.retries_used > 0
                ? `. Retries used: ${item.retries_used}`
                : ""}
            </Text>
          </Stack>
          <Button
            variant="default"
            size="xs"
            onClick={onMake}
            rightSection={<CostIcon cost={{ remoteJobs: 1 }} size={12} />}
            loading={making}
            disabled={item.active || item.action === null}
          >
            {makeLabel(item)}
          </Button>
        </Group>

        {cue !== null && timeline !== null && (
          <PlaysUnder cue={cue} timeline={timeline} />
        )}

        {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        {job?.status === "failed" && (
          <Alert color="red" title="The prompt could not be rewritten">
            {job.error ?? "The job failed."}
          </Alert>
        )}
        {item.out_of_date && (
          <Alert color="yellow" title="Out of date">
            <List size="sm">
              {item.reasons.map((reason) => (
                <List.Item key={reason}>{reason}</List.Item>
              ))}
            </List>
          </Alert>
        )}
        {!item.out_of_date && item.last_error !== null && (
          <Alert color="orange" title="No take is in use">
            {item.last_error}
          </Alert>
        )}
        {item.blocked_reason !== null && !item.done && (
          <Text size="sm" c="dimmed">
            {item.blocked_reason}
          </Text>
        )}

        {item.takes.length > 0 && (
          <SimpleGrid cols={{ base: 1, md: 2 }}>
            {item.takes.map((take) => (
              <TakeCard
                key={take.id}
                projectId={projectId}
                cueId={item.cue_id}
                take={take}
                itemLocked={item.locked}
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
function Recording({ run }: { run: LabMusicRun | null }) {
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

function takeBadge(take: MusicTake) {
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
  projectId: number;
  cueId: string;
  take: MusicTake;
  itemLocked: boolean;
  busy: boolean;
  onSelect: () => void;
  onReject: () => void;
  onLock: (locked: boolean) => void;
};

function TakeCard({
  projectId,
  cueId,
  take,
  itemLocked,
  busy,
  onSelect,
  onReject,
  onLock,
}: TakeCardProps) {
  const { run } = take;
  const hasSound = run?.url != null;
  const canSelect =
    hasSound && take.current && !take.rejected && !take.selected && !itemLocked;
  const canReject = hasSound && take.current && !take.inherited && !itemLocked;
  const canLock = take.selected && !take.locked && !take.inherited && hasSound;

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
            {take.wording !== null
              ? `Wording ${take.wording}`
              : "Rewritten prompt"}
            , round {take.round}
          </Text>
          {takeBadge(take)}
        </Group>
        {take.inherited && (
          <Text size="xs" c="dimmed">
            Locked in an earlier version of the plan and carried over.
          </Text>
        )}
        {!take.current && !take.inherited && (
          <Text size="xs" c="yellow">
            Made for an earlier version of the cue.
          </Text>
        )}
        <Recording run={run} />
        {hasSound && take.current && !take.rejected && (
          <MusicPreviewPlayer
            projectId={projectId}
            target={{ cueId, takeId: take.id }}
            label="Hear it in the story"
          />
        )}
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
              variant="light"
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
  take: MusicTake | null;
  onClose: () => void;
}) {
  const reject = useRejectMusicTake(projectId);
  return (
    <RegenerateDialog
      opened={take !== null}
      onClose={onClose}
      title="Reject this take and regenerate"
      description="Say what is wrong with the sound. The model reads your note, the prompt and what was measured, writes a new prompt, and a new take is made from it. The rejected take stays in the Music lab."
      note="required"
      noteLabel="What is wrong"
      noteDescription="It is used once, for this new prompt."
      maxLength={NOTE_MAX_CHARS}
      cost={{ paidCalls: 1, remoteJobs: 1, remoteUnit: "take" }}
      onSubmit={(note = "") =>
        take === null ? undefined : reject.mutateAsync({ takeId: take.id, note })
      }
    />
  );
}
