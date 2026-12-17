import { lazy, Suspense, useMemo, type ComponentType } from "react";
import { CloseButton, Drawer, ScrollArea, Skeleton, Stack, Tabs } from "@mantine/core";

import { useJob } from "../../api/jobs";
import { isJobActive } from "../../api/polling";
import { useNow } from "../../hooks/useNow";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { JobData, JobSummary } from "../jobs/JobDetailDrawer";
import { jobTypeLabel } from "../jobs/jobFormat";
import { ReviewTargetBody, ReviewTargetTitle } from "../run/ReviewTargetInspector";
import { markItemTitle } from "../story/markup/markModel";
import { CharacterInspectorTitle, EnvironmentInspectorTitle } from "../entities/entityInspectorKinds";
import { CHARACTER_TABS, ENVIRONMENT_TABS } from "../entities/entityTabs";
import { SceneInspectorTitle } from "../scenes/sceneInspectorKind";
import { SCENE_TABS } from "../scenes/sceneStages";
import { SHOT_TABS } from "../story/shot/shotItem";
import { ShotInspectorTitle } from "../story/shot/shotInspectorKind";
import { useInspector } from "./useInspector";
import classes from "./workspace.module.css";

/**
 * The inspector (UI/UX revamp §4.7): "this item's details" on the right of the workspace. It is
 * docked at 1440 px and wider and lies over the content below that. The item and its tab are in
 * the address (`?item=job:43414&tab=data`), so a reload or a link reopens it and Back closes it.
 *
 * An item is `<kind>:<id>` (`useInspector.ts` reads and writes it). Each kind says its title, its
 * tabs and what each tab shows (`INSPECTOR_KINDS` below); later phases add theirs (a shot, a
 * take, a claim piece).
 */

type InspectorTab = { value: string; label: string };

type InspectorBodyProps = { id: string; tab: string };

type InspectorKind = {
  /** The title in the inspector's head; it may load what it names. */
  Title: ComponentType<{ id: string }>;
  tabs: InspectorTab[];
  Body: ComponentType<InspectorBodyProps>;
};

// --- Jobs --------------------------------------------------------------------------------------

function jobIdOf(id: string): number | null {
  return /^[1-9][0-9]{0,15}$/.test(id) ? Number(id) : null;
}

function JobTitle({ id }: { id: string }) {
  const job = useJob(jobIdOf(id));
  return <>{job.data ? `${jobTypeLabel(job.data.type)} · job ${id}` : `Job ${id}`}</>;
}

function JobBody({ id, tab }: InspectorBodyProps) {
  const jobId = jobIdOf(id);
  const { data: job, isLoading, isError, error, dataUpdatedAt, refetch, isRefetching } = useJob(jobId);
  // The clock ticks once a second while the job is waiting or running.
  const now = useNow(isJobActive(job), dataUpdatedAt);

  if (jobId === null) {
    return <EmptyState title="This job does not exist" description={`"${id}" is not a job number.`} size="sm" />;
  }
  if (isLoading) {
    return (
      <Stack gap="sm">
        <Skeleton height={22} width={140} radius="sm" />
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} height={14} radius="sm" width={`${70 + ((index * 7) % 25)}%`} />
        ))}
      </Stack>
    );
  }
  if (isError) {
    return <ErrorState size="sm" title="Could not load the job" error={error} onRetry={refetch} retrying={isRefetching} />;
  }
  if (!job) {
    return null;
  }
  return tab === "data" ? <JobData job={job} /> : <JobSummary job={job} now={now} />;
}

// --- Marks of the story (UX-024) -----------------------------------------------------------------

const MarkItemBody = lazy(() =>
  import("../story/markup/MarkInspectorItem").then((module) => ({ default: module.MarkItemBody })),
);

function MarkTitle({ id }: { id: string }) {
  return <>{markItemTitle(id)}</>;
}

function MarkBody(props: InspectorBodyProps) {
  return (
    <Suspense fallback={<Skeleton height={64} radius="sm" />}>
      <MarkItemBody {...props} />
    </Suspense>
  );
}

// --- Characters and places of the project (UX-025) -----------------------------------------------

const CharacterInspectorBody = lazy(() =>
  import("../entities/entityInspector").then((module) => ({ default: module.CharacterInspectorBody })),
);
const EnvironmentInspectorBody = lazy(() =>
  import("../entities/entityInspector").then((module) => ({ default: module.EnvironmentInspectorBody })),
);

function CharacterBody(props: InspectorBodyProps) {
  return (
    <Suspense fallback={<Skeleton height={64} radius="sm" />}>
      <CharacterInspectorBody {...props} />
    </Suspense>
  );
}

function EnvironmentBody(props: InspectorBodyProps) {
  return (
    <Suspense fallback={<Skeleton height={64} radius="sm" />}>
      <EnvironmentInspectorBody {...props} />
    </Suspense>
  );
}

// --- Scenes of the project (UX-026) -----------------------------------------------------------------

const SceneInspectorBody = lazy(() =>
  import("../scenes/SceneWorkspace").then((module) => ({ default: module.SceneInspectorBody })),
);

