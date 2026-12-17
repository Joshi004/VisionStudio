import { describeError } from "../../api/errors";

/** What happened to one item of a bulk action. */
export type BulkOutcomeStatus = "done" | "failed" | "skipped";

export type BulkOutcome<T = unknown> = {
  item: T;
  key: string;
  /** What the item is called, in the result list. */
  label: string;
  status: BulkOutcomeStatus;
  /** Why it failed or was skipped; for a done item, an optional remark ("already gone"). */
  message: string | null;
};

/** Stops a queue: the items not started yet are skipped, the ones under way finish. */
export type QueueStop = { stopped: boolean };

export type RunQueueOptions<T> = {
  items: readonly T[];
  keyOf: (item: T) => string | number;
  labelOf: (item: T) => string;
  /** The request for one item. A thrown error is that item's failure, with its message. */
  run: (item: T) => Promise<unknown>;
  /** How many at once: three by default (D-8); deletes go one at a time. */
  concurrency?: number;
  stop?: QueueStop;
  /** Called after each item ends, with how many have ended. */
  onProgress?: (ended: number, total: number) => void;
};

/** Said of an item that was never sent because the run was stopped. */
export const STOPPED_MESSAGE = "Not done: the run was stopped before it.";

/**
 * Runs one request per item, a few at a time, and keeps going when one fails: every item gets
 * an outcome, in the order given. Each request commits on its own, so a run is not
 * all-or-nothing (D-8).
 */
export async function runQueue<T>({
  items,
  keyOf,
  labelOf,
  run,
  concurrency = 3,
  stop,
  onProgress,
}: RunQueueOptions<T>): Promise<BulkOutcome<T>[]> {
  const outcomes: BulkOutcome<T>[] = items.map((item) => ({
    item,
    key: String(keyOf(item)),
    label: labelOf(item),
    status: "skipped",
    message: STOPPED_MESSAGE,
  }));
  let next = 0;
  let ended = 0;

  async function worker() {
    while (next < items.length && !stop?.stopped) {
      const index = next;
      next += 1;
      try {
        await run(items[index]);
        outcomes[index] = { ...outcomes[index], status: "done", message: null };
      } catch (error) {
        outcomes[index] = { ...outcomes[index], status: "failed", message: describeError(error) };
      }
      ended += 1;
      onProgress?.(ended, items.length);
    }
  }

  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, worker);
  await Promise.all(workers);
  return outcomes;
}

/** "1 job", "12 jobs". */
export function countOf(count: number, noun: BulkNoun): string {
  return `${count} ${count === 1 ? noun[0] : noun[1]}`;
}

/** What the items are called: singular, then plural ("job", "jobs"). */
export type BulkNoun = readonly [string, string];

/** The verb of a bulk action, in its three forms: "Cancel", "Cancelling", "cancelled". */
export type BulkVerb = { label: string; doing: string; done: string };

/** "9 cancelled · 2 failed · 1 not done". */
export function outcomeSummary(outcomes: readonly BulkOutcome[], verb: Pick<BulkVerb, "done">): string {
  const done = outcomes.filter((outcome) => outcome.status === "done").length;
  const failed = outcomes.filter((outcome) => outcome.status === "failed").length;
  const skipped = outcomes.filter((outcome) => outcome.status === "skipped").length;
  const parts = [`${done} ${verb.done}`];
  if (failed > 0) parts.push(`${failed} failed`);
  if (skipped > 0) parts.push(`${skipped} not done`);
  return parts.join(" · ");
}
