import { createBrowserRouter, Navigate } from "react-router";

import { AppLayout, AppLoading } from "./components/AppLayout";
import { RouteError } from "./components/RouteError";
import type { RouteHandle } from "./components/shell/routeHandle";
import { NotFoundPage } from "./pages/NotFoundPage";

/**
 * Every page loads when it is first opened (UX-031), so the first load carries only the shell and
 * the page asked for. `lazyPage` names each page's module and export.
 */
const lazyPage = {
  projects: async () => ({ Component: (await import("./pages/ProjectsPage")).ProjectsPage }),
  board: async () => ({ Component: (await import("./pages/PipelineBoardPage")).PipelineBoardPage }),
  activity: async () => ({ Component: (await import("./pages/ActivityPage")).ActivityPage }),
  lab: async () => ({ Component: (await import("./pages/LabPage")).LabPage }),
  projectSettings: async () => ({ Component: (await import("./pages/ProjectSettingsPage")).ProjectSettingsPage }),
  settings: async () => ({ Component: (await import("./pages/SettingsPage")).SettingsPage }),
  system: async () => ({ Component: (await import("./pages/SystemPage")).SystemPage }),
  review: async () => ({ Component: (await import("./pages/ReviewPage")).ReviewPage }),
  // The long page with every panel (the classic view).
  classic: async () => ({ Component: (await import("./pages/ProjectPage")).ProjectPage }),
  devUi: async () => ({ Component: (await import("./ui/gallery/DevUiPage")).DevUiPage }),
};

/** A route's breadcrumb and content width, read by the app shell (`components/shell/`). */
function handle(value: RouteHandle): RouteHandle {
  return value;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    // Shown on the very first load while a lazily loaded page arrives (a few milliseconds).
    hydrateFallbackElement: <AppLoading />,
    // Only if the shell itself fails; a page's error shows inside the shell (below).
    errorElement: <RouteError standalone />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <Navigate to="/projects" replace /> },
          {
            path: "projects",
            handle: handle({ crumb: { kind: "page", label: "Projects" } }),
            children: [
              { index: true, lazy: lazyPage.projects },
              {
                path: ":projectId",
                handle: handle({ crumb: { kind: "project" } }),
                children: [
                  // The board is the project's page. The step that is open is in the address.
                  {
                    index: true,
                    lazy: lazyPage.board,
                    handle: handle({ crumb: { kind: "step" }, width: "workspace" }),
                  },
                  {
                    path: "pipeline/:stepKey",
                    lazy: lazyPage.board,
                    handle: handle({ crumb: { kind: "step" }, width: "workspace" }),
                  },
                  // The review screen of one kind (§4.14): the project bar stays, the rail is hidden.
                  {
                    path: "review/:kind",
                    lazy: lazyPage.review,
                    handle: handle({ crumb: { kind: "page", label: "Review" }, width: "workspace" }),
                  },
                  // The long page with every panel.
                  {
                    path: "classic",
                    lazy: lazyPage.classic,
                    handle: handle({ crumb: { kind: "page", label: "Classic view" }, width: "reading" }),
                  },
                  {
                    path: "settings",
                    lazy: lazyPage.projectSettings,
                    handle: handle({ crumb: { kind: "page", label: "Project settings" }, width: "reading" }),
                  },
                ],
              },
            ],
          },
          { path: "activity", lazy: lazyPage.activity, handle: handle({ crumb: { kind: "page", label: "Activity" } }) },
          // One Lab with a tab for each of the labs. The tab is in the address.
          {
            path: "lab",
            handle: handle({ crumb: { kind: "page", label: "Lab" } }),
            children: [
              { index: true, element: <Navigate to="/lab/characters" replace /> },
              { path: ":tab", lazy: lazyPage.lab, handle: handle({ crumb: { kind: "labTab" } }) },
              // The Talking character tab was replaced by the Characters tab.
              { path: "talk", element: <Navigate to="/lab/characters" replace /> },
            ],
          },
          // The addresses the three labs had before they became tabs.
          { path: "image-lab", element: <Navigate to="/lab/image" replace /> },
          { path: "video-lab", element: <Navigate to="/lab/video" replace /> },
          { path: "voice-lab", element: <Navigate to="/lab/voice" replace /> },
          {
            path: "settings",
            lazy: lazyPage.settings,
            handle: handle({ crumb: { kind: "page", label: "Settings" }, width: "reading" }),
          },
          // How the app, its jobs and the remote server are doing (UX-027).
          {
            path: "system",
            lazy: lazyPage.system,
            handle: handle({ crumb: { kind: "page", label: "System" }, width: "reading" }),
          },
          // The theme and component gallery. Not in the sidebar.
          {
            path: "dev/ui",
            lazy: lazyPage.devUi,
            handle: handle({ crumb: { kind: "page", label: "UI gallery" } }),
          },
          { path: "*", element: <NotFoundPage />, handle: handle({ crumb: { kind: "page", label: "Not found" } }) },
        ],
      },
    ],
  },
]);
