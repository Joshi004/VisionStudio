import { useEffect } from "react";
import {
  Badge,
  Button,
  Divider,
  Group,
  Paper,
  Select,
  Stack,
  Text,
} from "@mantine/core";

import { useLibraryCharacters } from "../../api/characterLab";
import { useCharacterLinks } from "../../api/characterLinks";
import { useEnvironmentLinks } from "../../api/environmentLinks";
import { useLibraryEnvironments } from "../../api/environmentLab";
import { confirmAction } from "../../ui/confirmAction";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { stepHelp } from "../../help";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import {
  CAST_MODE_LABELS,
  useProjectCast,
  useRemoveCastMember,
  useSetCastMember,
  type CastKind,
  type CastMember,
  type CastMode,
} from "../../api/projectCast";
import { useLibraryCharacterPicture, useLibraryEnvironmentPicture } from "../entities/pictures";

type CastPanelProps = {
  projectId: number;
};

type PickerOption = { value: string; label: string };

const MODE_OPTIONS = (Object.keys(CAST_MODE_LABELS) as CastMode[]).map((mode) => ({
  value: mode,
  label: CAST_MODE_LABELS[mode],
}));

type CastSectionProps = {
  kind: CastKind;
  title: string;
  singular: string;
  members: CastMember[];
  // Library items that are not in the cast yet.
  options: PickerOption[];
  // For each library id, the name of the story entry that is linked to it.
  usedFor: Map<number, string>;
  disabled: boolean;
  onAdd: (libraryId: number) => void;
  onMode: (libraryId: number, mode: CastMode) => void;
  onRemove: (libraryId: number) => void;
};

type MemberRowProps = Pick<CastSectionProps, "kind" | "singular" | "usedFor" | "disabled" | "onMode" | "onRemove"> & {
  member: CastMember;
};

/** One cast member with its picture, its mode, where the story uses it and Remove. */
function MemberRow({ kind, singular, member, usedFor, disabled, onMode, onRemove }: MemberRowProps) {
  const characterPicture = useLibraryCharacterPicture(kind === "characters" ? member.library_id : null);
  const environmentPicture = useLibraryEnvironmentPicture(kind === "environments" ? member.library_id : null);
  const entryName = usedFor.get(member.library_id);

  async function remove() {
    const ok = await confirmAction({
      title: `Remove ${member.name} from the cast?`,
      body: `The ${singular} stays in the ${kind === "characters" ? "Character Lab" : "Environment library"}; the story just stops offering it to the model. The found ${kind} become out of date, so they are found again.`,
      confirmLabel: "Remove",
    });
    if (ok) {
      onRemove(member.library_id);
    }
  }

  return (
    <EntityRow
      title={member.name}
      subtitle={`#${member.library_id}`}
      shape={kind === "characters" ? "portrait" : "landscape"}
      picture={kind === "characters" ? characterPicture : environmentPicture}
      placeholderIcon={kind === "characters" ? Icons.characters : Icons.environments}
      badges={
        <>
          {entryName !== undefined ? (
            <Badge variant="light" style={{ textTransform: "none" }} title="The story entry that is linked to this item">
              Used for {entryName}
            </Badge>
          ) : (
            <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
              Not used in this story
            </Badge>
          )}
          {member.archived && (
            <Badge variant="light" color="orange" style={{ textTransform: "none" }} title="An archived item is not offered to the model">
              Archived
            </Badge>
          )}
        </>
      }
      actions={
        <Group gap="xs" wrap="nowrap">
          <Select
            aria-label={`What to do with ${member.name}`}
            size="xs"
            w={210}
            allowDeselect={false}
            data={MODE_OPTIONS}
            value={member.mode}
            disabled={disabled}
            onChange={(value) => {
              if (value !== null) {
                onMode(member.library_id, value as CastMode);
              }
            }}
          />
          <Button size="compact-sm" variant="subtle" color="gray" disabled={disabled} onClick={() => void remove()}>
            Remove…
          </Button>
        </Group>
      }
    />
  );
}

