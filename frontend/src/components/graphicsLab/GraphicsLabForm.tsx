import type { Dispatch, SetStateAction } from "react";
import { SegmentedControl, Select, Stack, Text, Textarea } from "@mantine/core";

import type { GraphicOrientation } from "../../api/graphicsLab";
import { useVoices } from "../../api/voiceLab";
import { RunForm, summaryLine } from "../lab/playground";
import {
  DEFAULT_FORM,
  LINE_MAX_CHARS,
  ORIENTATION_LABELS,
  formProblem,
  type GraphicsLabFormState,
} from "./graphicsLabView";

type GraphicsLabFormProps = {
  state: GraphicsLabFormState;
  onChange: Dispatch<SetStateAction<GraphicsLabFormState>>;
  /** Makes the run. With a voice it has been asked once already (a remote server job). */
  onMake: () => void;
  making: boolean;
};

/**
 * The form of the Graphics lab (§4.16): one line of an explainer script, the orientation and,
 * optionally, a saved voice. Making a run calls no model: the brief is written only when its
 * button on the run's page is pressed. Without a voice the run is made at once; with one, it
 * starts a speech job on the remote server and asks first.
 */
export function GraphicsLabForm({ state, onChange, onMake, making }: GraphicsLabFormProps) {
  const problem = formProblem(state);
  const length = state.line.trim().length;
  const voices = useVoices().data ?? [];
  const withVoice = state.voiceId !== null;

  return (
    <RunForm
      lab="graphics"
      values={state}
      defaults={DEFAULT_FORM}
      onValues={(values) => onChange(values)}
      summary={
        withVoice
          ? summaryLine(["1 run", "1 speech on the remote server", "a minute or two"])
          : summaryLine(["1 run", "free: no model is called until you write the brief"])
      }
      run={{
        label: "Generate",
        cost: withVoice ? { remoteJobs: 1, remoteUnit: "speech", remoteUnitPlural: "speeches" } : {},
        confirm: {
          title: "Generate this run with a voice?",
          body: "The saved voice reads the line on the remote server, then its words are timed. The brief is written only when you press its button.",
          confirmLabel: "Generate",
        },
        onConfirm: onMake,
        loading: making,
        disabledReason: problem,
      }}
    >
      <Stack gap={4}>
        <Textarea
          label="The line"
          description="One line of an explainer script. The graphic is made for what it says."
          placeholder="Acme's revenue has exploded. It made 12 billion dollars in 2023, 19 billion in 2024, and 31 billion in 2025."
          value={state.line}
          onChange={(event) => {
            const line = event.currentTarget.value;
            onChange((current) => ({ ...current, line }));
          }}
          autosize
          minRows={4}
          maxRows={12}
          // The server counts the trimmed line, so this only stops a runaway paste.
          maxLength={LINE_MAX_CHARS * 4}
          error={length > LINE_MAX_CHARS ? `The line must be at most ${LINE_MAX_CHARS} characters.` : undefined}
        />
        <Text size="xs" c={length > LINE_MAX_CHARS ? "red" : "dimmed"} ta="right">
          {length} of {LINE_MAX_CHARS} characters
        </Text>
      </Stack>

      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Orientation
        </Text>
        <SegmentedControl
          fullWidth
          value={state.orientation}
          onChange={(value) => {
            const orientation = value as GraphicOrientation;
            onChange((current) => ({ ...current, orientation }));
          }}
          data={(Object.keys(ORIENTATION_LABELS) as GraphicOrientation[]).map((value) => ({
            value,
            label: ORIENTATION_LABELS[value],
          }))}
        />
      </Stack>

      <Select
        label="Voice (optional)"
        description="A saved voice reads the line when the run is made, and each beat lands on the spoken words. Without one, the times are estimated."
        placeholder={voices.length === 0 ? "No saved voices yet" : "No voice"}
        data={voices.map((voice) => ({ value: String(voice.id), label: voice.name }))}
        value={state.voiceId}
        onChange={(voiceId) => onChange((current) => ({ ...current, voiceId }))}
        clearable
        searchable
        nothingFoundMessage="No such voice"
      />
    </RunForm>
  );
}