function SceneBody(props: InspectorBodyProps) {
  return (
    <Suspense fallback={<Skeleton height={64} radius="sm" />}>
      <SceneInspectorBody {...props} />
    </Suspense>
  );
}

// --- Shots (UX-020) -----------------------------------------------------------------------------

const ShotInspectorBody = lazy(() =>
  import("../story/shot/ShotInspector").then((module) => ({ default: module.ShotInspectorBody })),
);

function ShotBody(props: InspectorBodyProps) {
  return (
    <Suspense fallback={<Skeleton height={64} radius="sm" />}>
      <ShotInspectorBody {...props} />
    </Suspense>
  );
}

/** The kinds of item the inspector can show. */
const INSPECTOR_KINDS: Record<string, InspectorKind> = {
  mark: {
    Title: MarkTitle,
    tabs: [{ value: "details", label: "Details" }],
    Body: MarkBody,
  },
  job: {
    Title: JobTitle,
    tabs: [
      { value: "details", label: "Details" },
      { value: "data", label: "Input and output" },
    ],
    Body: JobBody,
  },
  // A target of a review point of the run (UX-016).
  review: {
    Title: ReviewTargetTitle,
    tabs: [{ value: "details", label: "Details" }],
    Body: ReviewTargetBody,
  },
  // A character or a place of the project, on one card (UX-025).
  character: { Title: CharacterInspectorTitle, tabs: CHARACTER_TABS, Body: CharacterBody },
  environment: { Title: EnvironmentInspectorTitle, tabs: ENVIRONMENT_TABS, Body: EnvironmentBody },
  // A scene of the project: its workspace (UX-026).
  scene: { Title: SceneInspectorTitle, tabs: SCENE_TABS, Body: SceneBody },
  // A shot of a scene: its plan, definition, pictures, request, prompt, takes and checks (UX-020).
  shot: { Title: ShotInspectorTitle, tabs: [...SHOT_TABS], Body: ShotBody },
};

function parseItem(item: string): { kind: InspectorKind; id: string } | null {
  const at = item.indexOf(":");
  if (at <= 0) {
    return null;
  }
  const kind = INSPECTOR_KINDS[item.slice(0, at)];
  return kind ? { kind, id: item.slice(at + 1) } : null;
}

type InspectorProps = {
  /** Docked beside the content (1440 px and wider), or a drawer over it. */
  docked: boolean;
};

/** The inspector of the workspace: docked when there is room, a drawer otherwise. */
export function WorkspaceInspector({ docked }: InspectorProps) {
  const inspector = useInspector();
  const parsed = useMemo(() => (inspector.item === null ? null : parseItem(inspector.item)), [inspector.item]);

  if (docked) {
    return inspector.item === null ? null : (
      <aside className={classes.inspectorDock} aria-label="Inspector">
        <InspectorFrame parsed={parsed} item={inspector.item} tab={inspector.tab} onTab={inspector.setTab} onClose={inspector.close} />
      </aside>
    );
  }
  return (
    <Drawer
      opened={inspector.item !== null}
      onClose={inspector.close}
      position="right"
      size={440}
      withCloseButton={false}
      classNames={{ body: classes.drawerBody, content: classes.drawerContent }}
      aria-label="Inspector"
    >
      {inspector.item !== null && (
        <InspectorFrame parsed={parsed} item={inspector.item} tab={inspector.tab} onTab={inspector.setTab} onClose={inspector.close} />
      )}
    </Drawer>
  );
}

type FrameProps = {
  parsed: { kind: InspectorKind; id: string } | null;
  item: string;
  tab: string;
  onTab: (tab: string) => void;
  onClose: () => void;
};

function InspectorFrame({ parsed, item, tab, onTab, onClose }: FrameProps) {
  const tabs = parsed?.kind.tabs ?? [];
  const current = tabs.find((entry) => entry.value === tab)?.value ?? tabs[0]?.value ?? "";
  const Title = parsed?.kind.Title;
  const Body = parsed?.kind.Body;

  return (
    <div className={classes.inspector}>
      <div className={classes.inspectorHead}>
        <h2 className={classes.inspectorTitle}>{Title && parsed ? <Title id={parsed.id} /> : "Details"}</h2>
        <CloseButton aria-label="Close the inspector" onClick={onClose} />
      </div>
      {tabs.length > 1 && (
        <Tabs
          value={current}
          onChange={(value) => value !== null && onTab(value)}
          className={classes.inspectorTabs}
          data-compact={tabs.length > 5 || undefined}
        >
          <Tabs.List>
            {tabs.map((entry) => (
              <Tabs.Tab key={entry.value} value={entry.value}>
                {entry.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>
      )}
      <ScrollArea className={classes.inspectorScroll} type="auto" scrollbarSize={8}>
        <div className={classes.inspectorBody}>
          {Body && parsed ? (
            <Body id={parsed.id} tab={current} />
          ) : (
            <EmptyState size="sm" title="Nothing to show here" description={`The address names "${item}", which this page cannot show.`} />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
