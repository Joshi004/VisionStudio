import { useState, type Dispatch, type SetStateAction } from "react";
import { Button, FileInput, Group, Select, SegmentedControl, SimpleGrid, Stack, Text, TextInput, Textarea } from "@mantine/core";

import { describeError } from "../../api/errors";
import {
  SOURCE_UPLOAD_MAX_MB,
  useCreateMusicEdits,
  useJoinMusicSources,
  useMusicSources,
  useUploadMusicSource,
  type MusicCatalog,
  type MusicSource,
} from "../../api/musicLab";
import { formatSeconds } from "../../format";
import { Disclosure } from "../../ui/Disclosure";
import { AudioPlayer } from "../../ui/media";
import { notify } from "../../ui/notify";
import { RunForm, summaryLine } from "../lab/playground";
import { FieldInput } from "./MusicModelFields";
import { MusicRunPicker } from "./MusicRunPicker";
import {
  DEFAULT_EDIT_FORM,
  editModelOf,
  editProblem,
  runNumberOf,
  savedSourceLabel,
  sourceInfoOf,
  toEditRequest,
  type MusicEditFormState,
  type SourceInfo,
  type SourceMode,
} from "./musicEditView";
import { KIND_HELP, MAX_VARIANTS, emptyValues, type FieldValue } from "./musicLabView";
import { usePickedRun } from "./useMusicRun";

type MusicEditFormProps = {
  /** The form lives in the Lab page, so changing tabs never loses what was typed. */
  state: MusicEditFormState;
  onChange: Dispatch<SetStateAction<MusicEditFormState>>;
  catalog: MusicCatalog;
};

/** Stores a recording from the computer as a source to edit. */
function UploadSource({ onDone }: { onDone: (source: MusicSource) => void }) {
  const upload = useUploadMusicSource();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");

  return (
    <Stack gap="xs">
      <FileInput
        label="Recording"
        description={`WAV, MP3, M4A or FLAC, up to ${SOURCE_UPLOAD_MAX_MB} MB.`}
        accept="audio/*,.wav,.mp3,.m4a,.flac"
        value={file}
        onChange={setFile}
        clearable
      />
      <TextInput
        label="Name"
        description="Empty: the name of the file."
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        maxLength={80}
      />
      <Group>
        <Button
          size="compact-sm"
          variant="light"
          disabled={file === null}
          loading={upload.isPending}
          onClick={() => {
            if (file !== null) {
              upload.mutate({ file, name: name.trim() === "" ? file.name : name.trim() }, { onSuccess: onDone });
            }
          }}
        >
          Upload
        </Button>
      </Group>
      {upload.isError && (
        <Text size="xs" c="red">
          {describeError(upload.error)}
        </Text>
      )}
    </Stack>
  );
}

/** Joins two finished runs into one source, with a silence between them and after them. */
function JoinSource({ onDone }: { onDone: (source: MusicSource) => void }) {
  const join = useJoinMusicSources();
  const [first, setFirst] = useState<number | null>(null);
  const [second, setSecond] = useState<number | null>(null);
  const [gap, setGap] = useState("0");
  const [tail, setTail] = useState("0");

  const gapS = /^\d+(\.\d+)?$/.test(gap.trim()) ? Number(gap) : null;
  const tailS = /^\d+(\.\d+)?$/.test(tail.trim()) ? Number(tail) : null;
  const ready = first !== null && second !== null && gapS !== null && tailS !== null;

  return (
    <Stack gap="xs">
      <MusicRunPicker label="First run" value={first} onChange={setFirst} />
      <MusicRunPicker label="Second run" value={second} onChange={setSecond} />
      <SimpleGrid cols={2}>
        <TextInput label="Silence between (s)" value={gap} onChange={(event) => setGap(event.currentTarget.value)} />
        <TextInput
          label="Silence after (s)"
          description="Room for a model to continue the sound."
          value={tail}
          onChange={(event) => setTail(event.currentTarget.value)}
        />
      </SimpleGrid>
      <Group>
        <Button
          size="compact-sm"
          variant="light"
          disabled={!ready}
          loading={join.isPending}
          onClick={() => {
            if (ready) {
              join.mutate({ run_ids: [first, second], gap_s: gapS, tail_s: tailS, crossfade_s: 0 }, { onSuccess: onDone });
            }
          }}
        >
          Join
        </Button>
      </Group>
      {join.isError && (
        <Text size="xs" c="red">
          {describeError(join.error)}
        </Text>
      )}
    </Stack>
  );
}

