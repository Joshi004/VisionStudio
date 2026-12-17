import { useState } from "react";
import {
  Badge,
  Button,
  Checkbox,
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
import { useSelection } from "../../hooks/useSelection";
import { BulkSelectionBar } from "../bulk/BulkSelectionBar";
import { BulkDeleteLibraryItemsModal } from "../library/BulkDeleteLibraryItemsModal";
import { characterSubtitle, frontPicture } from "./characterLabView";
import { tokens } from "../../ui/theme";
import { SkeletonCards } from "../../ui/Skeletons";

type CharacterLibraryProps = {
  onOpen: (characterId: number) => void;
  onNew: () => void;
};

type CardSelection = {
  /** Select mode: a click ticks the card instead of opening it. */
  selecting: boolean;
  checked: boolean;
  onToggle: () => void;
};

function CharacterCard({
  character,
  onOpen,
  selection,
}: {
  character: LibraryCharacter;
  onOpen: () => void;
  selection: CardSelection;
}) {
  const picture = frontPicture(character);
  return (
    <Paper withBorder p="xs">
      <UnstyledButton
        onClick={selection.selecting ? selection.onToggle : onOpen}
        style={{ display: "block", width: "100%" }}
      >
        <Stack gap={6}>
          {selection.selecting && (
            <Checkbox
              checked={selection.checked}
              readOnly
              tabIndex={-1}
              style={{ pointerEvents: "none" }}
              aria-label={`Select ${character.name}`}
            />
          )}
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

/**
 * The library: every character as a card, newest first. Archived characters are hidden unless
 * asked for. Select mode ticks several cards to delete them together.
 */
export function CharacterLibrary({ onOpen, onNew }: CharacterLibraryProps) {
  const [showArchived, setShowArchived] = useState(false);
  const library = useLibraryCharacters(showArchived);
  const characters = library.data?.pages.flatMap((page) => page.characters) ?? [];
  const selection = useSelection();
  const [bulkDeleting, setBulkDeleting] = useState<{ id: number; name: string }[] | null>(null);

  return (
    <Stack gap="md">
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
          <BulkSelectionBar
            selection={selection}
            shownIds={characters.map((character) => character.id)}
            onDelete={() =>
              setBulkDeleting(
                characters
                  .filter((character) => selection.selected.has(character.id))
                  .map((character) => ({ id: character.id, name: character.name })),
              )
            }
          />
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
            selection={{
              selecting: selection.selecting,
              checked: selection.selected.has(character.id),
              onToggle: () => selection.toggle(character.id),
            }}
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

      <BulkDeleteLibraryItemsModal
        kind="character"
        items={bulkDeleting}
        onClose={() => setBulkDeleting(null)}
        onFinished={selection.stop}
      />
    </Stack>
  );
}
