import { useState } from "react";
import { Alert, Button, SegmentedControl, Stack } from "@mantine/core";

import { panelHelp } from "../../help";
import { FilterChips, type FilterChipOption } from "../../ui/FilterChips";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { AboutThisStep, PanelHeader, StepNotes, type StepNote } from "../../ui/step";
import { urlParam, useUrlState } from "../../ui/useUrlState";
import type { ProjectDetail } from "../../api/projects";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { MixBar } from "./MixBar";
import { VisualsPassStatus } from "./VisualsPassStatus";
import { MarkInspector } from "./markup/MarkInspector";
import { MarkList } from "./markup/MarkList";
import {
  DECISION_FILTERS,
  LAYER_LABEL,
  MARKUP_LAYERS,
  matchesDecision,
  matchesLayer,
  sameRef,
  type DecisionFilter,
  type LayerFilter,
  type MarkRef,
  type MarkupLayer,
} from "./markup/markModel";
import { StoryCanvas } from "./markup/StoryCanvas";
import { SuggestButton } from "./markup/SuggestButton";
import { useHasWorkspaceInspector, useMarkInspector } from "./markup/useMarkInspector";
import { useStoryMarks } from "./markup/useStoryMarks";
import classes from "./markup/markup.module.css";

export type { MarkupLayer } from "./markup/markModel";

/** The filters in the address: `?layer=graphic&decision=to_review`. "auto" is the step's layer. */
const MARKUP_URL = {
  layer: urlParam.oneOf(["auto", "all", "evidence", "graphic", "footage"], "auto"),
  decision: urlParam.oneOf(DECISION_FILTERS, "all"),
};

const DECISION_LABEL: Record<DecisionFilter, string> = {
  all: "All",
  to_review: "To review",
  kept: "Kept",
  dismissed: "Dismissed",
  changed: "Words changed",
};

type Props = {
  project: ProjectDetail;
  /** The story box holds changes that are not saved: the words shown here would not match. */
  hasUnsavedStory: boolean;
  /** Takes the reader back to the page where the story is written, when there is one. */
  onGoToWrite?: () => void;
  /**
   * The step's layer on the board (evidence_claims, graphic_suggestions, footage_marks): the list
   * opens filtered to it and its **Suggest…** is the step's primary action. Without it (Story
   * text's Mark up tab, the classic view) the list shows every layer.
   */
  layer?: MarkupLayer;
};

/** What a failed request says, for one line of the step's warnings. */
function errorText(error: unknown): string {
  return error instanceof Error && error.message !== "" ? error.message : "The request failed.";
}

const JOB_WHAT: Record<MarkupLayer, string> = {
  evidence: "claim suggestions",
  graphic: "graphic suggestions",
  footage: "footage suggestions",
};

/**
 * The mark-up of the saved story (UX-024): the story with every mark on it (`StoryCanvas`) beside
 * the list of marks (`MarkList`), filtered by layer and decision, with bulk Keep, Dismiss and
 * Remove; a mark opens in the inspector (`MarkInspector`). Select words to mark them as Evidence
 * (E), a Graphic (G), Both (B) or Footage (F). **Suggest…** asks the model for more (one paid call
 * per layer). The data and actions are `useStoryMarks`.
 */
