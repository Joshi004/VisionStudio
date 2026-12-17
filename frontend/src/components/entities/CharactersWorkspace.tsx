import { useRef, useState } from "react";
import { Button, Menu, Stack } from "@mantine/core";
import { Link } from "react-router";

import type { ProjectDetail } from "../../api/projects";
import { stepHelp } from "../../help";
import { confirmAction } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import { EmptyState } from "../../ui/EmptyState";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { BulkActionBar, countOf, runBulk, SelectAllHeader } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { stepPath } from "../board/boardSteps";
import { AspectLine } from "./AspectLine";
import { CharacterCard } from "./CharacterCard";
import {
  DEFINE_COST,
  imagesNeedWork,
  imagesVerb,
  isDefined,
  lookCost,
  useCharacterActions,
  voiceCost,
  voiceNeedsWork,
  voiceVerb,
  type CharacterActions,
} from "./characterActions";
import { useCharacterCards, type CharacterCardData } from "./entityData";
import { useEntityOpener } from "./entityOpener";
import { useCharacterLinkModel, type LinkModel } from "./linkModel";
import { FromLibraryBadge } from "./parts";
import { useCharacterPicture } from "./pictures";
import { byId, useEntityList } from "./useEntityList";
import { addCosts, filterCards, matchesSearch, WORKSPACE_FILTERS, workspaceFilterOptions, type WorkspaceFilter } from "./workspaceFilter";

const FILTER_PARAM = urlParam.oneOf(WORKSPACE_FILTERS, "all");

const STARTED = { label: "Start", doing: "Starting", done: "started" } as const;

/** What can be started for a character in bulk: not chosen from the library, able to run, not running. */
function canBulk(entry: { can_run: boolean; needs_confirmation: boolean } | null): boolean {
  return entry !== null && entry.can_run && !entry.needs_confirmation;
}

type RowProps = {
  projectId: number;
  card: CharacterCardData;
  actions: CharacterActions;
  list: ReturnType<typeof useEntityList<CharacterCardData>>;
  opener: ReturnType<typeof useEntityOpener>;
  withVoices: boolean;
};

function CharacterRow({ projectId, card, actions, list, opener, withVoices }: RowProps) {
  const picture = useCharacterPicture(card.characterId, card.pinnedVersion, card.name, card.images?.look);
  const { definition, images, voice } = card;
  const fromLibrary = definition?.needs_confirmation ?? images?.needs_confirmation ?? false;
  return (
    <EntityRow
      title={card.name}
      subtitle={card.id}
      picture={picture}
      placeholderIcon={Icons.characters}
      status={card.status}
      statusDetail={card.statusDetail}
      version={card.pinnedVersion}
      badges={fromLibrary && <FromLibraryBadge what="changing it" />}
      description={card.description}
      more={
        <>
          {definition && (
            <Menu.Item
              leftSection={<Icons.generate size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={DEFINE_COST} size={12} />}
              disabled={!definition.can_run}
              onClick={() => actions.define(definition)}
            >
              {isDefined(definition) ? "Regenerate the definition…" : "Generate the definition…"}
            </Menu.Item>
          )}
          {images && (
            <Menu.Item
              leftSection={<Icons.generate size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={lookCost(1)} size={12} />}
              disabled={!images.can_run || images.status === "in_progress"}
              onClick={() => actions.makeImages(images)}
            >
              {imagesVerb(images)} the pictures…
            </Menu.Item>
          )}
          {withVoices && voice && (
            <Menu.Item
              leftSection={<Icons.generate size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={voiceCost(1)} size={12} />}
              disabled={!voice.can_run || voice.status === "in_progress"}
              onClick={() => actions.makeVoice(voice)}
            >
              {voiceVerb(voice)} the voice…
            </Menu.Item>
          )}
          <Menu.Item leftSection={<Icons.open size={ICON_SIZE.button} />} component={Link} to={stepPath(projectId, "relations")}>
            Open the relations
          </Menu.Item>
        </>
      }
      selection={{ selection: list.selection, itemKey: card.id, label: card.name }}
      onOpen={() => opener.open(card.id, "overview")}
      active={opener.isActive(card.id)}
      focused={list.keyboard.focusedKey === card.id}
    >
      <AspectLine aspects={card.aspects} />
      {opener.inline === card.id && <CharacterCard projectId={projectId} id={card.id} tab="overview" />}
    </EntityRow>
  );
}

