import { useMemo, useState } from "react";
import { Group, Loader, SegmentedControl, Select, Stack, Text } from "@mantine/core";

import { isJobActive } from "../../../api/polling";
import { useJobPrompt } from "../../../api/prompts";
import { useCompileOnePrompt, useSaveShotPrompt, type ShotPromptEntry } from "../../../api/shotPrompts";
import type { ShotTake } from "../../../api/shotTakes";
import { describeError } from "../../../api/errors";
import { confirmThen } from "../../../ui/confirmAction";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { OVERWRITE_OWN_VERSION, RegenerateDialog } from "../../../ui/RegenerateDialog";
import { toStatus } from "../../../ui/status";
import { JobStatusBadge } from "../../jobs/JobStatusBadge";
import { FeedbackBadge } from "../FeedbackBadge";
import { PromptLegend } from "../PromptLegend";
import { ReplaceManualModal } from "../ReplaceManualModal";
import { ShotPromptEditor } from "../ShotPromptEditor";
import { generateRefusal, shotLabel } from "../takes/takeRules";
import { ONE_CLIP, useShotTakesActions } from "../takes/useShotTakesActions";
import { ActionButton, PartNotes, RegenerateButtons, VersionBadge, PartMissing, PartSection } from "./parts";
import { diffCounts, diffWords } from "./promptDiff";
import type { ShotRef } from "./shotItem";
import classes from "./shot.module.css";
import { useShotPromptEntry, useShotTakeItem } from "./useShotData";

const COMPILE_COST = { paidCalls: 1 };

const FORMAT_LABELS: Record<string, string> = {
  reference: "Reference format (six parts)",
  generate: "Text format (three fields)",
};

/** An earlier prompt to compare with: the one a take was made from, read back from its job. */
type EarlierPrompt = { key: string; label: string; jobId: number; version: number | null };

/**
 * The prompts the shot's takes were made from, newest first, one per prompt version (and every
 * take whose version is not known), leaving out the version on view.
 */
function earlierPrompts(takes: readonly ShotTake[], current: number | null): EarlierPrompt[] {
  const seen = new Set<number>();
  const sorted = [...takes].sort((a, b) => b.take_number - a.take_number);
  const list: EarlierPrompt[] = [];
  for (const take of sorted) {
    const jobId = take.job?.id ?? null;
    const version = take.prompt_version ?? null;
    if (jobId === null || (version !== null && (version === current || seen.has(version)))) continue;
    if (version !== null) seen.add(version);
    list.push({
      key: String(take.id),
      label: version !== null ? `Version ${version}, used by take ${take.take_number}` : `The prompt of take ${take.take_number}`,
      jobId,
      version,
    });
  }
  // The version just before the one on view leads.
  return list.sort((a, b) => (b.version ?? -1) - (a.version ?? -1));
}

/**
 * The prompt the shot's clip is made from (the Prompts step's part), readable: in the body font
 * with its lines kept, or as the changes against an earlier version (the one a take was made
 * from). Generate, Regenerate with a note, and the hand editor.
 */
export function ShotPromptTab({ projectId, shotRef }: { projectId: number; shotRef: ShotRef }) {
  const prompts = useShotPromptEntry(projectId, shotRef);
  const entry = prompts.entry;
  if (entry === null) {
    return (
      <PartMissing query={prompts} what="the shot prompts">
        <Text size="sm" c="dimmed">
          This shot has no prompt yet: its scene&apos;s shots are not planned.
        </Text>
      </PartMissing>
    );
  }
  return <PromptBody projectId={projectId} shotRef={shotRef} entry={entry} />;
}