/**
 * The Music lab's Edit form (§4.16): the source (a run chosen from a searchable list, or a saved
 * recording or join), what to do with it (repaint a window, make a cover, inpaint or extend, or
 * transform) with that operation's fields, the kind of sound and the description, and the
 * variants; the seed is under Advanced. Each edit is a paid remote-server job and appears in the
 * gallery with its source.
 */
export function MusicEditForm({ state, onChange, catalog }: MusicEditFormProps) {
  const sources = useMusicSources();
  const create = useCreateMusicEdits();
  const sourceRun = usePickedRun(state.sourceMode === "run" ? runNumberOf(state) : null);

  const operation = catalog.operations.find((entry) => entry.id === state.operation);
  const model = editModelOf(catalog, state);

  function update(changes: Partial<MusicEditFormState>) {
    onChange((current) => ({ ...current, ...changes }));
  }

  function chooseSource(chosen: MusicSource) {
    update({ sourceMode: "saved", sourceId: chosen.id });
  }

  // What is known of the source, so the form can warn about a source that is too long.
  let source: SourceInfo | null = null;
  if (state.sourceMode === "run") {
    if (sourceRun !== undefined) {
      source = { label: `Run ${sourceRun.id}`, url: sourceRun.url, durationS: sourceRun.duration_s, seamS: null };
    }
  } else {
    const saved = sources.data?.find((entry) => entry.id === state.sourceId);
    source = saved === undefined ? null : sourceInfoOf(saved);
  }

  const problem = editProblem(state, catalog, source);
  const variants = Math.max(1, Math.floor(Number(state.variants)) || 1);
  const values = model === null ? {} : { ...emptyValues(model), ...state.values };

  return (
    <RunForm
      lab="music-edit"
      values={state}
      defaults={DEFAULT_EDIT_FORM}
      onValues={(next) => onChange(next)}
      advanced={
        <TextInput
          label="Seed"
          description="Empty: random."
          value={state.seed}
          onChange={(event) => update({ seed: event.currentTarget.value })}
        />
      }
      advancedChanged={state.seed !== DEFAULT_EDIT_FORM.seed ? 1 : 0}
      summary={summaryLine([
        variants === 1 ? "1 edit on the remote server" : `${variants} edits on the remote server`,
        "the source is not changed",
      ])}
      run={{
        label: "Generate the edit",
        cost: { remoteJobs: variants, remoteUnit: "edit" },
        confirm: {
          title: variants === 1 ? "Generate this edit?" : `Generate ${variants} variants of this edit?`,
          body: "Each variant waits for a free place on the remote server and appears in the gallery. The source is not changed.",
          confirmLabel: "Generate",
        },
        onConfirm: () =>
          create.mutate(toEditRequest(state, catalog), {
            onSuccess: (made) =>
              notify.started(made.length === 1 ? "1 edit" : `${made.length} edits`, {
                detail: "They appear in the gallery as they finish.",
              }),
          }),
        loading: create.isPending,
        disabledReason: problem,
      }}
    >
      <Stack gap="xs">
        <Text size="sm" fw={500}>
          Source
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={state.sourceMode}
          onChange={(value) => update({ sourceMode: value as SourceMode })}
          data={[
            { value: "run", label: "A run" },
            { value: "saved", label: "A recording or a join" },
          ]}
        />
        {state.sourceMode === "run" ? (
          <MusicRunPicker
            label="Run to edit"
            description="Or press Edit this run on a run."
            value={runNumberOf(state)}
            onChange={(runId) => update({ runNumber: runId === null ? "" : String(runId) })}
          />
        ) : (
          <Stack gap="xs">
            <Select
              label="Saved source"
              searchable
              data={(sources.data ?? []).map((entry) => ({
                value: String(entry.id),
                label: savedSourceLabel(entry),
              }))}
              value={state.sourceId === null ? null : String(state.sourceId)}
              onChange={(value) => update({ sourceId: value === null ? null : Number(value) })}
              placeholder={sources.isLoading ? "Loading…" : "Choose one, or upload or join below"}
              nothingFoundMessage="Nothing saved yet."
              clearable
            />
            <Disclosure label="Upload a recording">
              <UploadSource onDone={chooseSource} />
            </Disclosure>
            <Disclosure label="Join two runs">
              <JoinSource onDone={chooseSource} />
            </Disclosure>
            {sources.isError && (
              <Text size="xs" c="red">
                {describeError(sources.error)}
              </Text>
            )}
          </Stack>
        )}
        {source !== null && (
          <Stack gap={2}>
            {source.url !== null && <AudioPlayer src={source.url} label="The source" variant="compact" />}
            <Text size="xs" c="dimmed">
              {source.label}
              {source.durationS !== null && ` · ${formatSeconds(source.durationS)}`}
              {source.seamS !== null && ` · the runs meet at ${formatSeconds(source.seamS)}`}
            </Text>
          </Stack>
        )}
      </Stack>

      <Select
        label="What to do"
        description={operation?.help}
        data={catalog.operations.map((entry) => ({ value: entry.id, label: entry.label }))}
        value={state.operation}
        onChange={(value) => {
          const next = catalog.operations.find((entry) => entry.id === value);
          if (next !== undefined) {
            update({ operation: next.id });
          }
        }}
        allowDeselect={false}
      />
      {operation !== undefined && operation.models.length > 1 && (
        <Select
          label="Model"
          data={operation.models.map((entry) => ({ value: entry.model, label: entry.label }))}
          value={model?.model ?? null}
          onChange={(value) => {
            const next = operation.models.find((entry) => entry.model === value);
            if (next !== undefined) {
              update({ model: next.model });
            }
          }}
          allowDeselect={false}
        />
      )}
      {model !== null && (
        <Text size="xs" c="dimmed">
          {model.label} edits at most {model.max_source_s} s of sound.
        </Text>
      )}

      {model !== null &&
        model.fields.map((spec) => (
          <FieldInput
            key={`${model.model}.${spec.name}`}
            model={model.model}
            spec={spec}
            value={values[spec.name] ?? (spec.type === "flag" ? false : "")}
            onChange={(value: FieldValue) =>
              onChange((current) => ({ ...current, values: { ...current.values, [spec.name]: value } }))
            }
          />
        ))}

      <Select
        label="Kind of sound"
        description={KIND_HELP[state.kind]}
        data={catalog.kinds.map((entry) => ({ value: entry.id, label: entry.label }))}
        value={state.kind}
        onChange={(value) => {
          const next = catalog.kinds.find((entry) => entry.id === value);
          if (next !== undefined) {
            update({ kind: next.id });
          }
        }}
        allowDeselect={false}
      />
      <Textarea
        label="What you want from the edit"
        description="In your own words. It is kept on the runs it makes."
        value={state.description}
        onChange={(event) => update({ description: event.currentTarget.value })}
        autosize
        minRows={2}
      />
      <TextInput
        label="Variants"
        description={`How many seeds to try, from 1 to ${MAX_VARIANTS}.`}
        value={state.variants}
        onChange={(event) => update({ variants: event.currentTarget.value })}
      />
    </RunForm>
  );
}
