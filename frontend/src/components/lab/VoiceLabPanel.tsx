import type { Dispatch, SetStateAction } from "react";
import { Paper, Stack, Text } from "@mantine/core";

import { useCreateVoiceLabRun, useVoices, type VoiceLabRun } from "../../api/voiceLab";
import { LicenseNotice } from "../voiceLab/LicenseNotice";
import { VoiceLabForm } from "../voiceLab/VoiceLabForm";
import { VoiceLabRunList } from "../voiceLab/VoiceLabRunList";
import { VoiceLibrary } from "../voiceLab/VoiceLibrary";
import { stateFromRun, toRequest, type VoiceLabFormState } from "../voiceLab/voiceLabView";
import { confirmThen } from "../../ui/confirmAction";
import { notify } from "../../ui/notify";

type VoiceLabPanelProps = {
  /** The form lives in the Lab page, so the library drawer can fill it from any tab. */
  form: VoiceLabFormState;
  onFormChange: Dispatch<SetStateAction<VoiceLabFormState>>;
};

/**
 * The Voice lab tab: trying Breeze TTS: a voice made from a description, a saved voice reading
 * a text, or a saved voice steered by an instruction. Each run is a paid remote server job of one to three
 * minutes. A speech can be saved as a voice, and a saved voice can speak a project's script. It
 * belongs to no project and changes none.
 */
export function VoiceLabPanel({ form, onFormChange }: VoiceLabPanelProps) {
  const create = useCreateVoiceLabRun();
  const voices = useVoices();

  function loadIntoForm(run: VoiceLabRun) {
    onFormChange(stateFromRun(run));
  }

  return (
    <Stack gap="lg" maw={1100}>
      <Stack gap={4}>
        <Text size="sm" c="dimmed">
          Try Breeze TTS 2, the speech model on the remote server, in English or Chinese. Describe a
          voice and the model invents it, or choose a saved voice (a clean recording and its exact
          words) and the model reads your text in it. Each run is a paid remote server job of one to three
          minutes, and it belongs to no project.
        </Text>
        <LicenseNotice />
      </Stack>

      <Paper withBorder p="md">
        <VoiceLabForm
          state={form}
          onChange={onFormChange}
          onRun={() =>
            confirmThen(
              {
                title: "Start this voice run?",
                body: "Breeze TTS makes the speech on the remote server, in one to three minutes. The run appears below; you can leave this page.",
                cost: { remoteJobs: 1, remoteUnit: "speech", remoteUnitPlural: "speeches" },
                confirmLabel: "Run",
              },
              () =>
                create.mutate(toRequest(form), {
                  onSuccess: () =>
                    notify.started("the voice run", {
                      detail: "It waits for a free place on the remote server and appears below.",
                    }),
                }),
            )
          }
          running={create.isPending}
          voices={voices.data ?? []}
        />
      </Paper>

      <Paper withBorder p="md">
        <VoiceLibrary />
      </Paper>

      <Paper withBorder p="md">
        <VoiceLabRunList onLoad={loadIntoForm} />
      </Paper>
    </Stack>
  );
}
