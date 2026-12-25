import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  invalidateAfterJobAction,
  requestCancelJob,
  requestResubmitJob,
  type JobSummary,
} from "../../api/jobs";
import { confirmAction } from "../../ui/confirmAction";
import { Icons } from "../../ui/icons";
import { BulkActionBar, DeleteDialog, countOf, runBulk } from "../../ui/selection";
import type { BulkNoun, SelectionOf } from "../../ui/selection";
import { CANCEL_JOB_BODY } from "./jobWords";
import { useJobsPurge } from "./useJobsPurge";

const JOBS: BulkNoun = ["job", "jobs"];

type JobBulkActionsProps = {
  selection: SelectionOf<number>;
  /** The selected jobs, shown or not, as last seen. */
  selected: JobSummary[];
  /** "Select all n in this list": every job of the filter, on every page. */
  selectAll?: { total: number; onSelect: () => Promise<void> };
};

function label(job: JobSummary): string {
  return `Job ${job.id}`;
}

/**
 * The bulk bar of Activity (§4.10, §4.17): **Cancel**, **Resubmit** and **Purge on the remote
 * server** for the selected jobs, looping over today's per-job endpoints (D-8). Each applies to
 * the jobs it can and says how many it skips. Cancel and Resubmit ask first (Resubmit starts
 * remote-server work); Purge opens the delete dialog.
 */
export function JobBulkActions({ selection, selected, selectAll }: JobBulkActionsProps) {
  const queryClient = useQueryClient();
  const [purging, setPurging] = useState<number[] | null>(null);
  const purge = useJobsPurge({
    jobIds: purging,
    onClose: () => setPurging(null),
    onFinished: (purged) => selection.remove(purged),
  });
  const cancellable = selected.filter((job) => job.can_cancel);
  const resubmittable = selected.filter((job) => job.can_resubmit);
  const purgeable = selected.filter((job) => job.can_purge);
  const refresh = () => void invalidateAfterJobAction(queryClient);

  async function cancel() {
    const jobs = cancellable;
    const confirmed = await confirmAction({
      title: `Cancel ${countOf(jobs.length, JOBS)}?`,
      body: CANCEL_JOB_BODY,
      confirmLabel: `Cancel ${countOf(jobs.length, JOBS)}`,
      cancelLabel: "Keep them",
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    await runBulk({
      verb: { label: "Cancel", doing: "Cancelling", done: "cancelled" },
      noun: JOBS,
      items: jobs,
      keyOf: (job) => job.id,
      labelOf: label,
      run: (job) => requestCancelJob(job.id),
      onSettled: refresh,
    });
  }

  async function resubmit() {
    const jobs = resubmittable;
    const confirmed = await confirmAction({
      title: `Resubmit ${countOf(jobs.length, JOBS)}?`,
      body: "Each job is sent to the remote server again and runs from the start, as a new attempt.",
      cost: { remoteJobs: jobs.length },
      confirmLabel: `Resubmit ${countOf(jobs.length, JOBS)}`,
    });
    if (!confirmed) {
      return;
    }
    await runBulk({
      verb: { label: "Resubmit", doing: "Resubmitting", done: "resubmitted" },
      noun: JOBS,
      items: jobs,
      keyOf: (job) => job.id,
      labelOf: label,
      run: (job) => requestResubmitJob(job.id),
      onSettled: refresh,
    });
  }

  return (
    <>
      <BulkActionBar
        selection={selection}
        hiddenHint="Selected, but hidden by the filter or on another page. Actions apply to them too."
        selectAll={selectAll}
        actions={[
          {
            id: "cancel",
            label: "Cancel",
            icon: Icons.cancelled,
            applies: cancellable.length,
            skipReason: "cannot be cancelled now",
            noneReason: "None of the selected jobs can be cancelled now: they are finished, or already working.",
            onRun: () => void cancel(),
          },
          {
            id: "resubmit",
            label: "Resubmit",
            icon: Icons.retry,
            applies: resubmittable.length,
            skipReason: "cannot be resubmitted: only a job the remote server lost can be",
            noneReason: "Only a job the remote server lost can be resubmitted, and none of the selected is one.",
            cost: { remoteJobs: resubmittable.length },
            onRun: () => void resubmit(),
          },
          {
            id: "purge",
            label: "Purge on the remote server…",
            icon: Icons.delete,
            destructive: true,
            applies: purgeable.length,
            skipReason: "have nothing to purge on the remote server",
            noneReason: "None of the selected jobs has anything left to purge on the remote server.",
            onRun: () => setPurging(purgeable.map((job) => job.id)),
          },
        ]}
      />
      <DeleteDialog {...purge} />
    </>
  );
}