/** One kind of the cast: its members, each with its picture and a mode, and a picker to add more. */
function CastSection({ kind, title, singular, members, options, usedFor, disabled, onAdd, onMode, onRemove }: CastSectionProps) {
  return (
    <Stack gap={6}>
      <Text size="sm" fw={500}>
        {title}
      </Text>

      {members.length === 0 ? (
        <Text size="sm" c="dimmed">
          None yet.
        </Text>
      ) : (
        <EntityList aria-label={title}>
          {members.map((member) => (
            <MemberRow
              key={member.library_id}
              kind={kind}
              singular={singular}
              member={member}
              usedFor={usedFor}
              disabled={disabled}
              onMode={onMode}
              onRemove={onRemove}
            />
          ))}
        </EntityList>
      )}

      <Select
        aria-label={`Add a ${singular} to the cast`}
        size="xs"
        w={300}
        searchable
        placeholder={
          options.length === 0 ? `No other ${title.toLowerCase()} in the lab` : `Add a ${singular}`
        }
        nothingFoundMessage={`No such ${singular}`}
        data={options}
        value={null}
        disabled={disabled || options.length === 0}
        onChange={(value) => {
          if (value !== null) {
            onAdd(Number(value));
          }
        }}
      />
    </Stack>
  );
}

/**
 * The library characters and environments the user wants to reuse in this story. The cast is
 * shown to the model when the story's characters and environments are found: it can say that
 * one of them is a cast member, and the pipeline then links it to that library item instead of
 * making a new one. Each member has a mode: use it as it is, or keep its look and write the text
 * again for this story.
 */
export function CastPanel({ projectId }: CastPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useProjectCast(projectId);
  const characterLibrary = useLibraryCharacters(false);
  const environmentLibrary = useLibraryEnvironments(false);
  const characterLinks = useCharacterLinks(projectId);
  const environmentLinks = useEnvironmentLinks(projectId);
  const setMember = useSetCastMember(projectId);
  const removeMember = useRemoveCastMember(projectId);

  // The pickers list the whole library, so the pages are loaded one after the other.
  const characterNext = characterLibrary.hasNextPage && !characterLibrary.isFetchingNextPage;
  const fetchMoreCharacters = characterLibrary.fetchNextPage;
  useEffect(() => {
    if (characterNext) {
      void fetchMoreCharacters();
    }
  }, [characterNext, fetchMoreCharacters]);
  const environmentNext = environmentLibrary.hasNextPage && !environmentLibrary.isFetchingNextPage;
  const fetchMoreEnvironments = environmentLibrary.fetchNextPage;
  useEffect(() => {
    if (environmentNext) {
      void fetchMoreEnvironments();
    }
  }, [environmentNext, fetchMoreEnvironments]);

  const busy = setMember.isPending || removeMember.isPending;

  const characters = data?.characters ?? [];
  const environments = data?.environments ?? [];

  const characterOptions = (characterLibrary.data?.pages ?? [])
    .flatMap((page) => page.characters)
    .filter((item) => !characters.some((member) => member.library_id === item.id))
    .map((item) => ({ value: String(item.id), label: `${item.name} (#${item.id})` }));
  const environmentOptions = (environmentLibrary.data?.pages ?? [])
    .flatMap((page) => page.environments)
    .filter((item) => !environments.some((member) => member.library_id === item.id))
    .map((item) => ({ value: String(item.id), label: `${item.name} (#${item.id})` }));

  const characterUse = new Map<number, string>(
    (characterLinks.data?.entries ?? []).flatMap((entry) =>
      entry.link ? [[entry.link.character_id, entry.name] as [number, string]] : [],
    ),
  );
  const environmentUse = new Map<number, string>(
    (environmentLinks.data?.entries ?? []).flatMap((entry) =>
      entry.link ? [[entry.link.environment_id, entry.name] as [number, string]] : [],
    ),
  );

  const add = (kind: CastKind) => (libraryId: number) =>
    setMember.mutate({ kind, libraryId, mode: "as_is" });
  const changeMode = (kind: CastKind) => (libraryId: number, mode: CastMode) =>
    setMember.mutate({ kind, libraryId, mode });
  const remove = (kind: CastKind) => (libraryId: number) =>
    removeMember.mutate({ kind, libraryId });

  return (
    <Stack gap="sm">
      <PanelHeader title="Cast" help={stepHelp("cast")} updatedAt={dataUpdatedAt} />
      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the cast"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {data && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            <CastSection
              kind="characters"
              title="Characters"
              singular="character"
              members={characters}
              options={characterOptions}
              usedFor={characterUse}
              disabled={busy}
              onAdd={add("characters")}
              onMode={changeMode("characters")}
              onRemove={remove("characters")}
            />
            <Divider />
            <CastSection
              kind="environments"
              title="Environments"
              singular="environment"
              members={environments}
              options={environmentOptions}
              usedFor={environmentUse}
              disabled={busy}
              onAdd={add("environments")}
              onMode={changeMode("environments")}
              onRemove={remove("environments")}
            />
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
