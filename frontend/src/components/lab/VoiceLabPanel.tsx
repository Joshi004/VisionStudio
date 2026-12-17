import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Box } from "@mantine/core";

import {
  useCreateVoiceLabRun,
  useVoiceLabRun,
  useVoiceLabRuns,
  useVoices,
  type VoiceLabRun,
} from "../../api/voiceLab";
import { notify } from "../../ui/notify";
import { Icons } from "../../ui/icons";
import { TimeAgo } from "../../ui/TimeAgo";
import { SaveVoiceModal } from "../voiceLab/SaveVoiceModal";
import { VoiceLabForm } from "../voiceLab/VoiceLabForm";
import { VoiceLibrary } from "../voiceLab/VoiceLibrary";
import { VoiceRunView } from "../voiceLab/VoiceRunView";
import { MODES, stateFromRun, toRequest, type VoiceLabFormState } from "../voiceLab/voiceLabView";
import { DeleteLabSampleModal } from "./DeleteLabSampleModal";
import {
  AudioPreview,
  LabShell,
  MediaCard,
  PendingPreview,
  RunCompare,
  RunDrawer,
  RunGallery,
  RunStatus,
  compareAction,
  downloadAction,
  labViews,
  neighbours,
  useCompareRuns,
  useLabView,
  useOpenRun,
  type CardAction,
  type GalleryFilter,
} from "./playground";

type VoiceLabPanelProps = {
  /** The form lives in the Lab page, so the library drawer can fill it from any tab. */
  form: VoiceLabFormState;
  onFormChange: Dispatch<SetStateAction<VoiceLabFormState>>;
};

const INFO = `Try **Breeze TTS 2**, the speech model on the remote server, in English or Chinese.

- **Design:** describe a voice and the model invents it.
- **Clone:** a saved voice (a clean recording and its exact words) reads your text.
- **Direction:** a saved voice reads your text, steered by an instruction.

Each run is a remote server job of one to three minutes, and it belongs to no project. A speech can be saved as a voice, under **Saved voices**.

Breeze TTS 2 is licensed for research and non-commercial use only. Only clone a voice you have the right and the consent to use.`;

const VIEWS = labViews(["runs", "voices"]);
const VIEW_TABS = [
  { value: "runs", label: "Runs" },
  { value: "voices", label: "Saved voices" },
] as const;

const STATUS_OF = (run: VoiceLabRun) => run.job?.status ?? "succeeded";
const modeLabel = (run: VoiceLabRun) => MODES.find((entry) => entry.value === run.mode)?.label ?? run.mode;

const FILTERS: GalleryFilter<VoiceLabRun>[] = [
  {
    param: "status",
    name: "Status",
    options: [
      { value: "queued", label: "Queued" },
      { value: "running", label: "Running" },
      { value: "succeeded", label: "Done" },
      { value: "failed", label: "Failed" },
      { value: "cancelled", label: "Cancelled" },
    ],
    test: (run, value) => STATUS_OF(run) === value,
  },
  {
    param: "mode",
    name: "Mode",
    options: MODES.map((entry) => ({ value: entry.value as string, label: entry.label })),
    test: (run, value) => run.mode === value,
  },
];

const keyOf = (run: VoiceLabRun) => run.id;
const searchText = (run: VoiceLabRun) => `${run.id} ${run.text} ${run.instruction ?? ""} ${run.voice?.name ?? ""} ${run.mode}`;
const fileName = (run: VoiceLabRun) => `voice-lab-run-${run.id}.wav`;
const titleOf = (run: VoiceLabRun) => `${modeLabel(run)}${run.voice ? ` · ${run.voice.name}` : ""} · Run ${run.id}`;

function pendingText(run: VoiceLabRun): string {
  const status = STATUS_OF(run);
  if (status === "queued" || status === "running") {
    return "The speech takes one to three minutes.";
  }
  return status === "cancelled" ? "Cancelled: no speech." : "No speech came back.";
}

/**
 * The Voice lab (§4.16): the form beside the gallery of speeches, a run's drawer at `?run=` and
 * Compare at `?compare=` (heard in turn at the same place). The saved voices are its second
 * sub-tab (`?view=voices`) until they become a library of their own (UX-030). Each run is a
 * remote server job of one to three minutes. It belongs to no project and changes none.
 */
