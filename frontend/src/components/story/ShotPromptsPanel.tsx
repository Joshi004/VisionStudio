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
import { shotsNotLoaded } from "../../api/sceneQuery";
import {
  useCompileAllPrompts,
  useCompileOnePrompt,
  useCompileScenePrompts,
  useShotPrompts,
  type SceneShotPrompts,
  type ShotPromptEntry,
} from "../../api/shotPrompts";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { FeedbackBadge } from "./FeedbackBadge";
import { PromptHoverCard } from "./PromptHoverCard";
import { ReplaceManualModal } from "./ReplaceManualModal";
import { SceneSection } from "./SceneSection";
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
  /** Opens the shot in the inspector (UX-020). */
  onOpen: () => void;
};

/**
 * One shot: its status, why it is out of date, and the prompt it is generated with. The prompt
 * itself, its editing and "Regenerate with a note…" are on the shot's Prompt tab (Open).
 */
function ShotRow({ entry, busy, onCompile, onOpen }: ShotRowProps) {
  const { shot, prompt, version, job } = entry;
  const compiled = entry.status !== "not_compiled";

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
          <Button
            size="compact-xs"
            variant="default"
            leftSection={<Icons.open size={ICON_SIZE.inline} />}
            onClick={onOpen}
          >
            Open
          </Button>
          <Button
            size="compact-xs"
            variant="default"
            disabled={!entry.can_run || busy}
            onClick={onCompile}
            rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
          >
            {compiled ? "Regenerate" : "Generate"}
          </Button>
        </Group>
      </Group>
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
  /** Opens a shot in the inspector (the workspace, UX-020). */
  onOpenShot: (shotId: string) => void;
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
          onOpen={() => onOpenShot(entry.shot.id)}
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
  const opener = useShotOpener();
  // The shot whose newest prompt the user wrote, waiting for "yes, compile it again".
  const [confirming, setConfirming] = useState<{
    sceneId: string;
    shotId: string;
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
                onOpenShot={(shotId) => opener.open(scene.id, shotId, "prompt")}
              />
            ))}
          </Stack>
        </Paper>
      )}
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
