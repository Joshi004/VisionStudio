import { Navigate, useLocation, useParams } from "react-router";

import { overviewPath, stepPath } from "../components/board/boardSteps";

/** The classic view's anchor of a step (`#pipeline-step-music_plan`). */
const STEP_ANCHOR = /^#pipeline-step-([a-z_]+)$/;

/**
 * The classic view (`/projects/:id/classic`) was removed in UX-033: the board is the project's
 * only page. An old address opens the board instead, keeping its query (`?scene=`, `?item=`), and
 * an anchor to a step's panel opens that step.
 */
export function ClassicViewRedirect() {
  const { projectId } = useParams();
  const { search, hash } = useLocation();
  const id = Number(projectId);
  const step = STEP_ANCHOR.exec(hash)?.[1];
  const to = step ? stepPath(id, step) : overviewPath(id);
  return <Navigate to={`${to}${search}`} replace />;
}
