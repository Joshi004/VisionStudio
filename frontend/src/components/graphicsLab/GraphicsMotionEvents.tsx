import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Badge, Button, Collapse, Group, Loader, Stack, Table, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { useJob } from "../../api/jobs";
import {
  useMotionEvents,
  useRefreshTracedGraphic,
  useTraceGraphic,
  type MotionEvent,
  type MotionEventFamily,
  type MotionEventsSource,
} from "../../api/motionEvents";
import { isJobActive } from "../../api/polling";
import { secondsAt } from "./graphicsLabView";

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

/** The share of the frame an event covers, as a percent. */
function sizeOf(event: MotionEvent): string {
  const percent = event.sig * 100;
  return percent >= 1 ? `${percent.toFixed(0)} %` : `${percent.toFixed(2)} %`;
}

/**
 * The motion events of a generated graphic (SND-003): what moves on it, frame by frame, read from
 * its motion trace. Folded under "Motion events (N)". A graphic that is not traced yet has a
 * **Trace** button (local and free). Clicking a row shows its frame in the video. No sound is
 * chosen here: that is SND-006.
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
        >
          {open ? "▾" : "▸"} Motion events{hasEvents ? ` (${eventsCount})` : ""}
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
          <Alert color="red" p="xs">
            {describeError(events.error)}
          </Alert>
        )}
        {events.data !== undefined && (
          <Stack gap={4}>
            {!events.data.current && (
              <Text size="xs" c="orange.8">
                Found by older rules (version {events.data.events_version}); they are worked out
                again when the app starts next.
              </Text>
            )}
            {events.data.events.length === 0 ? (
              <Text size="xs" c="dimmed">
                Nothing on this graphic moves enough to be an event.
              </Text>
            ) : (
              <Table.ScrollContainer minWidth={520}>
                <Table withTableBorder highlightOnHover verticalSpacing={4} fz="xs">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>At</Table.Th>
                      <Table.Th>Kind</Table.Th>
                      <Table.Th>Frames</Table.Th>
                      <Table.Th>What</Table.Th>
                      <Table.Th>Size</Table.Th>
                      <Table.Th>Flags</Table.Th>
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
