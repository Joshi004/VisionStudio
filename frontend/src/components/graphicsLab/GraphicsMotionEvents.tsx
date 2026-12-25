import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge, Button, Collapse, Group, Loader, Stack, Table, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { useJob } from "../../api/jobs";
import {
  useMakeSoundPreview,
  useMotionEvents,
  useRefreshTracedGraphic,
  useTraceGraphic,
  type MotionEvent,
  type MotionEventFamily,
  type MotionEventsSource,
  type SoundDecision,
  type SoundPreview,
} from "../../api/motionEvents";
import { isJobActive } from "../../api/polling";
import { secondsAt } from "./graphicsLabView";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { ErrorState } from "../../ui/ErrorState";

/** The badge colour of each family (Graphic_sound_implementation_phases.md B.6). */
const FAMILY_COLORS: Record<MotionEventFamily, string> = {
  accent: "blue",
  gesture: "grape",
  continuous: "teal",
  silent: "gray",
};

const FAMILY_HINTS: Record<MotionEventFamily, string> = {
  accent: "An arrival: a short sound may land on it.",
  gesture: "A move across the frame: a swish may follow it.",
  continuous: "A motion that lasts: a texture may run with it.",
  silent: "Left silent on purpose: an exit, a pulse, a slow fade or a long draw.",
};

type GraphicsMotionEventsProps = {
  source: MotionEventsSource;
  /** The graphic's trace state, from its attempt or render. */
  traced: boolean;
  traceError: string | null;
  eventsCount: number | null;
  eventsError: string | null;
  /** Shows a frame in the card's video (and the others played with it). */
  onSeekFrame: (frame: number) => void;
};

/** The flags of an event, in words. */
function flagsOf(event: MotionEvent): string[] {
  const flags: string[] = [];
  if (event.beat !== null) flags.push(`beat ${event.beat}`);
  if (event.loop) flags.push("loop");
  if (event.group !== null) flags.push(`list ${event.group}·${(event.group_index ?? 0) + 1}`);
  if (event.children > 0) flags.push(`+${event.children} inside`);
  if (event.merged > 0) flags.push(`+${event.merged} merged`);
  return flags;
}

/**
 * The sounds of an event in words: `pop #17`, `riser #462 · tick #312`, or for a count
 * `tick ×6 · ding #12` (its digit ticks are counted, not listed).
 */
function soundsText(decision: SoundDecision): string {
  const ticks = decision.sounds.filter((sound) => sound.part === "count_tick");
  const others = decision.sounds.filter((sound) => sound.part !== "count_tick");
  const parts = others.map((sound) => `${sound.role.replace("_", " ")} #${sound.take_id}`);
  if (ticks.length > 0) {
    parts.unshift(`tick ×${ticks.length}`);
  }
  return parts.join(" · ");
}

/** The sound cell of one event: its sounds, or why it is silent (in grey). */
function SoundCell({ decision }: { decision: SoundDecision | undefined }) {
  if (decision === undefined) {
    return (
      <Text span size="xs" c="dimmed">
        —
      </Text>
    );
  }
  if (decision.sounds.length === 0) {
    return (
      <Text span size="xs" c="dimmed" style={{ wordBreak: "break-word" }}>
        {decision.detail ?? "Silent."}
      </Text>
    );
  }
  return (
    <Text
      span
      size="xs"
      fw={500}
      title={decision.beat !== null ? `The sound of beat ${decision.beat}` : undefined}
    >
      {soundsText(decision)}
      {decision.beat !== null && (
        <Badge size="xs" variant="outline" color="orange" ml={4}>
          {decision.beat}
        </Badge>
      )}
    </Text>
  );
}

type SoundPreviewStatusProps = {
  source: MotionEventsSource;
  sounds: SoundPreview;
  events: number;
};

/**
 * Where the graphic's sound preview stands (SND-006): how many events sound, the roles the kit
 * lacks, why the preview is out of date or failed, and **Make again** (local and free). A preview
 * being made is followed until it ends, then the graphic and its events are read again.
 */
