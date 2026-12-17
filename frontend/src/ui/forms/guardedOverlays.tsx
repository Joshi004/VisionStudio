import { Drawer, Modal } from "@mantine/core";
import type { DrawerProps, ModalProps } from "@mantine/core";

import type { ConfirmActionOptions } from "../confirmAction";
import { RequestCloseContext, useGuardedClose } from "./guardedClose";
import { UnsavedScopeContext, useNewUnsavedScope } from "./useUnsavedChanges";

export type GuardedModalProps = ModalProps & {
  /** The question asked before the changes inside are thrown away; the editor's own by default. */
  discardPrompt?: ConfirmActionOptions;
};

/**
 * A Mantine `Modal` that is its own unsaved scope: the editors inside register with it
 * (`useUnsavedChanges`), and the X, Escape or a click outside asks before their changes are lost.
 * Leaving the page asks too, through the layout's guard.
 */
export function GuardedModal({ onClose, discardPrompt, children, ...props }: GuardedModalProps) {
  const scope = useNewUnsavedScope("modal");
  const close = useGuardedClose(scope, onClose, discardPrompt);
  return (
    <Modal {...props} onClose={close}>
      <UnsavedScopeContext.Provider value={scope}>
        <RequestCloseContext.Provider value={close}>{children}</RequestCloseContext.Provider>
      </UnsavedScopeContext.Provider>
    </Modal>
  );
}

export type GuardedDrawerProps = DrawerProps & {
  discardPrompt?: ConfirmActionOptions;
};

/** The same for a Mantine `Drawer` (the inspector, a run in a lab). */
export function GuardedDrawer({ onClose, discardPrompt, children, ...props }: GuardedDrawerProps) {
  const scope = useNewUnsavedScope("drawer");
  const close = useGuardedClose(scope, onClose, discardPrompt);
  return (
    <Drawer {...props} onClose={close}>
      <UnsavedScopeContext.Provider value={scope}>
        <RequestCloseContext.Provider value={close}>{children}</RequestCloseContext.Provider>
      </UnsavedScopeContext.Provider>
    </Drawer>
  );
}
