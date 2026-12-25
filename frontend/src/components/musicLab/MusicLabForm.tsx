import type { Dispatch, SetStateAction } from "react";
import { Button, Checkbox, Group, Select, Stack, Text, TextInput, Textarea } from "@mantine/core";

import type { MusicCatalog, MusicModel } from "../../api/musicLab";
import { RunForm, summaryLine } from "../lab/playground";
import { LicenseBadge } from "./MusicLicense";
import { MusicModelFields } from "./MusicModelFields";
import {
  boxesFor,
  DEFAULT_FORM,
  EMPTY_BRIEF,
  formProblem,
  KIND_HELP,
  MAX_VARIANTS,
  runCount,
  selectedModels,
  takesUnderNarration,
  valuesFromFields,
  valuesOf,
  type MusicBriefState,
  type MusicLabFormState,
} from "./musicLabView";

type MusicLabFormProps = {
  state: MusicLabFormState;
  onChange: Dispatch<SetStateAction<MusicLabFormState>>;
  catalog: MusicCatalog;
  /** Starts the runs (asked once by the button). */
  onStart: () => void;
  running: boolean;
  /** Asks once, then starts the jobs that write the fields of these models from the brief. */
  onWrite: (models: MusicModel[]) => void;
  /** The models whose prompt-writing job is being sent. */
  starting: MusicModel[];
};

/** How many of the brief's optional boxes and the seed differ from the defaults. */
function advancedChanged(state: MusicLabFormState): number {
  const boxes = boxesFor(state.kind).filter((box) => state.brief[box.key] !== EMPTY_BRIEF[box.key]).length;
  return (
    boxes +
    (state.brief.durationS !== "" ? 1 : 0) +
    (state.brief.underNarration ? 1 : 0) +
    (state.seed !== DEFAULT_FORM.seed ? 1 : 0)
  );
}

/**
 * The Music lab's Generate form (§4.16): the kind of sound, the description, the models to
 * compare (with their licence warnings) and what each model is sent, written by hand or by the
 * language model; the rest of the brief (each box named after the pipeline stage that will fill
 * it) and the seed are under Advanced.
 */
