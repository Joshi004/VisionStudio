import { useMemo } from "react";

import { useCharacterLinks } from "../../api/characterLinks";
import { useEnvironmentLinks } from "../../api/environmentLinks";

/*
 * Names instead of ids (UX-026): the story's characters and places by their id in the story, with
 * the library item they are linked to (for the picture). Every scene view names people and places
 * with these chips; an id is only ever in a chip's tooltip.
 */

type Named = { name: string; libraryId: number | null; pinnedVersion: number | null };

export type StoryNames = {
  character: (id: string) => Named | null;
  environment: (id: string) => Named | null;
  /** The character's name, or the id when the story's list does not have it. */
  characterName: (id: string) => string;
  environmentName: (id: string) => string;
};

/** The story's characters and places by id (`GET …/character-links`, `…/environment-links`). */
export function useStoryNames(projectId: number): StoryNames {
  const characters = useCharacterLinks(projectId).data;
  const environments = useEnvironmentLinks(projectId).data;
  return useMemo(() => {
    const people = new Map<string, Named>(
      (characters?.entries ?? []).map((entry) => [
        entry.id,
        { name: entry.name, libraryId: entry.link?.character_id ?? null, pinnedVersion: entry.link?.pinned_version ?? null },
      ]),
    );
    const places = new Map<string, Named>(
      (environments?.entries ?? []).map((entry) => [
        entry.id,
        { name: entry.name, libraryId: entry.link?.environment_id ?? null, pinnedVersion: entry.link?.pinned_version ?? null },
      ]),
    );
    return {
      character: (id) => people.get(id) ?? null,
      environment: (id) => places.get(id) ?? null,
      characterName: (id) => people.get(id)?.name ?? id,
      environmentName: (id) => places.get(id)?.name ?? id,
    };
  }, [characters, environments]);
}
