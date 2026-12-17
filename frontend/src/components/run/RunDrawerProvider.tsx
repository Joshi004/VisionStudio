import {
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useUrlState } from "../../ui/useUrlState";
import { RUN_DRAWER_URL, RunDrawerContext, type RunKind, type RunPreset } from "./runDrawer";

// The scopes on the page without a provider above them (panels of the classic view): only the
// first draws the drawer, so two panels on one page never open two drawers.
let standalone: string[] = [];
const standaloneListeners = new Set<() => void>();

function setStandalone(next: string[]) {
  standalone = next;
  standaloneListeners.forEach((listener) => listener());
}

function subscribeStandalone(listener: () => void): () => void {
  standaloneListeners.add(listener);
  return () => standaloneListeners.delete(listener);
}

const StartRunDrawer = lazy(() => import("./StartRunDrawer").then((module) => ({ default: module.StartRunDrawer })));

/**
 * The start drawer of one project (UX-016), opened from the address (`RUN_DRAWER_URL`), and the
 * ways to open it for everything below (`useRunDrawer`). The drawer's code loads the first time
 * it opens.
 */
export function RunDrawerProvider({
  projectId,
  children,
  draws = true,
}: {
  projectId: number;
  children: ReactNode;
  /** False: it opens the drawer through the address, and another provider draws it. */
  draws?: boolean;
}) {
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
      {loaded && draws && (
        <Suspense fallback={null}>
          <StartRunDrawer projectId={projectId} kind={kind} preset={preset} onClose={close} />
        </Suspense>
      )}
    </RunDrawerContext.Provider>
  );
}

/**
 * A provider only where none is above: the workspace has one, and a panel shown elsewhere (the
 * classic view) brings its own, so its buttons still open the drawer.
 */
export function RunDrawerScope({ projectId, children }: { projectId: number; children: ReactNode }) {
  const outer = useContext(RunDrawerContext);
  const id = useId();
  const needed = outer === null;
  useEffect(() => {
    if (!needed) {
      return;
    }
    setStandalone([...standalone, id]);
    return () => setStandalone(standalone.filter((item) => item !== id));
  }, [needed, id]);
  const first = useSyncExternalStore(subscribeStandalone, () => standalone[0] === id);
  return needed ? (
    <RunDrawerProvider projectId={projectId} draws={first}>
      {children}
    </RunDrawerProvider>
  ) : (
    <>{children}</>
  );
}
