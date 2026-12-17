import { Alert, Button, Text } from "@mantine/core";

import { useSaveShotPrompt, type ShotPromptEntry } from "../../../api/shotPrompts";
import { OVERWRITE_OWN_VERSION, RegenerateDialog } from "../../../ui/RegenerateDialog";
import { ShotPromptEditor } from "../ShotPromptEditor";
import { ShotPromptReview } from "../ShotPromptReview";
import type { ShotItem } from "./shotItems";
import { selectedTake, shotLabel } from "./takeRules";
import type { ShotPromptState } from "./useShotPrompt";

/*
 * The prompt a shot's clips are made from, as the clips step and the clips review use it
 * (PHASE-038, split out of `ShotTakesPanel` in UX-019): where it stands, a newer prompt to read
 * before generating, the hand editor and "Regenerate the prompt with a note". UX-020's shot
 * inspector gets the full prompt tab; these stay the clips step's short way in.
 */

type PromptNoteDialogProps = {
  opened: boolean;
  item: ShotItem;
  entry: ShotPromptEntry | undefined;
  onClose: () => void;
  onSubmit: (note: string, confirmReplaceManual: boolean) => void;
};

/** "Regenerate the prompt with a note…": one paid call; no clip is made. */
export function PromptNoteDialog({ opened, item, entry, onClose, onSubmit }: PromptNoteDialogProps) {
  return (
    <RegenerateDialog
      opened={opened}
      title={`Regenerate the prompt of ${shotLabel(item.entry.shot.id).toLowerCase()} with a note`}
      description="The model reads your note with the version you see now and writes the prompt of this shot again. No clip is made: read the new prompt, then generate a take with it. The earlier versions stay."
      note="required"
      initialNote={entry?.version?.feedback ?? ""}
      notice={entry?.needs_confirmation ? "The newest version was written by you." : undefined}
      overwrite={entry?.needs_confirmation ? OVERWRITE_OWN_VERSION : undefined}
      cost={{ paidCalls: 1 }}
      onClose={onClose}
      onSubmit={(text = "") => {
        onSubmit(text, entry?.needs_confirmation ?? false);
        onClose();
      }}
    />
  );
}

type PromptEditingProps = {
  projectId: number;
  item: ShotItem;
  entry: ShotPromptEntry;
  /** "Save and generate": asks for the clip after the prompt is saved. */
  onGenerate: () => void;
  canGenerate: boolean;
  onDone: () => void;
};

/** The hand editor of the prompt, with **Save** and **Save and generate**. */
export function PromptEditing({ projectId, item, entry, onGenerate, canGenerate, onDone }: PromptEditingProps) {
  const save = useSaveShotPrompt(projectId);
  if (entry.prompt === null) return null;
  const run = (pieces: Record<string, string>, thenGenerate: boolean) =>
    save.mutate(
      { sceneId: item.scene.id, shotId: item.entry.shot.id, pieces },
      {
        onSuccess: () => {
          onDone();
          if (thenGenerate) onGenerate();
        },
      },
    );
  return (
    <ShotPromptEditor
      prompt={entry.prompt}
      saving={save.isPending}
      error={save.error}
      onSave={(pieces) => run(pieces, false)}
      extra={(pieces, canSave) => (
        <Button variant="default" disabled={!canSave || !canGenerate} loading={save.isPending} onClick={() => run(pieces, true)}>
          Save and generate
        </Button>
      )}
      onCancel={onDone}
    />
  );
}

type PromptNoticesProps = {
  item: ShotItem;
  state: ShotPromptState;
  canGenerate: boolean;
  onGenerate: () => void;
  onFeedback: () => void;
  onEdit: () => void;
};

/** A newer prompt to read before generating; the prompt being written; its job's error. */
export function PromptNotices({ item, state, canGenerate, onGenerate, onFeedback, onEdit }: PromptNoticesProps) {
  const { entry } = state;
  const reference = selectedTake(item.entry) ?? item.entry.takes[0];
  return (
    <>
      {state.working && (
        <Text size="xs" c="dimmed">
          The prompt is being written again. Nothing is generated until you read it and press Generate.
        </Text>
      )}
      {entry?.job?.status === "failed" && (
        <Alert color="red" p="xs" title="The prompt could not be written">
          {entry.job.error ?? "The job failed."}
        </Alert>
      )}
      {state.newer && entry?.prompt && entry.version && reference && (
        <ShotPromptReview
          prompt={entry.prompt}
          version={entry.version}
          take={{ number: reference.take_number, jobId: reference.job?.id ?? null }}
          canGenerate={canGenerate}
          canRewrite={state.rewriteRefusal === null}
          onGenerate={onGenerate}
          onFeedback={onFeedback}
          onEdit={onEdit}
        />
      )}
    </>
  );
}
