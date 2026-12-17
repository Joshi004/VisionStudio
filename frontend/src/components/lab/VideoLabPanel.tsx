import type { Dispatch, SetStateAction } from "react";
import { Paper, Stack, Text } from "@mantine/core";

import {
  useCreateH3ReferenceRun,
  useCreateLabVideoRuns,
  type LabVideoRun,
} from "../../api/videoLab";
import { VideoLabForm } from "../videoLab/VideoLabForm";
import { VideoLabRunList } from "../videoLab/VideoLabRunList";
import {
  costText,
  referenceCostText,
  stateFromRuns,
  toReferenceRequest,
  toRequest,
  type VideoLabFormState,
} from "../videoLab/videoLabView";
import { confirmThen } from "../../ui/confirmAction";
import { notify } from "../../ui/notify";

type VideoLabPanelProps = {
  /** The form lives in the Lab page, so the library drawer can fill it from any tab. */
  form: VideoLabFormState;
  onFormChange: Dispatch<SetStateAction<VideoLabFormState>>;
};

/**
 * The Video lab tab: trying a prompt on LTX-2.3, LTX-2.5 and MiniMax H3 side by side, trying the
 * multi-shot prompts only LTX-2.5 can cut, and making a MiniMax H3 clip from reference pictures
 * (one or two characters, a scene) and optional voices. Each run is a paid remote server job of 5 to 10
 * minutes or more (MiniMax H3 shows the server's estimate)
 * that shares the job limit of the scene clips. Every run is kept with its exact settings, so
 * clips can be compared later. It belongs to no project and changes none.
 */
export function VideoLabPanel({ form, onFormChange }: VideoLabPanelProps) {
  const create = useCreateLabVideoRuns();
  const createReference = useCreateH3ReferenceRun();
  // The two modes start runs differently; the button follows the mode in the form.
  const started = form.kind === "h3_reference" ? createReference : create;

  function loadIntoForm(runs: LabVideoRun[]) {
    onFormChange(stateFromRuns(runs));
  }

  function run() {
    const reference = form.kind === "h3_reference";
    const count = reference ? 1 : form.models.length;
    const onSuccess = (made: { runs: unknown[] }) =>
      notify.started(made.runs.length === 1 ? "1 video run" : `${made.runs.length} video runs`, {
        detail: "They wait for a free place on the remote server and appear below.",
      });
    confirmThen(
      {
        title: reference
          ? "Run the MiniMax H3 reference clip?"
          : count === 1
            ? "Start this video run?"
            : `Start ${count} video runs?`,
        body: reference ? referenceCostText() : costText(form.models),
        cost: { remoteJobs: count, remoteUnit: "clip" },
        confirmLabel: "Run",
      },
      () => {
        if (reference) {
          createReference.mutate(toReferenceRequest(form), { onSuccess });
        } else {
          create.mutate(toRequest(form), { onSuccess });
        }
      },
    );
  }

  return (
    <Stack gap="lg" maw={1100}>
      <Text size="sm" c="dimmed">
        Try a prompt on LTX-2.3, LTX-2.5 and MiniMax H3 and compare the clips side by side. LTX-2.5
        can cut between two to four shots inside one clip when the prompt names each cut in a
        sentence, LTX-2.3 always makes one continuous shot, and MiniMax H3 makes its own sound with
        the picture and reads a structured prompt. Each run is a paid remote server job of 5 to 10 minutes
        (MiniMax H3: more), and it belongs to no project. To make a character speak a
        line in its own voice, use the Characters tab.
      </Text>

      <Paper withBorder p="md">
        <VideoLabForm
          state={form}
          onChange={onFormChange}
          onRun={run}
          running={started.isPending}
        />
      </Paper>

      <Paper withBorder p="md">
        <VideoLabRunList onLoad={loadIntoForm} />
      </Paper>
    </Stack>
  );
}
