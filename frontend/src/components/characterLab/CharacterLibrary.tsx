import { useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  UnstyledButton,
} from "@mantine/core";

import { useLibraryCharacters, type LibraryCharacter } from "../../api/characterLab";
import { ErrorState } from "../../ui/ErrorState";
import { SelectAllHeader, SelectionCheckbox, selectableRowProps, useListKeyboard, useSelection } from "../../ui/selection";
import type { SelectionOf } from "../../ui/selection";
import { LibraryBulkActions } from "../library/LibraryBulkActions";
import { characterSubtitle, frontPicture } from "./characterLabView";
import { tokens } from "../../ui/theme";
import { SkeletonCards } from "../../ui/Skeletons";

type CharacterLibraryProps = {
  onOpen: (characterId: number) => void;
  onNew: () => void;
};

function CharacterCard({
  character,
  onOpen,
  selection,
  focused,
}: {
  character: LibraryCharacter;
  onOpen: () => void;
  selection: SelectionOf<number>;
  /** The grid's keyboard is on this card (J/K). */
  focused?: boolean;
}) {
  const picture = frontPicture(character);
  return (
    <Paper
      withBorder
      p="xs"
      {...selectableRowProps(selection, character.id, { variant: "card", focused })}
    >
      <SelectionCheckbox selection={selection} itemKey={character.id} label={character.name} overlay />
      <UnstyledButton
        onClick={onOpen}
        style={{ display: "block", width: "100%" }}
      >
        <Stack gap={6}>
          {picture !== null ? (
            <img
              src={picture}
              alt={`${character.name}, front view`}
              loading="lazy"
              style={{
                width: "100%",
                aspectRatio: "2 / 3",
                objectFit: "contain",
                background: tokens.stage,
                borderRadius: 4,
                display: "block",
              }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                aspectRatio: "2 / 3",
                background: tokens.stage,
                borderRadius: 4,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text size="xs" c="dimmed">
                No look yet
              </Text>
            </div>
          )}
          <Text size="sm" fw={600} lineClamp={1} title={character.name}>
            {character.name}
          </Text>
          <Text size="xs" c="dimmed" lineClamp={1} title={characterSubtitle(character)}>
            {characterSubtitle(character)}
          </Text>
          <Group gap={4}>
            {character.voice !== null ? (
              <Badge variant="light" color="grape" title={character.voice.name}>
                voice
              </Badge>
            ) : (
              <Badge variant="light" color="gray">
                mute
              </Badge>
            )}
            {character.archived && (
              <Badge variant="light" color="orange">
                archived
              </Badge>
            )}
            {character.origin !== null && (
              <Badge
                variant="light"
                color="teal"
                title={`Made from the project ${character.origin.project_name}`}
              >
                from project
              </Badge>
            )}
          </Group>
        </Stack>
      </UnstyledButton>
    </Paper>
  );
}

function keyOfItem(item: LibraryCharacter): number {
  return item.id;
}

/**
 * The library: every character as a card, newest first. Archived characters are hidden unless
 * asked for. Cards can be selected to delete several
 * together (§4.10): the checkbox or ⌘-click selects, J/K move, X selects, Enter opens.
 */
export function CharacterLibrary({ onOpen, onNew }: CharacterLibraryProps) {
  const [showArchived, setShowArchived] = useState(false);
  const library = useLibraryCharacters(showArchived);
  const characters = useMemo(() => library.data?.pages.flatMap((page) => page.characters) ?? [], [library.data]);
  const ids = useMemo(() => characters.map((item) => item.id), [characters]);
  // The selection survives "Show archived": what it hides stays selected, counted as hidden.
  const selection = useSelection<number, LibraryCharacter>({ orderedKeys: ids, items: characters, keyOf: keyOfItem });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: ids, containerRef, selection, onOpen });

  return (
    <Stack gap="md" ref={containerRef}>
      <Group justify="space-between" align="flex-start">
        <Text size="sm" c="dimmed" maw={680}>
          Your characters: a profile, five pictures on a white backdrop, and a voice if it has one.
          Open one to make pictures, speech and clips that look and sound the same every time.
        </Text>
        <Group gap="md">
          <Switch
            label="Show archived"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.currentTarget.checked)}
          />
          <SelectAllHeader selection={selection} noun="characters" />
          <Button onClick={onNew}>New character</Button>
        </Group>
      </Group>

      {library.isLoading && <SkeletonCards count={8} cols={4} mediaRatio={2 / 3} lines={1} />}
      {library.isError && (
        <ErrorState
          title="Could not load the characters"
          error={library.error}
          onRetry={library.refetch}
          retrying={library.isRefetching}
        />
      )}
      {library.data && characters.length === 0 && (
        <Text size="sm" c="dimmed">
          {showArchived ? "No characters yet." : "No characters yet. Press New character."}
        </Text>
      )}

      <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5 }} spacing="sm">
        {characters.map((character) => (
          <CharacterCard
            key={character.id}
            character={character}
            onOpen={() => onOpen(character.id)}
            selection={selection}
            focused={keyboard.focusedKey === character.id}
          />
        ))}
      </SimpleGrid>

      {library.hasNextPage && (
        <Group>
          <Button
            variant="default"
            loading={library.isFetchingNextPage}
            onClick={() => void library.fetchNextPage()}
          >
            Load more
          </Button>
        </Group>
      )}

      <LibraryBulkActions kind="character" selection={selection} selected={selection.items} />
    </Stack>
  );
}
