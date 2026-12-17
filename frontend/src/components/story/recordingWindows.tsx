import { Divider, Stack, Text } from "@mantine/core";
import { Fragment } from "react";

import type { FullScript, PatchRegion } from "../../api/voiceRecordings";
import { RecordingWindow } from "../../ui/media";
import classes from "./speech.module.css";
import { ReadingText } from "./ReadingText";
import { RECORDING_ACCEPT } from "./recordingFiles";

type SendProps = {
  opened: boolean;
  onClose: () => void;
  /** True while the recording is being sent. */
  sending: boolean;
  /** Why the last send failed, if it did. */
  error: unknown;
  onSend: (recording: Blob) => void;
};

/**
 * Records the whole video in one flow (REC-004): the script of every scene in order, with a
 * marker at the start of each scene and a pause sign at every scene change. The recording is
 * read word for word, because the words are matched to the script afterwards, and the app finds
 * where each scene begins from the pauses.
 */
export function FullRecordingWindow({
  projectId,
  script,
  ...props
}: SendProps & { projectId: number; script: FullScript }) {
  return (
    <RecordingWindow
      {...props}
      title="Record the whole video"
      storageKey="recording-window-full"
      width={760}
      recorderAt="top"
      hint="Read word for word, in one go. Pause clearly at every pause sign: the recording is cut there into one take per scene."
    >
      <Stack gap="xs">
        {script.scenes.map((scene, position) => (
          <Fragment key={scene.scene_id}>
            {position > 0 && <Divider label="Pause" labelPosition="center" my="xs" />}
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Scene {scene.index ?? position + 1}
            </Text>
            <ReadingText projectId={projectId} sceneId={scene.scene_id} text={scene.text} enabled={props.opened} />
          </Fragment>
        ))}
      </Stack>
    </RecordingWindow>
  );
}

/**
 * Records one scene (REC-003): the text to read, shown large and laid out for reading. The
 * recording is read word for word, because the words are matched to the script afterwards.
 */
export function SceneRecordingWindow({
  projectId,
  sceneId,
  sceneTitle,
  text,
  ...props
}: SendProps & { projectId: number; sceneId: string; sceneTitle: string; text: string }) {
  return (
    <RecordingWindow
      {...props}
      title={`Record ${sceneTitle}`}
      storageKey="recording-window-scene"
      hint="Read word for word. A new line is a short pause, a gap a longer one; lean on the bold words."
    >
      <ReadingText projectId={projectId} sceneId={sceneId} text={text} enabled={props.opened} />
    </RecordingWindow>
  );
}

/**
 * Records one part of the whole recording again (REC-006): the words to read, highlighted in the
 * text around them, with a pause sign at every scene change inside them. The part replaces the
 * stretch it covers when the parts are spliced in. A file can be sent instead.
 */
export function PatchRecordingWindow({
  region,
  title,
  onUpload,
  ...props
}: SendProps & { region: PatchRegion; title: string; onUpload: (file: File) => void }) {
  return (
    <RecordingWindow
      {...props}
      title={`Record ${title} again`}
      storageKey="recording-window-part"
      width={720}
      onUpload={onUpload}
      accept={RECORDING_ACCEPT}
      hint="Read only the highlighted words, with the same microphone and in the same place as the rest. Pause at every pause sign, with a short silence before and after."
    >
      <Stack gap="xs">
        {region.before_context !== "" && (
          <Text size="md" c="dimmed">
            …{region.before_context}
          </Text>
        )}
        {region.parts.map((part, position) => (
          <Fragment key={position}>
            {position > 0 && <Divider label="Pause" labelPosition="center" my="xs" />}
            <Text size="lg" fw={600} className={classes.partToRead}>
              {part}
            </Text>
          </Fragment>
        ))}
        {region.after_context !== "" && (
          <Text size="md" c="dimmed">
            {region.after_context}…
          </Text>
        )}
      </Stack>
    </RecordingWindow>
  );
}
