import { useRef } from "react";
import { Badge, Stack, Tooltip } from "@mantine/core";

import { useCharacterImages, useMakeAllImages, type ImageEntry } from "../../api/characterImages";
import { stepHelp } from "../../help";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { PaidButton } from "../../ui/PaidButton";
import { BulkActionBar, SelectAllHeader } from "../../ui/selection";
import { SkeletonCards } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { toStatus } from "../../ui/status";
import { CharacterCard } from "../entities/CharacterCard";
import {
  characterName,
  imagesNeedWork,
  imagesVerb,
  lookCost,
  useCharacterActions,
  type CharacterActions,
} from "../entities/characterActions";
import { useEntityOpener } from "../entities/entityOpener";
import { FromLibraryBadge, StartButton } from "../entities/parts";
import { AngleStrip } from "../entities/AngleStrip";
import { frontOf, shownReferences, usePinnedCharacterVersion } from "../entities/pictures";
import { byId, useEntityList } from "../entities/useEntityList";

type CharacterImagesPanelProps = {
  projectId: number;
};

const ANGLE_COUNT = 5;

/** What a character drawn from another's picture is to it, as a badge prefix. */
const RELATION_LABEL: Record<NonNullable<ImageEntry["made_from"]>["kind"], string> = {
  younger_self: "Younger self of",
  older_self: "Older self of",
  twin: "Twin of",
};

/** Where a look that is being made stands, in words. */
function progressText(entry: ImageEntry): string | null {
  if (entry.status !== "in_progress") {
    return null;
  }
  switch (entry.stage) {
    case "waiting_for_base":
      return `Waiting for ${entry.made_from?.name ?? "another character"}'s pictures.`;
    case "writing_prompt":
      return "Writing the picture prompt.";
    case "making_master":
      return "Drawing the master picture.";
    case "making_angles":
      return `Making the other angles: ${entry.angles_ready} of ${ANGLE_COUNT} ready.`;
    default:
      return "Being drawn.";
  }
}

type RowProps = {
  projectId: number;
  entry: ImageEntry;
  actions: CharacterActions;
  list: ReturnType<typeof useEntityList<ImageEntry>>;
  opener: ReturnType<typeof useEntityOpener>;
};

function ImagesRow({ projectId, entry, actions, list, opener }: RowProps) {
  const name = characterName(entry);
  const pinned = usePinnedCharacterVersion(entry.character_id, entry.pinned_version);
  const references = shownReferences(entry.look, pinned.version);
  const progress = progressText(entry);
  const look = entry.look;
  const active = entry.status === "in_progress";
  return (
    <EntityRow
      title={name}
      subtitle={entry.id}
      picture={frontOf(references, name)}
      placeholderIcon={Icons.characters}
      status={toStatus(entry.status)}
      statusDetail={progress ?? undefined}
      version={entry.pinned_version}
      badges={
        <>
          {entry.made_from !== null && (
            <Tooltip label="Drawn by editing this character's front picture, so both have the same face" withArrow>
              <Badge variant="light" color="grape" style={{ textTransform: "none" }}>
                {RELATION_LABEL[entry.made_from.kind]} {entry.made_from.name}
              </Badge>
            </Tooltip>
          )}
          {entry.needs_confirmation && <FromLibraryBadge what="drawing it again" />}
        </>
      }
      progress={progress}
      note={entry.blocked_reason !== null && !active && entry.status !== "ready" ? entry.blocked_reason : null}
      reasons={entry.reasons}
      failure={
        entry.status === "failed" && entry.error !== null
          ? { title: "The pictures could not be made", message: entry.error }
          : entry.failed_angles.length > 0
            ? {
                title: entry.failed_angles.length === 1 ? "One angle could not be made" : `${entry.failed_angles.length} angles could not be made`,
                message: "Regenerate them one by one from the angles under the name.",
              }
            : null
      }
      actions={
        <StartButton cost={lookCost(1)} loading={active || actions.makingImages(entry.id)} disabled={!entry.can_run} onClick={() => actions.makeImages(entry)}>
          {imagesVerb(entry)}
        </StartButton>
      }
      selection={{ selection: list.selection, itemKey: entry.id, label: name }}
      onOpen={() => opener.open(entry.id, "overview")}
      active={opener.isActive(entry.id)}
      focused={list.keyboard.focusedKey === entry.id}
    >
      {(references.length > 0 || active) && (
        <AngleStrip
          references={references}
          name={name}
          size="compact"
          pending={active}
          onRedo={look && look.status === "ready" ? (angle) => actions.redoAngle(look.id, angle) : undefined}
          redoingAngle={actions.redoingAngle(look?.id ?? null)}
        />
      )}
      {opener.inline === entry.id && <CharacterCard projectId={projectId} id={entry.id} tab="overview" />}
    </EntityRow>
  );
}

