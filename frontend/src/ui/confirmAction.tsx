import type { ReactNode } from "react";
import { modals } from "@mantine/modals";

import { ConfirmBody } from "./ConfirmBody";
import type { Cost } from "./cost";
import classes from "./kit.module.css";

/**
 * One question before an action (§4.12, D-11). The confirm button names the action ("Regenerate
 * 5", "Delete 3 files", "Stop the run"), never "OK".
 */
export type ConfirmActionOptions = {
  /** The question: "Regenerate 5 graphics?". */
  title: string;
  /** What happens, and what stays, in a sentence or two. */
  body?: ReactNode;
  /** What the action starts, shown in words under the body. */
  cost?: Cost;
  confirmLabel: string;
  /** The button that changes nothing. "Cancel" when left out. */
  cancelLabel?: string;
  /** Red, and the confirm label names what is destroyed. Only for a loss (D-11). */
  destructive?: boolean;
};

// Above the floating recording windows (z-index 300) and every other dialog, which can ask a
// question themselves.
const Z_INDEX = 1000;

let openQuestion: { id: string; answer: (confirmed: boolean) => void } | null = null;

/**
 * Asks the owner and resolves with true when they confirm; Escape, the close button and Cancel
 * resolve with false. One question at a time: a new one answers the one still open with false.
 *
 * ```ts
 * if (await confirmAction({ title: "Regenerate 5 graphics?", cost: { paidCalls: 5 }, confirmLabel: "Regenerate 5" })) {
 *   regenerate.mutate(...);
 * }
 * ```
 */
export function confirmAction(options: ConfirmActionOptions): Promise<boolean> {
  if (openQuestion !== null) {
    const previous = openQuestion;
    openQuestion = null;
    previous.answer(false);
    modals.close(previous.id);
  }
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const id = `confirm-${Math.random().toString(36).slice(2)}`;
    const answer = (confirmed: boolean) => {
      if (settled) {
        return;
      }
      settled = true;
      if (openQuestion?.id === id) {
        openQuestion = null;
      }
      resolve(confirmed);
    };
    openQuestion = { id, answer };
    modals.open({
      modalId: id,
      title: options.title,
      zIndex: Z_INDEX,
      classNames: { title: classes.confirmTitle },
      // Closed by Escape, the close button or the overlay: nothing happens.
      onClose: () => answer(false),
      children: (
        <ConfirmBody
          options={options}
          onAnswer={(confirmed) => {
            answer(confirmed);
            modals.close(id);
          }}
        />
      ),
    });
  });
}

/** Asks, then runs `action` once the owner confirms: for a button's `onClick`. */
export function confirmThen(options: ConfirmActionOptions, action: () => void): void {
  void confirmAction(options).then((confirmed) => {
    if (confirmed) {
      action();
    }
  });
}
