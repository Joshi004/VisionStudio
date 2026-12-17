import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Collapse,
  Divider,
  Group,
  Loader,
  Menu,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  useRenderScene,
  useSceneRenders,
  type SceneRenderState,
} from "../../api/sceneRenders";
import { shotsNotLoaded } from "../../api/sceneQuery";
import {
  useCompileOnePrompt,
  useSaveShotPrompt,
  useShotPrompts,
  type ShotPromptEntry,
} from "../../api/shotPrompts";
import {
  useCheckShotTakes,
  useGenerateAllShots,
  useGenerateOneShot,
  useGenerateSceneShots,
  usePushScene,
  useCheckSilentSpeech,
  useRescoreDialogue,
  useSelectTake,
  useSetVoiceSource,
  useShotTakes,
  useStopPush,
  type PushScene,
  type SceneShotTakes,
  type ShotTake,
  type ShotTakesEntry,
} from "../../api/shotTakes";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { FeedbackModal } from "./FeedbackModal";
import { PromptHoverCard } from "./PromptHoverCard";
import { SceneRenderStatus, SceneVideo } from "./SceneRenderList";
import { SceneSection } from "./SceneSection";
import { ShotPromptEditor } from "./ShotPromptEditor";
import { ShotPromptReview } from "./ShotPromptReview";
import { CostIcon } from "../../ui/CostLine";
import { PaidButton } from "../../ui/PaidButton";
import { confirmThen } from "../../ui/confirmAction";

type ShotTakesPanelProps = {
  projectId: number;
};

const STATUS: Record<
  ShotTakesEntry["status"],
  { label: string; color: string }
> = {
  not_generated: { label: "Not generated", color: "gray" },
  generated: { label: "Generated", color: "green" },
  out_of_date: { label: "Out of date", color: "yellow" },
  failed: { label: "Failed checks", color: "red" },
  unchecked: { label: "Not checked", color: "orange" },
};

/** What kind of difference "Score dialogue again" forgave, by the matching step. */
const RULE_LABEL: Record<string, string> = {
  exact: "same words",
  numbers: "numbers",
  spelling: "UK and US spelling",
  homophones: "words that sound alike",
  short_line: "one close word on a short line",
  not_verifiable: "nothing heard on a very short line",
  warning: "with a warning, as an explainer's clip",
};

type TakeProblem = { code: string; message: string };

/**
 * REV-001: what an explainer's take is used with although it is off: its frame count, then its
 * words heard. Empty for any other take.
 */
function takeWarnings(take: ShotTake): TakeProblem[] {
  const frames = take.validation?.passed
    ? (take.validation.warnings ?? [])
    : [];
  const words =
    take.dialogue_check?.passed && take.dialogue_check.warn_only
      ? take.dialogue_check.problems
      : [];
  return [...frames, ...words];
}

/** The hover text of a warning badge: the problems, and what the owner can do. */
function warningTitle(problems: TakeProblem[]): string {
  return [
    ...problems.map((problem) => problem.message),
    "On an explainer this only warns: the take is used and nothing is retried by itself. Regenerate the shot to try again.",
  ].join(" ");
}

/** The colour of what was heard: dimmed for a pass, orange for a warning, red for a failure. */
function heardColor(check: NonNullable<ShotTake["dialogue_check"]>): string {
  if (check.passed) {
    return check.warn_only ? "orange" : "dimmed";
  }
  return "red";
}

/** The technical check of a take, as a badge. */
function CheckBadge({ take }: { take: ShotTake }) {
  if (take.validation === null) {
    return take.state === "ready" ? (
      <Badge variant="light" color="orange">
        Not checked
      </Badge>
    ) : null;
  }
  if (take.validation.passed && (take.validation.warnings ?? []).length > 0) {
    const expected = take.validation.expected_frames ?? null;
    const off =
      expected !== null && take.frame_count !== null
        ? expected - take.frame_count
        : null;
    return (
      <Badge
        variant="light"
        color="orange"
        title={warningTitle(take.validation.warnings ?? [])}
      >
        {off === null || off === 0
          ? "Frame count off"
          : off > 0
            ? `${off} ${off === 1 ? "frame" : "frames"} short`
            : `${-off} ${off === -1 ? "frame" : "frames"} over`}
      </Badge>
    );
  }
  if (take.validation.passed) {
    return (
      <Badge variant="light" color="green">
        Check passed
      </Badge>
    );
  }
  return take.validation.accepted ? (
    <Badge variant="light" color="orange">
      Check failed, used anyway
    </Badge>
  ) : (
    <Badge variant="light" color="red">
      Check failed
    </Badge>
  );
}

/**
 * The dialogue check of a take whose shot carries dialogue, as a badge: what the speech in the
 * clip matched against the lines. Nothing for a shot with no dialogue or a clip that has not
 * passed its technical check (it is not transcribed then).
 */
