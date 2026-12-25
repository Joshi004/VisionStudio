import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Paper } from "@mantine/core";

import { useCreateGraphicsRun, useGraphicsRuns, type GraphicRunSummary } from "../../api/graphicsLab";
import { GraphicsLabForm } from "../graphicsLab/GraphicsLabForm";
import { GraphicsRunPage } from "../graphicsLab/GraphicsRunPage";
import { GraphicsTestCardPanel } from "../graphicsLab/GraphicsTestCardPanel";
import { GraphicsTrialPanel } from "../graphicsLab/GraphicsTrialPanel";
import { GraphicsTrialSummary } from "../graphicsLab/GraphicsTrialSummary";
import {
  ORIENTATION_LABELS,
  runStatus,
  snippet,
  stateText,
  toRequest,
  type GraphicsLabFormState,
} from "../graphicsLab/graphicsLabView";
import { useOpenGraphicsRun } from "../graphicsLab/useOpenGraphicsRun";
import { useOpenGraphicsTrial } from "../graphicsLab/useOpenGraphicsTrial";
import { Icons } from "../../ui/icons";
import { TimeAgo } from "../../ui/TimeAgo";
import { urlParam, useUrlState } from "../../ui/useUrlState";
import {
  LabShell,
  MediaCard,
  PendingPreview,
  RunGallery,
  RunStatus,
  labViews,
  useLabView,
  type GalleryFilter,
} from "./playground";

type GraphicsLabPanelProps = {
  /** The form lives in the Lab page, so changing tabs never loses what was typed. */
  form: GraphicsLabFormState;
  onFormChange: Dispatch<SetStateAction<GraphicsLabFormState>>;
};

const VIEWS = [
  { value: "runs", label: "Runs" },
  { value: "trials", label: "Trials" },
  { value: "testcard", label: "Test card" },
] as const;
type GraphicsView = (typeof VIEWS)[number]["value"];
const VIEW_CODEC = labViews(VIEWS.map((view) => view.value));
/** A sub-tab switch changes the view and closes an open run and trial set in one step. */
const SWITCH_SCHEMA = { view: VIEW_CODEC, run: urlParam.id(), trial: urlParam.id() };

const DESCRIPTIONS: Record<GraphicsView, string> = {
  runs: "Make a graphic for one line of an explainer script, drawn by code.",
  trials: "Run the ten excerpts of Appendix A through the engines and count the results.",
  testcard: "Check that the motion service draws exactly what it is asked.",
};

const INFO = `Graphics drawn by code (charts, diagrams and text cards) for one line of an explainer script.

- **Runs:** type a line and make a run. Its page holds the director's brief (a paid model call, made only when you press its button) and the engine cards side by side, with one playback bar for all of them. Older runs also show the retired template engines.
- **Trials:** the trial batch runs ten excerpts through the engines and sums up how each did.
- **Test card:** a free video from the motion service with a frame counter and the safe area, to check the service.

Making a run with no voice costs nothing; with a saved voice it starts a speech job on the remote server. A run belongs to no project.`;

const FILTERS: GalleryFilter<GraphicRunSummary>[] = [
  {
    param: "status",
    name: "Status",
    options: [
      { value: "new", label: "No brief written" },
      { value: "busy", label: "Running" },
      { value: "brief_ready", label: "Brief written" },
      { value: "failed", label: "Failed" },
    ],
    test: (run, value) =>
      value === "busy"
        ? run.state === "making_voice" || run.state === "writing_brief"
        : value === "failed"
          ? run.state === "voice_failed" || run.state === "brief_failed"
          : run.state === value,
  },
  {
    param: "orientation",
    name: "Orientation",
    options: [
      { value: "landscape", label: "Landscape" },
      { value: "portrait", label: "Portrait" },
    ],
    test: (run, value) => run.orientation === value,
  },
];

const keyOf = (run: GraphicRunSummary) => run.id;
const searchText = (run: GraphicRunSummary) => `${run.id} ${run.line_text}`;

