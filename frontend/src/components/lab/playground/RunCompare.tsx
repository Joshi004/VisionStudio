import { useRef, useState, type ReactNode } from "react";
import { Group, Modal, SimpleGrid, Stack, Switch, Text } from "@mantine/core";

import {
  AudioPlayer,
  ComparePlayer,
  ImageThumb,
  ratioOf,
  type AudioPlayerHandle,
  type LightboxItem,
  type MediaRatio,
} from "../../../ui/media";

/** One run in a comparison. */
export type CompareRun = {
  key: number;
  /** "Run 12 · LTX-2.5". */
  label: string;
  /** The picture, the clip or the sound; null while it has none. */
  src: string | null;
  poster?: string | null;
  width?: number | null;
  height?: number | null;
  /** Under it: a verdict, a note. */
  footer?: ReactNode;
};

export type RunCompareProps = {
  kind: "image" | "video" | "audio";
  /** The runs, two to four; empty when closed. */
  runs: CompareRun[];
  onClose: () => void;
  /** For videos: frames per second, for the frame step. */
  fps?: number;
  /** The dialog's title: "Compare 3 runs" when left out. */
  title?: string;
};

function mediaRatio(run: CompareRun | undefined, fallback: MediaRatio): MediaRatio {
  return run ? ratioOf(run.width, run.height, fallback) : fallback;
}

/**
 * Sounds one after the other at the same place: starting one picks up where the last one was,
 * so a passage can be heard on each model in turn (Keep the place). One plays at a time.
 */
function AudioCompare({ runs }: { runs: CompareRun[] }) {
  const handles = useRef(new Map<number, AudioPlayerHandle | null>());
  const place = useRef(0);
  const [keepPlace, setKeepPlace] = useState(true);

  return (
    <Stack gap="sm">
      <Switch
        size="sm"
        checked={keepPlace}
        onChange={(event) => setKeepPlace(event.currentTarget.checked)}
        label="Keep the place: a sound you start picks up where the last one was"
      />
      {runs.map((run) => (
        <Stack key={run.key} gap={4}>
          <Text size="sm" fw={600}>
            {run.label}
          </Text>
          {run.src !== null ? (
            <AudioPlayer
              src={run.src}
              label={run.label}
              handleRef={(handle) => {
                handles.current.set(run.key, handle);
              }}
              onPlayingChange={(playing) => {
                const element = handles.current.get(run.key)?.element;
                if (!element) {
                  return;
                }
                if (playing && keepPlace) {
                  // The one that was playing may not have been paused yet: its time is the place.
                  for (const [key, other] of handles.current) {
                    if (key !== run.key && other?.element && !other.element.paused) {
                      place.current = other.element.currentTime;
                    }
                  }
                  if (Math.abs(element.currentTime - place.current) > 0.25) {
                    const end = Number.isFinite(element.duration) ? element.duration : place.current;
                    element.currentTime = Math.min(place.current, end);
                  }
                }
                if (!playing) {
                  place.current = element.currentTime;
                }
              }}
            />
          ) : (
            <Text size="sm" c="dimmed">
              No sound yet.
            </Text>
          )}
          {run.footer}
        </Stack>
      ))}
    </Stack>
  );
}

/**
 * Two to four runs side by side (§4.16): videos on one transport that plays, steps and seeks
 * them together; pictures in a row that open in one Lightbox; sounds heard in turn at the same
 * place. It is opened from the gallery's bulk bar and kept in the address (`?compare=12,15`).
 */
export function RunCompare({ kind, runs, onClose, fps = 25, title }: RunCompareProps) {
  const opened = runs.length > 0;
  const gallery: LightboxItem[] = runs.flatMap((run) =>
    run.src !== null
      ? [{ src: run.src, alt: run.label, title: run.label, width: run.width ?? undefined, height: run.height ?? undefined }]
      : [],
  );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size={kind === "audio" ? "lg" : "90%"}
      title={title ?? `Compare ${runs.length} runs`}
    >
      {kind === "video" && (
        <ComparePlayer
          items={runs.map((run) => ({
            key: String(run.key),
            label: run.label,
            src: run.src,
            poster: run.poster ?? null,
            action: run.footer,
          }))}
          ratio={mediaRatio(runs[0], "16:9")}
          fps={fps}
        />
      )}
      {kind === "image" && (
        <SimpleGrid cols={Math.min(Math.max(runs.length, 1), 4)} spacing="sm">
          {runs.map((run) => (
            <Stack key={run.key} gap={6}>
              {run.src !== null ? (
                <ImageThumb
                  src={run.src}
                  alt={run.label}
                  ratio={mediaRatio(runs[0], "1:1")}
                  maxHeight={560}
                  gallery={gallery}
                  galleryIndex={gallery.findIndex((item) => item.src === run.src)}
                />
              ) : (
                <Text size="sm" c="dimmed">
                  No picture.
                </Text>
              )}
              <Group gap="xs" justify="space-between">
                <Text size="sm" fw={600}>
                  {run.label}
                </Text>
              </Group>
              {run.footer}
            </Stack>
          ))}
        </SimpleGrid>
      )}
      {kind === "audio" && <AudioCompare runs={runs} />}
    </Modal>
  );
}
