import { Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import { describeError } from "../../../api/errors";
import { requestCompileOnePrompt } from "../../../api/shotPrompts";
import { requestGenerateOneShot } from "../../../api/shotTakes";
import { confirmAction } from "../../../ui/confirmAction";
import { GuardedModal } from "../../../ui/forms";
import { notify } from "../../../ui/notify";
import type { ReviewDialogProps } from "../../../ui/review";
import type { ShotItem } from "../../story/takes/shotItems";
import { PromptEditing, PromptNoteDialog } from "../../story/takes/ShotPromptTools";
import { useShotPrompt } from "../../story/takes/useShotPrompt";
import { generateRefusal, shotLabel } from "../../story/takes/takeRules";
import { ONE_CLIP, itemName } from "../../story/takes/useShotTakesActions";

/* The dialogs of the clips review's decisions (UX-019). */

/**
 * **Regenerate with a note…** (Shift+N): the model writes the shot's prompt again with the note
 * (one paid call). No clip is made: the new prompt shows in the details to read, with
 * **Generate with this prompt**.
 */
export function RegenerateWithNote({ item, projectId, onClose, onRun }: ReviewDialogProps<ShotItem>) {
  const prompt = useShotPrompt(projectId, item);
  return (
    <PromptNoteDialog
      opened
      item={item}
      entry={prompt.entry}
      onClose={onClose}
      onSubmit={(note, confirmReplaceManual) =>
        onRun((context) =>
          requestCompileOnePrompt(context.queryClient, context.projectId, {
            sceneId: item.scene.id,
            shotId: item.entry.shot.id,
            confirmReplaceManual,
            feedback: note,
          }),
        )
      }
    />
  );
}

/** **Edit the prompt** (E): the hand editor, with its leave guard; **Save and generate** asks first. */
export function EditPrompt({ item, projectId, onClose }: ReviewDialogProps<ShotItem>) {
  const queryClient = useQueryClient();
  const prompt = useShotPrompt(projectId, item);
  const generate = async () => {
    const ok = await confirmAction({
      title: `Generate ${itemName(item).toLowerCase()} with this prompt?`,
      body: "The video model makes one more take of this shot from the prompt you saved, on the remote server. Earlier takes stay.",
      cost: ONE_CLIP,
      confirmLabel: "Generate",
    });
    if (!ok) return;
    try {
      await requestGenerateOneShot(queryClient, projectId, { sceneId: item.scene.id, shotId: item.entry.shot.id });
      notify.success(`${itemName(item)}: a new take is being made`);
    } catch (cause) {
      notify.error({ title: "Could not start the clip", message: describeError(cause) });
    }
  };
  return (
    <GuardedModal opened onClose={onClose} title={`Edit the prompt of ${shotLabel(item.entry.shot.id).toLowerCase()}`} size="xl">
      {prompt.editRefusal !== null ? (
        <Text size="sm" c="dimmed">
          {prompt.editRefusal}
        </Text>
      ) : prompt.entry ? (
        <PromptEditing
          projectId={projectId}
          item={item}
          entry={prompt.entry}
          canGenerate={generateRefusal(item.entry) === null}
          onGenerate={() => void generate()}
          onDone={onClose}
        />
      ) : null}
    </GuardedModal>
  );
}
