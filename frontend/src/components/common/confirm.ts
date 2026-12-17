import type { ReactNode } from "react";

import { confirmAction } from "../../ui/confirmAction";

/**
 * One question to the owner before an action: what it does, and two buttons. The confirm button
 * names the action ("Delete file", "Stop the run"), never "OK". `destructive` makes it red; a
 * confirmation that loses nothing is never red.
 */
export type ConfirmOptions = {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  /** The button that changes nothing. "Cancel" when left out. */
  cancelLabel?: string;
  destructive?: boolean;
};

/**
 * Asks the owner and resolves with true when they confirm (UX-001). Since UX-005 it is the kit's
 * `confirmAction` (`@mantine/modals`); new code calls `confirmAction` directly, which can also
 * state a cost.
 */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  return confirmAction(options);
}
