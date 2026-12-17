import { useMemo, useState, type ReactNode } from "react";

import { confirmAction } from "../confirmAction";
import { hasCost } from "../cost";
import { RegenerateDialog } from "../RegenerateDialog";
import { runBulk } from "../selection";
import type { BulkAction, BulkNoun } from "../selection";
import { addCosts } from "./prefetch";
import type { ReviewBulkAction, ReviewRunContext } from "./types";

export type UseReviewBulkOptions<Item> = {
  actions: readonly ReviewBulkAction<Item>[];
  noun: BulkNoun;
  /** The selected items (shown or hidden by the filter). */
  selected: readonly Item[];
  keyOf: (item: Item) => string;
  labelOf: (item: Item) => string;
  runContext: ReviewRunContext;
  /** Each item while its request runs, and after: for its spinner. */
  onPending?: (key: string, doing: string | null) => void;
  /** After each item is done (the end summary's tally). */
  onDone?: (done: string) => void;
};

/**
 * A kind's bulk actions for the bulk bar (§4.10), shared by the review screen and the steps'
 * compact lists: how many each applies to and why it skips the others, the total cost, the
 * confirmation (or the one note dialog, with the count and the cost), then the runner with Undo
 * where an inverse exists. Returns the bar's actions and the dialog to render.
 */
export function useReviewBulk<Item>({
  actions,
  noun,
  selected,
  keyOf,
  labelOf,
  runContext,
  onPending,
  onDone,
}: UseReviewBulkOptions<Item>): { actions: BulkAction[]; dialog: ReactNode } {
  const [noting, setNoting] = useState<{ action: ReviewBulkAction<Item>; targets: Item[] } | null>(null);

  const run = async (action: ReviewBulkAction<Item>, targets: Item[], note?: string) => {
    const inverse = action.inverse;
    await runBulk({
      verb: action.verb,
      noun,
      items: targets,
      keyOf,
      labelOf,
      concurrency: action.concurrency,
      run: async (item) => {
        const key = keyOf(item);
        onPending?.(key, action.verb.doing);
        try {
          await action.run(item, runContext, note);
          onDone?.(action.verb.done);
        } finally {
          onPending?.(key, null);
        }
      },
      undo: inverse ? { verb: inverse.verb, run: (item) => inverse.run(item, runContext) } : undefined,
    });
  };

  const start = async (action: ReviewBulkAction<Item>) => {
    const targets = selected.filter(action.applies);
    if (targets.length === 0) return;
    if (action.note) {
      setNoting({ action, targets });
      return;
    }
    if (action.confirm) {
      const cost = addCosts(targets.map((item) => action.cost?.(item)));
      const ok = await confirmAction({ ...action.confirm(targets.length), cost: hasCost(cost) ? cost : undefined });
      if (!ok) return;
    }
    await run(action, targets);
  };

  const barActions = useMemo(
    () =>
      actions.map((action): BulkAction => {
        const targets = selected.filter(action.applies);
        const cost = addCosts(targets.map((item) => action.cost?.(item)));
        return {
          id: action.id,
          label: action.note ? `${action.label}…` : action.label,
          icon: action.icon,
          applies: targets.length,
          skipReason: action.skipReason,
          noneReason: `None of the selected ${noun[1]} can: they ${action.skipReason}.`,
          cost: hasCost(cost) ? cost : undefined,
          onRun: () => void start(action),
        };
      }),
    // `start` reads the same inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actions, selected, noun],
  );

  const dialog = (
    <RegenerateDialog
      opened={noting !== null}
      title={noting?.action.note?.title ?? ""}
      description={noting?.action.note?.description}
      note="required"
      cost={noting ? addCosts(noting.targets.map((item) => noting.action.cost?.(item))) : undefined}
      submitLabel={noting ? `${noting.action.verb.label} ${noting.targets.length}` : undefined}
      onClose={() => setNoting(null)}
      onSubmit={(note) => {
        if (noting === null) return;
        const { action, targets } = noting;
        setNoting(null);
        void run(action, targets, note);
      }}
    />
  );

  return { actions: barActions, dialog };
}