/**
 * The Graphics lab (§4.16), in three sub-tabs kept in the address (`?view=`):
 * - **Runs**: the form beside the gallery of runs. A run opens as its page (`?run=`): the brief
 *   and the two to four engine cards with one playback bar, too large for a drawer.
 * - **Trials**: the trial batch and its sets; a set's summary is at `?trial=`, and a run opened
 *   from it returns to it.
 * - **Test card**: the motion service's free test card.
 * It belongs to no project.
 */
export function GraphicsLabPanel({ form, onFormChange }: GraphicsLabPanelProps) {
  const [chosenView] = useLabView(VIEW_CODEC);
  const [, switchView] = useUrlState(SWITCH_SCHEMA);
  const [openId, openRun] = useOpenGraphicsRun();
  const [openSet, openTrial] = useOpenGraphicsTrial();
  const runs = useGraphicsRuns();
  const create = useCreateGraphicsRun();
  const all = useMemo(() => runs.data?.pages.flat() ?? [], [runs.data]);
  // An older address had a trial set without a view: it opens the Trials view.
  const view: GraphicsView = openSet !== null && chosenView === "runs" ? "trials" : chosenView;

  const shell = (children: ReactNode, withForm: boolean) => (
    <LabShell
      description={DESCRIPTIONS[view]}
      info={INFO}
      views={VIEWS}
      view={view}
      onView={(next) => switchView({ view: next, run: null, trial: null })}
      form={
        withForm ? (
          <GraphicsLabForm
            state={form}
            onChange={onFormChange}
            making={create.isPending}
            onMake={() => create.mutate(toRequest(form), { onSuccess: (run) => openRun(run.id) })}
          />
        ) : undefined
      }
    >
      {children}
    </LabShell>
  );

  // A run's page, opened from the gallery or from a trial set's summary.
  if (openId !== null) {
    return shell(
      <GraphicsRunPage
        runId={openId}
        onBack={() => openRun(null)}
        backLabel={view === "trials" && openSet !== null ? `Back to trial set ${openSet}` : "All runs"}
        onOpenRun={openRun}
      />,
      false,
    );
  }

  if (view === "trials") {
    return shell(
      openSet !== null ? (
        <GraphicsTrialSummary
          setNo={openSet}
          onBack={() => openTrial(null)}
          onOpenTrial={openTrial}
          onOpenRun={openRun}
        />
      ) : (
        <Paper withBorder p="md" maw={1100}>
          <GraphicsTrialPanel onOpenTrial={openTrial} />
        </Paper>
      ),
      false,
    );
  }

  if (view === "testcard") {
    return shell(
      <Paper withBorder p="md" maw={1100}>
        <GraphicsTestCardPanel />
      </Paper>,
      false,
    );
  }

  return shell(
    <RunGallery
      items={all}
      keyOf={keyOf}
      searchText={searchText}
      filters={FILTERS}
      query={runs}
      onOpen={openRun}
      deleteKind="graphic_run"
      noun="runs"
      minCardWidth={220}
      skeletonRatio={16 / 9}
      emptyDescription="Type a line and press Generate. Every run stays here until you delete it."
      renderCard={(run, card) => (
        <MediaCard
          itemKey={run.id}
          selection={card.selection}
          focused={card.focused}
          open={card.open}
          onOpen={() => openRun(run.id)}
          label={`run ${run.id}`}
          preview={<PendingPreview ratio={16 / 9}>{snippet(run.line_text, 180)}</PendingPreview>}
          title={`Run ${run.id} · ${ORIENTATION_LABELS[run.orientation]}`}
          status={<RunStatus status={runStatus(run.state)} detail={stateText(run.state)} />}
          meta={<TimeAgo time={run.created_at} size="xs" c="inherit" />}
          actions={[
            { label: "Open", icon: Icons.open, onClick: () => openRun(run.id) },
            { label: "Delete…", icon: Icons.delete, destructive: true, onClick: card.askDelete },
          ]}
        />
      )}
    />,
    true,
  );
}
