import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Code,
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
  useCompileAllPrompts,
  useCompileOnePrompt,
  useCompileScenePrompts,
  useSaveShotPrompt,
  useShotPrompts,
  type SceneShotPrompts,
  type ShotPromptEntry,
} from "../../api/shotPrompts";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { FeedbackBadge } from "./FeedbackBadge";
import { OVERWRITE_OWN_VERSION, RegenerateDialog } from "../../ui/RegenerateDialog";
import { PromptHoverCard } from "./PromptHoverCard";
import { PromptLegend } from "./PromptLegend";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneSection } from "./SceneSection";
import { ShotPromptEditor } from "./ShotPromptEditor";
import { CostIcon } from "../../ui/CostLine";
import { PaidButton } from "../../ui/PaidButton";
import { confirmThen } from "../../ui/confirmAction";
import { StatusBadge, toStatus } from "../../ui/status";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { useShotOpener } from "./shot/shotItem";

type ShotPromptsPanelProps = {
  projectId: number;
};

const FORMAT_LABELS: Record<string, string> = {
  reference: "Reference format (six parts)",
  generate: "Text format (three fields)",
};

type ShotRowProps = {
  entry: ShotPromptEntry;
  busy: boolean;
  onCompile: () => void;
  onFeedback: () => void;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (pieces: Record<string, string>, done: () => void) => void;
  /** Opens the shot in the inspector (the workspace, UX-020); the classic view unfolds it here. */
  onOpen?: () => void;
};

/**
 * One shot: its status, why it is out of date, and the prompt it is generated with, which can be
 * edited by hand.
 */
