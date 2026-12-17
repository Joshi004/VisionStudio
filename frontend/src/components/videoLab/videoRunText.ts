import type { LabVideoRun } from "../../api/videoLab";
import { H3_MODEL } from "../../videoModels";
import { serverEstimateText } from "../jobs/jobFormat";
import { isLipSyncRun, isReferenceRun, referenceSummary } from "./videoLabView";

/** What a waiting or running clip shows: the server's own numbers for MiniMax H3, once it has them. */
export function waitText(run: LabVideoRun): string {
  if (run.video_model !== H3_MODEL) {
    return "The clip takes 5 to 10 minutes. This updates by itself.";
  }
  const server = serverEstimateText(run.estimated_run_seconds);
  return server === null
    ? "MiniMax H3 is a long remote server job. The server's estimate shows here once it has answered."
    : `The server says: ${server}.`;
}

/** "Text to video", "From a first frame", "Reference clip": how a run was made. */
export function makeText(run: LabVideoRun): string {
  if (isReferenceRun(run)) {
    return `Reference clip (${referenceSummary(run)})`;
  }
  if (isLipSyncRun(run)) {
    return "Lip-sync to a speech (made in the Characters tab)";
  }
  if (run.last_frame !== null) {
    return "First to last frame";
  }
  return run.first_frame !== null ? "From a first frame" : "Text to video";
}
