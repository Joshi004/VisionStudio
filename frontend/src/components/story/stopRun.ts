import type { ConfirmOptions } from "../common/confirm";

/**
 * Asked before a story pipeline run is stopped (UX-001). It says what the cancel endpoint does:
 * the run is cancelled with the jobs it made that have not started; a job already working
 * finishes, and nothing made so far is removed.
 */
export const STOP_RUN: ConfirmOptions = {
  title: "Stop the run?",
  body: "The run ends here and the jobs it queued that have not started are cancelled. A job already working finishes, and everything made so far is kept.",
  confirmLabel: "Stop the run",
  cancelLabel: "Keep running",
  destructive: true,
};