function DialogueBadge({ take }: { take: ShotTake }) {
  if (
    (!take.checks_speech && take.dialogue_check === null) ||
    take.state === "generating" ||
    take.state === "failed" ||
    !take.validation?.passed
  ) {
    return null;
  }
  const check = take.dialogue_check;
  if (check !== null && check.mode === "silent") {
    return <SilentBadge check={check} />;
  }
  if (check === null) {
    return take.state === "checking_dialogue" ? (
      <Badge variant="light" color="blue">
        Checking dialogue
      </Badge>
    ) : (
      <Badge variant="light" color="orange">
        Dialogue not checked
      </Badge>
    );
  }
  if (check.passed && check.warn_only) {
    return (
      <Badge
        variant="light"
        color="orange"
        title={warningTitle(check.problems)}
      >
        {check.outcome === "no_speech"
          ? "No words heard"
          : check.outcome === "extra_speech"
            ? "Extra speech"
            : `Words heard ${check.similarity}% (${check.threshold}% wanted)`}
      </Badge>
    );
  }
  if (check.passed && check.outcome === "not_verifiable") {
    return (
      <Badge
        variant="light"
        color="orange"
        title="Nothing was heard, but the line is too short for the check to tell whether it was said, so the take is not failed."
      >
        Speech not verifiable
      </Badge>
    );
  }
  if (check.passed && check.outcome === "close_match") {
    return (
      <Badge
        variant="light"
        color="green"
        title="One word differs from the line but sounds or is spelled almost the same, on a short line."
      >
        Dialogue close match
      </Badge>
    );
  }
  if (check.passed) {
    return (
      <Badge variant="light" color="green">
        Dialogue matched ({check.similarity}%)
      </Badge>
    );
  }
  if (check.outcome === "extra_speech") {
    return check.accepted ? (
      <Badge variant="light" color="orange">
        Extra speech, used anyway
      </Badge>
    ) : (
      <Badge
        variant="light"
        color="red"
        title="The lines were said, but more words were heard outside their time."
      >
        Extra speech
      </Badge>
    );
  }
  return check.accepted ? (
    <Badge variant="light" color="orange">
      Dialogue {check.similarity}%, used anyway
    </Badge>
  ) : (
    <Badge variant="light" color="red">
      Dialogue did not match ({check.similarity}%)
    </Badge>
  );
}

/**
 * The speech check of a shot with no dialogue (SCN-009): nothing should be heard. A result on an
 * older take is a report only, and the take is still used.
 */
function SilentBadge({
  check,
}: {
  check: NonNullable<ShotTake["dialogue_check"]>;
}) {
  if (check.passed && check.warn_only) {
    return (
      <Badge
        variant="light"
        color="orange"
        title={warningTitle(check.problems)}
      >
        Speech in a silent shot
      </Badge>
    );
  }
  if (check.passed) {
    return (
      <Badge variant="light" color="green">
        No speech heard
      </Badge>
    );
  }
  if (check.report_only) {
    return (
      <Badge
        variant="light"
        color="orange"
        title="Words were heard in this silent clip. It was made before the check existed, so it is still used. Listen to it, and regenerate it if you want."
      >
        Speech heard (older take, still used)
      </Badge>
    );
  }
  return check.accepted ? (
    <Badge variant="light" color="orange">
      Speech in a silent shot, used anyway
    </Badge>
  ) : (
    <Badge variant="light" color="red">
      Speech in a silent shot
    </Badge>
  );
}

/** The clip failed its technical check, or its dialogue did not match. */
function failedACheck(take: ShotTake): boolean {
  return (
    take.validation?.passed === false || take.dialogue_check?.passed === false
  );
}

/**
 * A take may be selected once its checks are done, also one that failed a check: the user may
 * use it anyway. A clip that passed its technical check still needs its dialogue checked.
 */
function canSelect(take: ShotTake): boolean {
  if (take.state !== "ready" || take.selected || take.validation === null) {
    return false;
  }
  const dialoguePending =
    take.validation.passed &&
    take.checks_speech &&
    take.dialogue_check === null;
  return !dialoguePending;
}

const TAKE_STATE: Record<ShotTake["state"], { label: string; color: string }> =
  {
    generating: { label: "Generating", color: "blue" },
    checking_dialogue: { label: "Checking dialogue", color: "blue" },
    ready: { label: "Ready", color: "green" },
    failed: { label: "Failed", color: "red" },
  };

/** "2.33 s, 56 frames, 1344x768, with sound". */
function clipText(take: ShotTake): string {
  const parts: string[] = [];
  if (take.duration_s !== null) {
    parts.push(`${take.duration_s.toFixed(2)} s`);
  }
  if (take.frame_count !== null) {
    parts.push(`${take.frame_count} frames`);
  }
  if (take.width !== null && take.height !== null) {
    parts.push(`${take.width}x${take.height}`);
  }
  if (take.has_audio !== null) {
    parts.push(take.has_audio ? "with sound" : "no sound");
  }
  return parts.join(", ");
}

type TakeRowProps = {
  take: ShotTake;
  busy: boolean;
  onSelect: () => void;
};

