import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import { useSceneEvents } from "../../api/sceneEvents";
import type { SceneEventsContent } from "../../api/sceneEvents";
import { useSpeechAudio } from "../../api/speechAudio";
import type { SpeechUnitAudio } from "../../api/speechAudio";
import { useSpeechUnits } from "../../api/speechUnits";
import type { SpeechUnitsContent } from "../../api/speechUnits";
import {
  usePlanAllShots,
  usePlanOneSceneShots,
  useSaveShotPlan,
  useShotPlans,
  type ShotPlanEntry,
  type ShotPlanInput,
} from "../../api/shotPlans";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ArtifactViewer } from "./ArtifactViewer";
import { FeedbackBadge } from "./FeedbackBadge";
import { OVERWRITE_OWN_VERSION, RegenerateDialog } from "../../ui/RegenerateDialog";
import { PromptHoverCard } from "./PromptHoverCard";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneTimelineView } from "./SceneTimelineView";
import { ShotPlanEditor } from "./ShotPlanEditor";
import { ShotPlanView } from "./ShotPlanView";
import { CostIcon } from "../../ui/CostLine";
import { PaidButton } from "../../ui/PaidButton";
import { StatusBadge, toStatus } from "../../ui/status";
import type { StatusKey } from "../../ui/status";
import { formatClockTenths } from "../../format";
import { bulkGenerateLabel } from "./bulkGenerate";
import { confirmThen } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar, type StepNote } from "../../ui/step";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { stepHelp } from "../../help";
import { useShotOpener } from "./shot/shotItem";

/**
 * Which step the panel is open for. The evidence and footage steps draw what the shot plan places,
 * so they open the same plans, filtered to the scenes that carry their part. Without it (the
 * classic view) every scene shows.
 */
export type ShotPlansPart = "plans" | "evidence" | "footage";

type ShotPlansPanelProps = {
  projectId: number;
  part?: ShotPlansPart;
};

/** The scene filter of the evidence and footage steps, in the address (`?scenes=all`). */
const SCENES_PARAM = urlParam.oneOf(["focus", "all"] as const, "focus");

/** A scene whose plan shows evidence: pieces to show, sound bites, or shots of that kind. */
function showsEvidence(entry: ShotPlanEntry): boolean {
  const plan = entry.shots;
  return (
    plan !== null &&
    (plan.evidence.length > 0 ||
      plan.soundbites.length > 0 ||
      plan.shots.some((shot) => shot.type === "evidence" || shot.type === "soundbite"))
  );
}

/** A scene with shots that footage or a graphic covers completely (they are not made). */
function hasCoveredShots(entry: ShotPlanEntry): boolean {
  return entry.hidden_shot_ids.length > 0;
}

/** What the timeline of a scene's newest plan says, as a status. Nothing for a scene with no plan. */
function timelineBadge(entry: ShotPlanEntry): { status: StatusKey; label: string } | null {
  const timeline = entry.timeline;
  if (timeline === null) {
    return null;
  }
  const blocking = timeline.problems.filter(
    (problem) => problem.severity === "blocking",
  ).length;
  const flagged = timeline.problems.length - blocking;
  if (blocking > 0) {
    return { status: "problem", label: "Timeline blocked" };
  }
  if (flagged > 0) {
    return {
      status: "warning",
      label: flagged === 1 ? "Timeline: 1 warning" : `Timeline: ${flagged} warnings`,
    };
  }
  return { status: "done", label: "Timeline OK" };
}

type EntryRowProps = {
  entry: ShotPlanEntry;
  /** True while this scene's shots are shown: one scene at a time. */
  opened: boolean;
  onToggle: () => void;
  events: SceneEventsContent | null;
  units: SpeechUnitsContent | null;
  audio: SpeechUnitAudio[];
  characterNames: Record<string, string>;
  /** True when nothing can be planned yet; the reason is shown once, above the list. */
  projectBlocked: boolean;
  /** How many automatic re-plans a scene gets (Settings, Shot duration). */
  replanMaxTries: number;
  busy: boolean;
  onPlan: () => void;
  onFeedback: () => void;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (plan: ShotPlanInput, done: () => void) => void;
  /** Opens a shot in the inspector (the workspace, UX-020). */
  onOpenShot?: (shotId: string) => void;
};

