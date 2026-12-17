import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Collapse,
  Group,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import { useSceneDefinitions } from "../../api/sceneDefinitions";
import { useSceneEvents } from "../../api/sceneEvents";
import { anySceneActive, shotsNotLoaded } from "../../api/sceneQuery";
import {
  useCheckAllContinuity,
  useCheckSceneContinuity,
  useRepairCut,
  useShotContinuity,
  type ContinuityMismatch,
  type SceneContinuity,
  type ShotContinuityFlag,
} from "../../api/shotContinuity";
import {
  useDefineAllShots,
  useDefineOneShot,
  useDefineSceneShots,
  useSaveShotDefinition,
  useShotDefinitions,
  type SceneShotDefinitions,
  type ShotDefinitionEntry,
  type ShotDefinitionInput,
} from "../../api/shotDefinitions";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ArtifactViewer } from "./ArtifactViewer";
import { FeedbackBadge } from "./FeedbackBadge";
import { OVERWRITE_OWN_VERSION, RegenerateDialog } from "../../ui/RegenerateDialog";
import { PromptHoverCard } from "./PromptHoverCard";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneSection } from "./SceneSection";
import { ShotDefinitionEditor } from "./ShotDefinitionEditor";
import { ShotDefinitionView } from "./ShotDefinitionView";
import { CostIcon } from "../../ui/CostLine";
import { PaidButton } from "../../ui/PaidButton";
import { StatusBadge, toStatus } from "../../ui/status";
import { formatSeconds } from "../../format";
import { bulkGenerateLabel } from "./bulkGenerate";
import { confirmThen } from "../../ui/confirmAction";
import { EmptyState } from "../../ui/EmptyState";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar, type StepNote } from "../../ui/step";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { stepHelp } from "../../help";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { useShotOpener } from "./shot/shotItem";

/**
 * Which step the panel is open for. The continuity step opens the same scenes, led by the check:
 * its button first, and the scenes whose cuts or looks do not line up. Without it (the classic
 * view) the definitions lead and every scene shows.
 */
export type ShotDefinitionsPart = "definitions" | "continuity";

type ShotDefinitionsPanelProps = {
  projectId: number;
  part?: ShotDefinitionsPart;
};

/** The continuity step's scene filter, in the address (`?scenes=all`). */
const CONTINUITY_SCENES_PARAM = urlParam.oneOf(["problems", "unchecked", "all"] as const, "problems");
type ContinuityFilter = "problems" | "unchecked" | "all";

/** A scene whose continuity needs a look: cuts or looks that do not line up, or a check going on. */
function continuityNeedsLook(scene: SceneContinuity | undefined): boolean {
  return (
    scene !== undefined &&
    (scene.status === "mismatches" ||
      scene.status === "checking" ||
      scene.status === "reconciling" ||
      scene.look_mismatches.length > 0)
  );
}

/** What the user is asked to confirm: defining a shot again, or repairing a cut. */
type Confirming =
  | { kind: "define"; sceneId: string; shotId: string }
  | { kind: "repair"; sceneId: string; boundaryId: string; label: string };

/** A boundary's side as a person reads it: a shot's id, or the scene's start or end. */
function boundaryName(side: string): string {
  if (side === "previous_scene") return "the end of the scene before";
  if (side === "scene_start") return "the scene's start";
  if (side === "scene_end") return "the scene's end";
  return `shot ${side}`;
}

type ShotRowProps = {
  entry: ShotDefinitionEntry;
  /** Where this shot's continuity stands; undefined until the continuity state has loaded. */
  continuity: ShotContinuityFlag | undefined;
  characterNames: Record<string, string>;
  /** True when the whole scene cannot be defined; the reason is shown once, on the scene. */
  sceneBlocked: boolean;
  busy: boolean;
  onDefine: () => void;
  onFeedback: () => void;
  /** The ids of the scene's characters, for the editor's choices. */
  sceneCharacterIds: string[];
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (definition: ShotDefinitionInput, done: () => void) => void;
  /** Opens the shot in the inspector (the workspace, UX-020); the classic view unfolds it here. */
  onOpen?: () => void;
};

