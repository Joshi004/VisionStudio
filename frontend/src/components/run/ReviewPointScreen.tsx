import { useState } from "react";
import { Button, Group, SegmentedControl, Text, Tooltip } from "@mantine/core";

import type { PipelineReview, RejectedTarget, SceneReview } from "../../api/storyPipeline";
import { panelHelp } from "../../help";
import { confirmAction } from "../../ui/confirmAction";
import type { Cost } from "../../ui/cost";
import { IconAction } from "../../ui/IconAction";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { InfoHint } from "../../ui/InfoHint";
import { ImageThumb } from "../../ui/media";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import {
  BulkActionBar,
  SelectAllHeader,
  SelectionCheckbox,
  selectableRowProps,
  useSelection,
  type BulkAction,
} from "../../ui/selection";
import { StatusBadge } from "../../ui/status";
import { useInspector } from "../board/useInspector";
import { answerKey, clearReviewChoices, useReviewChoices } from "../story/reviewChoices";
import { answerSummary, reviewItem } from "./reviewItem";
import classes from "./run.module.css";

/** The steps whose targets are made again with the note as a feedback note (B-3, PHASE-038). */
const NOTE_STEPS: ReadonlySet<string> = new Set(["shot_plans"]);

/** The steps whose targets are clips made on the remote server. */
const REMOTE_STEPS: ReadonlySet<string> = new Set(["shot_generation"]);

type ReviewTarget = PipelineReview["steps"][number]["targets"][number];

type Row = {
  key: string;
  step: string;
  stepLabel: string;
  target: ReviewTarget;
};

type ReviewPointScreenProps = {
  /** The run's review point, or a scene's own (SCN-010). */
  review: PipelineReview | SceneReview;
  /** "Scene 3: The cellar" for a scene's own review. */
  sceneLabel?: string;
  /** Where the answers are kept while the screen is away (`reviewChoicesKey`). */
  choicesKey: string;
  isPending: boolean;
  /** Sends the answer; `done` is called once it went through, and forgets the answers here. */
  onContinue: (rejected: RejectedTarget[], done: () => void) => void;
};

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** What making the rejected targets again starts: clips on the remote server, or paid model jobs. */
function rejectCost(rows: readonly Row[]): Cost {
  const remote = rows.filter((row) => REMOTE_STEPS.has(row.step)).length;
  const paid = rows.length - remote;
  return {
    ...(paid > 0 ? { paidJobs: paid } : {}),
    ...(remote > 0 ? { remoteJobs: remote, remoteUnit: "clip" } : {}),
    upTo: true,
  };
}

/**
 * A review point (UX-016, B-3): what the run made at this point, each with its preview, to approve
 * or reject (one by one or the selection, with a note), **Show** to open an item in the inspector
 * (the answers stay), and **Continue**, which sums up first. Everything not rejected counts as
 * approved.
 */
