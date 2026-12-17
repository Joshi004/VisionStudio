import { useState } from "react";
import {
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
import { shotsNotLoaded } from "../../api/sceneQuery";
import {
  useSaveShotReferences,
  useSelectAllReferences,
  useSelectOneShotReferences,
  useSelectSceneReferences,
  useShotReferences,
  type ReferencePicture,
  type SceneShotReferences,
  type ShotReferenceEntry,
} from "../../api/shotReferences";
import { PromptHoverCard } from "./PromptHoverCard";
import { ReferencePictureCard } from "./ReferencePictureCard";
import { pictureLabel } from "./referencePictureFormat";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneSection } from "./SceneSection";
import { ShotReferencesEditor } from "./ShotReferencesEditor";
import { CostIcon } from "../../ui/CostLine";
import { PaidButton } from "../../ui/PaidButton";
import { confirmThen } from "../../ui/confirmAction";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { StatusBadge, toStatus } from "../../ui/status";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { useShotOpener } from "./shot/shotItem";

type ShotReferencesPanelProps = {
  projectId: number;
};

const FRAMING_LABELS: Record<string, string> = {
  close_up: "close-up",
  medium: "medium",
  wide: "wide",
};

/** One picture of the manifest, with its place in the order and why it was chosen. */
function Thumbnail({ picture }: { picture: ReferencePicture }) {
  return (
    <ReferencePictureCard picture={picture} caption={`${picture.order}. ${pictureLabel(picture)}`}>
      {picture.fallback && (
        <Text size="xs" c="dimmed">
          default look (fallback)
        </Text>
      )}
      {picture.reason != null && (
        <Text size="xs" c="dimmed" style={{ wordBreak: "break-word" }}>
          {picture.reason}
        </Text>
      )}
    </ReferencePictureCard>
  );
}

/** How the manifest was chosen, in a few words. */
function methodLabel(manifest: NonNullable<ShotReferenceEntry["manifest"]>) {
  if (manifest.method === "llm") {
    return "Picked by the model";
  }
  if (manifest.method === "manual") {
    return "Picked by you";
  }
  return manifest.fallback_reason != null
    ? "Picked by rule (model not used)"
    : "Picked by rule";
}

/** A reason that only says a shot is already done or being done: not worth an alert. */
function isRoutineSkip(reason: string): boolean {
  return reason.startsWith("Already") || reason.includes("being chosen");
}

type ShotRowProps = {
  entry: ShotReferenceEntry;
  busy: boolean;
  onSelect: () => void;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (labImageIds: number[], done: () => void) => void;
  /** Opens the shot in the inspector (the workspace, UX-020); the classic view unfolds it here. */
  onOpen?: () => void;
};

/**
 * One shot: its status, why it is out of date, and the pictures it is generated from, which can
 * be chosen by hand.
 */
