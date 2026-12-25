import { useEffect } from "react";

import type { ReviewDialogProps } from "../../../ui/review";
import { confirmDeleteOwnFootage } from "../../story/footageDelete";
import { openFootagePiece, type FootageItem } from "./footageItems";
import { requestRemoveOwnFile } from "./footageRequests";

/**
 * **Delete file…** on the owner's own file (footage review, UX-018): the question that names the
 * file (UX-001), then the delete, pending on the mark. Kept apart from Reject: the file leaves the
 * mark for good, so there is no undo.
 */
export function DeleteOwnFile({ item, onClose, onRun }: ReviewDialogProps<FootageItem>) {
  useEffect(() => {
    let live = true;
    const piece = openFootagePiece(item);
    if (piece === undefined || piece.origin !== "owner") {
      onClose();
      return;
    }
    void confirmDeleteOwnFootage({ kind: piece.kind, credit: piece.credit, markText: item.mark.text }).then((confirmed) => {
      if (!live) return;
      if (confirmed) onRun((context) => requestRemoveOwnFile(context.queryClient, context.projectId, piece.item_key));
      else onClose();
    });
    return () => {
      live = false;
    };
    // The question is asked once, when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
