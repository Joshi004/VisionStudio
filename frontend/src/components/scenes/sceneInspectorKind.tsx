import { useScenes } from "../../api/scenes";
import { useProjectIdParam } from "../entities/entityTabs";

/** The inspector's title for `scene:<id>`: "Scene 4 · Names, Engines and Luggage". */
export function SceneInspectorTitle({ id }: { id: string }) {
  const scene = useScenes(useProjectIdParam()).data?.latest?.scenes.find((item) => item.id === id);
  return <>{scene ? `Scene ${scene.index} · ${scene.title}` : "Scene"}</>;
}