/**
 * One shot: its status, why it is out of date, the job's failure, and its specification, which
 * can be edited by hand.
 */
function ShotRow({
  entry,
  continuity,
  characterNames,
  sceneBlocked,
  busy,
  onDefine,
  onFeedback,
  sceneCharacterIds,
  saving,
  saveError,
  onStartEdit,
  onSave,
  onOpen,
}: ShotRowProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const { shot, job } = entry;
  const active = isJobActive(job);
  const defined = entry.status !== "not_defined";
  const reason = sceneBlocked || active ? null : entry.blocked_reason;

  return (
    <Stack gap={4}>
      <Group align="flex-start" wrap="nowrap" gap="sm">
        <Badge
          variant="outline"
          color="gray"
          miw={64}
          style={{ flexShrink: 0, textTransform: "none" }}
        >
          {shot.id}
        </Badge>
        <Stack gap={2} style={{ flexGrow: 1 }}>
          <Group gap="xs">
            <StatusBadge status={toStatus(entry.status)} />
            {entry.version !== null && (
              <PromptHoverCard jobId={entry.version.job_id} source={entry.version.source}>
                <Badge variant="light" style={{ cursor: "help" }}>
                  v{entry.version.version}
                </Badge>
              </PromptHoverCard>
            )}
            <FeedbackBadge text={entry.version?.feedback} />
            <Badge variant="light" color="gray">
              {formatSeconds(shot.duration_seconds)}
            </Badge>
            {continuity?.redefined_round != null && (
              <Badge
                variant="light"
                color="grape"
                title="This version was written by a continuity repair, to line up with its neighbour"
                style={{ textTransform: "none" }}
              >
                Repaired for continuity
                {continuity.redefined_round > 0
                  ? ` (round ${continuity.redefined_round})`
                  : ""}
              </Badge>
            )}
            {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
            <Text size="sm" style={{ wordBreak: "break-word" }}>
              {shot.description}
            </Text>
          </Group>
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
          {job?.status === "failed" && (
            <Alert color="red" p="xs" title="The last definition failed">
              {job.error ?? "The job failed."}
            </Alert>
          )}
        </Stack>
        <Group gap="xs" justify="flex-end" maw={420} style={{ flexShrink: 0 }}>
          {onOpen && (
            <Button
              size="compact-xs"
              variant="default"
              leftSection={<Icons.open size={ICON_SIZE.inline} />}
              onClick={onOpen}
            >
              Open
            </Button>
          )}
          {!onOpen && entry.definition !== null && (
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide the specification" : "Show the specification"}
            </Button>
          )}
          {!onOpen && entry.definition !== null && (
            <Button
              size="compact-xs"
              variant="default"
              disabled={editing || active || busy}
              onClick={() => {
                onStartEdit();
                setOpen(false);
                setEditing(true);
              }}
            >
              Edit
            </Button>
          )}
          <Button
            size="compact-xs"
            variant="default"
            loading={active}
            disabled={!entry.can_run || busy || editing}
            onClick={onDefine}
            rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
          >
            {defined ? "Regenerate" : "Generate"}
          </Button>
          {!onOpen && entry.definition !== null && (
            <Button
              size="compact-xs"
              variant="default"
              title="Regenerate this shot's definition, with a note from you for the model"
              disabled={!entry.can_run || busy || editing}
              onClick={onFeedback}
              rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
            >
              Regenerate with a note…
            </Button>
          )}
        </Group>
      </Group>
      {editing && entry.definition !== null && (
        <Paper withBorder p="md" radius="sm">
          <ShotDefinitionEditor
            initial={entry.definition}
            staging={entry.staging ?? null}
            innerPlace={entry.inner_place ?? null}
            sceneCharacterIds={sceneCharacterIds}
            characterNames={characterNames}
            saving={saving}
            error={saveError}
            onSave={(definition, saved) =>
              onSave(definition, () => {
                saved();
                setEditing(false);
              })
            }
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {entry.definition !== null && entry.version !== null && !editing && (
        <Collapse expanded={open}>
          <ArtifactViewer
            title={`Specification of ${shot.id}`}
            version={entry.version.version}
            source={entry.version.source}
            jobId={entry.version.job_id}
            createdAt={entry.version.created_at}
          >
            <ShotDefinitionView
              definition={entry.definition}
              staging={entry.staging ?? null}
              innerPlace={entry.inner_place ?? null}
              characterNames={characterNames}
            />
          </ArtifactViewer>
        </Collapse>
      )}
    </Stack>
  );
}

type SceneRowProps = {
  projectId: number;
  scene: SceneShotDefinitions;
  opened: boolean;
  onToggle: () => void;
  /** The scene's continuity; undefined until the continuity state has loaded. */
  continuity: SceneContinuity | undefined;
  /** "Scene 3: The cellar" of the scene this one continues straight from, or null. */
  previousSceneLabel: string | null;
  characterNames: Record<string, string>;
  projectBlocked: boolean;
  busy: boolean;
  onDefineScene: () => void;
  onDefineShot: (shotId: string) => void;
  onFeedbackShot: (entry: ShotDefinitionEntry) => void;
  onCheckContinuity: () => void;
  onRepairCut: (mismatch: ContinuityMismatch) => void;
  sceneCharacterIds: string[];
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (
    shotId: string,
    definition: ShotDefinitionInput,
    done: () => void,
  ) => void;
  /** Opens a shot in the inspector (the workspace, UX-020). */
  onOpenShot?: (shotId: string) => void;
};

/** The continuity of one scene: its status and the button. The cuts that fail are shown between the shots. */
function ContinuityLine({
  continuity,
  busy,
  onCheck,
}: {
  continuity: SceneContinuity;
  busy: boolean;
  onCheck: () => void;
}) {
  const status = toStatus(continuity.status);
  const running = status === "running";
  // The continuity's own words: the badge sits next to the scene's other badges.
  const label =
    continuity.status === "reconciling"
      ? `Repairing cuts (round ${continuity.round} of ${continuity.max_rounds})`
      : continuity.status === "checking"
        ? "Checking continuity"
        : continuity.status === "mismatches"
          ? `${continuity.mismatches.length} continuity ${
              continuity.mismatches.length === 1 ? "mismatch" : "mismatches"
            }`
          : continuity.status === "consistent"
            ? "Continuity checked"
            : "Continuity not checked";
  return (
    <Stack gap={4}>
      <Group gap="xs">
        <StatusBadge status={status} label={label} />
        {continuity.status === "mismatches" &&
          continuity.round_limit_reached && (
            <Text size="xs" c="dimmed">
              The {continuity.max_rounds} automatic rounds are used.
            </Text>
          )}
        {continuity.job?.status === "failed" && !running && (
          <Text size="xs" c="red">
            The last check failed: {continuity.job.error ?? "the job failed."}
          </Text>
        )}
        <Button
          size="compact-xs"
          variant="default"
          loading={running}
          disabled={!continuity.can_run || busy}
          onClick={onCheck}
          rightSection={<CostIcon cost={{ paidJobs: 1 }} size={12} />}
        >
          Check continuity
        </Button>
      </Group>
      {!continuity.can_run && !running && continuity.blocked_reason && (
        <Text size="xs" c="dimmed">
          {continuity.blocked_reason}
        </Text>
      )}
    </Stack>
  );
}

type CutRowProps = {
  mismatch: ContinuityMismatch;
  busy: boolean;
  onRepair: () => void;
};

/**
 * A cut that does not line up, shown where the cut is: between the two shots (or before the
 * first shot, or after the last one, for the scene's start and end). The problem belongs to
 * the cut, so it is repaired from here.
 */
function CutRow({ mismatch, busy, onRepair }: CutRowProps) {
  const { job } = mismatch;
  const active = isJobActive(job);
  return (
    <Alert
      color="orange"
      p="xs"
      title={`Does not line up: ${boundaryName(mismatch.before)} to ${boundaryName(mismatch.after)}`}
    >
      <Stack gap={4}>
        <Text size="sm" style={{ wordBreak: "break-word" }}>
          {mismatch.problem}
        </Text>
        {job?.status === "failed" && (
          <Text size="xs" c="red">
            The last repair failed: {job.error ?? "the job failed."}
          </Text>
        )}
        {!mismatch.can_repair && !active && mismatch.blocked_reason && (
          <Text size="xs" c="dimmed">
            {mismatch.blocked_reason}
          </Text>
        )}
        <Group gap="xs">
          <Button
            size="compact-xs"
            variant="default"
            loading={active}
            disabled={!mismatch.can_repair || busy}
            onClick={onRepair}
            rightSection={<CostIcon cost={{ paidJobs: 1 }} size={12} />}
          >
            Fix this cut
          </Button>
          {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        </Group>
      </Stack>
    </Alert>
  );
}

/** One scene: how many of its shots are defined, why they cannot be, and its shots. */
function SceneRow({
  projectId,
  scene,
  opened,
  onToggle,
  continuity,
  previousSceneLabel,
  characterNames,
  projectBlocked,
  busy,
  onDefineScene,
  onDefineShot,
  onFeedbackShot,
  onCheckContinuity,
  onRepairCut,
  sceneCharacterIds,
  saving,
  saveError,
  onStartEdit,
  onSave,
  onOpenShot,
}: SceneRowProps) {
  const { total, by_status: byStatus, active, todo } = scene.summary;
  const defined = byStatus.defined ?? 0;
  const outOfDate = byStatus.out_of_date ?? 0;
  const reason = projectBlocked ? null : scene.blocked_reason;
  // The cuts that do not line up, each shown at its place: the start of the scene before the
  // first shot, every other cut after the shot it follows (the scene's end after the last).
  const mismatches = continuity?.mismatches ?? [];
  const cutRow = (item: ContinuityMismatch) => (
    <CutRow
      key={item.id}
      mismatch={item}
      busy={busy}
      onRepair={() => onRepairCut(item)}
    />
  );

  return (
    <SceneSection
      index={scene.index}
      runScene={{ projectId, sceneId: scene.id }}
      title={scene.title}
      opened={opened}
      onToggle={onToggle}
      loading={shotsNotLoaded(scene)}
      badges={
        <>
          {scene.plan_version !== null ? (
            <Badge
              variant="light"
              color="gray"
              title="The version of the scene's shot plan the shots are read from"
            >
              {defined} of {total} done
            </Badge>
          ) : (
            <StatusBadge status="waiting" detail="The scene's shots are not planned yet." />
          )}
          {active > 0 && <StatusBadge status="running" label={`${active} running`} />}
          {outOfDate > 0 && <StatusBadge status="out_of_date" label={`${outOfDate} out of date`} />}
        </>
      }
      note={
        <>
          {reason !== null && (
            <Text size="xs" c="dimmed">
              {reason}
            </Text>
          )}
          {previousSceneLabel !== null && (
            <Text size="xs" c="dimmed">
              Continues straight from {previousSceneLabel}: its first cut is
              checked against that scene's last shot.
            </Text>
          )}
          {(continuity?.look_mismatches ?? []).map((item) => (
            <Text key={item.character_id} size="xs" c="orange">
              {characterNames[item.character_id] ?? item.character_id} wears a
              different look than at the end of the scene before (
              {item.previous_look}, now {item.look}). Regenerate this scene&apos;s
              shots with a note, or change the look.
            </Text>
          ))}
          {continuity !== undefined && total > 0 && (
            <ContinuityLine
              continuity={continuity}
              busy={busy}
              onCheck={onCheckContinuity}
            />
          )}
        </>
      }
      actions={
        <Button
          size="compact-sm"
          variant="default"
          loading={active > 0}
          disabled={!scene.can_run || busy || todo === 0}
          onClick={onDefineScene}
          rightSection={
            todo > 0 ? <CostIcon cost={{ paidCalls: todo }} size={12} /> : undefined
          }
        >
          {bulkGenerateLabel(defined + outOfDate > 0, todo)}
        </Button>
      }
    >
      {mismatches
        .filter(
          (item) =>
            item.before === "scene_start" || item.before === "previous_scene",
        )
        .map(cutRow)}
      {scene.shots.map((entry) => (
        <Stack key={entry.shot.id} gap="sm">
          <ShotRow
            entry={entry}
            continuity={continuity?.shots.find(
              (flag) => flag.shot_id === entry.shot.id,
            )}
            characterNames={characterNames}
            sceneBlocked={scene.blocked_reason !== null}
            busy={busy}
            onDefine={() => onDefineShot(entry.shot.id)}
            onFeedback={() => onFeedbackShot(entry)}
            sceneCharacterIds={sceneCharacterIds}
            saving={saving}
            saveError={saveError}
            onStartEdit={onStartEdit}
            onSave={(definition, done) =>
              onSave(entry.shot.id, definition, done)
            }
            onOpen={onOpenShot ? () => onOpenShot(entry.shot.id) : undefined}
          />
          {mismatches.filter((item) => item.before === entry.shot.id).map(cutRow)}
        </Stack>
      ))}
    </SceneSection>
  );
}

/**
 * The Shot Definition stage: one model call per shot turns its skeleton into a full cinematic
 * specification. A scene's shots can only be defined once its shot plan is current and ready
 * for generation and the looks and states are resolved. **Generate missing** covers every such shot
 * whose definition is missing or out of date.
 */
export function ShotDefinitionsPanel({ projectId, part = "definitions" }: ShotDefinitionsPanelProps) {
  // Only the shots of one scene are loaded and shown at a time; every scene is listed closed.
  const [openSceneId, setOpenSceneId] = useState<string | null>(null);
  const [continuityFilter, setContinuityFilter] = useUrlParam("scenes", CONTINUITY_SCENES_PARAM);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useShotDefinitions(
    projectId,
    openSceneId,
  );
  const defineAll = useDefineAllShots(projectId);
  const defineScene = useDefineSceneShots(projectId);
  const defineOne = useDefineOneShot(projectId);
  const checkAll = useCheckAllContinuity(projectId);
  const checkScene = useCheckSceneContinuity(projectId);
  const repairCut = useRepairCut(projectId);
  const save = useSaveShotDefinition(projectId);
  const opener = useShotOpener();
  // Characters are shown by name; the event list already carries them for its own panel.
  const sceneEvents = useSceneEvents(projectId).data;
  // Which characters each scene has, for the editor's choices.
  const sceneDefinitions = useSceneDefinitions(projectId).data;
  // A shot or a cut waiting for "yes, write over what I wrote".
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  // The shot the user is writing a note about.
  const [feedbackFor, setFeedbackFor] = useState<{
    sceneId: string;
    entry: ShotDefinitionEntry;
  } | null>(null);

  const entries = data?.entries ?? [];
  // A check follows the last shot of a scene to be defined, so the continuity is asked again
  // while any shot is being defined.
  const definitionsActive = anySceneActive(entries);
  const continuity = useShotContinuity(projectId, definitionsActive).data;
  const continuityByScene = new Map(
    (continuity?.entries ?? []).map((scene) => [scene.id, scene]),
  );
  // "Scene 3: The cellar" for the scene a scene continues straight from.
  const previousLabel = (sceneId: string | null | undefined): string | null => {
    const previous = sceneId ? continuityByScene.get(sceneId) : undefined;
    return previous ? `Scene ${previous.index}: ${previous.title}` : null;
  };
  const busy =
    defineAll.isPending ||
    defineScene.isPending ||
    defineOne.isPending ||
    checkAll.isPending ||
    checkScene.isPending ||
    repairCut.isPending;
  // What "Check all continuity" would start: scenes that can be checked and are not consistent.
  const checkAllCount = (continuity?.entries ?? []).filter(
    (scene) => scene.can_run && scene.status !== "consistent",
  ).length;
  const checkSkipped = checkAll.data?.skipped ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const characterNames = Object.fromEntries(
    (sceneEvents?.characters ?? []).map((character) => [
      character.id,
      character.name,
    ]),
  );
  // What "Generate missing" would start: the shots of scenes that may run and are not defined and current.
  const allCount = entries.reduce((sum, scene) => sum + scene.summary.todo, 0);
  const anyMade = entries.some(
    (scene) => (scene.summary.by_status.defined ?? 0) + (scene.summary.by_status.out_of_date ?? 0) > 0,
  );
  // A scene that was skipped, and a shot the user wrote (it is only redefined by its own
  // button). The other shot-level skips ("already defined") are not worth showing.
  const manualShots = new Set(
    entries.flatMap((scene) =>
      scene.summary.manual_shot_ids.map((shotId) => `${scene.id}/${shotId}`),
    ),
  );
  const skipped = [
    ...(defineAll.data?.skipped ?? []),
    ...(defineScene.data?.skipped ?? []),
  ].filter(
    (item) =>
      item.shot_id === null || manualShots.has(`${item.scene_id}/${item.shot_id}`),
  );

  const continuityStep = part === "continuity";
  const continuityOf = (sceneId: string) => continuityByScene.get(sceneId);
  const filterCounts: Record<ContinuityFilter, number> = {
    problems: entries.filter((scene) => continuityNeedsLook(continuityOf(scene.id))).length,
    unchecked: entries.filter((scene) => continuityOf(scene.id)?.status === "not_checked").length,
    all: entries.length,
  };
  const shownEntries = !continuityStep
    ? entries
    : entries.filter((scene) =>
        continuityFilter === "problems"
          ? continuityNeedsLook(continuityOf(scene.id))
          : continuityFilter === "unchecked"
            ? continuityOf(scene.id)?.status === "not_checked"
            : true,
      );

  const notes: StepNote[] = [
    ...checkSkipped.map((item) => ({
      tone: "warning" as const,
      key: `check/${item.scene_id}`,
      text: `Continuity not checked: ${item.title}: ${item.reason}`,
    })),
    ...skipped.map((item) => ({
      tone: "warning" as const,
      key: `define/${item.scene_id}/${item.shot_id}`,
      text: `Not started: ${item.title}${item.shot_id !== null ? `, ${item.shot_id}` : ""}: ${item.reason}`,
    })),
  ];

  const checkAllButton = (
    <PaidButton
      variant={continuityStep ? "filled" : "default"}
      cost={{ paidJobs: checkAllCount }}
      confirm={{
        title: `Check the continuity of ${checkAllCount} ${checkAllCount === 1 ? "scene" : "scenes"}?`,
        body: "The model checks that each shot starts where the one before it ends. A scene with cuts that do not line up is repaired in a few rounds at most.",
        confirmLabel: "Check",
      }}
      onConfirm={() => checkAll.mutate()}
      loading={checkAll.isPending}
      disabled={isLoading || isError || busy || projectBlocked || checkAllCount === 0}
    >
      Check all continuity
    </PaidButton>
  );
  const defineAllButton = (
    <PaidButton
      variant={continuityStep ? "default" : "filled"}
      cost={{ paidCalls: allCount }}
      confirm={{
        title: `Generate ${allCount} shot ${allCount === 1 ? "definition" : "definitions"}?`,
        body: "The model describes each shot that is not defined or is out of date. Shots you wrote are left alone. Once a scene's shots are all defined, its continuity is checked, which adds calls.",
        confirmLabel: "Generate",
      }}
      onConfirm={() => defineAll.mutate()}
      loading={defineAll.isPending}
      disabled={isLoading || isError || busy || projectBlocked || allCount === 0}
    >
      {bulkGenerateLabel(anyMade, allCount)}
    </PaidButton>
  );

  return (
    <Stack gap="sm">
      <PanelHeader
        title={continuityStep ? "Shot continuity" : "Shot definitions"}
        help={stepHelp(continuityStep ? "shot_continuity" : "shot_definitions")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={notes}
        primary={continuityStep ? checkAllButton : defineAllButton}
        secondary={continuityStep ? defineAllButton : checkAllButton}
      />
      {continuityStep && entries.length > 0 && (
        <StepToolbar
          filters={{
            label: "Filter the scenes",
            value: continuityFilter,
            onChange: setContinuityFilter,
            options: [
              { value: "problems", label: "Do not line up", count: filterCounts.problems },
              { value: "unchecked", label: "Not checked", count: filterCounts.unchecked },
              { value: "all", label: "All scenes", count: filterCounts.all },
            ],
          }}
        />
      )}
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the shot definitions"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {continuityStep && entries.length > 0 && shownEntries.length === 0 && (
        <EmptyState
          size="sm"
          title={
            continuityFilter === "problems"
              ? "Every checked scene lines up."
              : "Every scene has been checked."
          }
          action={
            <Button variant="default" size="xs" onClick={() => setContinuityFilter("all")}>
              Show all scenes
            </Button>
          }
        />
      )}
      {shownEntries.length > 0 && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            {shownEntries.map((scene) => (
              <SceneRow
                key={scene.id}
                projectId={projectId}
                scene={scene}
                opened={scene.id === openSceneId}
                onToggle={() =>
                  setOpenSceneId((current) =>
                    current === scene.id ? null : scene.id,
                  )
                }
                continuity={continuityByScene.get(scene.id)}
                previousSceneLabel={previousLabel(
                  continuityByScene.get(scene.id)?.previous_scene_id,
                )}
                characterNames={characterNames}
                projectBlocked={projectBlocked}
                busy={busy}
                onDefineScene={() =>
                  confirmThen(
                    {
                      title: `Generate the missing shot definitions of ${scene.title}?`,
                      body: "The model describes each shot of this scene that is not defined or is out of date. Shots you wrote are left alone.",
                      cost: { paidCalls: scene.summary.todo },
                      confirmLabel: "Generate",
                    },
                    () => defineScene.mutate(scene.id),
                  )
                }
                onDefineShot={(shotId) => {
                  const shotEntry = scene.shots.find((shot) => shot.shot.id === shotId);
                  const again = shotEntry !== undefined && shotEntry.status !== "not_defined";
                  return shotEntry?.needs_confirmation
                    ? setConfirming({ kind: "define", sceneId: scene.id, shotId })
                    : confirmThen(
                        {
                          title: `${again ? "Regenerate" : "Generate"} the definition of ${shotId}?`,
                          body: "The model describes this shot. An earlier definition stays in its versions.",
                          cost: { paidCalls: 1 },
                          confirmLabel: again ? "Regenerate" : "Generate",
                        },
                        () =>
                          defineOne.mutate({
                            sceneId: scene.id,
                            shotId,
                            confirmReplaceManual: false,
                          }),
                      );
                }}
                onFeedbackShot={(entry) =>
                  setFeedbackFor({ sceneId: scene.id, entry })
                }
                onCheckContinuity={() =>
                  confirmThen(
                    {
                      title: `Check the continuity of ${scene.title}?`,
                      body: "The model checks that each shot starts where the one before it ends. Cuts that do not line up are repaired in a few rounds at most.",
                      cost: { paidJobs: 1 },
                      confirmLabel: "Check",
                    },
                    () => checkScene.mutate(scene.id),
                  )
                }
                onRepairCut={(mismatch) =>
                  mismatch.needs_confirmation
                    ? setConfirming({
                        kind: "repair",
                        sceneId: scene.id,
                        boundaryId: mismatch.id,
                        label: `${boundaryName(mismatch.before)} to ${boundaryName(mismatch.after)}`,
                      })
                    : confirmThen(
                        {
                          title: "Fix this cut?",
                          body: `The model sees the shots at the cut ${boundaryName(mismatch.before)} to ${boundaryName(mismatch.after)} and changes the one that needs it, in a few rounds at most.`,
                          cost: { paidJobs: 1 },
                          confirmLabel: "Fix the cut",
                        },
                        () =>
                          repairCut.mutate({
                            sceneId: scene.id,
                            boundaryId: mismatch.id,
                            confirmReplaceManual: false,
                          }),
                      )
                }
                sceneCharacterIds={
                  sceneDefinitions?.entries.find((item) => item.id === scene.id)
                    ?.definition?.characters ?? []
                }
                saving={save.isPending}
                saveError={save.error}
                onStartEdit={() => save.reset()}
                onSave={(shotId, definition, done) =>
                  save.mutate(
                    { sceneId: scene.id, shotId, definition },
                    { onSuccess: done },
                  )
                }
                onOpenShot={
                  opener.inWorkspace
                    ? (shotId) => opener.open(scene.id, shotId, continuityStep ? "checks" : "definition")
                    : undefined
                }
              />
            ))}
          </Stack>
        </Paper>
      )}
      <RegenerateDialog
        opened={feedbackFor !== null}
        title={`Regenerate the definition of ${feedbackFor?.entry.shot.id ?? "this shot"} with a note`}
        description="The model reads your note with the version you see now and writes the definition of this shot again. The step's fixed instructions and checks still apply, and the earlier versions stay."
        note="required"
        initialNote={feedbackFor?.entry.version?.feedback ?? ""}
        notice={feedbackFor?.entry.needs_confirmation ? "The newest version was written by you." : undefined}
        overwrite={feedbackFor?.entry.needs_confirmation ? OVERWRITE_OWN_VERSION : undefined}
        cost={{ paidCalls: 1 }}
        onClose={() => setFeedbackFor(null)}
        onSubmit={(text = "") => {
          if (feedbackFor !== null) {
            defineOne.mutate({
              sceneId: feedbackFor.sceneId,
              shotId: feedbackFor.entry.shot.id,
              confirmReplaceManual: feedbackFor.entry.needs_confirmation,
              feedback: text,
            });
          }
          setFeedbackFor(null);
        }}
      />
      <ReplaceManualModal
        opened={confirming !== null}
        title={
          confirming?.kind === "repair"
            ? "Fix this cut?"
            : "Regenerate this shot's definition?"
        }
        what={
          confirming?.kind === "repair"
            ? `A shot at the cut ${confirming.label}`
            : `The newest definition of ${confirming?.shotId ?? "this shot"}`
        }
        confirmLabel={confirming?.kind === "repair" ? "Fix the cut" : "Regenerate"}
        cost={confirming?.kind === "repair" ? { paidJobs: 1 } : { paidCalls: 1 }}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming?.kind === "define") {
            defineOne.mutate({
              sceneId: confirming.sceneId,
              shotId: confirming.shotId,
              confirmReplaceManual: true,
            });
          } else if (confirming?.kind === "repair") {
            repairCut.mutate({
              sceneId: confirming.sceneId,
              boundaryId: confirming.boundaryId,
              confirmReplaceManual: true,
            });
          }
          setConfirming(null);
        }}
      />
    </Stack>
  );
}
