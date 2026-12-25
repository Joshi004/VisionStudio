import { useMemo, useState } from "react";
import { Badge, Button } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import {
  refreshCharacterLibrary,
  requestArchiveCharacter,
  useLibraryCharacters,
  type LibraryCharacter,
} from "../../api/characterLab";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { DeleteDialog } from "../../ui/selection";
import { ImagePreview, MediaCard, PendingPreview } from "../lab/playground";
import { LibraryGrid, archiveActions, useArchivedFilter } from "../lab/library";
import { useLibraryItemsDeletion } from "../library/useLibraryItemsDeletion";
import { characterSubtitle, frontPicture } from "./characterLabView";

type CharacterLibraryProps = {
  onOpen: (characterId: number) => void;
  onNew: () => void;
};

const NOUN = ["character", "characters"] as const;

const keyOf = (item: LibraryCharacter) => item.id;
const labelOf = (item: LibraryCharacter) => item.name;
const isArchived = (item: LibraryCharacter) => item.archived;
const searchText = (item: LibraryCharacter) =>
  [item.name, characterSubtitle(item), item.voice?.name ?? "", item.origin?.project_name ?? ""].join(" ");

/** The badges of a card and of the page's header: the voice, archived, made by a project. */
export function CharacterBadges({ character, full = false }: { character: LibraryCharacter; full?: boolean }) {
  return (
    <>
      {character.voice !== null ? (
        <Badge variant="light" color="grape" title={`Speaks with the saved voice ${character.voice.name}`}>
          {full ? `Voice: ${character.voice.name}` : "Voice"}
        </Badge>
      ) : (
        <Badge variant="light" color="gray" title="No voice: pictures and silent clips only">
          Mute
        </Badge>
      )}
      {character.archived && (
        <Badge variant="light" color="gray" leftSection={<Icons.archive size={ICON_SIZE.badge} />}>
          Archived
        </Badge>
      )}
      {character.origin !== null && (
        <Badge
          variant="light"
          color="teal"
          title={`Made from the character "${character.origin.discovery_id}" of the project ${character.origin.project_name}`}
        >
          {full ? `From ${character.origin.project_name}` : "From a project"}
        </Badge>
      )}
    </>
  );
}

/**
 * The Characters library (§4.16, UX-030): every character as a card, newest first, with search,
 * the archived filter and selection. The bulk bar archives (with Undo) or deletes through the one
 * `DeleteDialog`, which names what goes and the projects that will be flagged.
 */
export function CharacterLibrary({ onOpen, onNew }: CharacterLibraryProps) {
  const queryClient = useQueryClient();
  const { includeArchived } = useArchivedFilter();
  const library = useLibraryCharacters(includeArchived);
  const characters = useMemo(() => library.data?.pages.flatMap((page) => page.characters) ?? [], [library.data]);
  const [asking, setAsking] = useState<{ id: number; name: string }[] | null>(null);
  const deletion = useLibraryItemsDeletion({ kind: "character", items: asking, onClose: () => setAsking(null) });

  const newButton = (
    <Button size="xs" leftSection={<Icons.add size={ICON_SIZE.button} />} onClick={onNew}>
      New character
    </Button>
  );

  return (
    <LibraryGrid
      items={characters}
      keyOf={keyOf}
      searchText={searchText}
      noun={NOUN}
      query={library}
      onOpen={onOpen}
      description="A profile, five pictures on a white backdrop and a voice if it has one: every picture, speech and clip made with a character looks and sounds the same."
      actions={newButton}
      archived={{ isArchived }}
      minCardWidth={180}
      skeletonRatio={2 / 3}
      emptyTitle="No characters yet."
      emptyDescription="Make one here, or let a story project make its cast."
      emptyAction={newButton}
      renderCard={(character, context) => {
        const picture = frontPicture(character);
        return (
          <MediaCard
            itemKey={character.id}
            selection={context.selection}
            focused={context.focused}
            onOpen={() => onOpen(character.id)}
            label={character.name}
            preview={
              picture !== null ? (
                <ImagePreview src={picture} alt={`${character.name}, front view`} ratio={2 / 3} />
              ) : (
                <PendingPreview ratio={2 / 3}>No look yet</PendingPreview>
              )
            }
            title={character.name}
            subtitle={characterSubtitle(character)}
            status={<CharacterBadges character={character} />}
          />
        );
      }}
      bulkActions={(selected) => [
        ...archiveActions({
          items: selected,
          keyOf,
          labelOf,
          isArchived,
          setArchived: (item, archived) => requestArchiveCharacter(item.id, archived),
          noun: NOUN,
          onSettled: () => void refreshCharacterLibrary(queryClient),
        }),
        {
          id: "delete",
          label: "Delete…",
          icon: Icons.delete,
          destructive: true,
          onRun: () => setAsking(selected.map((item) => ({ id: item.id, name: item.name }))),
        },
      ]}
    >
      <DeleteDialog {...deletion} />
    </LibraryGrid>
  );
}
