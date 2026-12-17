import { useState, type Dispatch, type SetStateAction } from "react";
import { Paper, SegmentedControl, Stack, Text } from "@mantine/core";

import {
  useCreateMusicLabRuns,
  useCreateMusicPromptDraft,
  useMusicCatalog,
  type LabMusicRun,
  type MusicModel,
} from "../../api/musicLab";
import { MusicEditPanel } from "../musicLab/MusicEditPanel";
import { MusicLabForm } from "../musicLab/MusicLabForm";
import { MusicLabRunList } from "../musicLab/MusicLabRunList";
import { MusicTrialsPanel } from "../musicLab/MusicTrialsPanel";
import type { MusicEditFormState } from "../musicLab/musicEditView";
import { briefRequest, selectedModels, toRequest, type MusicLabFormState } from "../musicLab/musicLabView";
import { SkeletonRows } from "../../ui/Skeletons";
import { confirmThen } from "../../ui/confirmAction";
import { ErrorState } from "../../ui/ErrorState";
import { notify } from "../../ui/notify";

type MusicLabPanelProps = {
  /** The form lives in the Lab page, so changing tabs never loses what was typed. */
  form: MusicLabFormState;
  onFormChange: Dispatch<SetStateAction<MusicLabFormState>>;
  /** The edit form lives in the Lab page for the same reason. */
  editForm: MusicEditFormState;
  onEditFormChange: Dispatch<SetStateAction<MusicEditFormState>>;
};

/**
 * The Music lab tab: trying the music and sound models of the remote server (ACE-Step 1.5, YuE 2,
 * Stable Audio 3, Stable Audio Open and LTX audio) on the same brief, to hear which kind of
 * sound each does best. A language model can write each model's fields from the brief. Each run
 * is a paid remote server job. It belongs to no project and changes none.
 */
export function MusicLabPanel({ form, onFormChange, editForm, onEditFormChange }: MusicLabPanelProps) {
  const catalog = useMusicCatalog();
  const create = useCreateMusicLabRuns();
  const draft = useCreateMusicPromptDraft();
  const [starting, setStarting] = useState<MusicModel[]>([]);
  // "make": the forms and the runs. "trials": the round-2 review screen.
  const [view, setView] = useState<"make" | "trials">("make");

  /** Asks once, then has the language model write the fields of each of these models. */
  function askWriteFields(models: MusicModel[]) {
    confirmThen(
      {
        title:
          models.length === 1
            ? "Write this model's fields from the brief?"
            : `Write the fields of ${models.length} models from the brief?`,
        body: "The language model writes each model's fields the way that model reads them. You can edit them before you run.",
        cost: { paidCalls: models.length },
        confirmLabel: "Write the fields",
      },
      () => void writeFields(models),
    );
  }

  /** Has the language model write the fields of each of these models from the brief. */
  async function writeFields(models: MusicModel[]) {
    if (catalog.data === undefined) {
      return;
    }
    const brief = briefRequest(form.kind, form.brief);
    setStarting((current) => [...current, ...models]);
    // One job a model, started one after the other so each shows as soon as it exists.
    for (const model of models) {
      try {
        const job = await draft.mutateAsync({ model, kind: form.kind, brief });
        onFormChange((current) => ({
          ...current,
          promptJobIds: { ...current.promptJobIds, [model]: job.id },
        }));
      } catch {
        // The failure is an error toast (the mutation's own); the next model still starts.
      } finally {
        setStarting((current) => current.filter((entry) => entry !== model));
      }
    }
  }

  /** Fills the edit form with this run as the source, and brings the form into view. */
  function editRun(run: LabMusicRun) {
    const description = typeof run.brief.description === "string" ? run.brief.description : "";
    onEditFormChange((current) => ({
      ...current,
      sourceMode: "run",
      runNumber: String(run.id),
      kind: run.kind,
      description: current.description.trim() === "" ? description : current.description,
    }));
    document.getElementById("music-edit")?.scrollIntoView({ behavior: "smooth" });
  }

  if (catalog.isLoading) {
    return <SkeletonRows count={6} />;
  }
  if (catalog.data === undefined) {
    return (
      <ErrorState
        title="Could not load the music models"
        error={catalog.error}
        message={catalog.error ? undefined : "The server did not answer."}
        onRetry={() => void catalog.refetch()}
        retrying={catalog.isRefetching}
      />
    );
  }

  const count = selectedModels(form, catalog.data).length * (Number(form.variants) || 1);

  return (
    <Stack gap="lg" maw={1100}>
      <SegmentedControl
        w={360}
        value={view}
        onChange={(value) => setView(value as "make" | "trials")}
        data={[
          { value: "make", label: "Make and edit" },
          { value: "trials", label: "Round 2 trials" },
        ]}
      />

      {view === "trials" && <MusicTrialsPanel />}

      {view === "make" && (
        <>
          <Text size="sm" c="dimmed">
            Try the music and sound models of the remote server on one brief and listen to them side by
            side. Choose the kind of sound, describe it, and the models that make it. The language
            model can write each model's fields in the way that model reads them, and you can edit
            them before you run. Each run is a paid remote server job, and it belongs to no project.
          </Text>

          <Paper withBorder p="md">
            <MusicLabForm
              state={form}
              onChange={onFormChange}
              catalog={catalog.data}
              onRun={() =>
                confirmThen(
                  {
                    title: count === 1 ? "Start this music run?" : `Start ${count} music runs?`,
                    body: "Each run waits for a free place on the remote server and appears below. You can leave this page: it keeps going.",
                    cost: { remoteJobs: count, remoteUnit: "run" },
                    confirmLabel: "Start",
                  },
                  () =>
                    create.mutate(toRequest(form, catalog.data), {
                      onSuccess: () =>
                        notify.started(count === 1 ? "1 music run" : `${count} music runs`, {
                          detail: "They appear below as they finish.",
                        }),
                    }),
                )
              }
              running={create.isPending}
              onWrite={askWriteFields}
              starting={starting}
            />
          </Paper>

          <Paper withBorder p="md" id="music-edit">
            <MusicEditPanel state={editForm} onChange={onEditFormChange} catalog={catalog.data} />
          </Paper>

          <Paper withBorder p="md">
            <MusicLabRunList onLoad={onFormChange} onEdit={editRun} />
          </Paper>
        </>
      )}
    </Stack>
  );
}
