import type { Dispatch, SetStateAction } from "react";
import { Anchor, NumberInput, SegmentedControl, Select, Stack, Text, TextInput, Textarea } from "@mantine/core";

import type { Voice } from "../../api/voiceLab";
import { RunForm, summaryLine } from "../lab/playground";
import {
  CFG_SCALE_MAX,
  DEFAULT_FORM,
  formProblem,
  INSTRUCTION_MAX_CHARS,
  MODES,
  needsVoice,
  takesInstruction,
  TEXT_MAX_CHARS,
  type VoiceLabFormState,
  type VoiceMode,
} from "./voiceLabView";

type VoiceLabFormProps = {
  state: VoiceLabFormState;
  onChange: Dispatch<SetStateAction<VoiceLabFormState>>;
  /** Starts the run (asked once by the button). */
  onRun: () => void;
  running: boolean;
  voices: Voice[];
  /** Shows the Saved voices sub-tab, to add one. */
  onShowVoices: () => void;
};

/**
 * The Voice lab's form (§4.16): the mode, the saved voice (clone and direction), the text and
 * the instruction; the seed and the guidance under Advanced. A run is one request, so the text is
 * at most 1000 characters.
 */
export function VoiceLabForm({ state, onChange, onRun, running, voices, onShowVoices }: VoiceLabFormProps) {
  const problem = formProblem(state);
  const mode = MODES.find((entry) => entry.value === state.mode);
  const instructionLabel = state.mode === "design" ? "Voice description" : "Instruction";

  function update(changes: Partial<VoiceLabFormState>) {
    onChange((current) => ({ ...current, ...changes }));
  }

  const advanced = (
    <>
      <TextInput
        label="Seed"
        description="Empty: random. The same inputs and seed give the same speech."
        value={state.seed}
        onChange={(event) => update({ seed: event.currentTarget.value })}
      />
      <NumberInput
        label="Guidance"
        description={`Empty: 4 with an instruction, 1 without. Above 0, at most ${CFG_SCALE_MAX}.`}
        value={state.cfgScale}
        onChange={(value) => update({ cfgScale: String(value) })}
        min={0}
        max={CFG_SCALE_MAX}
        step={1}
        decimalScale={2}
        allowNegative={false}
        clampBehavior="none"
      />
    </>
  );

  return (
    <RunForm
      lab="voice"
      values={state}
      defaults={DEFAULT_FORM}
      onValues={(values) => onChange(values)}
      advanced={advanced}
      advancedChanged={[state.seed !== DEFAULT_FORM.seed, state.cfgScale !== DEFAULT_FORM.cfgScale].filter(Boolean).length}
      summary={summaryLine(["1 speech on the remote server", "1 to 3 min"])}
      footnote="Breeze TTS 2 is licensed for research and non-commercial use only. Only clone a voice you have the right and the consent to use."
      run={{
        label: "Generate",
        cost: { remoteJobs: 1, remoteUnit: "speech", remoteUnitPlural: "speeches" },
        confirm: {
          title: "Generate this speech?",
          body: "Breeze TTS makes the speech on the remote server, in one to three minutes. The run appears in the gallery; you can leave this page.",
          confirmLabel: "Generate",
        },
        onConfirm: onRun,
        loading: running,
        disabledReason: problem,
      }}
    >
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Mode
        </Text>
        <SegmentedControl
          fullWidth
          value={state.mode}
          onChange={(value) => update({ mode: value as VoiceMode })}
          data={MODES.map((entry) => ({ value: entry.value, label: entry.label }))}
        />
        <Text size="xs" c="dimmed">
          {mode?.help}
        </Text>
      </Stack>

      {needsVoice(state.mode) && (
        <Stack gap={4}>
          <Select
            label="Saved voice"
            placeholder={voices.length === 0 ? "No saved voices yet" : "Choose a voice"}
            data={voices.map((voice) => ({ value: String(voice.id), label: voice.name }))}
            value={state.voiceId}
            onChange={(voiceId) => update({ voiceId })}
            searchable
            nothingFoundMessage="No such voice"
          />
          {voices.length === 0 && (
            <Text size="xs" c="dimmed">
              Add one under{" "}
              <Anchor component="button" type="button" size="xs" onClick={onShowVoices}>
                Saved voices
              </Anchor>
              : a clean recording and what it says, word for word.
            </Text>
          )}
        </Stack>
      )}

      <Textarea
        label="Text to speak"
        description={`${state.text.trim().length} of ${TEXT_MAX_CHARS} characters. Inline sounds: (laugh), (sigh), (clears throat) in English; [笑], [叹气] in Chinese.`}
        value={state.text}
        onChange={(event) => update({ text: event.currentTarget.value })}
        autosize
        minRows={5}
        maxRows={14}
      />

      {takesInstruction(state.mode) && (
        <Textarea
          label={`${instructionLabel}${state.mode === "design" ? " (optional)" : ""}`}
          description={
            state.mode === "design"
              ? `For example: a warm, thoughtful young woman with a calm, reflective delivery. At most ${INSTRUCTION_MAX_CHARS} characters, in the language of the text.`
              : `For example: speak slowly with a restrained, serious tone. At most ${INSTRUCTION_MAX_CHARS} characters, in the language of the text.`
          }
          value={state.instruction}
          onChange={(event) => update({ instruction: event.currentTarget.value })}
          autosize
          minRows={2}
        />
      )}
    </RunForm>
  );
}
