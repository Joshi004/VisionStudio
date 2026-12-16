import { Fragment } from "react";
import {
  Alert,
  Divider,
  Paper,
  ScrollArea,
  Stack,
  Text,
} from "@mantine/core";

import { describeError } from "../../api/errors";
import type { FullScript } from "../../api/voiceRecordings";
import { FloatingWindow } from "../common/FloatingWindow";
import { ReadingText } from "./ReadingText";
import { DISCARD_RECORDING } from "./recordingPrompts";
import { VoiceRecorder } from "./VoiceRecorder";

type FullRecordingModalProps = {
  opened: boolean;
  onClose: () => void;
  projectId: number;
  script: FullScript;
  /** True while the recording is being sent. */
  sending: boolean;
  /** Why the last send failed, if it did. */
  error: unknown;
  onSend: (recording: Blob) => void;
};

/**
 * Records the whole video in one flow (REC-004): the script of every scene in order, with a
 * marker at the start of each scene and a pause sign at every scene change, and the recorder.
 * The recording is read word for word, because the words are matched to the script afterwards,
 * and the app finds where each scene begins from the pauses.
 */
export function FullRecordingModal({
  opened,
  onClose,
  projectId,
  script,
  sending,
  error,
  onSend,
}: FullRecordingModalProps) {
  return (
    <FloatingWindow
      opened={opened}
      onClose={onClose}
      title="Record the whole video"
      storageKey="recording-window-full"
      width={760}
      closable={!sending}
      confirmClose={DISCARD_RECORDING}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Read the whole script below word for word, in one go. Each new line is
          a short pause and each gap a longer one; bold words are the ones to
          lean on. Pause clearly at every pause sign, where the scene changes:
          the recording is cut there into one take for each scene. Leave a short
          pause at the start and the end. Drag the title bar to move this
          window.
        </Text>
        <VoiceRecorder busy={sending} onSend={onSend} />
        {error !== null && error !== undefined && (
          <Alert color="red" title="Could not use the recording">
            {describeError(error)}
          </Alert>
        )}
        <Paper withBorder p="md" radius="sm">
          <ScrollArea.Autosize mah="55vh">
            <Stack gap="xs">
              {script.scenes.map((scene, position) => (
                <Fragment key={scene.scene_id}>
                  {position > 0 && (
                    <Divider label="Pause" labelPosition="center" my="xs" />
                  )}
                  <Text size="xs" c="dimmed" fw={600} tt="uppercase">
                    Scene {scene.index ?? position + 1}
                  </Text>
                  <ReadingText
                    projectId={projectId}
                    sceneId={scene.scene_id}
                    text={scene.text}
                    enabled={opened}
                  />
                </Fragment>
              ))}
            </Stack>
          </ScrollArea.Autosize>
        </Paper>
      </Stack>
    </FloatingWindow>
  );
}
