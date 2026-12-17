import { notify } from "../notify";
import { openBulkResultDialog } from "./openBulkResultDialog";
import type { BulkNoun, BulkOutcome, BulkVerb, QueueStop } from "./runQueue";
import { countOf, runQueue } from "./runQueue";

export type BulkUndo<T> = {
  /** The inverse, in its three forms: "Undo", "Undoing", "undone"; or "Restore"… */
  verb: BulkVerb;
  /** The request that takes one item back. */
  run: (item: T) => Promise<unknown>;
};

export type RunBulkOptions<T> = {
  /** "Cancel", "Cancelling", "cancelled". */
  verb: BulkVerb;
  /** "job", "jobs". */
  noun: BulkNoun;
  items: readonly T[];
  keyOf: (item: T) => string | number;
  labelOf: (item: T) => string;
  /** The per-item request (D-8: today's per-item endpoints). */
  run: (item: T) => Promise<unknown>;
  /** Three at a time by default. */
  concurrency?: number;
  /** Where an inverse exists (§4.14), the success toast offers **Undo**. */
  undo?: BulkUndo<T>;
  /** Called once at the end, with every outcome: reload the lists, drop the keys that went. */
  onSettled?: (outcomes: BulkOutcome<T>[]) => void;
};

/**
 * Runs a bulk action in the browser (§4.10, D-8): the per-item request for each item, three at
 * a time, with one toast that counts ("Cancelling 12 jobs", "7 of 12…") and has **Cancel**. At the end it
 * says "12 jobs cancelled" (with **Undo** when an inverse exists), or opens the result dialog
 * listing the failures with their reasons and **Retry failed**. It never asks: the caller
 * confirms first when the action costs or loses something.
 */
export async function runBulk<T>(options: RunBulkOptions<T>): Promise<BulkOutcome<T>[]> {
  const { verb, noun, items, keyOf, labelOf, run, concurrency = 3, undo, onSettled } = options;
  if (items.length === 0) {
    return [];
  }
  const stop: QueueStop = { stopped: false };
  const total = items.length;
  const doingText = (ended: number) => `${Math.min(ended + 1, total)} of ${total}…`;
  const toast = notify.progress({
    title: `${verb.doing} ${countOf(total, noun)}`,
    message: doingText(0),
    actions: [{ label: "Cancel", onClick: () => (stop.stopped = true) }],
  });

  const outcomes = await runQueue({
    items,
    keyOf,
    labelOf,
    run,
    concurrency,
    stop,
    onProgress: (ended) => {
      if (!stop.stopped && ended < total) {
        toast.update(doingText(ended));
      }
    },
  });
  onSettled?.(outcomes);

  const done = outcomes.filter((outcome) => outcome.status === "done");
  const failed = outcomes.filter((outcome) => outcome.status === "failed");
  const notDone = outcomes.length - done.length - failed.length;

  if (failed.length === 0) {
    const doneItems = done.map((outcome) => outcome.item);
    const message =
      notDone > 0
        ? `${countOf(done.length, noun)} ${verb.done} · ${notDone} not done`
        : `${countOf(done.length, noun)} ${verb.done}`;
    toast.success(message, {
      title: notDone > 0 ? "Stopped" : undefined,
      undo:
        undo && doneItems.length > 0
          ? () => void runBulk({ ...options, verb: undo.verb, run: undo.run, items: doneItems, undo: undefined })
          : undefined,
    });
    return outcomes;
  }

  notify.hide(toast.id);
  openBulkResultDialog({
    title: `${verb.label} ${countOf(total, noun)}`,
    outcomes,
    verb,
    noun,
    onRetryFailed: (again) => void runBulk({ ...options, items: again.map((outcome) => outcome.item as T) }),
  });
  return outcomes;
}