export function StoryMarkup({ project, hasUnsavedStory, onGoToWrite, layer }: Props) {
  const story = project.script_text;
  const marks = useStoryMarks(project);
  const [url, setUrl] = useUrlState(MARKUP_URL);
  const layerFilter: LayerFilter = url.layer === "auto" ? (layer ?? "all") : url.layer;
  const decisionFilter = url.decision;

  // The inspector: the workspace's on the board, beside the story in the classic view.
  const inWorkspace = useHasWorkspaceInspector();
  const workspaceInspector = useMarkInspector();
  const [ownRef, setOwnRef] = useState<MarkRef | null>(null);
  const activeRef = inWorkspace ? workspaceInspector.markRef : ownRef;
  const activeEntry = marks.find(activeRef);
  const open = (ref: MarkRef) => {
    if (inWorkspace) {
      workspaceInspector.open(ref);
    } else {
      setOwnRef((current) => (sameRef(current, ref) ? null : ref));
    }
  };

  const { has, entries, queries, jobs } = marks;
  const layers = MARKUP_LAYERS.filter((item) => has[item]);

  // Failed requests and loads fold into the step's warnings, one line each (§4.9).
  const notes: StepNote[] = [];
  if (project.ai_suggestions) {
    for (const item of layers) {
      const job = jobs[item];
      if (job?.status === "failed") {
        notes.push({
          tone: "warning",
          key: `${item}-job`,
          text: `The last request for ${JOB_WHAT[item]} failed: ${job.error ?? "the job failed."}`,
        });
      }
    }
  }
  const loads = [
    { key: "claims", query: queries.evidence, what: "the claims", on: has.evidence },
    { key: "proposals", query: queries.graphic, what: "the graphic suggestions", on: has.graphic },
    { key: "footage", query: queries.footage, what: "the footage marks", on: has.footage },
    { key: "files", query: queries.files, what: "your footage files", on: has.footage },
  ];
  for (const { key, query, what, on } of loads) {
    if (on && query.isError) {
      notes.push({
        tone: "warning",
        key: `load-${key}`,
        text: `Could not load ${what}: ${errorText(query.error)}`,
        action: { label: "Retry", onClick: () => void query.refetch() },
      });
    }
  }

  const helpKey =
    layer === "evidence"
      ? "evidence_claims"
      : layer === "graphic"
        ? "graphic_suggestions"
        : layer === "footage"
          ? "footage_marks"
          : "story_markup";
  const mainQuery = layer === "graphic" ? queries.graphic : layer === "footage" ? queries.footage : queries.evidence;
  const suggestLayer: MarkupLayer | undefined =
    layer ?? (layerFilter !== "all" ? layerFilter : layers[0]);
  const suggest =
    project.ai_suggestions && suggestLayer !== undefined ? (
      <SuggestButton marks={marks} layer={suggestLayer} variant={layer ? "filled" : "default"} />
    ) : undefined;

  const help = panelHelp(helpKey);
  // On a mark-up step the step header holds the actions and notes; in Story text's Mark up tab
  // the tab names the panel, so only the notes show (the help is "How to mark" in the toolbar).
  const header = layer ? (
    <PanelHeader title="Mark up" help={help} primary={suggest} notes={notes} updatedAt={mainQuery.dataUpdatedAt} />
  ) : (
    <StepNotes notes={notes} />
  );

  if (story === null || hasUnsavedStory) {
    return (
      <Stack gap="sm">
        {header}
        <Alert color={story === null ? "gray" : "yellow"} variant="light">
          {story === null
            ? "Save the story first, then mark it up here."
            : "The story has changes that are not saved. Save the story first, then mark it up here."}
          {onGoToWrite && (
            <Button mt="xs" size="compact-sm" variant="default" onClick={onGoToWrite} display="block">
              Go to Write
            </Button>
          )}
        </Alert>
      </Stack>
    );
  }

  // The counts of the chips: layers counted under the chosen decision, decisions under the layer.
  const layerOptions = [
    {
      value: "all",
      label: `All ${entries.filter((entry) => matchesDecision(entry, decisionFilter)).length}`,
    },
    ...layers.map((item) => ({
      value: item,
      label: (
        <span>
          <span className={classes.layerSwatch} data-layer={item} aria-hidden />
          {LAYER_LABEL[item]}{" "}
          {entries.filter((entry) => entry.layer === item && matchesDecision(entry, decisionFilter)).length}
        </span>
      ),
    })),
  ];
  const decisionOptions: FilterChipOption<DecisionFilter>[] = DECISION_FILTERS.map((value) => ({
    value,
    label: DECISION_LABEL[value],
    count: entries.filter((entry) => matchesLayer(entry, layerFilter) && matchesDecision(entry, value)).length,
  })).filter((option) => option.value !== "changed" || option.count > 0 || decisionFilter === "changed");

  const runningJobs = layers
    .map((item) => jobs[item])
    .filter((job): job is NonNullable<typeof job> => job !== null && (job.status === "queued" || job.status === "running"));

  const showOwnInspector = !inWorkspace && activeRef !== null;

  return (
    <div className={classes.root}>
      {header}
      {(has.evidence || has.graphic || has.footage) && (
        <div className={classes.strip}>
          <MixBar projectId={project.id} />
          <VisualsPassStatus
            project={project}
            counts={{
              evidence: has.evidence ? entries.filter((e) => e.layer === "evidence" && e.decision !== "dismissed").length : null,
              footage: has.footage ? entries.filter((e) => e.layer === "footage" && e.decision !== "dismissed").length : null,
              graphics: has.graphic ? marks.graphics.length : null,
            }}
          />
        </div>
      )}
      <div className={classes.toolbar} role="toolbar" aria-label="Filter the marks">
        {layers.length > 1 && (
          <SegmentedControl
            size="xs"
            aria-label="Layer"
            value={layerFilter}
            onChange={(value) => setUrl({ layer: value as LayerFilter })}
            data={layerOptions}
          />
        )}
        <FilterChips
          label="Filter the marks by decision"
          options={decisionOptions}
          value={decisionFilter}
          onChange={(value) => setUrl({ decision: value })}
          loading={marks.loading}
        />
        <div className={classes.toolbarEnd}>
          {runningJobs.map((job) => (
            <JobStatusBadge key={job.id} job={job} />
          ))}
          {!layer && help?.about && <AboutThisStep title="Mark up" about={help.about} label="How to mark" />}
          {!layer && suggest}
        </div>
      </div>
      <div className={classes.panes}>
        <StoryCanvas
          story={story}
          marks={marks}
          activeKey={activeEntry?.key ?? null}
          layer={layerFilter}
          onOpen={open}
        />
        {showOwnInspector ? (
          <div className={classes.listPane}>
            <div className={classes.listHead}>
              <Button
                size="compact-sm"
                variant="subtle"
                leftSection={<Icons.back size={ICON_SIZE.button} />}
                onClick={() => setOwnRef(null)}
              >
                All marks
              </Button>
            </div>
            <div className={classes.listScroll} style={{ padding: "var(--mantine-spacing-sm)" }}>
              <MarkInspector marks={marks} markRef={activeRef} onOpen={open} onGone={() => setOwnRef(null)} />
            </div>
          </div>
        ) : (
          <MarkList
            marks={marks}
            layer={layerFilter}
            decision={decisionFilter}
            activeKey={activeEntry?.key ?? null}
            onOpen={open}
            onShowAll={() => setUrl({ layer: "all", decision: "all" })}
          />
        )}
      </div>
    </div>
  );
}