function PromptBody({ projectId, shotRef, entry }: { projectId: number; shotRef: ShotRef; entry: ShotPromptEntry }) {
  const compileOne = useCompileOnePrompt(projectId);
  const save = useSaveShotPrompt(projectId);
  const takes = useShotTakeItem(projectId, shotRef);
  const actions = useShotTakesActions(projectId, takes.maxRetries);
  const [view, setView] = useState<"prompt" | "changes">("prompt");
  const [editing, setEditing] = useState(false);
  const [noting, setNoting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { prompt, version, job } = entry;
  const current = version?.version ?? null;
  const earlier = useMemo(() => earlierPrompts(takes.item?.entry.takes ?? [], current), [takes.item, current]);
  const [baseKey, setBaseKey] = useState<string | null>(null);
  const base = earlier.find((one) => one.key === baseKey) ?? earlier[0] ?? null;

  const name = shotLabel(shotRef.shotId).toLowerCase();
  const made = entry.status !== "not_compiled";
  const working = isJobActive(job);
  const refusal = working
    ? "The prompt is being written."
    : compileOne.isPending
      ? "Starting…"
      : editing
        ? "Save or close the editor first."
        : entry.can_run
          ? null
          : (entry.blocked_reason ?? "This shot's prompt cannot be written now.");
  const editable = prompt !== null && Object.keys(prompt.pieces).length > 0;
  const editRefusal =
    refusal ??
    (editable ? null : "This prompt was made before its pieces were kept, so it cannot be edited by hand. Regenerate it first.");
  const madeFrom = (takes.item?.entry.takes ?? []).flatMap((take) => (take.prompt_version == null ? [] : [take.prompt_version]));
  const unused = entry.status === "compiled" && current !== null && madeFrom.length > 0 && current > Math.max(...madeFrom);
  const item = takes.item;
  const pending = item ? actions.pendingOf(item.key) : null;
  const clipRefusal = item === null ? "The shot's takes are loading." : pending !== null ? pending : generateRefusal(item.entry);
  const compile = (feedback?: string, confirmReplaceManual = false) =>
    compileOne.mutate({ sceneId: shotRef.sceneId, shotId: shotRef.shotId, confirmReplaceManual, feedback });

  return (
    <div className={classes.tab}>
      <PartSection
        title="Prompt"
        icon={Icons.story}
        status={working ? "running" : toStatus(entry.status)}
        actions={
          <RegenerateButtons
            made={made}
            refusal={refusal}
            cost={COMPILE_COST}
            loading={working || compileOne.isPending}
            onRun={() =>
              entry.needs_confirmation
                ? setConfirming(true)
                : confirmThen(
                    {
                      title: `${made ? "Regenerate" : "Generate"} the prompt of ${name}?`,
                      body: "The model writes this shot's prompt. An earlier prompt stays in its versions. No clip is made.",
                      cost: COMPILE_COST,
                      confirmLabel: made ? "Regenerate" : "Generate",
                    },
                    () => compile(),
                  )
            }
            onNote={prompt !== null ? () => setNoting(true) : undefined}
          />
        }
      >
        {(version !== null || job) && (
          <Group gap={6}>
            <VersionBadge version={version} />
            <FeedbackBadge text={version?.feedback} />
            {prompt !== null && (
              <Text size="xs" c="dimmed">
                {prompt.word_count} words · {FORMAT_LABELS[prompt.format] ?? prompt.format}
              </Text>
            )}
            {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
          </Group>
        )}
        <PartNotes
          blocked={!entry.can_run && !working ? entry.blocked_reason : null}
          outOfDate={entry.status === "out_of_date"}
          reasons={entry.reasons}
          failure={job?.status === "failed" ? (job.error ?? "The job failed.") : null}
          failureTitle="The prompt could not be written"
        />
        {prompt?.warnings.map((text, index) => (
          <Text key={`${index}:${text}`} size="xs" c="orange">
            {text}
          </Text>
        ))}
        {prompt !== null && prompt.cuts.length > 0 && (
          <Text size="xs" c="dimmed">
            Rapid exchange:{" "}
            {prompt.cuts.map((cut) => `Shot ${cut.shot} at ${cut.cue} (${cut.audio_label}, ${cut.speaker})`).join("; ")}.
          </Text>
        )}
        {unused && (
          <Group gap="xs" justify="space-between" wrap="nowrap">
            <Text size="xs" c="dimmed">
              No take was made from this version yet.
            </Text>
            {item && (
              <ActionButton
                refusal={clipRefusal}
                cost={ONE_CLIP}
                loading={pending !== null}
                onClick={() => void actions.generate(item)}
                icon={<Icons.generate size={ICON_SIZE.inline} />}
              >
                Generate a take
              </ActionButton>
            )}
          </Group>
        )}
        {prompt === null && !working && (
          <Text size="sm" c="dimmed">
            No prompt yet. It is written once the shot&apos;s request is planned.
          </Text>
        )}
      </PartSection>

      {prompt !== null && editing && (
        <ShotPromptEditor
          prompt={prompt}
          saving={save.isPending}
          error={save.error}
          onSave={(pieces) =>
            save.mutate({ sceneId: shotRef.sceneId, shotId: shotRef.shotId, pieces }, { onSuccess: () => setEditing(false) })
          }
          onCancel={() => {
            save.reset();
            setEditing(false);
          }}
        />
      )}

      {prompt !== null && !editing && (
        <Stack gap="sm">
          <Group justify="space-between" gap="xs">
            <SegmentedControl
              size="xs"
              value={view}
              onChange={(value) => setView(value === "changes" ? "changes" : "prompt")}
              data={[
                { value: "prompt", label: "Prompt" },
                { value: "changes", label: "Changes", disabled: base === null },
              ]}
            />
            <ActionButton refusal={editRefusal} onClick={() => setEditing(true)} icon={<Icons.edit size={ICON_SIZE.inline} />}>
              Edit by hand
            </ActionButton>
          </Group>
          {view === "changes" && base !== null ? (
            <PromptChanges
              current={prompt.prompt}
              version={current}
              base={base}
              choices={earlier}
              onBase={(key) => setBaseKey(key)}
            />
          ) : (
            <>
              {base === null && (
                <Text size="xs" c="dimmed">
                  No earlier version to compare with: no take was made from another version of this prompt.
                </Text>
              )}
              <PromptLegend prompt={prompt} />
              <pre className={classes.prompt}>{prompt.prompt}</pre>
            </>
          )}
        </Stack>
      )}

      <RegenerateDialog
        opened={noting}
        title={`Regenerate the prompt of ${name} with a note`}
        description="The model reads your note with the version you see now and writes the prompt of this shot again. No clip is made: read the new prompt, then generate a take with it. The earlier versions stay."
        note="required"
        initialNote={version?.feedback ?? ""}
        notice={entry.needs_confirmation ? "The newest version was written by you." : undefined}
        overwrite={entry.needs_confirmation ? OVERWRITE_OWN_VERSION : undefined}
        cost={COMPILE_COST}
        onClose={() => setNoting(false)}
        onSubmit={(text = "") => {
          compile(text, entry.needs_confirmation);
          setNoting(false);
        }}
      />
      <ReplaceManualModal
        opened={confirming}
        title="Regenerate this prompt?"
        what={`The newest prompt of ${name}`}
        confirmLabel="Regenerate"
        cost={COMPILE_COST}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          compile(undefined, true);
          setConfirming(false);
        }}
      />
    </div>
  );
}

