import { useState } from "react";
import { Alert, Button, Group, Paper, SegmentedControl, Stack, Text } from "@mantine/core";

import { useCopyAvTest, useRenderAvTest, type AvSegment, type AvTest } from "../../api/avLab";
import type { JobSummary } from "../../api/jobs";
import { formatClockRange, formatSeconds } from "../../format";
import { TimeAgo } from "../../ui/TimeAgo";
import { SelectionCheckbox, selectableRowProps } from "../../ui/selection";
import type { SelectionOf } from "../../ui/selection";
import { JobActions } from "../jobs/JobActions";
import { elapsedText } from "../jobs/jobFormat";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { AvMarkedText } from "./AvMarkedText";
import {
  AV_MARKER_LABELS,
  AV_STEP_WORDS,
  otherMarker,
} from "./avLabView";
import { ORIENTATION_LABELS } from "./characterLabView";
import { AudioPlayer, ComparePlayer, VideoPlayer, ratioOf } from "../../ui/media";
import { StatusBadge, toStatus } from "../../ui/status";

function JobLine({ label, job, now }: { label: string; job: JobSummary | null; now: number }) {
  if (job === null) {
    return null;
  }
  return (
    <Group gap="xs" wrap="nowrap" justify="space-between" align="flex-start">
      <Group gap="xs" wrap="wrap">
        <Text size="sm" fw={500} w={140}>
          {label}
        </Text>
        <JobStatusBadge job={job} />
        <Text size="xs" c="dimmed">
          {elapsedText(job, now)}
        </Text>
      </Group>
      <JobActions job={job} />
    </Group>
  );
}

