import { useQueryClient } from "@tanstack/react-query";

import { MAX_PURGE_JOBS, invalidateAfterJobAction, requestPurgeJobs } from "../../api/jobs";
import type { DeleteAllResult, DeleteDialogProps } from "../../ui/selection";

type UseJobsPurgeOptions = {
  /** The ids of the jobs to purge, or null while the dialog is closed. */
  jobIds: number[] | null;
  onClose: () => void;
  /** After a run, when the dialog closes, with the ids of the jobs that were purged. */
  onFinished?: (purgedIds: number[]) => void;
};

const ALREADY_GONE = "Already gone from the remote server.";

/**
 * The `DeleteDialog` that purges finished jobs on the remote server, through today's purge
 * endpoint (one request per 100 jobs). Nothing else in the app purges a job by itself: the
 * server cleans up on its own schedule.
 */
export function useJobsPurge({ jobIds, onClose, onFinished }: UseJobsPurgeOptions): DeleteDialogProps {
  const queryClient = useQueryClient();
  const ids = jobIds ?? [];
  return {
    opened: jobIds !== null,
    onClose,
    noun: ["job", "jobs"],
    title: `Purge ${ids.length} ${ids.length === 1 ? "job" : "jobs"} on the remote server?`,
    verb: { label: "Purge", doing: "Purging", done: "purged" },
    items: ids.map((id) => ({ key: String(id), label: `Job ${id}` })),
    description: () =>
      "This permanently deletes the jobs' output, logs and the uploads no other job uses from the remote server. It cannot be undone. The files and results this app has stored are not touched. The server deletes old jobs by itself, so purging is only needed to free space or logs earlier.",
    deleteAll: async (keys) => {
      const results: DeleteAllResult[] = [];
      for (let start = 0; start < keys.length; start += MAX_PURGE_JOBS) {
        const batch = keys.slice(start, start + MAX_PURGE_JOBS).map(Number);
        const answers = await requestPurgeJobs(batch);
        for (const answer of answers) {
          results.push({
            key: String(answer.job_id),
            status:
              answer.outcome === "purged" || answer.outcome === "already_gone"
                ? "done"
                : answer.outcome === "skipped"
                  ? "skipped"
                  : "failed",
            message: answer.outcome === "already_gone" ? ALREADY_GONE : answer.outcome === "purged" ? null : answer.message,
          });
        }
      }
      return results;
    },
    onSettled: () => void invalidateAfterJobAction(queryClient),
    onFinished: (keys) => onFinished?.(keys.map(Number)),
  };
}
