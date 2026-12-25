import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Text } from "@mantine/core";

import {
  useLabRun,
  useLabRuns,
  useRunLab,
  useRunQwenLab,
  PRICE_PER_IMAGE_USD,
  type LabImage,
  type LabRun,
} from "../../api/imageLab";
import { ImageRunForm } from "../imageLab/ImageRunForm";
import { LabRunView } from "../imageLab/LabRunView";
import {
  addReferences,
  engineText,
  imageFileName,
  referenceFromImage,
  runStatus,
  stateFromRun,
  toQwenRequest,
  toRequest,
  type LabFormState,
  type ReferenceItem,
} from "../imageLab/labView";
import { notify } from "../../ui/notify";
import { TimeAgo } from "../../ui/TimeAgo";
import { Icons } from "../../ui/icons";
import {
  ImagePreview,
  LabShell,
  MediaCard,
  PendingPreview,
  RunCompare,
  RunDrawer,
  RunGallery,
  RunStatus,
  compareAction,
  downloadAction,
  neighbours,
  useCompareRuns,
  useOpenRun,
  type GalleryFilter,
} from "./playground";
import { DeleteLabSampleModal } from "./DeleteLabSampleModal";

type ImageLabPanelProps = {
  /** The form lives in the Lab page, so the library drawer can fill it from any tab. */
  form: LabFormState;
  onFormChange: Dispatch<SetStateAction<LabFormState>>;
  /** Makes a picture the first frame of a Video lab clip (and shows the Video tab). */
  onUseAsFirstFrame?: (item: ReferenceItem) => void;
};

const INFO = `Two image models, tried by hand and compared:

- **Qwen-Image-2.1** runs on your remote server (text to image, a few minutes, no price). It is the model that makes the first frames.
- **Seedream** is Bitdeer's paid API (about $0.035 a picture): text to image, image to image and an edit, with references from an upload, an earlier result or a project's frames.

Each setting is sent as you set it, and the answer is kept as it came, including a setting the model ignored or a call it refused. Every run is kept with its exact request and answer. Nothing here belongs to a project.`;

const FILTERS: GalleryFilter<LabRun>[] = [
  {
    param: "status",
    name: "Status",
    options: [
      { value: "running", label: "Running" },
      { value: "succeeded", label: "Done" },
      { value: "failed", label: "Failed" },
    ],
    test: (run, value) => run.status === value,
  },
  {
    param: "model",
    name: "Model",
    options: [
      { value: "qwen", label: "Qwen-Image" },
      { value: "seedream", label: "Seedream" },
    ],
    test: (run, value) => run.engine === value,
  },
];

const keyOf = (run: LabRun) => run.id;
const searchText = (run: LabRun) => `${run.id} ${run.prompt} ${engineText(run)}`;

/**
 * The Image lab (§4.16): the form beside the gallery of runs, a run's drawer at `?run=` and
 * Compare at `?compare=`. Qwen-Image-2.1 runs on your remote server (minutes, no price); Seedream
 * is Bitdeer's paid API (a call of 25 to 40 s). Every run is kept with its exact request and
 * answer. It belongs to no project and changes none.
 */
