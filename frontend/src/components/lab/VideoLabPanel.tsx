import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Button, Group } from "@mantine/core";

import {
  useCreateH3ReferenceRun,
  useCreateLabVideoRuns,
  useLabVideoRuns,
  type LabVideoRun,
} from "../../api/videoLab";
import { notify } from "../../ui/notify";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { TimeAgo } from "../../ui/TimeAgo";
import { H3_MODEL, LAB_VIDEO_MODELS, videoModelLabel } from "../../videoModels";
import { useVideoRun } from "../videoLab/useVideoRun";
import { VideoLabForm } from "../videoLab/VideoLabForm";
import { VideoRunView } from "../videoLab/VideoRunView";
import { isLipSyncRun, stateFromRuns, toReferenceRequest, toRequest, type VideoLabFormState } from "../videoLab/videoLabView";
import { waitText } from "../videoLab/videoRunText";
import { DeleteLabSampleModal } from "./DeleteLabSampleModal";
import {
  LabShell,
  MediaCard,
  PendingPreview,
  RunCompare,
  RunDrawer,
  RunGallery,
  RunStatus,
  VideoPreview,
  compareAction,
  downloadAction,
  neighbours,
  useCompareRuns,
  useOpenRun,
  type CardAction,
  type GalleryFilter,
} from "./playground";

type VideoLabPanelProps = {
  /** The form lives in the Lab page, so the library drawer can fill it from any tab. */
  form: VideoLabFormState;
  onFormChange: Dispatch<SetStateAction<VideoLabFormState>>;
};

const INFO = `Try a prompt on **LTX-2.3**, **LTX-2.5** and **MiniMax H3** and compare the clips side by side.

- LTX-2.5 can cut between two to four shots inside one clip when the prompt names each cut in a sentence. LTX-2.3 always makes one continuous shot.
- MiniMax H3 makes its own sound with the picture and reads a structured prompt. Its reference mode makes a clip from pictures of the characters and the scene, and optional voices.

Each run is a remote server job of 5 to 10 minutes (MiniMax H3: more) that shares the job limit of the scene clips. Every run is kept with its exact settings, and it belongs to no project. To make a character speak a line in its own voice, use the Characters tab.`;

const STATUS_OF = (run: LabVideoRun) => run.job?.status ?? "succeeded";

const FILTERS: GalleryFilter<LabVideoRun>[] = [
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
    param: "model",
    name: "Model",
    options: LAB_VIDEO_MODELS.map((entry) => ({ value: entry.value as string, label: entry.label })),
    test: (run, value) => run.video_model === value,
  },
];

const keyOf = (run: LabVideoRun) => run.id;
const searchText = (run: LabVideoRun) => `${run.id} ${run.prompt} ${videoModelLabel(run.video_model)}`;
const fileName = (run: LabVideoRun) => `video-lab-run-${run.id}.mp4`;

/** The runs one click started, in the order the models are listed. */
function groupOf(all: LabVideoRun[], run: LabVideoRun): LabVideoRun[] {
  if (run.group_key === null) {
    return [run];
  }
  return all
    .filter((entry) => entry.group_key === run.group_key)
    .sort((a, b) => a.video_model.localeCompare(b.video_model));
}

function pendingText(run: LabVideoRun): string {
  const status = STATUS_OF(run);
  if (status === "queued" || status === "running") {
    return waitText(run);
  }
  return status === "cancelled" ? "Cancelled: no clip." : "No clip came back.";
}

/**
 * The Video lab (§4.16): the form beside the gallery of clips, a run's drawer at `?run=` and the
 * synced Compare at `?compare=`. Each run is a remote server job of 5 to 10 minutes or more
 * (MiniMax H3 shows the server's estimate) that shares the job limit of the scene clips. The runs
 * of one click can be compared together from any of their cards. It belongs to no project.
 */
