import { useEffect } from "react";
import { Button, Select, Stack } from "@mantine/core";

import {
  useLibraryCharacter,
  useLibraryCharacters,
} from "../../../api/characterLab";
import { useLibraryEnvironment, useLibraryEnvironments } from "../../../api/environmentLab";
import { ApiError, describeError } from "../../../api/errors";
import { FieldLabel } from "../../../ui/forms";

/** A character can present only with a saved voice, a visible mouth and a finished look. */
function canPresent(character: {
  voice: object | null;
  has_visible_mouth: boolean;
  current_look: { status: string } | null;
}): boolean {
  return (
    character.voice !== null &&
    character.has_visible_mouth &&
    character.current_look?.status === "ready"
  );
}

/**
 * The presenter and the set of an explainer, chosen from the libraries. A character can present
 * only with a saved voice, a visible mouth and a finished look; the server checks the rest.
 * A presenter or set remembered from the last project that was deleted, archived or is no longer
 * usable is cleared (`onPresenter(null)` / `onSet(null)`).
 */
export function PresenterFields({
  presenterId,
  setId,
  onPresenter,
  onSet,
  presenterError,
  setError,
}: {
  presenterId: string | null;
  setId: string | null;
  onPresenter: (value: string | null, byOwner: boolean) => void;
  onSet: (value: string | null, byOwner: boolean) => void;
  presenterError?: string;
  setError?: string;
}) {
  const characters = useLibraryCharacters(false);
  const environments = useLibraryEnvironments(false);
  const characterItems = (characters.data?.pages ?? []).flatMap((page) => page.characters);
  const environmentItems = (environments.data?.pages ?? []).flatMap((page) => page.environments);

  // A presenter or set from the last project may be past the first page of the list, so it is
  // loaded by its id.
  const listedCharacter = characterItems.find((item) => String(item.id) === presenterId);
  const savedCharacter = useLibraryCharacter(
    presenterId !== null && characters.isSuccess && listedCharacter === undefined
      ? Number(presenterId)
      : null,
  );
  const presenter = listedCharacter ?? savedCharacter.data;
  const presenterGone =
    presenter !== undefined
      ? presenter.archived || !canPresent(presenter)
      : savedCharacter.error instanceof ApiError && savedCharacter.error.status === 404;
  useEffect(() => {
    if (presenterGone) {
      onPresenter(null, false);
    }
  }, [presenterGone, onPresenter]);

  const listedEnvironment = environmentItems.find((item) => String(item.id) === setId);
  const savedEnvironment = useLibraryEnvironment(
    setId !== null && environments.isSuccess && listedEnvironment === undefined
      ? Number(setId)
      : null,
  );
  const set = listedEnvironment ?? savedEnvironment.data;
  const setGone =
    set !== undefined
      ? set.archived || set.image === null
      : savedEnvironment.error instanceof ApiError && savedEnvironment.error.status === 404;
  useEffect(() => {
    if (setGone) {
      onSet(null, false);
    }
  }, [setGone, onSet]);

  const characterOptions = characterItems.map((character) => ({
    value: String(character.id),
    label: canPresent(character) ? character.name : `${character.name} (not ready to present)`,
    disabled: !canPresent(character),
  }));
  if (listedCharacter === undefined && presenter !== undefined && !presenterGone) {
    characterOptions.push({ value: String(presenter.id), label: presenter.name, disabled: false });
  }
  const environmentOptions = environmentItems.map((environment) => ({
    value: String(environment.id),
    label: environment.image === null ? `${environment.name} (no picture yet)` : environment.name,
    disabled: environment.image === null,
  }));
  if (listedEnvironment === undefined && set !== undefined && !setGone) {
    environmentOptions.push({ value: String(set.id), label: set.name, disabled: false });
  }

  return (
    <Stack gap="md">
      <Stack gap={4}>
        <Select
          label={<FieldLabel locked>Presenter</FieldLabel>}
          description="A character from the Character Lab with a saved voice and a finished look. It speaks on camera and as the voice-over."
          placeholder="Choose a character"
          searchable
          value={presenterId}
          onChange={(value) => onPresenter(value, true)}
          data={characterOptions}
          error={characters.isError ? describeError(characters.error) : presenterError}
          nothingFoundMessage="No characters"
        />
        {characters.hasNextPage && (
          <Button
            variant="subtle"
            size="compact-sm"
            style={{ alignSelf: "flex-start" }}
            loading={characters.isFetchingNextPage}
            onClick={() => void characters.fetchNextPage()}
          >
            Load more
          </Button>
        )}
      </Stack>
      <Stack gap={4}>
        <Select
          label={<FieldLabel locked>Set (optional)</FieldLabel>}
          description="An environment from the Environment library to speak in. Without one, a studio is designed from the script."
          placeholder="Design a studio from the script"
          clearable
          searchable
          value={setId}
          onChange={(value) => onSet(value, true)}
          data={environmentOptions}
          error={environments.isError ? describeError(environments.error) : setError}
          nothingFoundMessage="No environments"
        />
        {environments.hasNextPage && (
          <Button
            variant="subtle"
            size="compact-sm"
            style={{ alignSelf: "flex-start" }}
            loading={environments.isFetchingNextPage}
            onClick={() => void environments.fetchNextPage()}
          >
            Load more
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
