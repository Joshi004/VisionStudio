import { createBrowserRouter, Navigate } from "react-router";

import { AppLayout } from "./components/AppLayout";
import { RouteError } from "./components/RouteError";
import type { RouteHandle } from "./components/shell/routeHandle";
import { ActivityPage } from "./pages/ActivityPage";
import { LabPage } from "./pages/LabPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PipelineBoardPage } from "./pages/PipelineBoardPage";
import { ProjectSettingsPage } from "./pages/ProjectSettingsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SystemPage } from "./pages/SystemPage";

/** A route's breadcrumb and content width, read by the app shell (`components/shell/`). */
function handle(value: RouteHandle): RouteHandle {
  return value;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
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
              { index: true, element: <ProjectsPage /> },
              {
                path: ":projectId",
                handle: handle({ crumb: { kind: "project" } }),
                children: [
                  // The board is the project's page. The step that is open is in the address.
                  {
                    index: true,
                    element: <PipelineBoardPage />,
                    handle: handle({ crumb: { kind: "step" }, width: "workspace" }),
                  },
                  {
                    path: "pipeline/:stepKey",
                    element: <PipelineBoardPage />,
                    handle: handle({ crumb: { kind: "step" }, width: "workspace" }),
                  },
                  // The review screen of one kind (§4.14): the project bar stays, the rail is hidden.
                  {
                    path: "review/:kind",
                    lazy: async () => ({ Component: (await import("./pages/ReviewPage")).ReviewPage }),
                    handle: handle({ crumb: { kind: "page", label: "Review" }, width: "workspace" }),
                  },
                  // The long page with every panel. It is loaded only when it is opened, so its
                  // panels do not weigh on the first load.
                  {
                    path: "classic",
                    lazy: async () => ({ Component: (await import("./pages/ProjectPage")).ProjectPage }),
                    handle: handle({ crumb: { kind: "page", label: "Classic view" }, width: "reading" }),
                  },
                  {
                    path: "settings",
                    element: <ProjectSettingsPage />,
                    handle: handle({ crumb: { kind: "page", label: "Project settings" }, width: "reading" }),
                  },
                ],
              },
            ],
          },
          { path: "activity", element: <ActivityPage />, handle: handle({ crumb: { kind: "page", label: "Activity" } }) },
          // One Lab with a tab for each of the labs. The tab is in the address.
          {
            path: "lab",
            handle: handle({ crumb: { kind: "page", label: "Lab" } }),
            children: [
              { index: true, element: <Navigate to="/lab/characters" replace /> },
              { path: ":tab", element: <LabPage />, handle: handle({ crumb: { kind: "labTab" } }) },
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
            element: <SettingsPage />,
            handle: handle({ crumb: { kind: "page", label: "Settings" }, width: "reading" }),
          },
          // How the app, its jobs and the remote server are doing (UX-027).
          {
            path: "system",
            element: <SystemPage />,
            handle: handle({ crumb: { kind: "page", label: "System" }, width: "reading" }),
          },
          // The theme and component gallery. Not in the sidebar; loaded only when opened.
          {
            path: "dev/ui",
            lazy: async () => ({ Component: (await import("./ui/gallery/DevUiPage")).DevUiPage }),
            handle: handle({ crumb: { kind: "page", label: "UI gallery" } }),
          },
          { path: "*", element: <NotFoundPage />, handle: handle({ crumb: { kind: "page", label: "Not found" } }) },
        ],
      },
    ],
  },
]);
