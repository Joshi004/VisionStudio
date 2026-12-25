import type { DeleteChoice } from "../../ui/selection";

/**
 * The choice, in every delete dialog, to also clean up the remote server. It is never ticked for
 * the user: each dialog starts it unticked every time it opens.
 */
export const SERVER_CLEANUP_CHOICE: DeleteChoice = {
  id: "purgeServer",
  label: "Also delete what is left on the remote server",
  description:
    "Best effort, done after the deletion. Jobs stay on the server until it removes them itself, so this frees them (and their logs) sooner.",
  defaultChecked: false,
};
