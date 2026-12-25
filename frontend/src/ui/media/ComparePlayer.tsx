import { Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { useState, type ReactNode } from "react";

import { CompareTransport } from "./CompareTransport";
import type { MediaRatio } from "./ratio";
import { SyncedVideo, SyncedVoice } from "./SyncedVideo";
import { useSyncedVideos } from "./useSyncedVideos";

/** One member of a comparison. */
export type CompareItem = {
  key: string;
  label: ReactNode;
  src: string | null;
  poster?: string | null;
  /** Under the video: **Use this**, a status. */
  action?: ReactNode;
  /** Shown in the empty frame while there is no video. */
  emptyText?: ReactNode;
};

export type ComparePlayerProps = {
  /** Two to four videos. The first one leads (its sound is heard). */
  items: readonly CompareItem[];
  ratio?: MediaRatio;
  fps?: number;
  /** The length in frames, when known ahead; otherwise read from the first video. */
  frames?: number;
  neutral?: boolean;
  /** Frames to jump between with the Beat buttons. */
  beats?: readonly number[];
  /** A voice to play with the videos when they have no sound (seconds of the voice at frame 0). */
  voice?: { url: string; offsetS: number } | null;
  /** The key of the member whose sound is heard instead of the leader's. */
  soundKey?: string | null;
  /** More controls at the right end of the transport. */
  controls?: ReactNode;
  sticky?: boolean;
};

/**
 * Two to four videos on **one transport** (§4.13): play, pause, frame step, beats and seek move
 * them all together, with a label and an action (**Use this**) under each. Built from the
 * graphics lab's synced player, which uses the same parts (`useSyncedVideos`, `CompareTransport`,
 * `SyncedVideo`) with its own cards.
 */
export function ComparePlayer({
  items,
  ratio = "16:9",
  fps = 25,
  frames: knownFrames,
  neutral,
  beats,
  voice = null,
  soundKey = null,
  controls,
  sticky = false,
}: ComparePlayerProps) {
  const [readFrames, setReadFrames] = useState<number | null>(null);
  const frames = Math.max(1, knownFrames ?? readFrames ?? 1);
  const keys = items.filter((item) => item.src !== null).map((item) => item.key);
  const sync = useSyncedVideos({ fps, frames, keys, audioOffsetS: voice?.offsetS ?? null, soundKey });
  const columns = Math.min(Math.max(items.length, 1), 4);

  return (
    <Stack gap="sm">
      <CompareTransport sync={sync} frames={frames} fps={fps} hasVideos={keys.length > 0} beats={beats} sticky={sticky}>
        {controls}
      </CompareTransport>
      {voice !== null && <SyncedVoice url={voice.url} register={sync.registerAudio} />}
      <SimpleGrid cols={{ base: 1, sm: Math.min(columns, 2), lg: columns }} spacing="sm">
        {items.map((item) => (
          <Stack key={item.key} gap={6}>
            <SyncedVideo
              url={item.src}
              poster={item.poster}
              ratio={ratio}
              neutral={neutral}
              emptyText={item.emptyText ?? "No video yet"}
              label={typeof item.label === "string" ? item.label : undefined}
              videoRef={sync.register(item.key)}
              onLoaded={(element) => {
                if (item.key === keys[0] && knownFrames === undefined && Number.isFinite(element.duration)) {
                  setReadFrames(Math.max(1, Math.round(element.duration * fps)));
                }
                sync.onLoaded(item.key);
              }}
            />
            <Group justify="space-between" gap="xs" wrap="nowrap">
              <Text size="sm" fw={500} truncate>
                {item.label}
              </Text>
              {item.action}
            </Group>
          </Stack>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
