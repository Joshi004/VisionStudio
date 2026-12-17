import { CharacterCard } from "./CharacterCard";
import { EnvironmentCard } from "./EnvironmentCard";
import { useProjectIdParam } from "./entityTabs";

/** The inspector's body for `character:<id>` (UX-025): the character's card. Loaded when first opened. */
export function CharacterInspectorBody({ id, tab }: { id: string; tab: string }) {
  return <CharacterCard projectId={useProjectIdParam()} id={id} tab={tab} />;
}

/** The inspector's body for `environment:<id>` (UX-025): the place's card. */
export function EnvironmentInspectorBody({ id, tab }: { id: string; tab: string }) {
  return <EnvironmentCard projectId={useProjectIdParam()} id={id} tab={tab} />;
}
