import { useCharacterLinks } from "../../api/characterLinks";
import { useEnvironmentLinks } from "../../api/environmentLinks";
import { useProjectIdParam } from "./entityTabs";

/** The inspector's title for `character:<id>`: the character's name. */
export function CharacterInspectorTitle({ id }: { id: string }) {
  const links = useCharacterLinks(useProjectIdParam());
  return <>{links.data?.entries.find((entry) => entry.id === id)?.name ?? id}</>;
}

/** The inspector's title for `environment:<id>`: the place's name. */
export function EnvironmentInspectorTitle({ id }: { id: string }) {
  const links = useEnvironmentLinks(useProjectIdParam());
  return <>{links.data?.entries.find((entry) => entry.id === id)?.name ?? id}</>;
}
