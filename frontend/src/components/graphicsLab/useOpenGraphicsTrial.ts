import { urlParam, useUrlParam } from "../../ui/useUrlState";

const TRIAL_PARAM = urlParam.id();

/**
 * The open trial set is kept in the address (`/lab/graphics?view=trials&trial=3`), so a summary
 * can be linked to. A run opened from the summary adds `run=` beside it, and closing the run
 * returns to the summary. `open(null)` goes back to the list.
 */
export function useOpenGraphicsTrial(): readonly [number | null, (setNo: number | null) => void] {
  return useUrlParam("trial", TRIAL_PARAM, { history: "push" });
}