type PromptChangesProps = {
  current: string;
  version: number | null;
  base: EarlierPrompt;
  choices: readonly EarlierPrompt[];
  onBase: (key: string) => void;
};

/** The prompt on view against an earlier one: added words underlined, dropped words struck through. */
function PromptChanges({ current, version, base, choices, onBase }: PromptChangesProps) {
  const earlier = useJobPrompt(base.jobId);
  const before = earlier.data?.media?.prompt ?? null;
  const parts = useMemo(() => (before === null ? [] : diffWords(before, current)), [before, current]);
  const counts = diffCounts(parts);
  return (
    <Stack gap="xs">
      {choices.length > 1 ? (
        <Select
          size="xs"
          label="Compare with"
          allowDeselect={false}
          data={choices.map((one) => ({ value: one.key, label: one.label }))}
          value={base.key}
          onChange={(value) => value !== null && onBase(value)}
        />
      ) : (
        <Text size="xs" c="dimmed">
          Version {version ?? "?"} compared with {base.label.charAt(0).toLowerCase()}
          {base.label.slice(1)}.
        </Text>
      )}
      {earlier.isLoading && <Loader size="xs" />}
      {earlier.isError && (
        <Text size="xs" c="red">
          {describeError(earlier.error)}
        </Text>
      )}
      {!earlier.isLoading && !earlier.isError && before === null && (
        <Text size="xs" c="dimmed">
          No prompt was stored for that take.
        </Text>
      )}
      {before !== null && (
        <>
          <div className={classes.legend}>
            {counts.added === 0 && counts.removed === 0 ? (
              <span>The two prompts are the same.</span>
            ) : (
              <>
                <span>
                  <span className={classes.added}>Added</span> {counts.added} {counts.added === 1 ? "word" : "words"}
                </span>
                <span>
                  <span className={classes.removed}>Removed</span> {counts.removed} {counts.removed === 1 ? "word" : "words"}
                </span>
              </>
            )}
          </div>
          <pre className={classes.prompt} aria-label="The changes of the prompt">
            {parts.map((part, index) =>
              part.kind === "same" ? (
                <span key={index}>{part.text}</span>
              ) : part.kind === "added" ? (
                <ins key={index} className={classes.added}>
                  {part.text}
                </ins>
              ) : (
                <del key={index} className={classes.removed}>
                  {part.text}
                </del>
              ),
            )}
          </pre>
        </>
      )}
    </Stack>
  );
}
