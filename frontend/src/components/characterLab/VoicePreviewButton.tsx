import { useRef, useState } from "react";
import { Button, Group, Text } from "@mantine/core";

import { useVoices } from "../../api/voiceLab";

/**
 * Plays the saved recording of a character's voice, so a person can hear how the character
 * sounds. The recording comes from the saved voices list; nothing is made or paid for here.
 */
export function VoicePreviewButton({ voiceId }: { voiceId: number }) {
  const voices = useVoices();
  const voice = voices.data?.find((candidate) => candidate.id === voiceId) ?? null;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  function toggle() {
    const audio = audioRef.current;
    if (audio === null) {
      return;
    }
    if (playing) {
      audio.pause();
      audio.currentTime = 0;
      return;
    }
    setFailed(false);
    audio.play().catch((error: unknown) => {
      // Pressing Stop while the recording is still loading is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setPlaying(false);
      setFailed(true);
    });
  }

  return (
    <Group gap="xs">
      {voice !== null && (
        <audio
          key={voice.url}
          ref={audioRef}
          src={voice.url}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}
      <Button
        size="compact-xs"
        variant="light"
        color="grape"
        disabled={voice === null}
        onClick={toggle}
        title={voice !== null ? `Says: "${voice.transcript}"` : "The voice recording is loading."}
      >
        {playing ? "Stop" : "Play voice"}
      </Button>
      {failed && (
        <Text size="xs" c="red">
          The recording could not be played.
        </Text>
      )}
    </Group>
  );
}