/**
 * The Canonical Character Images stage, as the pictures' view of the characters (UX-025): one
 * row per character with its five angles, whole and opening the Lightbox. For each defined
 * character a look is drawn (a master picture, then four other angles); when the five exist the
 * character gets a new version that this project pins. **Generate missing** covers the
 * characters made for this project; one chosen from the library is drawn on its own, after its
 * own question.
 */
export function CharacterImagesPanel({ projectId }: CharacterImagesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useCharacterImages(projectId);
  const makeAll = useMakeAllImages(projectId);
  const actions = useCharacterActions(projectId);
  const opener = useEntityOpener("character");
  const entries = data?.entries ?? [];
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, entries, byId, (key) => opener.open(key, "overview"));

  const allCount = entries.filter((entry) => entry.can_run && !entry.needs_confirmation && imagesNeedWork(entry)).length;
  const skipped = makeAll.data?.skipped ?? [];
  const anyMade = entries.some((entry) => entry.look !== null || entry.status !== "none");
  const bulkable = list.selected.filter((entry) => entry.can_run && !entry.needs_confirmation && entry.status !== "in_progress");
  const failed = list.selected.filter((entry) => entry.can_run && !entry.needs_confirmation && entry.status === "failed");

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Character images"
        help={stepHelp("character_images")}
        updatedAt={dataUpdatedAt}
        blocked={data && data.discovery_version === null ? "Find, link and define the characters first." : null}
        notes={skipped.map((item) => ({
          key: item.discovery_id,
          tone: "warning" as const,
          text: `Not started: ${item.name}. ${item.reason}`,
        }))}
        primary={
          <PaidButton
            cost={lookCost(allCount)}
            confirm={{
              title: anyMade ? `Generate the ${allCount} missing character pictures?` : "Generate the pictures of all the characters?",
              body: "For each character made for this project that has no up-to-date pictures, the model writes a prompt and the remote server draws five pictures. Earlier looks stay in the lab.",
              confirmLabel: anyMade ? "Generate missing" : "Generate all",
            }}
            onConfirm={() => makeAll.mutate()}
            loading={makeAll.isPending}
            disabled={isLoading || isError || makeAll.isPending || allCount === 0}
          >
            {anyMade ? `Generate missing (${allCount})` : `Generate all (${allCount})`}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonCards count={3} cols={1} lines={2} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the character pictures" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {entries.length > 1 && <StepToolbar select={<SelectAllHeader selection={list.selection} noun="characters" />} />}
      {entries.length > 0 && (
        <EntityList ref={listRef} aria-label="Characters">
          {entries.map((entry) => (
            <ImagesRow key={entry.id} projectId={projectId} entry={entry} actions={actions} list={list} opener={opener} />
          ))}
        </EntityList>
      )}
      <BulkActionBar
        selection={list.selection}
        actions={[
          {
            id: "retry-failed",
            label: "Retry failed",
            icon: Icons.retry,
            applies: failed.length,
            skipReason: "did not fail",
            noneReason: "None of the selected characters' pictures failed.",
            cost: lookCost(failed.length),
            onRun: () => void actions.makeImagesMany(failed, true),
          },
          {
            id: "make",
            label: "Generate",
            icon: Icons.generate,
            applies: bulkable.length,
            skipReason: "cannot be drawn now, or were chosen from the library (draw those one at a time)",
            noneReason: "None of the selected characters can be drawn in bulk: they are not defined yet, are being drawn, or were chosen from the library.",
            cost: lookCost(bulkable.length),
            onRun: () => void actions.makeImagesMany(bulkable),
          },
        ]}
      />
    </Stack>
  );
}
