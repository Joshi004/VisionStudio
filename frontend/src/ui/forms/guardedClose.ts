import { createContext, useCallback, useContext } from "react";

import type { ConfirmActionOptions } from "../confirmAction";
import { confirmAction } from "../confirmAction";
import { confirmDiscardChanges, hasUnsavedChanges } from "./useUnsavedChanges";
import type { UnsavedScope } from "./useUnsavedChanges";

/**
 * A close that asks first when an editor inside `scope` holds unsaved changes (§4.15): the X,
 * Escape and a click outside of a modal or drawer. `prompt` words the question instead of the
 * first editor's own (it must be a constant). A button that discards on purpose calls `onClose`
 * itself.
 */
export function useGuardedClose(
  scope: UnsavedScope,
  onClose: () => void,
  prompt?: ConfirmActionOptions,
): () => void {
  return useCallback(() => {
    if (!hasUnsavedChanges(scope)) {
      onClose();
      return;
    }
    const asked = prompt ? confirmAction(prompt) : confirmDiscardChanges(scope);
    void asked.then((discard) => {
      if (discard) {
        onClose();
      }
    });
  }, [scope, onClose, prompt]);
}

export const RequestCloseContext = createContext<(() => void) | null>(null);

/**
 * Inside a `GuardedModal` or `GuardedDrawer`: its close that asks first, for a **Cancel** button
 * that should ask like the X does. Null outside one.
 */
export function useRequestClose(): (() => void) | null {
  return useContext(RequestCloseContext);
}