function ShotRow({
  entry,
  busy,
  onCompile,
  onFeedback,
  saving,
  saveError,
  onStartEdit,
  onSave,
  onOpen,
}: ShotRowProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const { shot, prompt, version, job } = entry;
  const compiled = entry.status !== "not_compiled";
  // A prompt made before the pieces were kept has none to edit: compiling it again gives it some.
  const editable = prompt !== null && Object.keys(prompt.pieces).length > 0;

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
            {version !== null && (
              <PromptHoverCard jobId={version.job_id} source={version.source}>
                <Badge variant="light" style={{ cursor: "help" }}>
                  v{version.version}
                </Badge>
              </PromptHoverCard>
            )}
            <FeedbackBadge text={version?.feedback} />
            {prompt !== null && (
              <Badge
                variant="light"
                color="gray"
                style={{ textTransform: "none" }}
              >
                {prompt.word_count} words
              </Badge>
            )}
            {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
            <Text size="sm" style={{ wordBreak: "break-word" }}>
              {shot.description}
            </Text>
          </Group>
          {prompt !== null && (
            <Text size="xs" c="dimmed">
              {FORMAT_LABELS[prompt.format] ?? prompt.format}: {prompt.endpoint}
            </Text>
          )}
          {prompt !== null && prompt.cuts.length > 0 && (
            <Text size="xs" c="dimmed">
              Rapid exchange:{" "}
              {prompt.cuts
                .map(
                  (cut) =>
                    `Shot ${cut.shot} at ${cut.cue} (${cut.audio_label}, ${cut.speaker})`,
                )
                .join("; ")}
              .
            </Text>
          )}
          {!entry.can_run && entry.blocked_reason !== null && (
            <Text size="xs" c="dimmed">
              {entry.blocked_reason}
            </Text>
          )}
          {entry.reasons.map((text, index) => (
            <Text key={`${index}:${text}`} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {job?.status === "failed" && (
            <Alert color="red" p="xs" title="The last try failed">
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
          {!onOpen && prompt !== null && (
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide the prompt" : "Show the prompt"}
            </Button>
          )}
          {!onOpen && prompt !== null && (
            <Button
              size="compact-xs"
              variant="default"
              title={
                editable
                  ? undefined
                  : "This prompt was made before its pieces were kept. Regenerate it to edit it."
              }
              disabled={
                !editable || !entry.can_run || busy || isJobActive(job) || editing
              }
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
            disabled={!entry.can_run || busy || editing}
            onClick={onCompile}
            rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
          >
            {compiled ? "Regenerate" : "Generate"}
          </Button>
          {!onOpen && prompt !== null && (
            <Button
              size="compact-xs"
              variant="default"
              title="Write this prompt again, with a note from you for the prompt writer"
              disabled={!entry.can_run || busy || isJobActive(job) || editing}
              onClick={onFeedback}
              rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
            >
              Regenerate with a note…
            </Button>
          )}
        </Group>
      </Group>
      {editing && prompt !== null && (
        <Paper withBorder p="md" radius="sm">
          <ShotPromptEditor
            prompt={prompt}
            saving={saving}
            error={saveError}
            onSave={(pieces) => onSave(pieces, () => setEditing(false))}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {prompt !== null && !editing && (
        <Collapse expanded={open}>
          <Stack gap="sm" pt={4}>
            {prompt.warnings.map((text, index) => (
              <Text key={`${index}:${text}`} size="xs" c="yellow">
                {text}
              </Text>
            ))}
            <PromptLegend prompt={prompt} />
            <Code
              block
              style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            >
              {prompt.prompt}
            </Code>
          </Stack>
        </Collapse>
      )}
    </Stack>
  );
}

type SceneRowProps = {
  projectId: number;
  scene: SceneShotPrompts;
  opened: boolean;
  onToggle: () => void;
  busy: boolean;
  onCompileScene: () => void;
  onCompileShot: (shot: ShotPromptEntry) => void;
  onFeedbackShot: (shot: ShotPromptEntry) => void;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  onSave: (
    shotId: string,
    pieces: Record<string, string>,
    done: () => void,
  ) => void;
  /** Opens a shot in the inspector (the workspace, UX-020). */
  onOpenShot?: (shotId: string) => void;
};

/**
 * One scene: how many of its shots have a prompt, and its shots. The counts come from the
 * scene's summary, so they show while the scene is closed and its shots are not loaded.
 */
function SceneRow({
  projectId,
  scene,
  opened,
  onToggle,
  busy,
  onCompileScene,
  onCompileShot,
  onFeedbackShot,
  saving,
  saveError,
  onStartEdit,
  onSave,
  onOpenShot,
}: SceneRowProps) {
  const { total, by_status: byStatus, active, todo } = scene.summary;
  const compiled = byStatus.compiled ?? 0;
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
            {compiled} of {total} done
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
          onClick={onCompileScene}
          rightSection={
            todo > 0 ? <CostIcon cost={{ paidCalls: todo }} size={12} /> : undefined
          }
        >
          {compiled + outOfDate === 0 ? "Generate all" : `Generate missing (${todo})`}
        </Button>
      }
    >
      {scene.shots.map((entry) => (
        <ShotRow
          key={entry.shot.id}
          entry={entry}
          busy={busy}
          onCompile={() => onCompileShot(entry)}
          onFeedback={() => onFeedbackShot(entry)}
          saving={saving}
          saveError={saveError}
          onStartEdit={onStartEdit}
          onSave={(pieces, done) => onSave(entry.shot.id, pieces, done)}
          onOpen={onOpenShot ? () => onOpenShot(entry.shot.id) : undefined}
        />
      ))}
    </SceneSection>
  );
}

/**
 * The prompts stage: for each shot with a planned request, the final prompt the video model
 * is given. A language model writes the creative pieces (the style, each subject, the summary,
 * the shot and the soundscape) and code writes everything else: the headings, the labels, the
 * lines that say how each picture and audio is used, who does not speak, and "N/A" for music.
 * A shot's prompt is compiled by itself when its request is planned, and can be edited by hand.
 */
export function ShotPromptsPanel({ projectId }: ShotPromptsPanelProps) {
  // Only the shots of one scene are loaded and shown at a time; every scene is listed closed.
  const [openSceneId, setOpenSceneId] = useState<string | null>(null);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useShotPrompts(
    projectId,
    openSceneId,
  );
  const compileAll = useCompileAllPrompts(projectId);
  const compileScene = useCompileScenePrompts(projectId);
  const compileOne = useCompileOnePrompt(projectId);
  const save = useSaveShotPrompt(projectId);
  const opener = useShotOpener();
  // The shot whose newest prompt the user wrote, waiting for "yes, compile it again".
  const [confirming, setConfirming] = useState<{
    sceneId: string;
    shotId: string;
  } | null>(null);
  // The shot the user is writing a note about.
  const [feedbackFor, setFeedbackFor] = useState<{
    sceneId: string;
    entry: ShotPromptEntry;
  } | null>(null);

  const entries = data?.entries ?? [];
  const busy =
    compileAll.isPending || compileScene.isPending || compileOne.isPending;
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  // What "Generate missing" would do: the shots that may be made and have no current prompt.
  const allCount = entries.reduce((sum, scene) => sum + scene.summary.todo, 0);
  // Nothing made yet anywhere: the button says "Generate all".
  const noneMade = entries.every(
    (scene) => (scene.summary.by_status.compiled ?? 0) + (scene.summary.by_status.out_of_date ?? 0) === 0,
  );
  const allLabel = noneMade ? "Generate all" : `Generate missing (${allCount})`;
  // The shots the last press could not do, with why.
  const skipped = [
    ...(compileAll.data?.skipped ?? []),
    ...(compileScene.data?.skipped ?? []),
  ].filter(
    (item) => item.shot_id !== null && !item.reason.startsWith("Already"),
  );

  const notStarted: StepNote[] = skipped.map((item) => ({
    tone: "warning",
    key: `${item.scene_id}/${item.shot_id}`,
    text: `Not started: ${item.title}, ${item.shot_id}: ${item.reason}`,
  }));

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Prompts"
        help={stepHelp("prompts")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={notStarted}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: `Generate ${allCount} ${allCount === 1 ? "prompt" : "prompts"}?`,
              body: "The model writes the prompt of each shot that has none or is out of date, one call per shot. Prompts you wrote are left alone.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => compileAll.mutate()}
            loading={compileAll.isPending}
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
          title="Could not load the shot prompts"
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
                onCompileScene={() =>
                  confirmThen(
                    {
                      title: `Generate the prompts of ${scene.title}?`,
                      body: "The model writes the prompt of each shot of this scene that has none or is out of date. Prompts you wrote are left alone.",
                      cost: { paidCalls: scene.summary.todo },
                      confirmLabel: "Generate",
                    },
                    () => compileScene.mutate(scene.id),
                  )
                }
                onCompileShot={(shot) =>
                  shot.needs_confirmation
                    ? setConfirming({ sceneId: scene.id, shotId: shot.shot.id })
                    : confirmThen(
                        {
                          title: `${shot.status === "not_compiled" ? "Generate" : "Regenerate"} the prompt of ${shot.shot.id}?`,
                          body: "The model writes this shot's prompt. An earlier prompt stays in its versions.",
                          cost: { paidCalls: 1 },
                          confirmLabel: shot.status === "not_compiled" ? "Generate" : "Regenerate",
                        },
                        () =>
                          compileOne.mutate({
                            sceneId: scene.id,
                            shotId: shot.shot.id,
                            confirmReplaceManual: false,
                          }),
                      )
                }
                onFeedbackShot={(entry) =>
                  setFeedbackFor({ sceneId: scene.id, entry })
                }
                saving={save.isPending}
                saveError={save.error}
                onStartEdit={() => save.reset()}
                onSave={(shotId, pieces, done) =>
                  save.mutate(
                    { sceneId: scene.id, shotId, pieces },
                    { onSuccess: done },
                  )
                }
                onOpenShot={opener.inWorkspace ? (shotId) => opener.open(scene.id, shotId, "prompt") : undefined}
              />
            ))}
          </Stack>
        </Paper>
      )}
      <RegenerateDialog
        opened={feedbackFor !== null}
        title={`Regenerate the prompt of ${feedbackFor?.entry.shot.id ?? "this shot"} with a note`}
        description="The model reads your note with the version you see now and writes the prompt of this shot again. The step's fixed instructions and checks still apply, and the earlier versions stay."
        note="required"
        initialNote={feedbackFor?.entry.version?.feedback ?? ""}
        notice={feedbackFor?.entry.needs_confirmation ? "The newest version was written by you." : undefined}
        overwrite={feedbackFor?.entry.needs_confirmation ? OVERWRITE_OWN_VERSION : undefined}
        cost={{ paidCalls: 1 }}
        onClose={() => setFeedbackFor(null)}
        onSubmit={(text = "") => {
          if (feedbackFor !== null) {
            compileOne.mutate({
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
        title="Regenerate this prompt?"
        what={`The newest prompt of ${confirming?.shotId ?? "this shot"}`}
        confirmLabel="Regenerate"
        cost={{ paidCalls: 1 }}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming !== null) {
            compileOne.mutate({ ...confirming, confirmReplaceManual: true });
          }
          setConfirming(null);
        }}
      />
    </Stack>
  );
}