/**
 * One scene: its status, why its plan is out of date, the job's failure when the last run
 * failed, and the shots themselves, which can be edited by hand.
 */
function EntryRow({
  entry,
  opened,
  onToggle,
  events,
  units,
  audio,
  characterNames,
  projectBlocked,
  replanMaxTries,
  busy,
  onPlan,
  onFeedback,
  saving,
  saveError,
  onStartEdit,
  onSave,
  onOpenShot,
}: EntryRowProps) {
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const job = entry.job;
  const active = isJobActive(job);
  const timeline = timelineBadge(entry);
  const replanning = active && entry.replan_attempt > 0;
  // The tries are used up and the plan still has problems.
  const triesUsed =
    !active &&
    entry.timeline !== null &&
    entry.timeline.problems.length > 0 &&
    entry.replan_attempt >= replanMaxTries;
  const planned = entry.status === "planned" || entry.status === "out_of_date";
  // Why this one scene cannot be planned, when that is about the scene itself.
  const reason = projectBlocked || active ? null : entry.blocked_reason;

  return (
    <Stack gap={6}>
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Badge
          variant="outline"
          color="gray"
          miw={40}
          style={{ flexShrink: 0, textTransform: "none" }}
        >
          {entry.index}
        </Badge>
        <Stack gap={4} style={{ flexGrow: 1 }}>
          <Group gap="xs">
            <Text size="sm" fw={500}>
              {entry.title}
            </Text>
            <StatusBadge status={toStatus(entry.status)} />
            {entry.version !== null && (
              <PromptHoverCard jobId={entry.version.job_id} source={entry.version.source}>
                <Badge variant="light" style={{ cursor: "help" }}>
                  v{entry.version.version}
                </Badge>
              </PromptHoverCard>
            )}
            <FeedbackBadge text={entry.version?.feedback} />
            {entry.shots !== null && entry.total_seconds !== null && (
              <Badge variant="light" color="gray">
                {entry.shots.shots.length} shots,{" "}
                {formatClockTenths(entry.total_seconds)}
              </Badge>
            )}
            {timeline !== null && (
              <StatusBadge
                status={timeline.status}
                label={timeline.label}
                detail={entry.generation_blocked_reason ?? undefined}
              />
            )}
            {replanning && (
              <StatusBadge
                status="running"
                label={`Regenerating (try ${entry.replan_attempt} of ${replanMaxTries})`}
              />
            )}
            {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
          </Group>
          <Text size="sm" c="dimmed">
            {entry.description}
          </Text>
          {reason !== null && (
            <Text size="xs" c="dimmed">
              {reason}
            </Text>
          )}
          {entry.reasons.map((text, index) => (
            <Text key={`${index}:${text}`} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {entry.shots !== null && entry.shots.evidence.length > 0 && (
            <Stack gap={2}>
              <Text size="xs" fw={500}>
                Evidence to show
              </Text>
              {entry.shots.evidence.map((result) => (
                <Group key={result.claim_id} gap={6} wrap="nowrap" align="flex-start">
                  <StatusBadge
                    status={result.shown === result.pieces ? "done" : "warning"}
                    label={`${result.shown} of ${result.pieces} ${result.pieces === 1 ? "piece" : "pieces"}`}
                    style={{ flexShrink: 0 }}
                  />
                  <Text size="xs">
                    <Text span fs="italic">
                      “{result.text}”
                    </Text>
                    {result.left_out != null && (
                      <Text span c="dimmed">
                        {" "}
                        — Left out: {result.reason ?? "No reason given."}
                      </Text>
                    )}
                  </Text>
                </Group>
              ))}
            </Stack>
          )}
          {entry.shots !== null &&
            entry.shots.soundbites.some((result) => !result.planned) && (
              <Stack gap={2}>
                <Text size="xs" fw={500}>
                  Sound bites left to the narrator
                </Text>
                {entry.shots.soundbites
                  .filter((result) => !result.planned)
                  .map((result) => (
                    <Text key={result.claim_id} size="xs">
                      <Text span fs="italic">
                        “{result.text}”
                      </Text>
                      <Text span c="dimmed">
                        {" "}
                        — {result.reason ?? "No reason given."}
                      </Text>
                    </Text>
                  ))}
              </Stack>
            )}
          {triesUsed && (
            <Text size="xs" c="dimmed">
              {replanMaxTries === 0
                ? "Automatic regenerating is off."
                : `The ${replanMaxTries} automatic tries are used.`}{" "}
              {entry.generation_ready
                ? "The remaining problems are warnings: generation may use these shots."
                : "Generation stays blocked for this scene until the shots are regenerated."}
            </Text>
          )}
          {job?.status === "failed" && (
            <Alert color="red" p="xs" title="The last planning failed">
              {job.error ?? "The job failed."}
            </Alert>
          )}
        </Stack>
        <Group gap="xs" justify="flex-end" maw={420} style={{ flexShrink: 0 }}>
          {entry.timeline !== null && (
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => setTimelineOpen((value) => !value)}
            >
              {timelineOpen ? "Hide the timeline" : "Show the timeline"}
            </Button>
          )}
          {entry.shots !== null && (
            <Button size="compact-xs" variant="default" onClick={onToggle}>
              {opened ? "Hide the shots" : "Show the shots"}
            </Button>
          )}
          {entry.shots !== null && (
            <Button
              size="compact-sm"
              variant="default"
              disabled={editing || active || busy}
              onClick={() => {
                onStartEdit();
                if (opened) {
                  onToggle();
                }
                setEditing(true);
              }}
            >
              Edit
            </Button>
          )}
          <Button
            size="compact-sm"
            variant="default"
            loading={active}
            disabled={!entry.can_run || busy || editing}
            onClick={onPlan}
            rightSection={<CostIcon cost={{ paidJobs: 1 }} size={12} />}
          >
            {planned ? "Regenerate" : "Generate"}
          </Button>
          {entry.shots !== null && (
            <Button
              size="compact-sm"
              variant="default"
              title="Regenerate this scene's plan, with a note from you for the model"
              disabled={!entry.can_run || busy || editing}
              onClick={onFeedback}
              rightSection={<CostIcon cost={{ paidJobs: 1 }} size={12} />}
            >
              Regenerate with a note…
            </Button>
          )}
        </Group>
      </Group>
      {editing && entry.shots !== null && (
        <Paper withBorder p="md" radius="sm" ml={48}>
          <ShotPlanEditor
            initial={entry.shots}
            events={events}
            units={units}
            characterNames={characterNames}
            saving={saving}
            error={saveError}
            onSave={(plan) => onSave(plan, () => setEditing(false))}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {entry.timeline !== null && timelineOpen && (
        <SceneTimelineView
          timeline={entry.timeline}
          storyStartSeconds={entry.story_start_seconds}
        />
      )}
      {entry.shots !== null && entry.version !== null && !editing && opened && (
        <ArtifactViewer
          title="Shots"
          version={entry.version.version}
          source={entry.version.source}
          jobId={entry.version.job_id}
          createdAt={entry.version.created_at}
        >
          <ShotPlanView
            plan={entry.shots}
            events={events}
            units={units}
            audio={audio}
            characterNames={characterNames}
            hiddenShotIds={entry.hidden_shot_ids}
            onOpenShot={onOpenShot}
          />
        </ArtifactViewer>
      )}
    </Stack>
  );
}

/**
 * The Shot Planning stage: one model call per scene decides how the audience sees its events,
 * as a list of shots with their target lengths and the speech each one carries. A scene can
 * only be planned once the speech of every unit is made, because the plan is built on the
 * measured lengths. **Generate missing** covers every such scene whose plan is missing or out of date.
 */
export function ShotPlansPanel({ projectId, part = "plans" }: ShotPlansPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useShotPlans(projectId);
  const [sceneFilter, setSceneFilter] = useUrlParam("scenes", SCENES_PARAM);
  const planAll = usePlanAllShots(projectId);
  const planOne = usePlanOneSceneShots(projectId);
  const save = useSaveShotPlan(projectId);
  const opener = useShotOpener();
  // The scene whose newest plan the user wrote, waiting for "yes, plan it again".
  const [confirming, setConfirming] = useState<ShotPlanEntry | null>(null);
  // The scene the user is writing a note about.
  const [feedbackFor, setFeedbackFor] = useState<ShotPlanEntry | null>(null);
  // The scene whose shots are shown: one at a time, so the others render no shots at all.
  const [openSceneId, setOpenSceneId] = useState<string | null>(null);
  // What a shot names (events, units and their measured length) comes from the earlier
  // stages. They are already loaded for their own panels, so this shares their queries.
  const sceneEvents = useSceneEvents(projectId).data;
  const speechUnits = useSpeechUnits(projectId).data;
  const speechAudio = useSpeechAudio(projectId).data;

  const busy = planAll.isPending || planOne.isPending;
  const entries = data?.entries ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const characterNames = Object.fromEntries(
    (sceneEvents?.characters ?? []).map((character) => [
      character.id,
      character.name,
    ]),
  );
  // What "Plan all" would start: the scenes that may run and are not planned and current.
  const allCount = entries.filter(
    (entry) => entry.can_run && entry.status !== "planned",
  ).length;
  const anyMade = entries.some((entry) => entry.status !== "not_planned");
  const skipped = planAll.data?.skipped ?? [];

  // The evidence and footage steps open on the scenes that carry their part.
  const focusOf = part === "evidence" ? showsEvidence : part === "footage" ? hasCoveredShots : null;
  const focusCount = focusOf ? entries.filter(focusOf).length : 0;
  const shownEntries =
    focusOf && sceneFilter === "focus" ? entries.filter(focusOf) : entries;

  const notes: StepNote[] = [
    ...(data?.target_min_seconds != null && data.target_max_seconds != null
      ? [
          {
            key: "lengths",
            text: `Shots are asked to stay between ${data.target_min_seconds} and ${data.target_max_seconds} s. A scene whose timeline has a problem is planned again by itself, up to ${data.replan_max_tries} ${data.replan_max_tries === 1 ? "time" : "times"}.`,
          },
        ]
      : []),
    ...skipped.map((item) => ({
      tone: "warning" as const,
      key: item.scene_id,
      text: `Not started: ${item.title}: ${item.reason}`,
    })),
  ];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Shot plans"
        help={stepHelp("shot_plans")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={notes}
        primary={
          <PaidButton
            cost={{ paidJobs: allCount }}
            confirm={{
              title: `Generate the shot plans of ${allCount} ${allCount === 1 ? "scene" : "scenes"}?`,
              body: "The model plans each scene that is not planned or is out of date. A scene whose timeline has a problem is planned again by itself, a few times at most. Plans you wrote are left alone.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => planAll.mutate()}
            loading={planAll.isPending}
            disabled={isLoading || isError || busy || projectBlocked || allCount === 0}
          >
            {bulkGenerateLabel(anyMade, allCount)}
          </PaidButton>
        }
      />
      {focusOf && entries.length > 0 && (
        <StepToolbar
          filters={{
            label: "Filter the scenes",
            value: sceneFilter,
            onChange: setSceneFilter,
            options: [
              {
                value: "focus",
                label: part === "evidence" ? "With evidence" : "With covered shots",
                count: focusCount,
              },
              { value: "all", label: "All scenes", count: entries.length },
            ],
          }}
        />
      )}
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the shot plans"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {focusOf && sceneFilter === "focus" && entries.length > 0 && focusCount === 0 && (
        <EmptyState
          size="sm"
          title={
            part === "evidence"
              ? "No scene's plan shows evidence."
              : "No scene has shots covered by footage."
          }
          action={
            <Button variant="default" size="xs" onClick={() => setSceneFilter("all")}>
              Show all scenes
            </Button>
          }
        />
      )}
      {shownEntries.length > 0 && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            {shownEntries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                opened={entry.id === openSceneId}
                onToggle={() =>
                  setOpenSceneId((current) =>
                    current === entry.id ? null : entry.id,
                  )
                }
                events={
                  sceneEvents?.entries.find((item) => item.id === entry.id)
                    ?.events ?? null
                }
                units={
                  speechUnits?.entries.find((item) => item.id === entry.id)
                    ?.units ?? null
                }
                audio={
                  speechAudio?.scenes.find((item) => item.scene_id === entry.id)
                    ?.units ?? []
                }
                characterNames={characterNames}
                projectBlocked={projectBlocked}
                replanMaxTries={data?.replan_max_tries ?? 0}
                busy={busy}
                onPlan={() =>
                  entry.needs_confirmation
                    ? setConfirming(entry)
                    : confirmThen(
                        {
                          title: `${entry.shots !== null ? "Regenerate" : "Generate"} the shot plan of ${entry.title}?`,
                          body: "The model plans the shots of this scene. A scene whose timeline has a problem is planned again by itself, a few times at most. The earlier plan stays in its versions.",
                          cost: { paidJobs: 1 },
                          confirmLabel: entry.shots !== null ? "Regenerate" : "Generate",
                        },
                        () => planOne.mutate({ sceneId: entry.id, confirmReplaceManual: false }),
                      )
                }
                onFeedback={() => setFeedbackFor(entry)}
                saving={save.isPending}
                saveError={save.error}
                onStartEdit={() => save.reset()}
                onSave={(plan, done) =>
                  save.mutate({ sceneId: entry.id, plan }, { onSuccess: done })
                }
                onOpenShot={opener.inWorkspace ? (shotId) => opener.open(entry.id, shotId, "overview") : undefined}
              />
            ))}
          </Stack>
        </Paper>
      )}
      <RegenerateDialog
        opened={feedbackFor !== null}
        title={`Regenerate the shot plan of ${feedbackFor?.title ?? "this scene"} with a note`}
        description="The model reads your note with the version you see now and writes the shot plan of this scene again. The step's fixed instructions and checks still apply, and the earlier versions stay."
        note="required"
        initialNote={feedbackFor?.version?.feedback ?? ""}
        notice={feedbackFor?.needs_confirmation ? "The newest version was written by you." : undefined}
        overwrite={feedbackFor?.needs_confirmation ? OVERWRITE_OWN_VERSION : undefined}
        cost={{ paidJobs: 1 }}
        onClose={() => setFeedbackFor(null)}
        onSubmit={(text = "") => {
          if (feedbackFor !== null) {
            planOne.mutate({
              sceneId: feedbackFor.id,
              confirmReplaceManual: feedbackFor.needs_confirmation,
              feedback: text,
            });
          }
          setFeedbackFor(null);
        }}
      />
      <ReplaceManualModal
        opened={confirming !== null}
        title="Regenerate this scene's shot plan?"
        what={`The newest shot plan of ${confirming?.title ?? "this scene"}`}
        confirmLabel="Regenerate"
        cost={{ paidJobs: 1 }}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) {
            planOne.mutate({ sceneId: confirming.id, confirmReplaceManual: true });
          }
          setConfirming(null);
        }}
      />
    </Stack>
  );
}