/** One take: its number, state, what the clip measured, and a button to select it. */
function TakeRow({ take, busy, onSelect }: TakeRowProps) {
  const state = TAKE_STATE[take.state];
  return (
    <Stack gap={2}>
      <Group gap="xs" wrap="nowrap">
        <PromptHoverCard
          jobId={take.job?.id ?? null}
          codeNote="No prompt is stored for this take: its job is gone."
        >
          <Badge variant="outline" color="gray" style={{ cursor: "help" }}>
            Take {take.take_number}
          </Badge>
        </PromptHoverCard>
        <Badge variant="light" color={state.color}>
          {state.label}
        </Badge>
        <CheckBadge take={take} />
        <DialogueBadge take={take} />
        {take.selected && (
          <Badge variant="light" color="teal">
            Selected
          </Badge>
        )}
        <Text size="xs" c="dimmed" style={{ flexGrow: 1 }}>
          seed {take.seed}
          {take.retry_attempt > 0
            ? `, automatic retry ${take.retry_attempt}`
            : ""}
          {take.state === "ready" || take.state === "checking_dialogue"
            ? `, ${clipText(take)}`
            : ""}
        </Text>
        {take.job !== null && take.job.status !== "succeeded" && (
          <JobStatusBadge job={take.job} />
        )}
        {take.dialogue_job !== null &&
          take.dialogue_job.status !== "succeeded" && (
            <JobStatusBadge job={take.dialogue_job} />
          )}
        {canSelect(take) &&
          (failedACheck(take) ? (
            <Button
              size="compact-xs"
              variant="light"
              color="orange"
              disabled={busy}
              onClick={onSelect}
              title="Use this clip although it failed a check. The shot's automatic retries stop."
            >
              Use anyway
            </Button>
          ) : (
            <Button
              size="compact-xs"
              variant="default"
              disabled={busy}
              onClick={onSelect}
            >
              Select
            </Button>
          ))}
      </Group>
      {take.dialogue.length > 0 && take.dialogue_check !== null && (
        <Stack gap={0} ml={8}>
          {take.dialogue.map((line) => (
            <Text key={line.unit_id} size="xs" c="dimmed">
              {line.label || line.unit_id}: &ldquo;{line.text}&rdquo;
            </Text>
          ))}
          <Text
            size="xs"
            c={heardColor(take.dialogue_check)}
            style={{ wordBreak: "break-word" }}
          >
            Heard:{" "}
            {take.dialogue_check.heard_text
              ? `\u201C${take.dialogue_check.heard_text}\u201D`
              : "nothing"}{" "}
            (needed {take.dialogue_check.threshold}%)
          </Text>
          {take.dialogue_check.extra_text !== "" && (
            <Text
              size="xs"
              c={heardColor(take.dialogue_check)}
              style={{ wordBreak: "break-word" }}
            >
              Outside the lines: &ldquo;{take.dialogue_check.extra_text}&rdquo;
            </Text>
          )}
        </Stack>
      )}
      {take.dialogue.length === 0 &&
        take.dialogue_check !== null &&
        take.dialogue_check.mode === "silent" && (
          <Text
            size="xs"
            c={heardColor(take.dialogue_check)}
            ml={8}
            style={{ wordBreak: "break-word" }}
          >
            Nobody speaks in this shot. Heard:{" "}
            {take.dialogue_check.heard_text
              ? `\u201C${take.dialogue_check.heard_text}\u201D`
              : "nothing"}
          </Text>
        )}
      {take.dialogue_check?.passed &&
        take.dialogue_check.outcome === "not_verifiable" && (
          <Text size="xs" c="orange" ml={8}>
            Nothing was heard, but this line is too short for the check to tell
            whether it was said, so the take was not failed. Listen to it.
          </Text>
        )}
      {take.anchor != null && (
        <Text size="xs" c="dimmed" ml={8}>
          Continues shot {take.anchor.from_shot_id}: starts from{" "}
          {take.anchor.frame_index !== null
            ? `frame ${take.anchor.frame_index}`
            : "the last frame"}{" "}
          of its take {take.anchor.take_number}
          {take.anchor.use === "reference" ? " (as a reference picture)" : ""}.
        </Text>
      )}
      {take.reasons.map((text) => (
        <Text key={text} size="xs" c="yellow">
          {text}
        </Text>
      ))}
      {take.validation?.passed === false &&
        take.validation.problems.map((problem) => (
          <Text key={problem.code} size="xs" c="red">
            {problem.message}
          </Text>
        ))}
      {take.validation?.passed &&
        (take.validation.warnings ?? []).map((problem) => (
          <Text key={problem.code} size="xs" c="orange">
            {problem.message} Used with a warning.
          </Text>
        ))}
      {take.state === "failed" && take.job?.error && (
        <Text size="xs" c="red">
          {take.job.error}
        </Text>
      )}
    </Stack>
  );
}

/** What a shot's row needs to look at, edit or rewrite the prompt its clips are made from. */
type ShotPromptTools = {
  /** Where the shot's compiled prompt stands; undefined until the prompts have loaded. */
  entry: ShotPromptEntry | undefined;
  saving: boolean;
  saveError: unknown;
  onStartEdit: () => void;
  /** Saves the hand-edited pieces, then makes a take with them when `thenGenerate` is true. */
  onSave: (
    pieces: Record<string, string>,
    thenGenerate: boolean,
    done: () => void,
  ) => void;
  /** Writes the prompt again with the user's note; no clip is made. */
  onFeedback: (text: string, confirmReplaceManual: boolean) => void;
};

type ShotRowProps = {
  entry: ShotTakesEntry;
  maxRetries: number;
  busy: boolean;
  prompts: ShotPromptTools;
  onGenerate: () => void;
  onSelect: (takeId: number) => void;
  onVoiceSource: (source: "take" | "clip") => void;
};

/** What the newest take's failed check says, and where the automatic retries stand. */
function failureLines(
  entry: ShotTakesEntry,
  maxRetries: number,
): { text: string; key: string }[] {
  const newest = entry.takes[0];
  if (entry.status !== "failed" || !newest || !newest.validation) {
    return [];
  }
  // The technical check failed, or, when it passed, the dialogue check did.
  const failed = !newest.validation.passed
    ? newest.validation
    : newest.dialogue_check?.passed === false
      ? newest.dialogue_check
      : null;
  if (failed === null) {
    return [];
  }
  const lines = failed.problems.map((problem) => ({
    text: problem.message,
    key: problem.code,
  }));
  if (newest.validation.kind === "plan") {
    lines.push({
      text: "Another take cannot fix this. Plan this scene's shots again.",
      key: "plan",
    });
  } else if (entry.needs_review) {
    lines.push({
      text: "Two takes in a row heard the same words, so no more takes are made by themselves.",
      key: "needs-review",
    });
  } else if (newest.retry_attempt >= maxRetries) {
    lines.push({
      text:
        maxRetries === 0
          ? "Automatic retries are off. Press Regenerate to try again."
          : `Retries used up (${newest.retry_attempt} of ${maxRetries}). Press Regenerate to try again.`,
      key: "retries",
    });
  }
  if (entry.takes.some(canSelect)) {
    lines.push({
      text: "To use a clip as it is, show the takes and press Use anyway.",
      key: "use-anyway",
    });
  }
  return lines;
}

