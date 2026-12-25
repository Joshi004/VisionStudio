import { requestRunGraphicBrief } from "../../../api/graphicBriefs";
import { requestAskGraphicAgain } from "../../../api/shotGraphics";
import type { ReviewDialogProps } from "../../../ui/review";
import { BriefEditing } from "../../story/BriefEditorModal";
import { briefEditTarget } from "../../story/briefDraft";
import { RegenerateGraphicDialog } from "../../story/RegenerateGraphicDialog";
import { defaultTry, graphicName, type GraphicItem } from "./graphicItems";

/* The dialogs of the graphics review's decisions (UX-017). */

/** **Regenerate with a note…** (Shift+N): a new brief then a new graphic, or a new graphic from this brief. */
export function RegenerateWithNote({ item, onClose, onRun }: ReviewDialogProps<GraphicItem>) {
  const fromAttempt = defaultTry(item)?.attempt.id;
  return (
    <RegenerateGraphicDialog
      shot={item.graphic}
      label={item.ref.overlay ? "this graphic" : graphicName(item).toLowerCase()}
      onClose={onClose}
      onRedo={async (request) => {
        onRun((context) =>
          request.newBrief
            ? requestRunGraphicBrief(context.queryClient, context.projectId, item.ref, {
                feedback: request.note,
                thenMake: true,
              })
            : requestAskGraphicAgain(context.queryClient, context.projectId, item.ref, {
                note: request.note,
                fromAttempt: request.note !== undefined ? fromAttempt : undefined,
              }),
        );
      }}
    />
  );
}

/** **Edit the brief** (E): the brief editor, with its leave guard. It saves by itself. */
export function EditBrief({ item, projectId, onClose }: ReviewDialogProps<GraphicItem>) {
  const target = item.brief ? briefEditTarget(item.ref.sceneId, item.brief, item.ref.overlay) : null;
  if (target === null) return null;
  return <BriefEditing projectId={projectId} target={target} onClose={onClose} />;
}