export function VoiceLabPanel({ form, onFormChange }: VoiceLabPanelProps) {
  const [view, setView] = useLabView(VIEWS);
  const [openId, openRun] = useOpenRun();
  const [compareIds, setCompare] = useCompareRuns();
  const [shownKeys, setShownKeys] = useState<number[]>([]);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [saving, setSaving] = useState<VoiceLabRun | null>(null);
  const create = useCreateVoiceLabRun();
  const voices = useVoices();
  const runs = useVoiceLabRuns();
  const opened = useVoiceLabRun(openId);

  const all = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  const byId = useMemo(() => new Map(all.map((run) => [run.id, run])), [all]);
  const around = neighbours(shownKeys, openId);

  function start() {
    create.mutate(toRequest(form), {
      onSuccess: () =>
        notify.started("the voice run", {
          detail: "It waits for a free place on the remote server and appears in the gallery.",
        }),
    });
  }

  function loadIntoForm(source: VoiceLabRun) {
    onFormChange(stateFromRun(source));
    openRun(null);
    notify.success("The run's settings are in the form.");
  }

  function cardActions(source: VoiceLabRun, askDelete: () => void): CardAction[] {
    const actions: CardAction[] = [{ label: "Load into the form", icon: Icons.edit, onClick: () => loadIntoForm(source) }];
    if (source.url !== null) {
      const url = source.url;
      actions.push(
        { label: "Save as a voice…", icon: Icons.add, onClick: () => setSaving(source) },
        {
          label: "Download",
          icon: Icons.download,
          onClick: () => {
            const link = document.createElement("a");
            link.href = url;
            link.download = fileName(source);
            link.click();
          },
        },
      );
    }
    actions.push({ label: "Delete…", icon: Icons.delete, destructive: true, onClick: askDelete });
    return actions;
  }

  const shownRun = opened.data ?? (openId !== null ? byId.get(openId) : undefined);
  const compareRuns = compareIds.flatMap((id) => {
    const entry = byId.get(id);
    return entry && entry.url !== null ? [{ key: entry.id, label: titleOf(entry), src: entry.url }] : [];
  });

  const shell = {
    description: "Try Breeze TTS 2 by hand: design a voice, clone a saved one, or direct it.",
    info: INFO,
    views: VIEW_TABS,
    view,
    onView: setView,
  };

  if (view === "voices") {
    return (
      <LabShell {...shell}>
        <Box maw={960}>
          <VoiceLibrary />
        </Box>
      </LabShell>
    );
  }

  return (
    <LabShell
      {...shell}
      form={
        <VoiceLabForm
          state={form}
          onChange={onFormChange}
          onRun={start}
          running={create.isPending}
          voices={voices.data ?? []}
          onShowVoices={() => setView("voices")}
        />
      }
    >
      <RunGallery
        items={all}
        keyOf={keyOf}
        searchText={searchText}
        filters={FILTERS}
        query={runs}
        onOpen={openRun}
        openKey={openId}
        onShownKeysChange={setShownKeys}
        deleteKind="voice_run"
        onDeleted={(id) => id === openId && openRun(null)}
        noun="runs"
        minCardWidth={240}
        emptyDescription="Write a text and press Generate. Every run stays here until you delete it; one a character still uses is kept."
        bulkActions={(selection, selected) => [
          compareAction(selected.filter((entry) => entry.url !== null).map(keyOf), selection.count, setCompare),
          downloadAction(
            selected.flatMap((entry) => (entry.url !== null ? [{ url: entry.url, filename: fileName(entry) }] : [])),
            selection.count,
          ),
        ]}
        renderCard={(entry, card) => {
          const status = STATUS_OF(entry);
          return (
            <MediaCard
              itemKey={entry.id}
              selection={card.selection}
              focused={card.focused}
              open={card.open}
              onOpen={() => openRun(entry.id)}
              label={`run ${entry.id}`}
              preview={
                entry.url !== null ? (
                  <AudioPreview src={entry.url} label={`Speech ${entry.id}`} durationS={entry.duration_s} />
                ) : (
                  <PendingPreview audio>{pendingText(entry)}</PendingPreview>
                )
              }
              title={titleOf(entry)}
              subtitle={entry.text}
              status={status === "succeeded" || entry.job === null ? undefined : <RunStatus job={entry.job} />}
              meta={<TimeAgo time={entry.created_at} size="xs" c="inherit" />}
              actions={cardActions(entry, card.askDelete)}
            />
          );
        }}
      />

      <RunDrawer
        runId={openId}
        onClose={() => openRun(null)}
        title={shownRun ? titleOf(shownRun) : undefined}
        status={shownRun?.job && STATUS_OF(shownRun) !== "succeeded" ? <RunStatus job={shownRun.job} withoutTime /> : undefined}
        loading={opened.isLoading && shownRun === undefined}
        error={opened.isError && shownRun === undefined ? opened.error : null}
        onRetry={() => void opened.refetch()}
        onLoadIntoForm={shownRun ? () => loadIntoForm(shownRun) : undefined}
        useAs={shownRun && shownRun.url !== null ? [{ label: "A saved voice…", icon: Icons.add, onClick: () => setSaving(shownRun) }] : []}
        onDelete={shownRun ? () => setDeleting(shownRun.id) : undefined}
        onPrevious={around.previous !== null ? () => openRun(around.previous) : null}
        onNext={around.next !== null ? () => openRun(around.next) : null}
        ratio={4}
      >
        {shownRun && <VoiceRunView run={shownRun} />}
      </RunDrawer>

      <RunCompare kind="audio" runs={compareRuns} onClose={() => setCompare([])} />

      {saving !== null && <SaveVoiceModal run={saving} opened onClose={() => setSaving(null)} />}
      {deleting !== null && (
        <DeleteLabSampleModal kind="voice_run" sampleId={deleting} onClose={() => setDeleting(null)} onDeleted={() => openRun(null)} />
      )}
    </LabShell>
  );
}