export function ReviewPointScreen({ review, sceneLabel, choicesKey, isPending, onContinue }: ReviewPointScreenProps) {
  const { answers, setRejected, setNote } = useReviewChoices(choicesKey);
  const inspector = useInspector();
  const sceneId = "scene" in review ? review.scene.id : null;
  const help = panelHelp("run_review");
  const [noteFor, setNoteFor] = useState<Row[] | null>(null);

  const rows: Row[] = review.steps.flatMap((step) =>
    step.targets.map((target) => ({ key: answerKey(step.key, target.key), step: step.key, stepLabel: step.label, target })),
  );
  const selection = useSelection<string, Row>({
    orderedKeys: rows.map((row) => row.key),
    knownKeys: rows.map((row) => row.key),
    items: rows,
    keyOf: (row) => row.key,
  });

  const isRejected = (row: Row) => answers.rejected[row.key] === true;
  const rejectedRows = rows.filter(isRejected);
  const withNotes = rejectedRows.filter((row) => (answers.notes[row.key] ?? "") !== "").length;
  const selectedRows = rows.filter((row) => selection.has(row.key));

  function rejectedTargets(): RejectedTarget[] {
    return rejectedRows.map((row) => {
      const note = answers.notes[row.key];
      return note ? { step: row.step, target: row.target.key, note } : { step: row.step, target: row.target.key };
    });
  }

  async function continueRun() {
    const rejected = rejectedRows.length;
    const summary = answerSummary(rows.length - rejected, rejected, withNotes);
    const confirmed = await confirmAction(
      rejected === 0
        ? {
            title: sceneLabel === undefined ? "Approve everything and continue?" : `Approve ${sceneLabel}?`,
            body: `${summary}. The run goes on from here.`,
            confirmLabel: sceneLabel === undefined ? "Continue" : "Approve this scene",
          }
        : {
            title: `Regenerate ${plural(rejected, "rejected item")}?`,
            body: `${summary}. The rejected ${rejected === 1 ? "item is" : "items are"} made again and the run waits here once more. What you approved is kept.`,
            cost: rejectCost(rejectedRows),
            confirmLabel: `Regenerate ${rejected} and continue`,
          },
    );
    if (confirmed) {
      onContinue(rejectedTargets(), () => clearReviewChoices(choicesKey));
    }
  }

  function noteDescription(target: readonly Row[]): string {
    return target.every((row) => NOTE_STEPS.has(row.step))
      ? "What should be different. The shot plan is made again with your note; it is used once."
      : target.some((row) => NOTE_STEPS.has(row.step))
        ? "What should be different. The shot plans are made again with it; the other items are made again without it, and the note is kept with the run."
        : "What should be different. This step makes the item again without reading notes: the note is kept with the run and shown here at the next review.";
  }

  const bulkActions: BulkAction[] = [
    {
      id: "approve",
      label: "Approve",
      icon: Icons.accept,
      applies: selectedRows.filter(isRejected).length,
      skipReason: "are approved already",
      noneReason: "Every selected item is approved already.",
      onRun: () => setRejected(selection.keys, false),
    },
    {
      id: "reject",
      label: "Reject…",
      icon: Icons.reject,
      onRun: () => setNoteFor(selectedRows),
    },
  ];

  const openRow = inspector.item;

  return (
    <section
      className={`${classes.card} ${classes.reviewCard}`}
      aria-label={sceneLabel === undefined ? "Review point" : `Review of ${sceneLabel}`}
    >
      <div className={classes.cardHead}>
        <Group gap="xs" style={{ minWidth: 0 }}>
          <StatusBadge status="needs_you" label="Your review" />
          <h3 className={classes.cardTitle}>
            {sceneLabel === undefined ? review.label : `${sceneLabel} · ${review.label.toLowerCase()}`}
          </h3>
          {help?.about && (
            <InfoHint title="Review points" label="About this review">
              {help.about}
            </InfoHint>
          )}
        </Group>
        <Text size="sm" c="dimmed" style={{ flexShrink: 0 }}>
          {answerSummary(rows.length - rejectedRows.length, rejectedRows.length, withNotes)}
        </Text>
      </div>
      <Text size="sm" c="dimmed">
        {sceneLabel === undefined
          ? help?.summary
          : "This scene waits for you; the other scenes go on. Rejected items are made again."}
      </Text>

      {rows.length > 0 && <SelectAllHeader selection={selection} noun="items" />}

      {review.steps.map((step) => (
        <div key={step.key} className={classes.reviewStep}>
          <div className={classes.reviewStepHead}>
            <span>{step.label}</span>
            <Text span size="xs" c="dimmed" fw={400}>
              {plural(step.targets.length, "item")}
            </Text>
          </div>
          {step.targets.length === 0 && (
            <Text size="sm" c="dimmed" px="xs" pb="xs">
              Nothing was made in this step.
            </Text>
          )}
          {step.targets.map((target) => {
            const row: Row = { key: answerKey(step.key, target.key), step: step.key, stepLabel: step.label, target };
            const rejected = isRejected(row);
            const note = answers.notes[row.key];
            const item = reviewItem(sceneId, step.key, target.key);
            const preview = target.picture_url ?? target.poster_url ?? null;
            return (
              <div
                key={target.key}
                {...selectableRowProps(selection, row.key, { className: classes.target })}
                data-open={openRow === item || undefined}
              >
                <SelectionCheckbox selection={selection} itemKey={row.key} label={target.label} />
                {preview !== null ? (
                  <div className={classes.thumb}>
                    <ImageThumb src={preview} alt={target.label} ratio="16:9" title={target.label} />
                  </div>
                ) : (
                  <div className={classes.thumbEmpty} aria-hidden>
                    <Icons.empty size={ICON_SIZE.button} />
                  </div>
                )}
                <div className={classes.targetText}>
                  <span className={classes.targetLabel} title={target.label}>
                    {target.label}
                  </span>
                  {rejected && note ? (
                    <span className={classes.targetNote} title={note}>
                      <Icons.regenerateWithNote size={ICON_SIZE.badge} />
                      <span>{note}</span>
                    </span>
                  ) : target.note ? (
                    <span className={classes.targetNote} title={target.note}>
                      <Icons.reviewed size={ICON_SIZE.badge} />
                      <span>Made again with your note: {target.note}</span>
                    </span>
                  ) : null}
                </div>
                <div className={classes.targetActions}>
                  {rejected && (
                    <IconAction
                      icon={Icons.regenerateWithNote}
                      label={note ? "Edit the note" : "Add a note"}
                      onClick={() => setNoteFor([row])}
                    />
                  )}
                  <Tooltip label="Open it in the inspector">
                    <Button
                      size="compact-sm"
                      variant="subtle"
                      onClick={() => inspector.open(item)}
                      leftSection={<Icons.open size={ICON_SIZE.inline} />}
                    >
                      Show
                    </Button>
                  </Tooltip>
                  <SegmentedControl
                    size="xs"
                    value={rejected ? "reject" : "approve"}
                    onChange={(value) => setRejected([row.key], value === "reject")}
                    aria-label={`Decision on ${target.label}`}
                    data={[
                      { value: "approve", label: "Approve" },
                      { value: "reject", label: "Reject" },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ))}

      <div className={classes.reviewFoot}>
        <Text size="sm" c="dimmed">
          {rejectedRows.length === 0
            ? "Everything here counts as approved."
            : `${plural(rejectedRows.length, "item")} will be made again, then you review ${rejectedRows.length === 1 ? "it" : "them"} here once more.`}
        </Text>
        <Button
          onClick={() => void continueRun()}
          loading={isPending}
          leftSection={<Icons.continue size={ICON_SIZE.button} />}
        >
          {rejectedRows.length === 0
            ? sceneLabel === undefined
              ? "Continue…"
              : "Approve this scene…"
            : `Regenerate ${rejectedRows.length} and continue…`}
        </Button>
      </div>

      <BulkActionBar selection={selection} actions={bulkActions} />
      <RegenerateDialog
        opened={noteFor !== null}
        onClose={() => setNoteFor(null)}
        title={
          noteFor === null
            ? ""
            : noteFor.length === 1
              ? `Reject ${noteFor[0].target.label}`
              : `Reject ${plural(noteFor.length, "item")}`
        }
        description="It is made again when the run continues, and you review it here once more."
        note="optional"
        noteDescription={noteFor !== null ? noteDescription(noteFor) : undefined}
        initialNote={noteFor !== null && noteFor.length === 1 ? (answers.notes[noteFor[0].key] ?? "") : ""}
        submitLabel={noteFor !== null && noteFor.length > 1 ? `Reject ${noteFor.length}` : "Reject"}
        onSubmit={(note) => {
          if (noteFor !== null) {
            setNote(
              noteFor.map((row) => row.key),
              note,
            );
          }
        }}
      />
    </section>
  );
}
