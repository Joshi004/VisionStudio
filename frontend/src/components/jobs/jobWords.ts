/** What cancelling does, for the question asked before one job or several are cancelled. */
export const CANCEL_JOB_BODY =
  "A job that has not started leaves the queue; a running picture or clip is stopped on the remote server first. A run of the story steps also cancels the jobs it queued. Any other job that is already working finishes. Nothing made so far is deleted.";
