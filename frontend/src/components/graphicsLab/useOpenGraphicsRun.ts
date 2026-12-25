import { urlParam, useUrlParam } from "../../ui/useUrlState";

const RUN_PARAM = urlParam.id();

/**
 * The open run is kept in the address (`/lab/graphics?run=12`), so a run page can be linked to
 * and a reload or coming back to the tab reopens it. Opening one adds a history entry, so the
 * browser's back button returns to the list. `open(null)` goes back to the list.
 */
export function useOpenGraphicsRun(): readonly [number | null, (id: number | null) => void] {
  return useUrlParam("run", RUN_PARAM, { history: "push" });
}