function SoundPreviewStatus({ source, sounds, events }: SoundPreviewStatusProps) {
  const make = useMakeSoundPreview(source);
  const refresh = useRefreshTracedGraphic(source);
  const [madeJobId, setMadeJobId] = useState<number | null>(null);
  const storedActive = sounds.job_status === "queued" || sounds.job_status === "running";
  const followId = madeJobId ?? (storedActive ? sounds.job_id : null);
  const job = useJob(followId);
  const done = followId !== null && job.data !== undefined && !isJobActive(job.data);
  const making = followId !== null && !done;
  const refreshedFor = useRef<number | null>(null);
  useEffect(() => {
    if (done && refreshedFor.current !== followId) {
      refreshedFor.current = followId;
      void refresh();
    }
  }, [done, followId, refresh]);

  const hasPreview = sounds.url !== null;
  const button = (
    <Button
      size="compact-xs"
      variant="default"
      onClick={() => make.mutate(undefined, { onSuccess: (jobId) => setMadeJobId(jobId) })}
      loading={make.isPending || making}
      title="Local and free: plans the sounds again from today's kit and mixes them onto the video."
    >
      {hasPreview ? "Regenerate" : "Generate the sound preview"}
    </Button>
  );

  return (
    <Stack gap={2}>
      <Group gap={6} wrap="wrap">
        {making ? (
          <>
            <Loader size="xs" />
            <Text size="xs" c="dimmed">
              Making the sound preview…
            </Text>
          </>
        ) : hasPreview && sounds.audible !== null ? (
          <Text size="xs" c="dimmed">
            {sounds.audible} of {events} events sound ({sounds.cues ?? 0} sounds in all).{" "}
            {sounds.voice
              ? "With the run's voice; the effects dip under its words."
              : "No voice: the effects are raised to be heard, louder than in a real video."}
          </Text>
        ) : (
          <Text size="xs" c="dimmed">
            No sound preview yet.
          </Text>
        )}
        {!making && button}
      </Group>
      {!making && sounds.stale_reason !== null && (
        <Text size="xs" c="orange">
          {sounds.stale_reason}
        </Text>
      )}
      {!making && sounds.error !== null && (
        <Text size="xs" c="red" style={{ wordBreak: "break-word" }}>
          The sound preview failed: {sounds.error}
        </Text>
      )}
      {Object.entries(sounds.fallbacks).map(([wanted, played]) => (
        <Text key={wanted} size="xs" c="orange">
          No kept {wanted.replace("_", " ")} takes: those motions use {played.replace("_", " ")}.
        </Text>
      ))}
      {sounds.missing.length > 0 && (
        <Text size="xs" c="orange">
          No kept {sounds.missing.map((role) => role.replace("_", " ")).join(", ")} takes: those
          motions stay silent.
        </Text>
      )}
      {make.isError && (
        <Text size="xs" c="red">
          {describeError(make.error)}
        </Text>
      )}
    </Stack>
  );
}

/** The share of the frame an event covers, as a percent. */
function sizeOf(event: MotionEvent): string {
  const percent = event.sig * 100;
  return percent >= 1 ? `${percent.toFixed(0)} %` : `${percent.toFixed(2)} %`;
}

/**
 * The motion events of a generated graphic (SND-003): what moves on it, frame by frame, read from
 * its motion trace. Folded under "Motion events (N)". A graphic that is not traced yet has a
 * **Trace** button (local and free). Clicking a row shows its frame in the video. The Sound
 * column (SND-006) says which kit take each event plays in the sound preview, or why it is
 * silent.
 */
