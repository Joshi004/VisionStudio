import { ReviewWorkspace, type ReviewKind } from "../../ui/review";
import { clipsAdapter } from "./clips/clipsAdapter";
import { evidenceAdapter } from "./evidence/evidenceAdapter";
import { footageAdapter } from "./footage/footageAdapter";
import { graphicsAdapter } from "./graphics/graphicsAdapter";
import { musicAdapter } from "./music/musicAdapter";
import { sfxAdapter } from "./sfx/sfxAdapter";

/** The review screen of one kind (see `reviewKinds.ts`). */
export function ReviewOfKind({ kind, projectId, exitTo }: { kind: ReviewKind; projectId: number; exitTo: string }) {
  switch (kind) {
    case "graphics":
      return <ReviewWorkspace adapter={graphicsAdapter} projectId={projectId} exitTo={exitTo} />;
    case "evidence":
      return <ReviewWorkspace adapter={evidenceAdapter} projectId={projectId} exitTo={exitTo} />;
    case "footage":
      return <ReviewWorkspace adapter={footageAdapter} projectId={projectId} exitTo={exitTo} />;
    case "clips":
      return <ReviewWorkspace adapter={clipsAdapter} projectId={projectId} exitTo={exitTo} />;
    case "music":
      return <ReviewWorkspace adapter={musicAdapter} projectId={projectId} exitTo={exitTo} />;
    case "sounds":
      return <ReviewWorkspace adapter={sfxAdapter} projectId={projectId} exitTo={exitTo} />;
    default:
      return null;
  }
}