/**
 * The project's characters as one list (UX-025): one row per character with its picture, where
 * each part stands (link, definition, pictures, voice) and its ⋯ actions. A row opens the
 * character's card in the inspector, with its link, definition, pictures, looks, voice and
 * relations together. The character steps show the same characters, filtered to their part.
 */
export function CharactersWorkspace({ project }: { project: ProjectDetail }) {
  const projectId = project.id;
  const withVoices = project.speech_mode !== "no_dialogue";
  const links = useCharacterLinkModel(projectId);
  const data = useCharacterCards(projectId, links, withVoices);
  const actions = useCharacterActions(projectId);
  const opener = useEntityOpener("character");
  const [filter, setFilter] = useUrlParam("show", FILTER_PARAM);
  const [search, setSearch] = useState("");

  const shown = filterCards(data.cards, filter).filter((card) => matchesSearch(card, search));
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, shown, byId, (key) => opener.open(key, "overview"));

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Characters"
        help={stepHelp("characters")}
        updatedAt={data.dataUpdatedAt}
        secondary={
          <Button component={Link} to="/lab/characters" variant="default" leftSection={<Icons.lab size={16} />}>
            Character Lab
          </Button>
        }
      />
      {data.isLoading && <SkeletonRows count={4} withLeading />}
      {data.isError && <ErrorState size="sm" title="Could not load the characters" error={data.error} onRetry={data.refetch} retrying={data.isRefetching} />}
      {!data.isLoading && !data.isError && data.cards.length === 0 && (
        <EmptyState
          title="No characters yet"
          description="The characters are found in the saved story, then linked to the Character Lab."
          action={
            <Button component={Link} to={stepPath(projectId, "character_discovery")} variant="default">
              Open Find the characters
            </Button>
          }
        />
      )}
      {data.cards.length > 0 && (
        <StepToolbar
          search={{
            value: search,
            onChange: setSearch,
            placeholder: "Search the characters",
            matched: shown.length,
            total: data.cards.length,
          }}
          filters={{
            label: "Show the characters",
            options: workspaceFilterOptions(data.cards),
            value: filter,
            onChange: (value: WorkspaceFilter) => setFilter(value),
            hideEmpty: true,
          }}
          select={shown.length > 1 ? <SelectAllHeader selection={list.selection} noun="characters" /> : undefined}
        />
      )}
      {data.cards.length > 0 && shown.length === 0 && (
        <EmptyState size="sm" title="No character matches" description="Clear the search or show all the characters." />
      )}
      {shown.length > 0 && (
        <EntityList ref={listRef} aria-label="Characters">
          {shown.map((card) => (
            <CharacterRow key={card.id} projectId={projectId} card={card} actions={actions} list={list} opener={opener} withVoices={withVoices} />
          ))}
        </EntityList>
      )}
      <CharacterBulkBar list={list} links={links} actions={actions} withVoices={withVoices} />
    </Stack>
  );
}

type BulkProps = {
  list: ReturnType<typeof useEntityList<CharacterCardData>>;
  links: LinkModel;
  actions: CharacterActions;
  withVoices: boolean;
};

