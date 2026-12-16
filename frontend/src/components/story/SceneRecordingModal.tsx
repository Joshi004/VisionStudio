import { Alert, Paper, ScrollArea, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { FloatingWindow } from "../common/FloatingWindow";
import { ReadingText } from "./ReadingText";
import { DISCARD_RECORDING } from "./recordingPrompts";
import { VoiceRecorder } from "./VoiceRecorder";

type SceneRecordingModalProps = {
  opened: boolean;
  onClose: () => void;
  projectId: number;
  sceneId: string;
  sceneTitle: string;
  /** What the person reads, word for word: the scene's take text. */
  text: string;
  /** True while the recording is being sent. */
  sending: boolean;
  /** Why the last send failed, if it did. */
  error: unknown;
  onSend: (recording: Blob) => void;
};

/**
 * Records one scene (REC-003): the text to read, shown large and laid out for reading, and the
 * recorder. It floats over the page and can be dragged anywhere, so it does not have to cover
 * what the person needs to see. The recording is read word for word, because the words are
 * matched to the script afterwards.
 */
export function SceneRecordingModal({
  opened,
  onClose,
  projectId,
  sceneId,
  sceneTitle,
  text,
  sending,
  error,
  onSend,
}: SceneRecordingModalProps) {
  return (
    <FloatingWindow
      opened={opened}
      onClose={onClose}
      title={`Record ${sceneTitle}`}
      storageKey="recording-window-scene"
      closable={!sending}
      confirmClose={DISCARD_RECORDING}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Read the text below word for word. Each new line is a short pause and
          each gap a longer one; bold words are the ones to lean on. Leave a
          short pause at the start and the end. Drag the title bar to move this
          window.
        </Text>
        <Paper withBorder p="md" radius="sm">
          <ScrollArea.Autosize mah="50vh">
            <ReadingText
              projectId={projectId}
              sceneId={sceneId}
              text={text}
              enabled={opened}
            />
          </ScrollArea.Autosize>
        </Paper>
        <VoiceRecorder busy={sending} onSend={onSend} />
        {error !== null && error !== undefined && (
          <Alert color="red" title="Could not use the recording">
            {describeError(error)}
          </Alert>
        )}
      </Stack>
    </FloatingWindow>
  );
}
