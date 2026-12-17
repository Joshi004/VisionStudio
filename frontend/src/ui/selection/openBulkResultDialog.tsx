import { modals } from "@mantine/modals";

import kit from "../kit.module.css";
import { BulkResultDialog } from "./BulkResultDialog";
import type { BulkNoun, BulkOutcome, BulkVerb } from "./runQueue";

export type BulkResultDialogOptions = {
  /** "Cancel 12 jobs": what was asked. */
  title: string;
  outcomes: BulkOutcome[];
  verb: Pick<BulkVerb, "done">;
  noun: BulkNoun;
  /** Runs the failed items again (and the ones not done), shown as **Retry failed**. */
  onRetryFailed?: (outcomes: BulkOutcome[]) => void;
};

/**
 * Opens the result dialog of a bulk action (`BulkResultDialog`): `runBulk` does when an item
 * failed. Above every other dialog, like a confirmation.
 */
export function openBulkResultDialog({ title, outcomes, verb, noun, onRetryFailed }: BulkResultDialogOptions): string {
  const id = `bulk-result-${Math.random().toString(36).slice(2)}`;
  modals.open({
    modalId: id,
    title,
    size: "lg",
    zIndex: 1000,
    classNames: { title: kit.confirmTitle },
    children: (
      <BulkResultDialog
        outcomes={outcomes}
        verb={verb}
        noun={noun}
        onRetryFailed={onRetryFailed}
        onClose={() => modals.close(id)}
      />
    ),
  });
  return id;
}
