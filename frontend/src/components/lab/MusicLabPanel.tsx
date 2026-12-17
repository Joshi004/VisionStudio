import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useSearchParams } from "react-router";

import {
  useCreateMusicLabRuns,
  useCreateMusicPromptDraft,
  useMusicCatalog,
  useMusicLabRuns,
  useUpdateMusicRun,
  type LabMusicRun,
  type MusicCatalog,
  type MusicModel,
} from "../../api/musicLab";
import { MusicEditForm } from "../musicLab/MusicEditForm";
import { MusicLabForm } from "../musicLab/MusicLabForm";
import { MusicRunDetail } from "../musicLab/MusicRunDetail";
import { MusicTrialsPanel } from "../musicLab/MusicTrialsPanel";
import type { MusicEditFormState } from "../musicLab/musicEditView";
import {
  briefRequest,
  descriptionOf,
  musicFileName,
  runCount,
  stateFromRun,
  toRequest,
  type MusicLabFormState,
} from "../musicLab/musicLabView";
import { useMusicRun } from "../musicLab/useMusicRun";
import { SkeletonRows } from "../../ui/Skeletons";
import { confirmThen } from "../../ui/confirmAction";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { notify } from "../../ui/notify";
import { TimeAgo } from "../../ui/TimeAgo";
import { toStatus } from "../../ui/status";
import {
  AudioPreview,
  LabShell,
  MediaCard,
  PendingPreview,
  RunCompare,
  RunDrawer,
  RunGallery,
  RunStatus,
  VERDICT_FILTER_OPTIONS,
  compareAction,
  downloadAction,
  labViews,
  matchesVerdict,
  neighbours,
  setVerdictAction,
  useCompareRuns,
  useLabView,
  useOpenRun,
  type GalleryFilter,
} from "./playground";
import { DeleteLabSampleModal } from "./DeleteLabSampleModal";

type MusicLabPanelProps = {
  /** The form lives in the Lab page, so changing tabs never loses what was typed. */
  form: MusicLabFormState;
  onFormChange: Dispatch<SetStateAction<MusicLabFormState>>;
  /** The edit form lives in the Lab page for the same reason. */
  editForm: MusicEditFormState;
  onEditFormChange: Dispatch<SetStateAction<MusicEditFormState>>;
};

const VIEWS = [
  { value: "generate", label: "Generate" },
  { value: "edit", label: "Edit" },
  { value: "trials", label: "Trials" },
] as const;
type MusicView = (typeof VIEWS)[number]["value"];
const VIEW_CODEC = labViews(VIEWS.map((entry) => entry.value));

const INFO = `The music and sound models of the remote server (ACE-Step 1.5, YuE 2, Stable Audio 3, Stable Audio Open and LTX audio), tried by hand on the same brief, to hear which kind of sound each does best.

- **Generate:** choose the kind of sound, describe it and the models to compare. The language model can write each model's fields the way that model reads them (a paid call), and you can edit them before you run.
- **Edit:** change part of a sound, make a cover of it, extend it or transform it. The source is a run, a recording you upload, or two runs joined.
- **Trials:** the round 2 review cases, each answered after listening.

Each run is a remote-server job. Every run is kept with its brief and fields until you delete it, and nothing here belongs to a project.`;

const keyOf = (run: LabMusicRun) => run.id;
const searchText = (run: LabMusicRun) => `${run.id} ${run.model_label} ${run.kind} ${descriptionOf(run)}`;

/** Where a run stands, as the Status filter reads it. */
function runState(run: LabMusicRun): string {
  if (run.url !== null) {
    return "done";
  }
  return run.job?.status === "failed" || run.job?.status === "cancelled" ? "failed" : (run.job?.status ?? "done");
}

function filtersOf(catalog: MusicCatalog | undefined): GalleryFilter<LabMusicRun>[] {
  return [
    {
      param: "status",
      name: "Status",
      options: [
        { value: "queued", label: "Queued" },
        { value: "running", label: "Running" },
        { value: "done", label: "Done" },
        { value: "failed", label: "Failed" },
      ],
      test: (run, value) => runState(run) === value,
    },
    {
      param: "model",
      name: "Model",
      options: (catalog?.models ?? []).map((info) => ({ value: info.id, label: info.label })),
      test: (run, value) => run.model === value,
    },
    {
      param: "kind",
      name: "Kind",
      options: (catalog?.kinds ?? []).map((entry) => ({ value: entry.id, label: entry.label })),
      test: (run, value) => run.kind === value,
    },
    {
      param: "made",
      name: "Made by",
      options: [
        { value: "generate", label: "Generate" },
        { value: "edit", label: "An edit" },
      ],
      test: (run, value) => (value === "edit") === (run.operation !== null),
    },
    {
      param: "verdict",
      name: "Verdict",
      options: VERDICT_FILTER_OPTIONS,
      test: (run, value) => matchesVerdict(run.verdict, value),
    },
  ];
}

