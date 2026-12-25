import { useEffect, useState } from "react";
import { AppShell, Loader } from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import { Outlet, useMatches, useNavigate } from "react-router";

import { setToastNavigator } from "../ui/notify";
import { UnsavedChangesGuard } from "./common/UnsavedChangesGuard";
import { BlockingBanner } from "./shell/BlockingBanner";
import { GlobalShortcuts } from "./shell/GlobalShortcuts";
import { CommandPalette } from "./shell/palette/CommandPalette";
import { Sidebar } from "./shell/Sidebar";
import { TopBar } from "./shell/TopBar";
import { contentWidth, projectIdOf } from "./shell/routeHandle";
import { useSystemStatus } from "./shell/useSystemStatus";
import { useTrackRecentProject } from "./shell/useTrackRecentProject";
import classes from "./shell/shell.module.css";

/** The top bar's height; the sidebar's brand row matches it. */
const HEADER_HEIGHT = 52;
const SIDEBAR_WIDTH = 232;
const SIDEBAR_COLLAPSED_WIDTH = 64;

/**
 * The app shell (UI/UX revamp §4.4): the sidebar on the left, full height; the top bar beside it;
 * the blocking banner and the page below. Reading pages are 960 px wide and centred, the others
 * use the full width (`handle.width` in `router.tsx`).
 */
export function AppLayout() {
  const navigate = useNavigate();
  const matches = useMatches();
  const projectId = projectIdOf(matches);
  const width = contentWidth(matches);
  const [collapsed, setCollapsed] = useLocalStorage<boolean>({
    key: "visionaistd.sidebarCollapsed",
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  const status = useSystemStatus();
  const [statusOpened, setStatusOpened] = useState(false);
  useTrackRecentProject(projectId);

  // Toasts are drawn outside the router; their links ("Activity") move inside the app.
  useEffect(() => {
    setToastNavigator((to) => void navigate(to));
    return () => setToastNavigator(null);
  }, [navigate]);

  return (
    <AppShell
      layout="alt"
      header={{ height: HEADER_HEIGHT }}
      navbar={{ width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH, breakpoint: 0 }}
      padding="lg"
      transitionDuration={180}
      transitionTimingFunction="cubic-bezier(0.2, 0, 0, 1)"
    >
      <AppShell.Header className={classes.header}>
        <TopBar status={status} statusOpened={statusOpened} onStatusOpenedChange={setStatusOpened} />
      </AppShell.Header>
      <AppShell.Navbar className={classes.navbar}>
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
          currentProjectId={projectId}
        />
      </AppShell.Navbar>
      <AppShell.Main className={classes.main}>
        <UnsavedChangesGuard />
        {/* The global keys and ⌘K (§4.5). */}
        <GlobalShortcuts />
        <CommandPalette projectId={projectId} onSystemStatus={() => setStatusOpened(true)} />
        <BlockingBanner
          blockers={status.blockers}
          settled={status.settled}
          onDetails={() => setStatusOpened(true)}
          onRetry={status.recheck}
          retrying={status.rechecking}
        />
        <div className={classes.content} data-width={width}>
          <Outlet />
        </div>
      </AppShell.Main>
    </AppShell>
  );
}

/**
 * The first load's stand-in while a page that loads on demand arrives (UX-031). It is usually
 * gone within a few milliseconds; the spinner only fades in if it is not.
 */
export function AppLoading() {
  return (
    <div className={classes.appLoading} role="status" aria-label="Loading">
      <Loader size="sm" />
    </div>
  );
}