export function VideoLabPanel({ form, onFormChange }: VideoLabPanelProps) {
  const [openId, openRun] = useOpenRun();
  const [compareIds, setCompare] = useCompareRuns();
  const [shownKeys, setShownKeys] = useState<number[]>([]);
  const [deleting, setDeleting] = useState<number | null>(null);
  const runs = useLabVideoRuns();
  const opened = useVideoRun(openId);
  const create = useCreateLabVideoRuns();
  const createReference = useCreateH3ReferenceRun();
  const reference = form.kind === "h3_reference";
  const started = reference ? createReference : create;

  const all = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  const byId = useMemo(() => new Map(all.map((run) => [run.id, run])), [all]);
  const around = neighbours(shownKeys, openId);

  function run() {
    const onSuccess = (made: { runs: unknown[] }) =>
      notify.started(made.runs.length === 1 ? "1 video run" : `${made.runs.length} video runs`, {
        detail: "They wait for a free place on the remote server and appear in the gallery.",
      });
    if (reference) {
      createReference.mutate(toReferenceRequest(form), { onSuccess });
    } else {
      create.mutate(toRequest(form), { onSuccess });
    }
  }

  function loadIntoForm(source: LabVideoRun) {
    onFormChange(stateFromRuns(groupOf(all, source)));
    openRun(null);
    notify.success("The run's settings are in the form.");
  }

  function compareGroup(source: LabVideoRun) {
    setCompare(groupOf(all, source).filter((entry) => entry.url !== null).map(keyOf));
  }

  function cardActions(source: LabVideoRun, askDelete: () => void): CardAction[] {
    const group = groupOf(all, source).filter((entry) => entry.url !== null);
    const actions: CardAction[] = [];
    if (!isLipSyncRun(source)) {
      actions.push({ label: "Load into the form", icon: Icons.edit, onClick: () => loadIntoForm(source) });
    }
    if (group.length >= 2) {
      actions.push({
        label: `Compare the ${group.length} clips of this click`,
        icon: Icons.compare,
        onClick: () => compareGroup(source),
      });
    }
    if (source.url !== null) {
      const url = source.url;
      actions.push({
        label: "Download",
        icon: Icons.download,
        onClick: () => {
          const link = document.createElement("a");
          link.href = url;
          link.download = fileName(source);
          link.click();
        },
      });
    }
    actions.push({ label: "Delete…", icon: Icons.delete, destructive: true, onClick: askDelete });
    return actions;
  }

  const shownRun = opened.data ?? (openId !== null ? byId.get(openId) : undefined);
  const compareRuns = compareIds.flatMap((id) => {
    const entry = byId.get(id);
    return entry && entry.url !== null
      ? [
          {
            key: entry.id,
            label: `Run ${entry.id} · ${videoModelLabel(entry.video_model)}`,
            src: entry.url,
            poster: entry.poster_url,
            width: entry.width,
            height: entry.height,
          },
        ]
      : [];
  });
  const shownGroup = shownRun ? groupOf(all, shownRun).filter((entry) => entry.url !== null) : [];

  return (
    <LabShell
      description="Try a prompt on LTX-2.3, LTX-2.5 and MiniMax H3, and compare the clips."
      info={INFO}
      wideForm
      form={<VideoLabForm state={form} onChange={onFormChange} onRun={run} running={started.isPending} />}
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
        deleteKind="video_run"
        onDeleted={(id) => id === openId && openRun(null)}
        noun="runs"
        minCardWidth={180}
        emptyDescription="Write a prompt, choose the models and press Generate. Every run stays here, with its exact settings, until you delete it."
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
                  <VideoPreview poster={entry.poster_url} alt={`Clip ${entry.id}`} ratio={1} durationS={entry.duration_s} />
                ) : (
                  <PendingPreview ratio={1}>{pendingText(entry)}</PendingPreview>
                )
              }
              title={`${entry.video_model === H3_MODEL ? "MiniMax H3" : videoModelLabel(entry.video_model)} · Run ${entry.id}`}
              subtitle={entry.prompt}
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
        title={shownRun ? `${videoModelLabel(shownRun.video_model)} · Run ${shownRun.id}` : undefined}
        status={shownRun?.job && STATUS_OF(shownRun) !== "succeeded" ? <RunStatus job={shownRun.job} withoutTime /> : undefined}
        loading={opened.isLoading && shownRun === undefined}
        error={opened.isError && shownRun === undefined ? opened.error : null}
        onRetry={() => void opened.refetch()}
        onLoadIntoForm={shownRun && !isLipSyncRun(shownRun) ? () => loadIntoForm(shownRun) : undefined}
        loadDisabledReason={shownRun && isLipSyncRun(shownRun) ? "A lip-synced clip is made again in the Characters tab." : undefined}
        onDelete={shownRun ? () => setDeleting(shownRun.id) : undefined}
        onPrevious={around.previous !== null ? () => openRun(around.previous) : null}
        onNext={around.next !== null ? () => openRun(around.next) : null}
        ratio={9 / 16}
      >
        {shownRun && shownGroup.length >= 2 && (
          <Group>
            <Button
              size="xs"
              variant="default"
              leftSection={<Icons.compare size={ICON_SIZE.button} />}
              onClick={() => compareGroup(shownRun)}
            >
              Compare the {shownGroup.length} clips of this click
            </Button>
          </Group>
        )}
        {shownRun && <VideoRunView run={shownRun} />}
      </RunDrawer>

      <RunCompare kind="video" runs={compareRuns} onClose={() => setCompare([])} fps={24} />

      {deleting !== null && (
        <DeleteLabSampleModal kind="video_run" sampleId={deleting} onClose={() => setDeleting(null)} onDeleted={() => openRun(null)} />
      )}
    </LabShell>
  );
}