/**
 * The Music lab (§4.16): Generate, Edit and Trials (`?view=`). Generate and Edit put their form
 * beside the gallery of runs; a run opens in the drawer at `?run=`, and two to four are heard in
 * turn at `?compare=`. Trials is the round 2 review, full width. Each run is a remote-server job.
 * It belongs to no project and changes none.
 */
export function MusicLabPanel({ form, onFormChange, editForm, onEditFormChange }: MusicLabPanelProps) {
  const catalog = useMusicCatalog();
  const runs = useMusicLabRuns();
  const create = useCreateMusicLabRuns();
  const draft = useCreateMusicPromptDraft();
  const updateRun = useUpdateMusicRun();
  const [, setParams] = useSearchParams();
  const [view] = useLabView(VIEW_CODEC);
  const [openId, openRun] = useOpenRun();
  const [compareIds, setCompare] = useCompareRuns();
  const [shownKeys, setShownKeys] = useState<number[]>([]);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [starting, setStarting] = useState<MusicModel[]>([]);

  const all = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  const byId = useMemo(() => new Map(all.map((run) => [run.id, run])), [all]);
  const filters = useMemo(() => filtersOf(catalog.data), [catalog.data]);
  const single = useMusicRun(openId !== null && !runs.isLoading && !byId.has(openId) ? openId : null);
  const shownRun = openId === null ? undefined : (byId.get(openId) ?? single.data);
  const around = neighbours(shownKeys, openId);

  /** Shows a view and closes the drawer in one address change (two would overwrite each other). */
  const showView = useCallback(
    (next: MusicView) =>
      setParams((current) => {
        const params = new URLSearchParams(current);
        params.delete("run");
        params.delete("compare");
        if (next === "generate") {
          params.delete("view");
        } else {
          params.set("view", next);
        }
        return params;
      }),
    [setParams],
  );

  /** Asks once, then has the language model write the fields of each of these models. */
  function askWriteFields(models: MusicModel[]) {
    confirmThen(
      {
        title:
          models.length === 1
            ? "Generate this model's fields from the brief?"
            : `Generate the fields of ${models.length} models from the brief?`,
        body: "The language model writes each model's fields the way that model reads them. You can edit them before you run.",
        cost: { paidCalls: models.length },
        confirmLabel: "Generate",
      },
      () => void writeFields(models),
    );
  }

  /** Has the language model write the fields of each of these models from the brief. */
  async function writeFields(models: MusicModel[]) {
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

  function start(catalogData: MusicCatalog) {
    const count = runCount(form, catalogData);
    create.mutate(toRequest(form, catalogData), {
      onSuccess: () =>
        notify.started(count === 1 ? "1 music run" : `${count} music runs`, {
          detail: "They appear in the gallery as they finish.",
        }),
    });
  }

  function loadIntoForm(run: LabMusicRun) {
    if (catalog.data === undefined) {
      return;
    }
    onFormChange(stateFromRun(run, catalog.data));
    showView("generate");
    notify.success("The run's brief and fields are in the form.");
  }

  /** Makes this run the source of the Edit form and shows the Edit view. */
  function editRun(run: LabMusicRun) {
    const description = descriptionOf(run);
    onEditFormChange((current) => ({
      ...current,
      sourceMode: "run",
      runNumber: String(run.id),
      kind: run.kind,
      description: current.description.trim() === "" ? description : current.description,
    }));
    showView("edit");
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
  const catalogData = catalog.data;

  const formNode =
    view === "generate" ? (
      <MusicLabForm
        state={form}
        onChange={onFormChange}
        catalog={catalogData}
        onStart={() => start(catalogData)}
        running={create.isPending}
        onWrite={askWriteFields}
        starting={starting}
      />
    ) : view === "edit" ? (
      <MusicEditForm state={editForm} onChange={onEditFormChange} catalog={catalogData} />
    ) : undefined;

  const compareRuns = compareIds.flatMap((id) => {
    const run = byId.get(id);
    return run ? [{ key: run.id, label: `Run ${run.id} · ${run.model_label}`, src: run.url }] : [];
  });

  return (
    <LabShell
      description={
        view === "trials"
          ? "The round 2 review cases: listen, judge each result, answer each question."
          : "Try the music and sound models of the remote server on one brief, and edit what they make."
      }
      info={INFO}
      views={VIEWS}
      view={view}
      onView={showView}
      wideForm
      form={formNode}
    >
      {view === "trials" ? (
        <MusicTrialsPanel />
      ) : (
        <>
          <RunGallery
            items={all}
            keyOf={keyOf}
            searchText={searchText}
            filters={filters}
            query={runs}
            onOpen={openRun}
            openKey={openId}
            onShownKeysChange={setShownKeys}
            deleteKind="music_run"
            onDeleted={(id) => id === openId && openRun(null)}
            noun="runs"
            minCardWidth={220}
            emptyDescription="Describe a sound, choose the models and press Generate. Every run stays here, with its brief and fields, until you delete it."
            bulkActions={(selection, selected) => [
              compareAction(
                selected.filter((run) => run.url !== null).map(keyOf),
                selection.count,
                setCompare,
              ),
              ...setVerdictAction({
                items: selected,
                keyOf,
                labelOf: (run) => `Run ${run.id}`,
                verdictOf: (run) => run.verdict,
                judgeable: (run) => run.url !== null,
                save: (run, verdict) => updateRun.mutateAsync({ runId: run.id, body: { verdict } }),
              }),
              downloadAction(
                selected.flatMap((run) => (run.url !== null ? [{ url: run.url, filename: musicFileName(run) }] : [])),
                selection.count,
              ),
            ]}
            renderCard={(run, card) => {
              const status = run.job ? toStatus(run.job.status, "job") : "done";
              return (
                <MediaCard
                  itemKey={run.id}
                  selection={card.selection}
                  focused={card.focused}
                  open={card.open}
                  onOpen={() => openRun(run.id)}
                  label={`run ${run.id}`}
                  preview={
                    run.url !== null ? (
                      <AudioPreview src={run.url} label={`Run ${run.id}`} durationS={run.duration_s} />
                    ) : (
                      <PendingPreview audio>
                        {status === "failed" || status === "cancelled"
                          ? "No sound came back."
                          : "Waiting for the sound. It appears here by itself."}
                      </PendingPreview>
                    )
                  }
                  title={`${run.model_label} · Run ${run.id}`}
                  subtitle={
                    run.operation !== null
                      ? `${catalogData.operations.find((entry) => entry.id === run.operation)?.label ?? "Edit"}: ${descriptionOf(run)}`
                      : descriptionOf(run)
                  }
                  status={run.job && run.url === null ? <RunStatus job={run.job} onlyUnfinished /> : undefined}
                  verdict={run.verdict}
                  meta={<TimeAgo time={run.created_at} size="xs" c="inherit" />}
                  actions={[
                    ...(run.operation === null
                      ? [{ label: "Load into the form", icon: Icons.edit, onClick: () => loadIntoForm(run) }]
                      : []),
                    ...(run.url !== null
                      ? [
                          { label: "Edit this run", icon: Icons.continue, onClick: () => editRun(run) },
                          {
                            label: "Download",
                            icon: Icons.download,
                            onClick: () => {
                              const link = document.createElement("a");
                              link.href = run.url ?? "";
                              link.download = musicFileName(run);
                              link.click();
                            },
                          },
                        ]
                      : []),
                    { label: "Delete…", icon: Icons.delete, destructive: true, onClick: card.askDelete },
                  ]}
                />
              );
            }}
          />

          <RunDrawer
            runId={openId}
            onClose={() => openRun(null)}
            title={shownRun ? `${shownRun.model_label} · Run ${shownRun.id}` : undefined}
            status={shownRun?.job && shownRun.url === null ? <RunStatus job={shownRun.job} withoutTime /> : undefined}
            loading={shownRun === undefined && single.isLoading}
            error={shownRun === undefined && single.isError ? single.error : null}
            onRetry={() => void single.refetch()}
            onLoadIntoForm={shownRun && shownRun.operation === null ? () => loadIntoForm(shownRun) : undefined}
            loadDisabledReason={shownRun && shownRun.operation !== null ? "An edit is remade from the Edit form." : undefined}
            useAs={
              shownRun && shownRun.url !== null
                ? [{ label: "Source of an edit", icon: Icons.continue, onClick: () => editRun(shownRun) }]
                : []
            }
            onDelete={shownRun ? () => setDeleting(shownRun.id) : undefined}
            onPrevious={around.previous !== null ? () => openRun(around.previous) : null}
            onNext={around.next !== null ? () => openRun(around.next) : null}
            ratio={4}
          >
            {shownRun && <MusicRunDetail run={shownRun} catalog={catalogData} onOpenRun={openRun} />}
          </RunDrawer>

          <RunCompare kind="audio" runs={compareRuns} onClose={() => setCompare([])} />

          {deleting !== null && (
            <DeleteLabSampleModal
              kind="music_run"
              sampleId={deleting}
              onClose={() => setDeleting(null)}
              onDeleted={() => openRun(null)}
            />
          )}
        </>
      )}
    </LabShell>
  );
}