function ShotRow({
  entry,
  busy,
  onSelect,
  saving,
  saveError,
  onStartEdit,
  onSave,
  onOpen,
}: ShotRowProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const { shot, manifest, version } = entry;
  const chosen = entry.status !== "not_selected";
  const choosing = isJobActive(entry.job);
  // The newest model job failed and nothing newer was stored: say why.
  const failed =
    entry.job?.status === "failed" && entry.status !== "selected"
      ? entry.job.error
      : null;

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
            {choosing ? (
              <StatusBadge status="running" detail={entry.job?.phase ?? "Choosing the pictures"} />
            ) : (
              <StatusBadge status={toStatus(entry.status)} />
            )}
            {version !== null && (
              <PromptHoverCard
                jobId={version.job_id}
                source={version.source}
                codeNote="Chosen by the fixed rule in code. No model was asked."
              >
                <Badge variant="light" style={{ cursor: "help" }}>
                  v{version.version}
                </Badge>
              </PromptHoverCard>
            )}
            {manifest !== null && (
              <Badge
                variant="light"
                color={manifest.method === "llm" ? "teal" : "gray"}
              >
                {methodLabel(manifest)}
              </Badge>
            )}
            {manifest !== null && (
              <Badge variant="light" color="gray">
                {FRAMING_LABELS[manifest.framing] ?? manifest.framing} framing,{" "}
                {manifest.references.length}{" "}
                {manifest.references.length === 1 ? "picture" : "pictures"}
              </Badge>
            )}
            <Text size="sm" style={{ wordBreak: "break-word" }}>
              {shot.description}
            </Text>
          </Group>
          {!entry.can_run && entry.blocked_reason !== null && (
            <Text size="xs" c="dimmed">
              {entry.blocked_reason}
            </Text>
          )}
          {failed !== null && (
            <Text size="xs" c="red">
              {failed}
            </Text>
          )}
          {manifest?.fallback_reason != null && (
            <Text size="xs" c="dimmed">
              The model was not used: {manifest.fallback_reason}
            </Text>
          )}
          {entry.reasons.map((text, index) => (
            <Text key={`${index}:${text}`} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {manifest?.notes.map((text, index) => (
            <Text key={`${index}:${text}`} size="xs" c="dimmed">
              {text}
            </Text>
          ))}
        </Stack>
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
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
          {!onOpen && manifest !== null && (
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide the references" : "Show the references"}
            </Button>
          )}
          {!onOpen && manifest !== null && (
            <Button
              size="compact-xs"
              variant="default"
              disabled={!entry.can_run || busy || choosing || editing}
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
            disabled={
              !entry.can_run || busy || editing || entry.status === "selected"
            }
            onClick={onSelect}
            rightSection={<CostIcon cost={{ paidCalls: 1, upTo: true }} size={12} />}
          >
            {chosen ? "Regenerate" : "Generate"}
          </Button>
        </Group>
      </Group>
      {editing && manifest !== null && (
        <Paper withBorder p="md" radius="sm">
          <ShotReferencesEditor
            manifest={manifest}
            saving={saving}
            error={saveError}
            onSave={(ids) => onSave(ids, () => setEditing(false))}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {manifest !== null && !editing && (
        <Collapse expanded={open}>
          <Group gap="md" align="flex-start" pt={4}>
            {manifest.references.map((picture) => (
              <Thumbnail key={picture.order} picture={picture} />
            ))}
          </Group>
        </Collapse>
      )}
    </Stack>
  );
}

type SceneRowProps = {
  projectId: number;
  scene: SceneShotReferences;
  opened: boolean;
  onToggle: () => void;
  busy: boolean;
  onSelectScene: () => void;
  onSelectShot: (shot: ShotReferenceEntry) => void;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (shotId: string, labImageIds: number[], done: () => void) => void;
  /** Opens a shot in the inspector (the workspace, UX-020). */
  onOpenShot?: (shotId: string) => void;
};

/**
 * One scene: how many of its shots have their references, and its shots. The counts come from
 * the scene's summary, so they show while the scene is closed and its shots are not loaded.
 */
function SceneRow({
  projectId,
  scene,
  opened,
  onToggle,
  busy,
  onSelectScene,
  onSelectShot,
  saving,
  saveError,
  onStartEdit,
  onSave,
  onOpenShot,
}: SceneRowProps) {
  const { total, by_status: byStatus, active, todo } = scene.summary;
  const chosen = byStatus.selected ?? 0;
  const outOfDate = byStatus.out_of_date ?? 0;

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
          <Badge variant="light" color="gray">
            {chosen} of {total} done
          </Badge>
          {active > 0 && (
            <StatusBadge status="running" label={`${active} running`} />
          )}
          {outOfDate > 0 && (
            <StatusBadge status="out_of_date" label={`${outOfDate} out of date`} />
          )}
        </>
      }
      actions={
        <Button
          size="compact-sm"
          variant="default"
          disabled={busy || todo === 0}
          onClick={onSelectScene}
          rightSection={
            todo > 0 ? <CostIcon cost={{ paidCalls: todo, upTo: true }} size={12} /> : undefined
          }
        >
          {chosen + outOfDate === 0 ? "Generate all" : `Generate missing (${todo})`}
        </Button>
      }
    >
      {scene.shots.map((entry) => (
        <ShotRow
          key={entry.shot.id}
          entry={entry}
          busy={busy}
          onSelect={() => onSelectShot(entry)}
          saving={saving}
          saveError={saveError}
          onStartEdit={onStartEdit}
          onSave={(ids, done) => onSave(entry.shot.id, ids, done)}
          onOpen={onOpenShot ? () => onOpenShot(entry.shot.id) : undefined}
        />
      ))}
    </SceneSection>
  );
}

/**
 * The Reference selection stage: for each defined shot, the smallest set of pictures it is
 * generated from. The language model chooses them from a catalog and says why, and code checks
 * the choice; the fixed rule (the framing of the shot gives the angles of each visible
 * character, taken from the look the scene uses, then the environment's picture, at most nine
 * in all) is the fallback and can be the only method (a setting). A shot's pictures are chosen
 * by themselves when it is defined.
 */
export function ShotReferencesPanel({ projectId }: ShotReferencesPanelProps) {
  // Only the shots of one scene are loaded and shown at a time; every scene is listed closed.
  const [openSceneId, setOpenSceneId] = useState<string | null>(null);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useShotReferences(
    projectId,
    openSceneId,
  );
  const selectAll = useSelectAllReferences(projectId);
  const selectScene = useSelectSceneReferences(projectId);
  const selectOne = useSelectOneShotReferences(projectId);
  const save = useSaveShotReferences(projectId);
  const opener = useShotOpener();
  // The shot whose pictures the user chose, waiting for "yes, choose them again".
  const [confirming, setConfirming] = useState<{
    sceneId: string;
    shotId: string;
  } | null>(null);

  const entries = data?.entries ?? [];
  const busy =
    selectAll.isPending || selectScene.isPending || selectOne.isPending;
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  // What "Generate missing" would do: the shots that may be chosen and have no current manifest.
  const allCount = entries.reduce((sum, scene) => sum + scene.summary.todo, 0);
  const noneMade = entries.every(
    (scene) => (scene.summary.by_status.selected ?? 0) + (scene.summary.by_status.out_of_date ?? 0) === 0,
  );
  const allLabel = noneMade ? "Generate all" : `Generate missing (${allCount})`;
  // The shots the last press could not do, with why (for example a missing picture).
  const skipped = [
    ...(selectAll.data?.skipped ?? []),
    ...(selectScene.data?.skipped ?? []),
    ...(selectOne.data?.skipped ?? []),
  ].filter((item) => item.shot_id !== null);
  // The shots the last press handed to the language model: their pictures appear as each ends.
  const queuedCount =
    (selectAll.data?.queued.length ?? 0) +
    (selectScene.data?.queued.length ?? 0) +
    (selectOne.data?.queued.length ?? 0);
  const choosingCount = entries.reduce(
    (sum, scene) => sum + scene.summary.active,
    0,
  );

  const notes: StepNote[] = [
    ...(queuedCount > 0 || choosingCount > 0
      ? [
          {
            key: "choosing",
            text: `${
              choosingCount > 0
                ? `${choosingCount} ${choosingCount === 1 ? "shot is" : "shots are"} being chosen with the language model. `
                : ""
            }Each shot's pictures appear when its model call ends.`,
          },
        ]
      : []),
    ...skipped
      .filter((item) => !isRoutineSkip(item.reason))
      .map((item) => ({
        tone: "warning" as const,
        key: `${item.scene_id}/${item.shot_id}`,
        text: `Not started: ${item.title}, ${item.shot_id}: ${item.reason}`,
      })),
  ];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Shot references"
        help={stepHelp("references")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={notes}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount, upTo: true }}
            confirm={{
              title: `Generate the pictures for ${allCount} ${allCount === 1 ? "shot" : "shots"}?`,
              body: "The language model chooses the pictures of each shot that has none or is out of date, one call per shot. Choices you made are left alone. With the model turned off in the settings, the fixed rule chooses at no cost.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => selectAll.mutate()}
            loading={selectAll.isPending}
            disabled={isLoading || isError || busy || projectBlocked || allCount === 0}
          >
            {allLabel}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the shot references"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {entries.length > 0 && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            {entries.map((scene) => (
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
                busy={busy}
                onSelectScene={() =>
                  confirmThen(
                    {
                      title: `Generate the pictures for the shots of ${scene.title}?`,
                      body: "The language model chooses the pictures of each shot of this scene that has none or is out of date. Choices you made are left alone. With the model turned off in the settings, the fixed rule chooses at no cost.",
                      cost: { paidCalls: scene.summary.todo, upTo: true },
                      confirmLabel: "Generate",
                    },
                    () => selectScene.mutate(scene.id),
                  )
                }
                onSelectShot={(shot) =>
                  shot.needs_confirmation
                    ? setConfirming({ sceneId: scene.id, shotId: shot.shot.id })
                    : confirmThen(
                        {
                          title: `${shot.status === "not_selected" ? "Generate" : "Regenerate"} the pictures for ${shot.shot.id}?`,
                          body: "The language model chooses this shot's pictures. An earlier choice stays in its versions. With the model turned off in the settings, the fixed rule chooses at no cost.",
                          cost: { paidCalls: 1, upTo: true },
                          confirmLabel: shot.status === "not_selected" ? "Generate" : "Regenerate",
                        },
                        () =>
                          selectOne.mutate({
                            sceneId: scene.id,
                            shotId: shot.shot.id,
                            confirmReplaceManual: false,
                          }),
                      )
                }
                saving={save.isPending}
                saveError={save.error}
                onStartEdit={() => save.reset()}
                onSave={(shotId, labImageIds, done) =>
                  save.mutate(
                    { sceneId: scene.id, shotId, labImageIds },
                    { onSuccess: done },
                  )
                }
                onOpenShot={opener.inWorkspace ? (shotId) => opener.open(scene.id, shotId, "references") : undefined}
              />
            ))}
          </Stack>
        </Paper>
      )}
      <ReplaceManualModal
        opened={confirming !== null}
        title="Regenerate the pictures?"
        what={`The newest choice of pictures for ${confirming?.shotId ?? "this shot"}`}
        confirmLabel="Regenerate"
        cost={{ paidCalls: 1, upTo: true }}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) {
            selectOne.mutate({ ...confirming, confirmReplaceManual: true });
          }
          setConfirming(null);
        }}
      />
    </Stack>
  );
}
