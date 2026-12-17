import { Group, Paper, Stack, Text } from "@mantine/core";

import type { GraphicVoice } from "../../api/graphicsLab";
import { TIMING_SOURCE_LABELS, voiceStageText } from "./graphicsLabView";
import { StatusBadge, toStatus } from "../../ui/status";
import { AudioPlayer } from "../../ui/media";

type GraphicsVoicePanelProps = {
  voice: GraphicVoice;
};

/**
 * The voice of a run (GFX-004): which saved voice reads the line, whether its speech is made and
 * its words are timed, how well Parakeet's words matched the line, and the speech alone to play.
 * The brief waits until the timing is stored.
 */
export function GraphicsVoicePanel({ voice }: GraphicsVoicePanelProps) {
  return (
    <Paper withBorder p="md">
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Text size="xs" fw={600} c="dimmed">
              Voice
            </Text>
            <Text size="sm">{voice.voice_name ?? "A saved voice that was deleted"}</Text>
          </Stack>
          <Group gap="xs">
            <StatusBadge status={toStatus(voice.state)} />
            <Text size="xs" c="dimmed">
              {voiceStageText(voice.state)}
            </Text>
          </Group>
        </Group>

        {voice.state === "ready" && voice.timing_source !== null && (
          <Text size="xs" c="dimmed">
            Times are {TIMING_SOURCE_LABELS[voice.timing_source] ?? voice.timing_source}
            {voice.match_percent !== null && voice.threshold !== null
              ? `: ${voice.match_percent}% of the line was heard, and ${voice.threshold}% is needed.`
              : "."}
          </Text>
        )}
        {voice.note && (
          <Text size="xs" c="orange" style={{ wordBreak: "break-word" }}>
            {voice.note}
          </Text>
        )}
        {voice.error && (
          <Text size="sm" c="red" style={{ wordBreak: "break-word" }}>
            {voice.error}
          </Text>
        )}

        {/* The speech alone, to compare with the times of the beats. */}
        {voice.speech_url !== null && (
          <AudioPlayer src={voice.speech_url} label="The speech" />
        )}
      </Stack>
    </Paper>
  );
}