function Segment({ segment, orientation }: { segment: AvSegment; orientation: AvTest["orientation"] }) {
  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Group gap="xs" wrap="wrap">
          <StatusBadge status={toStatus(segment.status)} />
          <Text size="sm" fw={600}>
            Part {segment.position}
          </Text>
          <Text size="xs" c="dimmed">
            {formatClockRange(segment.start_s, segment.end_s, true)} of the speech · clip of{" "}
            {segment.clip_frames} frames ({formatSeconds(segment.clip_frames / 24)})
            {segment.step !== null ? ` · ${segment.step} running` : ""}
          </Text>
        </Group>
        <Text size="sm">{segment.text}</Text>
        {segment.error !== null && (
          <Alert color="red" p="xs" title="This clip stopped">
            <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {segment.error}
            </Text>
          </Alert>
        )}
        {segment.audio_url !== null && (
          <Stack gap={2}>
            <Text size="xs" c="dimmed">
              The part of the speech the clip hears
            </Text>
            <AudioPlayer src={segment.audio_url} label={`The speech of part ${segment.position}`} variant="compact" preload="metadata" />
          </Stack>
        )}
        {segment.clip_url !== null && (
          <Stack gap={2}>
            <VideoPlayer
              src={segment.clip_url}
              poster={segment.clip_poster_url}
              ratio={orientation === "portrait" ? "9:16" : "16:9"}
              maxHeight={320}
              duration={segment.clip_duration_s}
              label={`Clip of part ${segment.position}`}
            />
            <Text size="xs" c="dimmed">
              Clip
              {segment.clip_duration_s !== null ? `, ${formatSeconds(segment.clip_duration_s)}` : ""}
              {segment.clip_has_sound === false ? " · no sound track" : ""}
            </Text>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

function Outputs({ test }: { test: AvTest }) {
  // The two videos have the same picture: they play together on one transport, and one of the
  // two sounds is heard at a time.
  const [heard, setHeard] = useState<"mixed" | "speech">("mixed");
  if (test.mixed_url === null || test.tts_only_url === null) {
    return null;
  }
  const fps = test.render?.fps ?? 24;
  return (
    <Stack gap="xs">
      <Text size="xs" c="dimmed">
        Mixed: the speech in the gaps, and each clip&apos;s own sound inside its part. Speech only: the
        clips are muted and the speech plays from the start to the end.
      </Text>
      <ComparePlayer
        items={[
          { key: "mixed", label: "Mixed", src: test.mixed_url, poster: test.mixed_poster_url },
          { key: "speech", label: "Speech only", src: test.tts_only_url, poster: test.tts_only_poster_url },
        ]}
        ratio={
          test.render !== null
            ? ratioOf(test.render.width, test.render.height)
            : test.orientation === "portrait"
              ? "9:16"
              : "16:9"
        }
        fps={fps}
        frames={test.render?.frames}
        soundKey={heard}
        controls={
          <SegmentedControl
            size="xs"
            value={heard}
            onChange={(value) => setHeard(value as "mixed" | "speech")}
            data={[
              { value: "mixed", label: "Hear mixed" },
              { value: "speech", label: "Hear speech only" },
            ]}
          />
        }
      />
      {test.render !== null && (
        <Text size="xs" c="dimmed">
          {test.render.frames} frames at {test.render.fps} fps ({formatSeconds(test.render.duration_s)}),{" "}
          {test.render.width} x {test.render.height}. Both videos have the same picture.
          {test.render.clips_without_sound.length > 0
            ? ` The clip of part ${test.render.clips_without_sound.join(", ")} has no sound track, so the mixed video is silent there.`
            : ""}
        </Text>
      )}
    </Stack>
  );
}

/**
 * One Audio video test: its text with the marked parts, the speech, the clip of each part, and
 * the two videos once rendered (the mixed one beside the speech-only one). "Copy with the other
 * mode" makes the same test again on the same speech with the other way of using it.
 */
export function AvTestCard({
  test,
  now,
  selection,
  focused,
}: {
  test: AvTest;
  now: number;
  selection: SelectionOf<number>;
  /** The list's keyboard is on this test (J/K). */
  focused?: boolean;
}) {
  const render = useRenderAvTest();
  const copy = useCopyAvTest();
  const other = otherMarker(test.audio_marker);
  const canCopy = test.timing !== null && test.segments.length > 0;
  const rendered = test.mixed_url !== null && test.tts_only_url !== null;

  return (
    <Paper withBorder p="md" {...selectableRowProps(selection, test.id, { variant: "card", focused })}>
      <SelectionCheckbox selection={selection} itemKey={test.id} label={`test ${test.id}`} overlay="corner" />
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Stack gap={2}>
            <Group gap="xs">
                <StatusBadge status={toStatus(test.status, "avTest")} detail={AV_STEP_WORDS[test.status]} />
              <Text size="sm" fw={600}>
                Test {test.id} · {AV_MARKER_LABELS[test.audio_marker]} ·{" "}
                {ORIENTATION_LABELS[test.orientation]}
              </Text>
            </Group>
            <Text size="xs" c="dimmed">
              <TimeAgo time={test.created_at} size="xs" c="inherit" />
              {test.copied_from_id !== null ? ` · copied from test ${test.copied_from_id}` : ""}
            </Text>
          </Stack>
          <Group gap="xs" wrap="nowrap">
            {canCopy && (
              <Button
                size="compact-sm"
                variant="default"
                loading={copy.isPending}
                title="Makes a new test on the same speech, word times, parts and first frame, with the other way of using the speech. Each clip is a paid video run."
                onClick={() => copy.mutate({ testId: test.id, audioMarker: other })}
              >
                Copy with {AV_MARKER_LABELS[other].toLowerCase()}
              </Button>
            )}
            <DeleteLabSampleButton kind="av_test" sampleId={test.id} />
          </Group>
        </Group>

        <AvMarkedText text={test.text} parts={test.parts} />
        <Text size="xs" c="dimmed">
          Spoken: {test.instruction}
        </Text>

        <Stack gap={4}>
          <JobLine label="Speech" job={test.speech_job} now={now} />
          <JobLine label="Word times" job={test.timing_job} now={now} />
          <JobLine label="Videos" job={test.render_job} now={now} />
        </Stack>

        {test.status === "failed" && test.error !== null && (
          <Alert color="red" p="xs" title="This test stopped">
            <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {test.error}
            </Text>
          </Alert>
        )}
        {test.timing_warning !== null && (
          <Alert color="orange" p="xs">
            {test.timing_warning}
          </Alert>
        )}

        {test.speech_url !== null && (
          <Stack gap={2}>
            <Text size="xs" c="dimmed">
              The whole speech
              {test.speech_duration_s !== null ? `, ${formatSeconds(test.speech_duration_s)}` : ""}
              {test.timing !== null
                ? ` · words ${test.timing.source === "parakeet" ? "heard" : "estimated"} (${test.timing.match_percent}% matched)`
                : ""}
            </Text>
            <AudioPlayer src={test.speech_url} label="The whole speech" duration={test.speech_duration_s} preload="metadata" />
          </Stack>
        )}

        {test.segments.length > 0 && (
          <Stack gap="xs">
            {test.segments.map((segment) => (
              <Segment key={segment.position} segment={segment} orientation={test.orientation} />
            ))}
          </Stack>
        )}

        {(test.can_render || test.status === "rendering") && (
          <Group gap="sm" align="center">
            <Button
              size="compact-sm"
              loading={render.isPending || test.status === "rendering"}
              disabled={!test.can_render}
              onClick={() => render.mutate(test.id)}
            >
              {rendered ? "Regenerate the videos" : "Generate the two videos"}
            </Button>
            <Text size="xs" c="dimmed">
              Nothing is paid for: the videos are made on this machine.
            </Text>
          </Group>
        )}

        <Outputs test={test} />
      </Stack>
    </Paper>
  );
}
