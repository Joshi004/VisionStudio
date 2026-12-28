import { createBrowserRouter, Navigate } from "react-router";

import { AppLayout } from "./components/AppLayout";
import { RouteError } from "./components/RouteError";
import { AttemptPage } from "./pages/AttemptPage";
import { CasePage } from "./pages/CasePage";
import { ComparePage } from "./pages/ComparePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PricesPage } from "./pages/PricesPage";
import { RunPage } from "./pages/RunPage";
import { RunsPage } from "./pages/RunsPage";
import { SuitePage } from "./pages/SuitePage";
import { SuitesPage } from "./pages/SuitesPage";

// The addresses of Demo_lab_mvp_implementation_phases.md §4.11.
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
      { path: "runs", element: <RunsPage /> },
      { path: "runs/:runId", element: <RunPage /> },
      { path: "runs/:runId/attempts/:attemptId", element: <AttemptPage /> },
      { path: "runs/:runId/cases/:caseId", element: <ComparePage /> },
      { path: "prices", element: <PricesPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
