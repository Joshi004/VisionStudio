import { createBrowserRouter, Navigate } from "react-router";

import { AppLayout } from "./components/AppLayout";
import { RouteError } from "./components/RouteError";
import { CasePage } from "./pages/CasePage";
import { ComingSoonPage } from "./pages/ComingSoonPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SuitePage } from "./pages/SuitePage";
import { SuitesPage } from "./pages/SuitesPage";

// The addresses of Demo_lab_mvp_implementation_phases.md §4.11. Later phases replace the
// "coming soon" pages and add the detail addresses.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/runs" replace /> },
      { path: "suites", element: <SuitesPage /> },
      { path: "suites/:suiteId", element: <SuitePage /> },
      { path: "suites/:suiteId/cases/:caseId", element: <CasePage /> },
      {
        path: "runs",
        element: (
          <ComingSoonPage
            title="Runs"
            phase="CL-006"
            what="New run with its cost estimate, the progress, the results with every calculation, and the proof for every answer."
          />
        ),
      },
      {
        path: "prices",
        element: (
          <ComingSoonPage
            title="Prices"
            phase="CL-006"
            what="Each model's dated price per million tokens, with its source, for you to confirm."
          />
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