/** One shot: its status, the selected clip, and its takes. */
function ShotRow({
  entry,
  maxRetries,
  busy,
  prompts,
  onGenerate,
  onSelect,
  onVoiceSource,
}: ShotRowProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const { shot, takes, job } = entry;
  const status = STATUS[entry.status];
  const selected = takes.find((take) => take.selected) ?? null;
  const hasTakes = takes.length > 0;
  const generating = takes.some((take) => take.state === "generating");
  const failed = entry.status === "failed";
  const newest = takes[0];
  const retrying =
    newest !== undefined &&
    newest.state === "generating" &&
    newest.retry_attempt > 0;
  const heard = selected?.dialogue_check ?? null;

  // The prompt behind the clips, which can be rewritten from here (PHASE-038).
  const promptEntry = prompts.entry;
  const prompt = promptEntry?.prompt ?? null;
  const promptVersion = promptEntry?.version ?? null;
  const promptWorking =
    promptEntry !== undefined && isJobActive(promptEntry.job);
  const hasPieces = prompt !== null && Object.keys(prompt.pieces).length > 0;
  const canGenerate = entry.can_run && !busy;
  const canRewrite =
    promptEntry !== undefined &&
    prompt !== null &&
    promptEntry.can_run &&
    !promptWorking &&
    !busy;
  const canEdit = canRewrite && hasPieces;
  // Why the prompt cannot be rewritten now, shown in the menu.
  const rewriteHint =
    promptEntry === undefined
      ? "The prompt is loading."
      : prompt === null
        ? "This shot has no compiled prompt."
        : promptWorking
          ? "The prompt is being written."
          : !promptEntry.can_run
            ? (promptEntry.blocked_reason ??
              "The prompt cannot be changed now.")
            : !hasPieces
              ? "This prompt was compiled before its pieces were kept, so it cannot be edited by hand. Feedback still works."
              : null;
  // A newer prompt than any take was made from: the user reviews it before a clip is made.
  const madeFrom = takes.flatMap((take) =>
    take.prompt_version == null ? [] : [take.prompt_version],
  );
  const reference = selected ?? takes[0];
  const reviewing =
    !editing &&
    promptEntry?.status === "compiled" &&
    prompt !== null &&
    promptVersion !== null &&
    reference !== undefined &&
    madeFrom.length > 0 &&
    promptVersion.version > Math.max(...madeFrom);

  const startEditing = () => {
    prompts.onStartEdit();
    setOpen(false);
    setEditing(true);
  };

  return (
    <Stack
      gap={4}
      style={
        failed
          ? {
              borderLeft: "3px solid var(--mantine-color-red-filled)",
              paddingLeft: 8,
            }
          : undefined
      }
    >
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
            <Badge variant="light" color={status.color}>
              {status.label}
            </Badge>
            <Badge
              variant="light"
              color="gray"
              title="How long the shot lasts on the timeline"
            >
              {shot.duration_seconds} s target
            </Badge>
            {entry.continues_from != null && (
              <Badge
                variant="light"
                color="indigo"
                style={{ textTransform: "none" }}
                title="No cut: this shot starts from the last frame of the shot before it"
              >
                Continues {entry.continues_from}
              </Badge>
            )}
            {hasTakes && (
              <Badge variant="light" color="gray">
                {takes.length} {takes.length === 1 ? "take" : "takes"}
              </Badge>
            )}
            {entry.needs_review && (
              <Badge
                variant="light"
                color="red"
                title="Two takes in a row heard the same words, so the check may be wrong rather than the clip"
              >
                Needs your review
              </Badge>
            )}
            {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
            <Text size="sm" style={{ wordBreak: "break-word" }}>
              {shot.description}
            </Text>
          </Group>
          {!entry.can_run && entry.blocked_reason !== null && (
            <Text size="xs" c="dimmed">
              {entry.blocked_reason}
            </Text>
          )}
          {entry.reasons.map((text) => (
            <Text key={text} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {failureLines(entry, maxRetries).map((line) => (
            <Text key={line.key} size="xs" c="red">
              {line.text}
            </Text>
          ))}
          {selected !== null && takeWarnings(selected).length > 0 && (
            <Text
              size="xs"
              c="orange"
              title={warningTitle(takeWarnings(selected))}
            >
              Used with a warning. Regenerate to try again.
            </Text>
          )}
          {retrying && (
            <Text size="xs" c="blue">
              The last clip failed a check. Generating it again automatically
              (retry {newest.retry_attempt} of {maxRetries}). Selecting a take
              stops the retries.
            </Text>
          )}
          {takes.some((take) => take.state === "checking_dialogue") && (
            <Text size="xs" c="blue">
              Listening to the clip and comparing the speech with the
              shot&apos;s dialogue.
            </Text>
          )}
          {entry.status === "unchecked" && (
            <Text size="xs" c="orange">
              A clip of this shot has not been fully checked (its technical
              check, or its speech against the dialogue). Press Check takes to
              check it.
            </Text>
          )}
          {job?.status === "failed" && !generating && !failed && (
            <Alert color="red" p="xs" title="The last generation failed">
              {job.error ?? "The job failed."}
            </Alert>
          )}
          {promptWorking && (
            <Text size="xs" c="blue">
              The prompt is being written again. Nothing is generated until you
              review it and press Generate.
            </Text>
          )}
          {promptEntry?.job?.status === "failed" && (
            <Alert color="red" p="xs" title="The prompt could not be written">
              {promptEntry.job.error ?? "The job failed."}
            </Alert>
          )}
        </Stack>
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          {hasTakes && (
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide the takes" : "Show the takes"}
            </Button>
          )}
          {hasTakes ? (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <Button
                  size="compact-xs"
                  variant="default"
                  disabled={!canGenerate && !canRewrite}
                  rightSection={<CostIcon cost={{ remoteJobs: 1, remoteUnit: "clip" }} size={12} />}
                >
                  Regenerate
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item disabled={!canGenerate} onClick={onGenerate}>
                  Same prompt, new seed
                </Menu.Item>
                <Menu.Item disabled={!canEdit} onClick={startEditing}>
                  Edit the prompt, then generate
                </Menu.Item>
                <Menu.Item
                  disabled={!canRewrite}
                  onClick={() => setFeedbackOpen(true)}
                >
                  Give feedback to the prompt writer
                </Menu.Item>
                {rewriteHint !== null && (
                  <Menu.Label style={{ maxWidth: 280, whiteSpace: "normal" }}>
                    {rewriteHint}
                  </Menu.Label>
                )}
              </Menu.Dropdown>
            </Menu>
          ) : (
            <Button
              size="compact-xs"
              variant="default"
              disabled={!entry.can_run || busy}
              onClick={onGenerate}
              rightSection={<CostIcon cost={{ remoteJobs: 1, remoteUnit: "clip" }} size={12} />}
            >
              Generate
            </Button>
          )}
        </Group>
      </Group>
      {editing && prompt !== null && (
        <Paper withBorder p="md" radius="sm" ml={72}>
          <ShotPromptEditor
            prompt={prompt}
            saving={prompts.saving}
            error={prompts.saveError}
            onSave={(pieces) =>
              prompts.onSave(pieces, false, () => setEditing(false))
            }
            extra={(pieces, canSave) => (
              <Button
                variant="default"
                disabled={!canSave || busy}
                loading={prompts.saving}
                onClick={() =>
                  prompts.onSave(pieces, true, () => setEditing(false))
                }
              >
                Save and generate
              </Button>
            )}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {selected !== null && selected.url !== null && (
        <Stack gap={2} ml={72}>
          <video
            key={selected.id}
            src={selected.url}
            controls
            preload="metadata"
            style={{ maxWidth: 420, width: "100%" }}
          />
          <Text size="xs" c="dimmed">
            Take {selected.take_number}: {clipText(selected)}. The shot lasts{" "}
            {shot.duration_seconds} s; the clip is trimmed to that when the
            video is put together.
            {heard !== null &&
              heard.mode === "dialogue" &&
              (heard.passed
                ? ` Its speech matched the dialogue by ${heard.similarity}%.`
                : ` Its speech matched the dialogue by only ${heard.similarity}%; you chose to use it anyway.`)}
            {selected.validation?.passed === false &&
              " It failed its technical check; you chose to use it anyway."}
          </Text>
        </Stack>
      )}
      {entry.voice_source != null && (
        <Group ml={72} gap="xs" align="center">
          <Text size="xs" c="dimmed">
            Voice in the video:
          </Text>
          <SegmentedControl
            size="xs"
            value={entry.voice_source}
            disabled={busy}
            onChange={(value) =>
              onVoiceSource(value === "clip" ? "clip" : "take")
            }
            data={[
              { value: "take", label: "Voice take" },
              { value: "clip", label: "This clip's voice" },
            ]}
          />
          <Text size="xs" c="dimmed" style={{ flexBasis: "100%" }}>
            Use the clip&apos;s own voice when the lips look off against the
            take. Changing this only makes the video out of date; no clip is
            made again.
          </Text>
        </Group>
      )}
      {reviewing && (
        <Stack ml={72}>
          <ShotPromptReview
            prompt={prompt}
            version={promptVersion}
            take={{
              number: reference.take_number,
              jobId: reference.job?.id ?? null,
            }}
            canGenerate={canGenerate}
            canRewrite={canRewrite}
            onGenerate={onGenerate}
            onFeedback={() => setFeedbackOpen(true)}
            onEdit={startEditing}
          />
        </Stack>
      )}
      <FeedbackModal
        opened={feedbackOpen}
        title={`Feedback on the prompt of ${shot.id}`}
        what="the prompt of this shot"
        initialText={promptVersion?.feedback ?? ""}
        writtenByUser={promptEntry?.needs_confirmation ?? false}
        submitLabel="Write the prompt again"
        cost={{ paidCalls: 1 }}
        onCancel={() => setFeedbackOpen(false)}
        onSubmit={(text) => {
          prompts.onFeedback(text, promptEntry?.needs_confirmation ?? false);
          setFeedbackOpen(false);
        }}
      />
      {hasTakes && (
        <Collapse expanded={open}>
          <Stack gap="xs" pt={4} ml={72}>
            {takes.map((take) => (
              <TakeRow
                key={take.id}
                take={take}
                busy={busy}
                onSelect={() => onSelect(take.id)}
              />
            ))}
          </Stack>
        </Collapse>
      )}
    </Stack>
  );
}

type SceneRowProps = {
  projectId: number;
  scene: SceneShotTakes;
  opened: boolean;
  onToggle: () => void;
  maxRetries: number;
  busy: boolean;
  onGenerateScene: () => void;
  /** Queues a speech report for this scene's older silent takes (SCN-009). */
  onCheckSilentSpeech: () => void;
  /** True when this scene is the one pushed to the front of the server's queue (SCN-002). */
  pushed: boolean;
  onPush: () => void;
  onStopPush: () => void;
  /** Where this scene's video stands (SCN-003), or undefined while it is loading. */
  sceneRender: SceneRenderState | undefined;
  onRenderScene: () => void;
  renderStarting: boolean;
  onGenerateShot: (shotId: string) => void;
  promptsOf: (shotId: string) => ShotPromptTools;
  onSelect: (shotId: string, takeId: number) => void;
  onVoiceSource: (shotId: string, source: "take" | "clip") => void;
};

/**
 * One scene: how many of its shots have a clip, and its shots. The counts come from the scene's
 * summary, so they show while the scene is closed and its shots are not loaded.
 */
function SceneRow({
  projectId,
  scene,
  opened,
  onToggle,
  maxRetries,
  busy,
  onGenerateScene,
  onCheckSilentSpeech,
  pushed,
  onPush,
  onStopPush,
  sceneRender,
  onRenderScene,
  renderStarting,
  onGenerateShot,
  promptsOf,
  onSelect,
  onVoiceSource,
}: SceneRowProps) {
  const { total, by_status: byStatus, active, todo, lost } = scene.summary;
  const generated = byStatus.generated ?? 0;
  const outOfDate = byStatus.out_of_date ?? 0;
  const failedCount = byStatus.failed ?? 0;
  // The scene's older silent takes with no speech check (known once its shots are loaded).
  const silentUnchecked = scene.shots.reduce(
    (sum, entry) =>
      sum + entry.takes.filter((take) => take.can_audit_speech).length,
    0,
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
          {pushed && (
            <Badge variant="light" color="grape">
              Pushed to front
            </Badge>
          )}
          {sceneRender !== undefined && (
            <SceneRenderStatus scene={sceneRender} />
          )}
          <Badge variant="light" color="gray">
            {generated} of {total} generated
          </Badge>
          {active > 0 && (
            <Badge variant="light" color="blue">
              {active} running
            </Badge>
          )}
          {lost > 0 && (
            <Badge
              variant="light"
              color="orange"
              title="The remote server no longer knows these jobs. Resubmit or cancel them on the Activity page."
            >
              {lost} lost
            </Badge>
          )}
          {outOfDate > 0 && (
            <Badge variant="light" color="yellow">
              {outOfDate} out of date
            </Badge>
          )}
          {failedCount > 0 && (
            <Badge variant="light" color="red">
              {failedCount} failed checks
            </Badge>
          )}
        </>
      }
      actions={
        <Group gap="xs" wrap="nowrap">
          {silentUnchecked > 0 && (
            <Button
              size="compact-sm"
              variant="default"
              disabled={busy}
              onClick={onCheckSilentSpeech}
              title="Listens for speech in this scene's silent clips that were made before the check existed. It is a report: no clip is changed or made again."
              rightSection={
                <CostIcon
                  cost={{ remoteJobs: silentUnchecked, remoteUnit: "transcription" }}
                  size={12}
                />
              }
            >
              Check silent takes ({silentUnchecked})
            </Button>
          )}
          <Button
            size="compact-sm"
            variant="default"
            disabled={busy}
            onClick={pushed ? onStopPush : onPush}
            title={
              pushed
                ? "Puts this scene's clips back in their place in story order on the server's queue."
                : "Sends this scene's clips to the front of the server's queue, and moves up the ones already waiting there. It starts no clip."
            }
          >
            {pushed ? "Stop pushing" : "Push to front"}
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            loading={renderStarting || isJobActive(sceneRender?.job)}
            disabled={
              busy || sceneRender === undefined || !sceneRender.can_render
            }
            onClick={onRenderScene}
            title={
              sceneRender?.blocked_reason ??
              "Renders this scene on its own, with a placeholder for every shot that has no clip yet. It uses no GPU time."
            }
          >
            Render scene
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            disabled={busy || todo === 0}
            onClick={onGenerateScene}
            title="Generates the clips of this scene and pushes the scene to the front of the server's queue."
            rightSection={
              todo > 0 ? (
                <CostIcon cost={{ remoteJobs: todo, remoteUnit: "clip" }} size={12} />
              ) : undefined
            }
          >
            Generate scene
          </Button>
        </Group>
      }
    >
      {sceneRender !== undefined && <SceneVideo scene={sceneRender} />}
      {scene.shots.map((entry) => (
        <ShotRow
          key={entry.shot.id}
          entry={entry}
          maxRetries={maxRetries}
          busy={busy}
          prompts={promptsOf(entry.shot.id)}
          onGenerate={() => onGenerateShot(entry.shot.id)}
          onSelect={(takeId) => onSelect(entry.shot.id, takeId)}
          onVoiceSource={(source) => onVoiceSource(entry.shot.id, source)}
        />
      ))}
    </SceneSection>
  );
}

/**
 * The shot generation stage: each shot's compiled prompt, pictures and dialogue audio are sent to
 * the video model, and the clip is stored as a take of the shot. Every press makes one more
 * take; the take that finished (or was selected) last is the selected one. Nothing starts by
 * itself: a clip takes minutes. Each clip is checked in code when it is stored;
 * one that failed is generated again by the server with another seed, up to the limit in
 * Settings (PHASE-029). A clip of a shot with dialogue is then transcribed, and its speech must
 * match the lines closely enough (a setting) to be selected by itself; one that does not is
 * generated again the same way (PHASE-031). The user may still use a clip that failed either
 * check, and selecting a take stops the shot's automatic retries.
 */
export function ShotTakesPanel({ projectId }: ShotTakesPanelProps) {
  // Only the shots of one scene are loaded and shown at a time; every scene is listed closed.
  const [openSceneId, setOpenSceneId] = useState<string | null>(null);
  const { data, isLoading, isError, error, refetch, isRefetching } = useShotTakes(
    projectId,
    openSceneId,
  );
  const generateAll = useGenerateAllShots(projectId);
  const generateScene = useGenerateSceneShots(projectId);
  const generateOne = useGenerateOneShot(projectId);
  const selectTake = useSelectTake(projectId);
  const setVoiceSource = useSetVoiceSource(projectId);
  const checkTakes = useCheckShotTakes(projectId);
  const rescoreDialogue = useRescoreDialogue(projectId);
  const checkSilentSpeech = useCheckSilentSpeech(projectId);
  const pushScene = usePushScene(projectId);
  const stopPush = useStopPush(projectId);
  // The video of each scene (SCN-003).
  const sceneRenders = useSceneRenders(projectId).data;
  const renderScene = useRenderScene(projectId);
  const sceneRenderOf = new Map(
    (sceneRenders?.scenes ?? []).map((item) => [item.scene_id, item] as const),
  );
  // The prompts the clips are made from, which can be edited or rewritten from here.
  const shotPrompts = useShotPrompts(projectId, openSceneId).data;
  const compilePrompt = useCompileOnePrompt(projectId);
  const savePrompt = useSaveShotPrompt(projectId);

  const entries = data?.entries ?? [];
  const busy =
    generateAll.isPending ||
    generateScene.isPending ||
    generateOne.isPending ||
    selectTake.isPending ||
    setVoiceSource.isPending ||
    checkTakes.isPending ||
    rescoreDialogue.isPending ||
    checkSilentSpeech.isPending ||
    pushScene.isPending ||
    stopPush.isPending ||
    compilePrompt.isPending ||
    savePrompt.isPending;
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const unchecked = data?.unchecked_count ?? 0;
  const checkJob = data?.check_job ?? null;
  const checking = isJobActive(checkJob);
  const maxRetries = data?.max_retries ?? 0;
  const rescorable = data?.rescorable_count ?? 0;
  const silentUnchecked = data?.silent_unchecked_count ?? 0;
  const rescored = rescoreDialogue.data;
  const pushedSceneId = data?.pushed_scene_id ?? null;
  // What the last push or stop did to the clips already waiting on the server.
  const pushReport: PushScene | undefined = stopPush.isSuccess
    ? stopPush.data
    : pushScene.data;
  // What "Generate all" would do: the shots that may be generated and have no good clip.
  const allCount = entries.reduce((sum, scene) => sum + scene.summary.todo, 0);
  // The shots the last press could not do, with why.
  const skipped = [
    ...(generateAll.data?.skipped ?? []),
    ...(generateScene.data?.skipped ?? []),
  ].filter(
    (item) => item.shot_id !== null && !item.reason.startsWith("Already"),
  );

  const promptEntries = new Map(
    (shotPrompts?.entries ?? []).flatMap((scene) =>
      scene.shots.map((shot) => [`${scene.id}/${shot.shot.id}`, shot] as const),
    ),
  );
  const retriesNote =
    maxRetries > 0
      ? ` A clip that fails a check is made again by itself, up to ${maxRetries} ${maxRetries === 1 ? "time" : "times"}.`
      : "";
  const confirmGenerateShot = (sceneId: string, shotId: string) =>
    confirmThen(
      {
        title: `Generate a clip of ${shotId}?`,
        body: `The video model makes one more take of this shot on the remote server. Earlier takes stay.${retriesNote}`,
        cost: { remoteJobs: 1, remoteUnit: "clip" },
        confirmLabel: "Generate",
      },
      () => generateOne.mutate({ sceneId, shotId }),
    );
  const promptsOf =
    (sceneId: string) =>
    (shotId: string): ShotPromptTools => ({
      entry: promptEntries.get(`${sceneId}/${shotId}`),
      saving: savePrompt.isPending,
      saveError: savePrompt.error,
      onStartEdit: () => savePrompt.reset(),
      onSave: (pieces, thenGenerate, done) =>
        savePrompt.mutate(
          { sceneId, shotId, pieces },
          {
            onSuccess: () => {
              done();
              if (thenGenerate) {
                confirmGenerateShot(sceneId, shotId);
              }
            },
          },
        ),
      // The note form states the cost, so the prompt is written without asking again.
      onFeedback: (text, confirmReplaceManual) =>
        compilePrompt.mutate({
          sceneId,
          shotId,
          confirmReplaceManual,
          feedback: text,
        }),
    });

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Title order={4}>Shot generation</Title>
            <Text size="sm" c="dimmed">
              Sends each shot&apos;s prompt, pictures and dialogue speech to the
              video model and keeps the clip as a take of the shot. Shots run
              side by side when the remote server has room. Each press adds a
              take, and the take that finished or was selected last is the one
              used. Each clip gets a technical check (it decodes, has sound, and
              has the size and number of frames asked for), and for a shot with
              dialogue the speech in the clip is transcribed and must match the
              lines. A clip that fails either check is generated again by itself
              with another seed, up to the limit in Settings. You can still use
              a clip that failed with Use anyway; selecting a take stops the
              shot&apos;s automatic retries. Nothing else starts by itself.
            </Text>
          </Stack>
          <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
            {unchecked > 0 && (
              <Button
                variant="default"
                onClick={() => checkTakes.mutate()}
                loading={checkTakes.isPending || checking}
                disabled={isLoading || isError || busy}
                title="Checks the clips that have not been fully checked (technical check, and for dialogue the speech). It starts no clip generation."
              >
                Check takes ({unchecked} not checked)
              </Button>
            )}
            {rescorable > 0 && (
              <Button
                variant="default"
                onClick={() => rescoreDialogue.mutate()}
                loading={rescoreDialogue.isPending}
                disabled={isLoading || isError || busy}
                title="Judges the failed dialogue checks again from the words already heard, with the current matching rules. It transcribes nothing and starts no clip."
              >
                Score dialogue again ({rescorable})
              </Button>
            )}
            {silentUnchecked > 0 && (
              <PaidButton
                variant="default"
                cost={{ remoteJobs: silentUnchecked, remoteUnit: "transcription" }}
                confirm={{
                  title: "Check silent takes for speech?",
                  body: "Listens for speech in the selected silent clips made before the check existed. It is a report: no clip is changed, unselected or made again.",
                  confirmLabel: "Check",
                }}
                tooltip="Listens for speech in the selected silent clips made before the check existed. Each is a short transcription. It is a report: no clip is changed, unselected or made again."
                onConfirm={() => checkSilentSpeech.mutate(null)}
                loading={checkSilentSpeech.isPending}
                disabled={isLoading || isError || busy}
              >
                Check silent takes for speech ({silentUnchecked})
              </PaidButton>
            )}
            <PaidButton
              cost={{ remoteJobs: allCount, remoteUnit: "clip" }}
              confirm={{
                title: `Generate ${allCount} ${allCount === 1 ? "clip" : "clips"}?`,
                body: `The video model makes a clip of each shot that has no good clip yet, on the remote server. Each clip takes minutes. Earlier takes stay.${retriesNote}`,
                confirmLabel: "Generate all",
              }}
              onConfirm={() => generateAll.mutate()}
              loading={generateAll.isPending}
              disabled={
                isLoading || isError || busy || projectBlocked || allCount === 0
              }
            >
              Generate all
            </PaidButton>
          </Group>
        </Group>
        {checkJob?.status === "failed" && (
          <Alert color="red" title="The check of the clips failed">
            {checkJob.error ?? "The job failed."}
          </Alert>
        )}

        {isLoading && <Loader size="sm" />}
        {isError && (
          <ErrorState
            size="sm"
            title="Could not load the shot clips"
            error={error}
            onRetry={refetch}
            retrying={isRefetching}
          />
        )}
        {rescored !== undefined && (
          <Alert
            color="blue"
            title="Dialogue scored again"
            withCloseButton
            onClose={() => rescoreDialogue.reset()}
          >
            <Stack gap={2}>
              <Text size="sm">
                {rescored.rescored} failed{" "}
                {rescored.rescored === 1 ? "check was" : "checks were"} judged
                again from the words already heard: {rescored.still_failing}{" "}
                still {rescored.still_failing === 1 ? "fails" : "fail"}.
              </Text>
              {Object.entries(rescored.now_passing_by_rule).map(
                ([rule, count]) => (
                  <Text key={rule} size="sm">
                    {count} now pass{count === 1 ? "es" : ""} (
                    {RULE_LABEL[rule] ?? rule}).
                  </Text>
                ),
              )}
              {rescored.selected.map((item) => (
                <Text key={`${item.scene_id}/${item.shot_id}`} size="sm">
                  Selected take {item.take_number} of {item.shot_id} in{" "}
                  {item.scene_id}.
                </Text>
              ))}
            </Stack>
          </Alert>
        )}
        {pushReport !== undefined && (
          <Alert
            color="blue"
            title={
              stopPush.isSuccess ? "Push ended" : "Scene pushed to the front"
            }
            withCloseButton
            onClose={() => {
              pushScene.reset();
              stopPush.reset();
            }}
          >
            <Text size="sm">
              {pushReport.changed} {pushReport.changed === 1 ? "clip" : "clips"}{" "}
              waiting on the server {pushReport.changed === 1 ? "was" : "were"}{" "}
              moved
              {pushReport.already_running > 0 &&
                `, ${pushReport.already_running} had already started`}
              {pushReport.not_reached > 0 &&
                `, ${pushReport.not_reached} could not be reached and keep their old place`}
              . Clips not sent yet are sent in their new place.
            </Text>
          </Alert>
        )}
        {skipped.length > 0 && (
          <Alert color="blue" title="Not generated">
            <Stack gap={2}>
              {skipped.map((item) => (
                <Text key={`${item.scene_id}/${item.shot_id}`} size="sm">
                  {item.title}, {item.shot_id}: {item.reason}
                </Text>
              ))}
            </Stack>
          </Alert>
        )}
        {data && data.blocked_reason !== null && (
          <Text size="sm" c="dimmed">
            {data.blocked_reason}
          </Text>
        )}
        {entries.length > 0 && <Divider />}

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
            maxRetries={maxRetries}
            busy={busy}
            onGenerateScene={() =>
              confirmThen(
                {
                  title: `Generate the clips of ${scene.title}?`,
                  body: `The video model makes a clip of each shot of this scene that has no good clip yet, on the remote server, and the scene moves to the front of the queue. Earlier takes stay.${retriesNote}`,
                  cost: { remoteJobs: scene.summary.todo, remoteUnit: "clip" },
                  confirmLabel: "Generate scene",
                },
                () => generateScene.mutate(scene.id),
              )
            }
            onCheckSilentSpeech={() =>
              confirmThen(
                {
                  title: `Check the silent takes of ${scene.title} for speech?`,
                  body: "Listens for speech in this scene's silent clips made before the check existed. It is a report: no clip is changed or made again.",
                  cost: {
                    remoteJobs: scene.shots.reduce(
                      (sum, entry) =>
                        sum + entry.takes.filter((take) => take.can_audit_speech).length,
                      0,
                    ),
                    remoteUnit: "transcription",
                  },
                  confirmLabel: "Check",
                },
                () => checkSilentSpeech.mutate(scene.id),
              )
            }
            pushed={scene.id === pushedSceneId}
            onPush={() => {
              stopPush.reset();
              pushScene.mutate(scene.id);
            }}
            onStopPush={() => {
              pushScene.reset();
              stopPush.mutate();
            }}
            sceneRender={sceneRenderOf.get(scene.id)}
            onRenderScene={() => renderScene.mutate(scene.id)}
            renderStarting={
              renderScene.isPending && renderScene.variables === scene.id
            }
            onGenerateShot={(shotId) => confirmGenerateShot(scene.id, shotId)}
            promptsOf={promptsOf(scene.id)}
            onSelect={(shotId, takeId) =>
              selectTake.mutate({ sceneId: scene.id, shotId, takeId })
            }
            onVoiceSource={(shotId, source) =>
              setVoiceSource.mutate({ sceneId: scene.id, shotId, source })
            }
          />
        ))}
      </Stack>
    </Paper>
  );
}