export function GraphicsMotionEvents({
  source,
  traced,
  traceError,
  eventsCount,
  eventsError,
  onSeekFrame,
}: GraphicsMotionEventsProps) {
  const [open, setOpen] = useState(false);
  const [traceJobId, setTraceJobId] = useState<number | null>(null);
  const trace = useTraceGraphic(source);
  const traceJob = useJob(traceJobId);
  const refresh = useRefreshTracedGraphic(source);
  const hasEvents = eventsCount !== null;
  const events = useMotionEvents(source, open && hasEvents);

  const jobStatus = traceJob.data?.status;
  const jobDone = traceJobId !== null && jobStatus !== undefined && !isJobActive(traceJob.data);
  const tracing = traceJobId !== null && !jobDone;
  // When the trace job ends, the graphic (its count) and its events are read again, once.
  const refreshedFor = useRef<number | null>(null);
  useEffect(() => {
    if (jobDone && refreshedFor.current !== traceJobId) {
      refreshedFor.current = traceJobId;
      void refresh();
    }
  }, [jobDone, traceJobId, refresh]);

  function startTrace() {
    trace.mutate(undefined, { onSuccess: (jobId) => setTraceJobId(jobId) });
  }

  const traceButton = (label: string) => (
    <Button
      size="compact-xs"
      variant="default"
      onClick={startTrace}
      loading={trace.isPending || tracing}
      title="Local and free: plays the graphic once more and records what each element does on every frame."
    >
      {label}
    </Button>
  );

  let status: ReactNode;
  if (tracing) {
    status = (
      <Group gap={6}>
        <Loader size="xs" />
        <Text size="xs" c="dimmed">
          Tracing the graphic…
        </Text>
      </Group>
    );
  } else if (!traced && traceError !== null) {
    status = (
      <Group gap={6} wrap="nowrap" align="flex-start">
        <Text size="xs" c="red" style={{ wordBreak: "break-word" }}>
          The trace failed: {traceError}
        </Text>
        {traceButton("Trace again")}
      </Group>
    );
  } else if (!traced) {
    status = (
      <Group gap={6}>
        <Text size="xs" c="dimmed">
          Not traced yet.
        </Text>
        {traceButton("Trace")}
      </Group>
    );
  } else if (eventsError !== null) {
    status = (
      <Text size="xs" c="red" style={{ wordBreak: "break-word" }}>
        {eventsError}
      </Text>
    );
  } else if (!hasEvents) {
    status = (
      <Text size="xs" c="dimmed">
        Traced. The motion events are worked out when the app starts next.
      </Text>
    );
  } else {
    status = null;
  }

  return (
    <Stack gap={4}>
      <Group gap={6}>
        <Button
          size="compact-xs"
          variant="subtle"
          onClick={() => setOpen((now) => !now)}
          disabled={!hasEvents}
          title="What moves on the graphic, frame by frame, read from its motion trace."
          aria-expanded={open && hasEvents}
          leftSection={
            open ? <Icons.expanded size={ICON_SIZE.inline} /> : <Icons.collapsed size={ICON_SIZE.inline} />
          }
        >
          Motion events{hasEvents ? ` (${eventsCount})` : ""}
        </Button>
        {status}
      </Group>
      {trace.isError && (
        <Text size="xs" c="red">
          {describeError(trace.error)}
        </Text>
      )}

      <Collapse expanded={open && hasEvents}>
        {events.isLoading && <Loader size="xs" />}
        {events.isError && (
          <ErrorState
            size="sm"
            title="Could not load the motion events"
            error={events.error}
            onRetry={() => void events.refetch()}
            retrying={events.isRefetching}
          />
        )}
        {events.data !== undefined && (
          <Stack gap={4}>
            {!events.data.current && (
              <Text size="xs" c="orange">
                Found by older rules (version {events.data.events_version}); they are worked out
                again when the app starts next.
              </Text>
            )}
            <SoundPreviewStatus
              source={source}
              sounds={events.data.sounds}
              events={events.data.events.length}
            />
            {events.data.events.length === 0 ? (
              <Text size="xs" c="dimmed">
                Nothing on this graphic moves enough to be an event.
              </Text>
            ) : (
              <Table.ScrollContainer minWidth={680}>
                <Table withTableBorder highlightOnHover verticalSpacing={4} fz="xs">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>At</Table.Th>
                      <Table.Th>Kind</Table.Th>
                      <Table.Th>Frames</Table.Th>
                      <Table.Th>What</Table.Th>
                      <Table.Th>Size</Table.Th>
                      <Table.Th>Flags</Table.Th>
                      <Table.Th>Sound</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {events.data.events.map((event, index) => (
                      <Table.Tr
                        key={`${event.sync}-${event.kind}-${event.path}-${index}`}
                        onClick={() => onSeekFrame(event.sync)}
                        style={{ cursor: "pointer", opacity: event.loop ? 0.6 : 1 }}
                        title="Show this frame"
                        data-event-kind={event.kind}
                      >
                        <Table.Td style={{ whiteSpace: "nowrap" }}>
                          {secondsAt(event.sync, events.data.fps)} ({event.sync})
                        </Table.Td>
                        <Table.Td>
                          <Badge
                            size="xs"
                            variant="light"
                            color={FAMILY_COLORS[event.family]}
                            title={FAMILY_HINTS[event.family]}
                          >
                            {event.kind.replace("_", " ")}
                          </Badge>
                        </Table.Td>
                        <Table.Td style={{ whiteSpace: "nowrap" }}>
                          {event.start}–{event.end}
                        </Table.Td>
                        <Table.Td style={{ wordBreak: "break-word" }}>{event.label}</Table.Td>
                        <Table.Td style={{ whiteSpace: "nowrap" }}>{sizeOf(event)}</Table.Td>
                        <Table.Td>{flagsOf(event).join(", ")}</Table.Td>
                        <Table.Td>
                          <SoundCell decision={events.data.sounds.decisions[index]} />
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            )}
          </Stack>
        )}
      </Collapse>
    </Stack>
  );
}
