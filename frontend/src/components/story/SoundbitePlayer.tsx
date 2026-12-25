import { Button, Group, Stack, Text } from "@mantine/core";
import { useRef, useState } from "react";

import {
  RangeTrimmer,
  VideoPlayer,
  type MediaSpan,
  type RangeTrimmerProps,
  type TrimRange,
  type VideoPlayerHandle,
} from "../../ui/media";

/** Seconds of the video before and after the cut that "Play with context" adds. */
export const CONTEXT_S = 5;

type Span = { start: number; end: number };

type SoundbitePlayerProps = {
  src: string;
  // The poster frame of the downloaded window (UX-008).
  poster?: string | null;
  // The length of the downloaded window, used until the video says its own.
  windowLength: number | null;
  // Where the quote's words are in the video (seconds), a first guide for the eye.
  quote: Span | null;
  // The cut (seconds in the video). Without it there are no "play" buttons.
  cut: Span | null;
  // The cut's in and out points to drag (UX-021), with the edges they stop at. Its playhead
  // follows the video, and a click on it seeks the video.
  trimmer?: {
    value: TrimRange;
    snap?: RangeTrimmerProps["snap"];
    onChange: (range: TrimRange) => void;
    disabled?: boolean;
  } | null;
};

/**
 * The downloaded window of a sound bite clip in the media kit's player, whose track marks where
 * the quote is (yellow) and where the cut is (green), and two buttons: the cut alone, and the cut
 * with a few seconds of its surroundings. The stored file is played as it is: no render.
 */
export function SoundbitePlayer({ src, poster = null, windowLength, quote, cut, trimmer = null }: SoundbitePlayerProps) {
  const player = useRef<VideoPlayerHandle | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  const limit = duration ?? windowLength ?? Number.POSITIVE_INFINITY;

  const spans: MediaSpan[] = [];
  if (quote !== null) {
    spans.push({ ...quote, color: "var(--mantine-color-yellow-filled)", label: "Where the app heard the quote" });
  }
  if (cut !== null) {
    spans.push({ ...cut, color: "var(--mantine-color-green-filled)", label: "The cut" });
  }

  return (
    <Stack gap={4}>
      <VideoPlayer
        src={src}
        poster={poster}
        duration={windowLength}
        maxHeight={320}
        spans={spans}
        label="The downloaded video"
        handleRef={player}
        onLoadedMetadata={(element) => setDuration(Number.isFinite(element.duration) ? element.duration : null)}
        onTimeUpdate={setPosition}
      />
      <Text size="xs" c="dimmed">
        Yellow: where the app heard the quote. Green: the cut.
      </Text>

      {trimmer !== null && Number.isFinite(limit) && (
        <RangeTrimmer
          duration={limit}
          value={trimmer.value}
          snap={trimmer.snap}
          onChange={trimmer.onChange}
          disabled={trimmer.disabled}
          waveformUrl={src}
          position={position}
          onSeek={(seconds) => {
            player.current?.seek(seconds);
            setPosition(seconds);
          }}
          label="The cut"
        />
      )}

      {cut !== null && (
        <Group gap="xs">
          <Button size="compact-xs" variant="light" onClick={() => player.current?.playRange(cut.start, cut.end)}>
            Play clip
          </Button>
          <Button
            size="compact-xs"
            variant="subtle"
            onClick={() => player.current?.playRange(Math.max(0, cut.start - CONTEXT_S), Math.min(limit, cut.end + CONTEXT_S))}
          >
            Play with context
          </Button>
        </Group>
      )}
    </Stack>
  );
}
