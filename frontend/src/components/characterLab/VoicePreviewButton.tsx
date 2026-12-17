import { useState } from "react";
import { Button, Group, Text, Tooltip } from "@mantine/core";

import { useVoices } from "../../api/voiceLab";
import { AudioPlayer } from "../../ui/media";

/**
 * Plays the saved recording of a character's voice, so a person can hear how the character
 * sounds. The recording comes from the saved voices list; nothing is made or paid for here.
 * The media kit's button player (UX-008): only one thing plays at a time.
 */
export function VoicePreviewButton({ voiceId }: { voiceId: number }) {
  const voices = useVoices();
  const voice = voices.data?.find((candidate) => candidate.id === voiceId) ?? null;
  const [failed, setFailed] = useState<string | null>(null);

  if (voice === null) {
    return (
      <Tooltip label="The voice recording is loading.">
        <Button size="compact-xs" variant="light" disabled>
          Play voice
        </Button>
      </Tooltip>
    );
  }

  return (
    <Group gap="xs">
      <Tooltip label={`Says: "${voice.transcript}"`} multiline maw={280}>
        <span>
          <AudioPlayer
            key={voice.url}
            src={voice.url}
            label={voice.name}
            duration={voice.duration_s}
            variant="button"
            buttonLabel="Play voice"
            onPlayingChange={(playing) => {
              if (playing) {
                setFailed(null);
              }
            }}
            onError={() => setFailed(voice.url)}
          />
        </span>
      </Tooltip>
      {failed === voice.url && (
        <Text size="xs" c="red">
          The recording could not be played.
        </Text>
      )}
    </Group>
  );
}
