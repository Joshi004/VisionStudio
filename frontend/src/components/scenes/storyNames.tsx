import { useMatches } from "react-router";

import { EntityChip, EntityChips } from "../../ui/EntityChip";
import { useInspector } from "../board/useInspector";
import { entityItem, type EntityKind } from "../entities/entityOpener";
import { useProjectIdParam } from "../entities/entityTabs";
import { useLinkedPicture } from "../entities/pictures";
import { routeHandle } from "../shell/routeHandle";
import { useStoryNames, type StoryNames } from "./storyNamesData";

/** Opens a character's or place's card in the inspector, when the page has one (not the classic view). */
function useCardOpener(kind: EntityKind, id: string): (() => void) | undefined {
  const inspector = useInspector();
  const inWorkspace = useMatches().some((match) => routeHandle(match).width === "workspace");
  return inWorkspace ? () => inspector.open(entityItem(kind, id), "overview") : undefined;
}

type ChipProps = {
  id: string;
  /** The names, when the caller has them already; else they are loaded (the queries are shared). */
  names?: StoryNames;
};

function useNames(names: StoryNames | undefined): StoryNames {
  const own = useStoryNames(useProjectIdParam());
  return names ?? own;
}

/** A character of the story, by its id: the picture of its linked version and its name. */
export function CharacterChip({ id, names }: ChipProps) {
  const found = useNames(names).character(id);
  const picture = useLinkedPicture("characters", found?.libraryId ?? null, found?.pinnedVersion ?? null, found?.name ?? id);
  const open = useCardOpener("character", id);
  return (
    <EntityChip
      name={found?.name ?? id}
      picture={picture?.src}
      shape="portrait"
      missing={found === null}
      detail={found === null ? "Not among the story's characters now" : `Character · opens its card`}
      onClick={found === null ? undefined : open}
    />
  );
}

/** A place of the story, by its id: its reference picture and its name. */
export function EnvironmentChip({ id, names }: ChipProps) {
  const found = useNames(names).environment(id);
  const picture = useLinkedPicture("environments", found?.libraryId ?? null, found?.pinnedVersion ?? null, found?.name ?? id);
  const open = useCardOpener("environment", id);
  return (
    <EntityChip
      name={found?.name ?? id}
      picture={picture?.src}
      shape="landscape"
      missing={found === null}
      detail={found === null ? "Not among the story's places now" : `Place · opens its card`}
      onClick={found === null ? undefined : open}
    />
  );
}

/** Several characters in a wrapping row. */
export function CharacterChips({ ids, names }: { ids: readonly string[]; names?: StoryNames }) {
  return (
    <EntityChips>
      {ids.map((id) => (
        <CharacterChip key={id} id={id} names={names} />
      ))}
    </EntityChips>
  );
}
