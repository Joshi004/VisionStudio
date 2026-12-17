import { ReviewWorkspace, type ReviewKind } from "../../ui/review";
import { graphicsAdapter } from "./graphics/graphicsAdapter";

/** The review screen of one kind (see `reviewKinds.ts`). */
export function ReviewOfKind({ kind, projectId, exitTo }: { kind: ReviewKind; projectId: number; exitTo: string }) {
  switch (kind) {
    case "graphics":
      return <ReviewWorkspace adapter={graphicsAdapter} projectId={projectId} exitTo={exitTo} />;
    default:
      return null;
  }
}
