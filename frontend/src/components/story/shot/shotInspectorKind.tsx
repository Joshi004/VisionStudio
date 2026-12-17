import { useShotPlans } from "../../../api/shotPlans";
import { useProjectIdParam } from "../../entities/entityTabs";
import { shotLabel } from "../takes/takeRules";
import { parseShotRef } from "./shotItem";

/** The inspector's title for `shot:<scene>/<shot>` (UX-020): "Shot 4 · scene 3". */
export function ShotInspectorTitle({ id }: { id: string }) {
  const plans = useShotPlans(useProjectIdParam());
  const ref = parseShotRef(id);
  if (ref === null) return <>Shot</>;
  const scene = plans.data?.entries.find((entry) => entry.id === ref.sceneId);
  return <>{scene ? `${shotLabel(ref.shotId)} · scene ${scene.index}` : shotLabel(ref.shotId)}</>;
}