/** The bulk actions of the characters: link, define, draw, make voices, retry what failed. */
function CharacterBulkBar({ list, links, actions, withVoices }: BulkProps) {
  const selected = list.selected;
  const toLink = selected.filter((card) => card.link !== null && card.link.link === null);
  const toDefine = selected.flatMap((card) => (card.definition && canBulk(card.definition) && !isDefined(card.definition) ? [card.definition] : []));
  const toDraw = selected.flatMap((card) =>
    card.images && canBulk(card.images) && card.images.status !== "in_progress" && imagesNeedWork(card.images) ? [card.images] : [],
  );
  const toVoice = withVoices
    ? selected.flatMap((card) => (card.voice && canBulk(card.voice) && card.voice.status !== "in_progress" && voiceNeedsWork(card.voice) ? [card.voice] : []))
    : [];
  const failedCards = selected.filter(
    (card) =>
      (card.definition?.job?.status === "failed" && canBulk(card.definition)) ||
      (card.images?.status === "failed" && canBulk(card.images)) ||
      (withVoices && card.voice?.status === "failed" && canBulk(card.voice)),
  );
  const retryCost = addCosts(
    failedCards.flatMap((card) => [
      ...(card.definition?.job?.status === "failed" ? [DEFINE_COST] : []),
      ...(card.images?.status === "failed" ? [lookCost(1)] : []),
      ...(withVoices && card.voice?.status === "failed" ? [voiceCost(1)] : []),
    ]),
  );

  async function linkMany() {
    const ok = await confirmAction({
      title: `Create ${countOf(toLink.length, ["character", "characters"])} in the Character Lab?`,
      body: "Each becomes a new character of the Character Lab, made from its name and one-line description, and the project uses its first version. Nothing is generated.",
      confirmLabel: `Create ${toLink.length}`,
    });
    if (!ok) {
      return;
    }
    await runBulk({
      verb: { label: "Create", doing: "Creating", done: "created" },
      noun: ["character", "characters"],
      items: toLink,
      keyOf: byId,
      labelOf: (card) => card.name,
      run: (card) => links.create.runQuiet(card.id),
      concurrency: 1,
    });
  }

  async function retryFailed() {
    const ok = await confirmAction({
      title: `Retry what failed for ${countOf(failedCards.length, ["character", "characters"])}?`,
      body: "The definitions, pictures and voices whose last try failed are started again. What worked stays.",
      cost: retryCost,
      confirmLabel: `Retry ${failedCards.length}`,
    });
    if (!ok) {
      return;
    }
    await runBulk({
      verb: STARTED,
      noun: ["character", "characters"],
      items: failedCards,
      keyOf: byId,
      labelOf: (card) => card.name,
      run: async (card) => {
        if (card.definition?.job?.status === "failed") await actions.quiet.define(card.definition);
        if (card.images?.status === "failed") await actions.quiet.images(card.images);
        if (withVoices && card.voice?.status === "failed") await actions.quiet.voice(card.voice);
      },
    });
  }

  return (
    <BulkActionBar
      selection={list.selection}
      actions={[
        {
          id: "retry",
          label: "Retry failed",
          icon: Icons.retry,
          applies: failedCards.length,
          skipReason: "have nothing that failed",
          noneReason: "Nothing failed for the selected characters.",
          cost: retryCost,
          onRun: () => void retryFailed(),
        },
        {
          id: "define",
          label: "Define",
          icon: Icons.generate,
          applies: toDefine.length,
          skipReason: "are defined already, not linked, or chosen from the library",
          noneReason: "None of the selected characters waits for its definition.",
          cost: { paidCalls: toDefine.length },
          onRun: () => void actions.defineMany(toDefine),
        },
        {
          id: "draw",
          label: "Draw pictures",
          icon: Icons.generate,
          applies: toDraw.length,
          skipReason: "have up-to-date pictures, are not defined yet, or were chosen from the library",
          noneReason: "None of the selected characters waits for its pictures.",
          cost: lookCost(toDraw.length),
          onRun: () => void actions.makeImagesMany(toDraw),
        },
        ...(withVoices
          ? [
              {
                id: "voice",
                label: "Make voices",
                icon: Icons.generate,
                applies: toVoice.length,
                skipReason: "have an up-to-date voice, are not defined yet, or were chosen from the library",
                noneReason: "None of the selected characters waits for its voice.",
                cost: voiceCost(toVoice.length),
                inMenu: true,
                onRun: () => void actions.makeVoicesMany(toVoice),
              },
            ]
          : []),
        {
          id: "link",
          label: "Create in the library",
          icon: Icons.link,
          applies: toLink.length,
          skipReason: "are linked already",
          noneReason: "All the selected characters are linked already.",
          inMenu: true,
          onRun: () => void linkMany(),
        },
      ]}
    />
  );
}
