import { Button, Group, Paper, Slider, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { formatClockTenths } from "../../format";
import { ICON_SIZE, Icons } from "../icons";
import type { SyncedVideos } from "./useSyncedVideos";

export type CompareTransportProps = {
  sync: SyncedVideos;
  /** The length, in frames. */
  frames: number;
  fps: number;
  /** False while no member has a video. */
  hasVideos: boolean;
  /** Frames to jump between with the Beat buttons (the graphic's beats), shown on the slider. */
  beats?: readonly number[];
  /** More controls at the right end (the overlay switches). */
  children?: ReactNode;
  /** Stays at the top of the screen while the members below are read. Default true. */
  sticky?: boolean;
};

/**
 * The one transport of a compare group (§4.13 `ComparePlayer`, moved out of the graphics lab in
 * UX-008): play, pause, step a frame, jump to a beat and seek, for every member at once.
 */
export function CompareTransport({ sync, frames, fps, hasVideos, beats = [], children, sticky = true }: CompareTransportProps) {
  const previousBeat = [...beats].reverse().find((beat) => beat < sync.frame);
  const nextBeat = beats.find((beat) => beat > sync.frame);

  return (
    <Paper
      withBorder
      p="xs"
      style={sticky ? { position: "sticky", top: "var(--app-sticky-top, var(--app-shell-header-offset, 0px))", zIndex: 10 } : undefined}
    >
      <Stack gap="xs">
        <Group gap="xs" wrap="wrap">
          <Button
            size="compact-sm"
            onClick={sync.playing ? sync.pause : sync.play}
            disabled={!hasVideos}
            leftSection={sync.playing ? <Icons.pause size={ICON_SIZE.inline} /> : <Icons.play size={ICON_SIZE.inline} />}
          >
            {sync.playing ? "Pause" : "Play"}
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            onClick={() => sync.step(-1)}
            disabled={!hasVideos}
            aria-label="Back one frame"
            leftSection={<Icons.previous size={ICON_SIZE.inline} />}
          >
            Frame
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            onClick={() => sync.step(1)}
            disabled={!hasVideos}
            aria-label="Forward one frame"
            rightSection={<Icons.next size={ICON_SIZE.inline} />}
          >
            Frame
          </Button>
          {beats.length > 0 && (
            <>
              <Button
                size="compact-sm"
                variant="default"
                onClick={() => previousBeat !== undefined && sync.seekFrame(previousBeat)}
                disabled={!hasVideos || previousBeat === undefined}
                leftSection={<Icons.previous size={ICON_SIZE.inline} />}
              >
                Beat
              </Button>
              <Button
                size="compact-sm"
                variant="default"
                onClick={() => nextBeat !== undefined && sync.seekFrame(nextBeat)}
                disabled={!hasVideos || nextBeat === undefined}
                rightSection={<Icons.next size={ICON_SIZE.inline} />}
              >
                Beat
              </Button>
            </>
          )}
          <Text size="sm" data-testid="playback-position" className="tabular-nums">
            Frame {sync.frame + 1} of {frames}, {formatClockTenths(sync.frame / fps)}
          </Text>
          {children !== undefined && (
            <Group gap="md" ml="auto">
              {children}
            </Group>
          )}
        </Group>
        <Slider
          min={0}
          max={Math.max(frames - 1, 1)}
          step={1}
          value={sync.frame}
          onChange={sync.seekFrame}
          disabled={!hasVideos}
          label={(value) => formatClockTenths(value / fps)}
          marks={beats.map((value) => ({ value }))}
          size="sm"
          mb={6}
          aria-label="Position"
        />
      </Stack>
    </Paper>
  );
}