export function MusicLabForm({ state, onChange, catalog, onStart, running, onWrite, starting }: MusicLabFormProps) {
  const problem = formProblem(state, catalog);
  const kind = catalog.kinds.find((entry) => entry.id === state.kind);
  const kindModels = catalog.models.filter((info) => kind?.models.includes(info.id));
  const chosen = selectedModels(state, catalog);
  const briefReady = state.brief.description.trim() !== "";
  const count = runCount(state, catalog);

  function update(changes: Partial<MusicLabFormState>) {
    onChange((current) => ({ ...current, ...changes }));
  }

  function updateBrief(changes: Partial<MusicBriefState>) {
    onChange((current) => ({ ...current, brief: { ...current.brief, ...changes } }));
  }

  function chooseKind(id: string | null) {
    const next = catalog.kinds.find((entry) => entry.id === id);
    if (next !== undefined) {
      // Every model of the kind is chosen at first: the point of the lab is to compare them.
      update({ kind: next.id, selected: null });
    }
  }

  function toggleModel(id: MusicModel, checked: boolean) {
    const current = chosen.map((info) => info.id);
    update({ selected: checked ? [...current, id] : current.filter((entry) => entry !== id) });
  }

  const advanced = (
    <>
      <Text size="xs" c="dimmed">
        The rest of the brief: what the pipeline will know when it asks for this sound. The note
        under each box names the stage that will fill it.
      </Text>
      {boxesFor(state.kind).map((box) => {
        const common = {
          label: box.label,
          description: `Filled by the ${box.source}.`,
          value: state.brief[box.key] as string,
        };
        return box.multiline ? (
          <Textarea
            key={box.key}
            {...common}
            onChange={(event) => updateBrief({ [box.key]: event.currentTarget.value })}
            autosize
            minRows={2}
          />
        ) : (
          <TextInput
            key={box.key}
            {...common}
            onChange={(event) => updateBrief({ [box.key]: event.currentTarget.value })}
          />
        );
      })}
      <TextInput
        label="Length in seconds"
        description="Filled by the shot plan. Empty: the model's default."
        value={state.brief.durationS}
        onChange={(event) => updateBrief({ durationS: event.currentTarget.value })}
      />
      {takesUnderNarration(state.kind) && (
        <Checkbox
          label="It plays under a narrator or dialogue"
          description="The writer then asks for a quiet, sparse sound that leaves room for the voice."
          checked={state.brief.underNarration}
          onChange={(event) => updateBrief({ underNarration: event.currentTarget.checked })}
        />
      )}
      <TextInput
        label="Seed"
        description="Empty: random. Every model gets the same seeds."
        value={state.seed}
        onChange={(event) => update({ seed: event.currentTarget.value })}
      />
    </>
  );

  return (
    <RunForm
      lab="music"
      values={state}
      defaults={DEFAULT_FORM}
      onValues={(values) => onChange(values)}
      advanced={advanced}
      advancedChanged={advancedChanged(state)}
      summary={summaryLine([
        count === 1 ? "1 run on the remote server" : `${count} runs on the remote server`,
        "a few minutes each",
      ])}
      run={{
        label: "Generate",
        cost: { remoteJobs: count, remoteUnit: "run" },
        confirm: {
          title: count === 1 ? "Start this music run?" : `Start ${count} music runs?`,
          body: "Each run waits for a free place on the remote server and appears in the gallery. You can leave this page: it keeps going.",
          confirmLabel: "Start",
        },
        onConfirm: onStart,
        loading: running,
        disabledReason: problem,
      }}
    >
      <Select
        label="Kind of sound"
        description={KIND_HELP[state.kind]}
        data={catalog.kinds.map((entry) => ({ value: entry.id, label: entry.label }))}
        value={state.kind}
        onChange={chooseKind}
        allowDeselect={false}
      />

      <Textarea
        label="Description"
        description="What you want, in your own words. The rest of the brief is under Advanced."
        placeholder="Quiet, sad piano under the scene where the old man reads the letter."
        value={state.brief.description}
        onChange={(event) => updateBrief({ description: event.currentTarget.value })}
        autosize
        minRows={3}
      />

      <Stack gap="xs">
        <Text size="sm" fw={500}>
          Models to compare
        </Text>
        {kindModels.map((info) => (
          <Group key={info.id} gap="xs" wrap="nowrap" justify="space-between">
            <Checkbox
              label={info.label}
              checked={chosen.some((entry) => entry.id === info.id)}
              onChange={(event) => toggleModel(info.id, event.currentTarget.checked)}
            />
            <LicenseBadge model={info} />
          </Group>
        ))}
      </Stack>

      <TextInput
        label="Variants"
        description={`How many seeds to try on each model, from 1 to ${MAX_VARIANTS}.`}
        value={state.variants}
        onChange={(event) => update({ variants: event.currentTarget.value })}
      />

      {chosen.length > 0 && (
        <Stack gap="sm">
          <Group justify="space-between" gap="xs">
            <Text size="sm" fw={500}>
              What each model is sent
            </Text>
            <Button
              size="compact-xs"
              variant="light"
              disabled={!briefReady || starting.length > 0}
              onClick={() => onWrite(chosen.map((info) => info.id))}
            >
              Write for all
            </Button>
          </Group>
          <Text size="xs" c="dimmed">
            Each model reads its own fields differently. Write them here, or have the language
            model write them from the description (a paid call), then edit them.
          </Text>
          {chosen.map((info) => (
            <MusicModelFields
              key={info.id}
              info={info}
              values={valuesOf(state, info)}
              onChange={(values) =>
                onChange((current) => ({ ...current, values: { ...current.values, [info.id]: values } }))
              }
              promptJobId={state.promptJobIds[info.id] ?? null}
              usedPromptJobId={state.usedPromptJobIds[info.id] ?? null}
              onWrite={() => onWrite([info.id])}
              canWrite={briefReady}
              starting={starting.includes(info.id)}
              onUse={(jobId, fields) =>
                onChange((current) => ({
                  ...current,
                  values: { ...current.values, [info.id]: valuesFromFields(info, fields) },
                  usedPromptJobIds: { ...current.usedPromptJobIds, [info.id]: jobId },
                }))
              }
            />
          ))}
        </Stack>
      )}
    </RunForm>
  );
}
