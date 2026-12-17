import { lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from "react";

import { useUrlState } from "../../ui/useUrlState";
import { RUN_DRAWER_URL, RunDrawerContext, type RunKind, type RunPreset } from "./runDrawer";

const StartRunDrawer = lazy(() => import("./StartRunDrawer").then((module) => ({ default: module.StartRunDrawer })));

/**
 * The start drawer of one project (UX-016), opened from the address (`RUN_DRAWER_URL`), and the
 * ways to open it for everything below (`useRunDrawer`). The drawer's code loads the first time
 * it opens.
 */
export function RunDrawerProvider({ projectId, children }: { projectId: number; children: ReactNode }) {
  const [url, setUrl] = useUrlState(RUN_DRAWER_URL);
  const open = useCallback(
    (kind: RunKind, preset: RunPreset = {}) =>
      setUrl(
        {
          start: kind,
          startScene: [...(preset.scenes ?? [])],
          startFrom: preset.remakeFrom ?? "",
          startStale: preset.onlyOutOfDate ?? false,
        },
        { history: "push" },
      ),
    [setUrl],
  );
  const close = useCallback(
    () => setUrl({ start: "", startScene: [], startFrom: "", startStale: false }, { history: "push" }),
    [setUrl],
  );
  const api = useMemo(() => ({ open, close }), [open, close]);
  const kind = url.start === "" ? null : url.start;
  const preset = useMemo<RunPreset>(
    () => ({ scenes: url.startScene, remakeFrom: url.startFrom || null, onlyOutOfDate: url.startStale }),
    [url.startScene, url.startFrom, url.startStale],
  );
  // Loaded the first time it opens, then kept, so it can close with its transition.
  const [loaded, setLoaded] = useState(false);
  if (kind !== null && !loaded) {
    setLoaded(true);
  }

  return (
    <RunDrawerContext.Provider value={api}>
      {children}
      {loaded && (
        <Suspense fallback={null}>
          <StartRunDrawer projectId={projectId} kind={kind} preset={preset} onClose={close} />
        </Suspense>
      )}
    </RunDrawerContext.Provider>
  );
}