export function ImageLabPanel({ form, onFormChange: setForm, onUseAsFirstFrame }: ImageLabPanelProps) {
  const [openId, openRun] = useOpenRun();
  const [compareIds, setCompare] = useCompareRuns();
  const [shownKeys, setShownKeys] = useState<number[]>([]);
  const [deleting, setDeleting] = useState<number | null>(null);
  const runs = useLabRuns();
  const seedream = useRunLab();
  const qwen = useRunQwenLab();
  const opened = useLabRun(openId);

  const all = useMemo(() => runs.data?.pages.flatMap((page) => page.runs) ?? [], [runs.data]);
  const byId = useMemo(() => new Map(all.map((run) => [run.id, run])), [all]);
  const around = neighbours(shownKeys, openId);

  function addAsReference(image: LabImage) {
    setForm((current) => ({
      ...current,
      references: addReferences(current.references, [referenceFromImage(image)]).items,
    }));
  }

  function loadIntoForm(source: LabRun) {
    setForm(stateFromRun(source));
    openRun(null);
    notify.success("The run's settings are in the form.");
  }

  function startQwen() {
    qwen.mutate(toQwenRequest(form), {
      onSuccess: () =>
        notify.started("the Qwen-Image run", {
          detail: "It waits for a free place on the remote server and appears in the gallery.",
        }),
    });
  }

  function startSeedream() {
    // The call answers with the saved run (also a failed one): it opens in the drawer.
    seedream.mutate(toRequest(form), { onSuccess: (made) => openRun(made.id) });
  }

  function targetsFor(run: LabRun) {
    const image = run.images[0];
    if (image === undefined) {
      return [];
    }
    const targets = [
      {
        label: "Reference in the form",
        onClick: () => {
          addAsReference(image);
          notify.success("Added to the form's references.");
        },
      },
    ];
    if (onUseAsFirstFrame) {
      targets.push({ label: "First frame of a video clip", onClick: () => onUseAsFirstFrame(referenceFromImage(image)) });
    }
    return targets;
  }

  const shownRun = opened.data ?? (openId !== null ? byId.get(openId) : undefined);
  const compareRuns = compareIds.flatMap((id) => {
    const run = byId.get(id);
    const image = run?.images[0];
    return run && image
      ? [{ key: run.id, label: `Run ${run.id} · ${engineText(run)}`, src: image.url, width: image.width, height: image.height }]
      : [];
  });

  return (
    <LabShell
      description="Try an image model by hand: Qwen-Image on your remote server or Seedream on Bitdeer."
      info={INFO}
      aside={
        <Text size="xs" c="dimmed">
          Seedream ≈ ${PRICE_PER_IMAGE_USD.toFixed(3)} a picture
        </Text>
      }
      form={
        <ImageRunForm
          state={form}
          onChange={setForm}
          onStartQwen={startQwen}
          onStartSeedream={startSeedream}
          starting={qwen.isPending}
          running={seedream.isPending}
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
        deleteKind="image_run"
        onDeleted={(id) => id === openId && openRun(null)}
        noun="runs"
        minCardWidth={180}
        skeletonRatio={1}
        emptyDescription="Write a prompt and press Generate. Every run stays here, with its exact request and answer, until you delete it."
        bulkActions={(selection, selected) => [
          compareAction(
            selected.filter((run) => run.images.length > 0).map(keyOf),
            selection.count,
            setCompare,
          ),
          downloadAction(
            selected.flatMap((run) => run.images.map((image) => ({ url: image.url, filename: imageFileName(run.id, image) }))),
            selection.count,
          ),
        ]}
        renderCard={(run, card) => {
          const first = run.images[0];
          return (
            <MediaCard
              itemKey={run.id}
              selection={card.selection}
              focused={card.focused}
              open={card.open}
              onOpen={() => openRun(run.id)}
              label={`run ${run.id}`}
              preview={
                first ? (
                  <ImagePreview src={first.url} alt={`Run ${run.id}`} ratio={1} />
                ) : (
                  <PendingPreview ratio={1}>
                    {run.status === "running" ? (run.phase ?? "Waiting to start") : "No picture came back."}
                  </PendingPreview>
                )
              }
              title={`${run.engine === "qwen" ? "Qwen-Image" : "Seedream"} · Run ${run.id}`}
              subtitle={run.prompt}
              status={
                run.status === "succeeded" ? undefined : (
                  <RunStatus status={runStatus(run.status)} jobId={run.job_id} detail={run.phase ?? run.error} />
                )
              }
              meta={<TimeAgo time={run.created_at} size="xs" c="inherit" />}
              actions={[
                { label: "Load into the form", icon: Icons.edit, onClick: () => loadIntoForm(run) },
                ...targetsFor(run).map((target) => ({ ...target, label: `Use as ${target.label.toLowerCase()}` })),
                { label: "Delete…", icon: Icons.delete, destructive: true, onClick: card.askDelete },
              ]}
            />
          );
        }}
      />

      <RunDrawer
        runId={openId}
        onClose={() => openRun(null)}
        title={shownRun ? `${engineText(shownRun)} · Run ${shownRun.id}` : undefined}
        status={
          shownRun && shownRun.status !== "succeeded" ? (
            <RunStatus status={runStatus(shownRun.status)} jobId={shownRun.job_id} detail={shownRun.phase} withoutTime />
          ) : undefined
        }
        loading={opened.isLoading && shownRun === undefined}
        error={opened.isError ? opened.error : null}
        onRetry={() => void opened.refetch()}
        onLoadIntoForm={shownRun ? () => loadIntoForm(shownRun) : undefined}
        useAs={shownRun ? targetsFor(shownRun) : []}
        onDelete={shownRun ? () => setDeleting(shownRun.id) : undefined}
        onPrevious={around.previous !== null ? () => openRun(around.previous) : null}
        onNext={around.next !== null ? () => openRun(around.next) : null}
        ratio={9 / 16}
      >
        {opened.data && <LabRunView run={opened.data} onUseAsReference={addAsReference} />}
      </RunDrawer>

      <RunCompare kind="image" runs={compareRuns} onClose={() => setCompare([])} />

      {deleting !== null && (
        <DeleteLabSampleModal
          kind="image_run"
          sampleId={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => openRun(null)}
        />
      )}
    </LabShell>
  );
}
