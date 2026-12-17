import { useRef, useState } from "react";
import { Button, Menu, Stack } from "@mantine/core";
import { Link } from "react-router";

import type { EnvironmentDefinitionEntry } from "../../api/environmentDefinitions";
import type { EnvironmentViewsEntry } from "../../api/environmentViews";
import type { ProjectDetail } from "../../api/projects";
import { stepHelp } from "../../help";
import { confirmAction } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import { EmptyState } from "../../ui/EmptyState";
import { EntityList, EntityRow, type EntityPicture } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { BulkActionBar, countOf, runBulk, SelectAllHeader } from "../../ui/selection";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader, StepToolbar } from "../../ui/step";
import { urlParam, useUrlParam } from "../../ui/useUrlState";
import { stepPath } from "../board/boardSteps";
import { AspectLine } from "./AspectLine";
import { useEntityOpener } from "./entityOpener";
import { useEnvironmentCards, type EnvironmentCardData } from "./entityData";
import { EnvironmentCard } from "./EnvironmentCard";
import {
  defineEnvironmentCost,
  isEnvironmentDefined,
  PICTURE_COST,
  PLAN_COST,
  useEnvironmentActions,
  viewCost,
  viewsToDraw,
  type EnvironmentActions,
} from "./environmentActions";
import { useEnvironmentLinkModel, type LinkModel } from "./linkModel";
import { FromLibraryBadge } from "./parts";
import { usePinnedEnvironmentVersion, viewGallery } from "./pictures";
import { byId, useEntityList } from "./useEntityList";
import { addCosts, filterCards, matchesSearch, WORKSPACE_FILTERS, workspaceFilterOptions, type WorkspaceFilter } from "./workspaceFilter";

const FILTER_PARAM = urlParam.oneOf(WORKSPACE_FILTERS, "all");

const STARTED = { label: "Start", doing: "Starting", done: "started" } as const;

/** Defining a place in bulk: it can run, is not chosen from the library and is not defined yet. */
function toDefine(entry: EnvironmentDefinitionEntry | null): entry is EnvironmentDefinitionEntry {
  return entry !== null && entry.can_run && !entry.needs_confirmation && !isEnvironmentDefined(entry);
}

function definitionFailed(entry: EnvironmentDefinitionEntry | null): entry is EnvironmentDefinitionEntry {
  return entry !== null && entry.job?.status === "failed" && entry.can_run && !entry.needs_confirmation;
}

function pictureFailed(entry: EnvironmentDefinitionEntry | null): entry is EnvironmentDefinitionEntry {
  return entry !== null && entry.picture.status === "failed" && entry.picture.can_run;
}

function toPlan(entry: EnvironmentViewsEntry | null): entry is EnvironmentViewsEntry {
  return entry !== null && entry.can_plan && entry.status !== "planned" && entry.job?.status !== "running" && entry.job?.status !== "queued";
}

function toDraw(entry: EnvironmentViewsEntry | null): entry is EnvironmentViewsEntry {
  return entry !== null && entry.can_make_pictures && entry.pictures_status !== "in_progress" && viewsToDraw(entry).length > 0;
}

/** The reference picture of a place: the project's, else the pinned version's, with its views in the Lightbox. */
function usePlacePicture(card: EnvironmentCardData): EntityPicture | null {
  const pinned = usePinnedEnvironmentVersion(card.environmentId, card.pinnedVersion);
  const image = card.definition?.picture.image ?? pinned.version?.image ?? null;
  if (image === null) {
    return null;
  }
  return {
    src: image.url,
    alt: `${card.name}, reference picture`,
    gallery: viewGallery(card.name, card.views?.views ?? [], image),
    galleryIndex: 0,
  };
}

type RowProps = {
  projectId: number;
  card: EnvironmentCardData;
  actions: EnvironmentActions;
  list: ReturnType<typeof useEntityList<EnvironmentCardData>>;
  opener: ReturnType<typeof useEntityOpener>;
};

function EnvironmentRow({ projectId, card, actions, list, opener }: RowProps) {
  const picture = usePlacePicture(card);
  const { definition, views } = card;
  const drawable = views ? viewsToDraw(views).length : 0;
  return (
    <EntityRow
      title={card.name}
      subtitle={card.id}
      shape="landscape"
      picture={picture}
      placeholderIcon={Icons.environments}
      status={card.status}
      statusDetail={card.statusDetail}
      version={card.pinnedVersion}
      badges={definition?.needs_confirmation && <FromLibraryBadge what="changing it" />}
      description={card.description}
      more={
        <>
          {definition && (
            <Menu.Item
              leftSection={<Icons.generate size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={defineEnvironmentCost(1)} size={12} />}
              disabled={!definition.can_run}
              onClick={() => actions.define(definition)}
            >
              {isEnvironmentDefined(definition) ? "Regenerate the definition…" : "Generate the definition…"}
            </Menu.Item>
          )}
          {definition && definition.picture.status === "failed" && (
            <Menu.Item
              leftSection={<Icons.retry size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={PICTURE_COST} size={12} />}
              disabled={!definition.picture.can_run}
              onClick={() => actions.retryPicture(definition)}
            >
              Retry the picture…
            </Menu.Item>
          )}
          {views && (
            <Menu.Item
              leftSection={<Icons.generate size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={PLAN_COST} size={12} />}
              disabled={!views.can_plan}
              onClick={() => actions.planViews(views)}
            >
              {views.status === "not_planned" ? "Plan the views…" : "Plan the views again…"}
            </Menu.Item>
          )}
          {views && drawable > 0 && (
            <Menu.Item
              leftSection={<Icons.generate size={ICON_SIZE.button} />}
              rightSection={<CostIcon cost={viewCost(drawable)} size={12} />}
              disabled={!views.can_make_pictures || views.pictures_status === "in_progress"}
              onClick={() => actions.drawViews(views)}
            >
              Draw the missing views ({drawable})…
            </Menu.Item>
          )}
          <Menu.Item leftSection={<Icons.open size={ICON_SIZE.button} />} component={Link} to={stepPath(projectId, "environment_views")}>
            Open the views step
          </Menu.Item>
        </>
      }
      selection={{ selection: list.selection, itemKey: card.id, label: card.name }}
      onOpen={() => opener.open(card.id, "overview")}
      active={opener.isActive(card.id)}
      focused={list.keyboard.focusedKey === card.id}
    >
      <AspectLine aspects={card.aspects} />
      {opener.inline === card.id && <EnvironmentCard projectId={projectId} id={card.id} tab="overview" />}
    </EntityRow>
  );
}

/**
 * The project's places as one list (UX-025): one row per place with its reference picture (whole,
 * never cropped), where each part stands (link, definition, picture, views) and its ⋯ actions. A
 * row opens the place's card in the inspector. The environment steps show the same places,
 * filtered to their part.
 */
export function EnvironmentsWorkspace({ project }: { project: ProjectDetail }) {
  const projectId = project.id;
  const links = useEnvironmentLinkModel(projectId);
  const data = useEnvironmentCards(projectId, links);
  const actions = useEnvironmentActions(projectId);
  const opener = useEntityOpener("environment");
  const [filter, setFilter] = useUrlParam("show", FILTER_PARAM);
  const [search, setSearch] = useState("");

  const shown = filterCards(data.cards, filter).filter((card) => matchesSearch(card, search));
  const listRef = useRef<HTMLDivElement>(null);
  const list = useEntityList(listRef, shown, byId, (key) => opener.open(key, "overview"));

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Environments"
        help={stepHelp("environments")}
        updatedAt={data.dataUpdatedAt}
        secondary={
          <Button component={Link} to="/lab/environments" variant="default" leftSection={<Icons.lab size={16} />}>
            Environment library
          </Button>
        }
      />
      {data.isLoading && <SkeletonRows count={3} withLeading />}
      {data.isError && <ErrorState size="sm" title="Could not load the places" error={data.error} onRetry={data.refetch} />}
      {!data.isLoading && !data.isError && data.cards.length === 0 && (
        <EmptyState
          title="No places yet"
          description="The places are found in the saved story, then linked to the Environment library."
          action={
            <Button component={Link} to={stepPath(projectId, "environment_discovery")} variant="default">
              Open Find the places
            </Button>
          }
        />
      )}
      {data.cards.length > 0 && (
        <StepToolbar
          search={{
            value: search,
            onChange: setSearch,
            placeholder: "Search the places",
            matched: shown.length,
            total: data.cards.length,
          }}
          filters={{
            label: "Show the places",
            options: workspaceFilterOptions(data.cards),
            value: filter,
            onChange: (value: WorkspaceFilter) => setFilter(value),
            hideEmpty: true,
          }}
          select={shown.length > 1 ? <SelectAllHeader selection={list.selection} noun="places" /> : undefined}
        />
      )}
      {data.cards.length > 0 && shown.length === 0 && (
        <EmptyState size="sm" title="No place matches" description="Clear the search or show all the places." />
      )}
      {shown.length > 0 && (
        <EntityList ref={listRef} aria-label="Places">
          {shown.map((card) => (
            <EnvironmentRow key={card.id} projectId={projectId} card={card} actions={actions} list={list} opener={opener} />
          ))}
        </EntityList>
      )}
      <EnvironmentBulkBar list={list} links={links} actions={actions} />
    </Stack>
  );
}

type BulkProps = {
  list: ReturnType<typeof useEntityList<EnvironmentCardData>>;
  links: LinkModel;
  actions: EnvironmentActions;
};

/** The bulk actions of the places: link, define, plan and draw the views, retry what failed. */
function EnvironmentBulkBar({ list, links, actions }: BulkProps) {
  const selected = list.selected;
  const toLink = selected.filter((card) => card.link !== null && card.link.link === null);
  const defining = selected.map((card) => card.definition).filter(toDefine);
  const planning = selected.map((card) => card.views).filter(toPlan);
  const drawing = selected.map((card) => card.views).filter(toDraw);
  const drawCount = drawing.reduce((sum, entry) => sum + viewsToDraw(entry).length, 0);
  const failedCards = selected.filter((card) => definitionFailed(card.definition) || pictureFailed(card.definition));
  const retryCost = addCosts(
    failedCards.map((card) => (definitionFailed(card.definition) ? defineEnvironmentCost(1) : PICTURE_COST)),
  );

  async function linkMany() {
    const ok = await confirmAction({
      title: `Create ${countOf(toLink.length, ["place", "places"])} in the Environment library?`,
      body: "Each becomes a new environment of the library, made from its name and one-line description, and the project uses its first version. Nothing is generated.",
      confirmLabel: `Create ${toLink.length}`,
    });
    if (!ok) {
      return;
    }
    await runBulk({
      verb: { label: "Create", doing: "Creating", done: "created" },
      noun: ["place", "places"],
      items: toLink,
      keyOf: byId,
      labelOf: (card) => card.name,
      run: (card) => links.create.runQuiet(card.id),
      concurrency: 1,
    });
  }

  async function retryFailed() {
    const ok = await confirmAction({
      title: `Retry what failed for ${countOf(failedCards.length, ["place", "places"])}?`,
      body: "The definitions and reference pictures whose last try failed are started again. What worked stays.",
      cost: retryCost,
      confirmLabel: `Retry ${failedCards.length}`,
    });
    if (!ok) {
      return;
    }
    await runBulk({
      verb: STARTED,
      noun: ["place", "places"],
      items: failedCards,
      keyOf: byId,
      labelOf: (card) => card.name,
      run: async (card) => {
        if (definitionFailed(card.definition)) {
          await actions.quiet.define(card.definition);
        } else if (pictureFailed(card.definition)) {
          await actions.quiet.retryPicture(card.definition);
        }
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
          noneReason: "Nothing failed for the selected places.",
          cost: retryCost,
          onRun: () => void retryFailed(),
        },
        {
          id: "define",
          label: "Define",
          icon: Icons.generate,
          applies: defining.length,
          skipReason: "are defined already, not linked, or chosen from the library",
          noneReason: "None of the selected places waits for its definition.",
          cost: defineEnvironmentCost(defining.length),
          onRun: () => void actions.defineMany(defining),
        },
        {
          id: "plan",
          label: "Plan views",
          icon: Icons.generate,
          applies: planning.length,
          skipReason: "have a plan already or cannot be planned yet",
          noneReason: "None of the selected places waits for its views to be planned.",
          cost: { paidCalls: planning.length },
          onRun: () => void actions.planViewsMany(planning),
        },
        {
          id: "draw",
          label: "Draw missing views",
          icon: Icons.generate,
          applies: drawing.length,
          skipReason: "have every view drawn, or no plan yet",
          noneReason: "None of the selected places has a view waiting for its picture.",
          cost: viewCost(drawCount),
          onRun: () => void actions.drawViewsMany(drawing),
        },
        {
          id: "link",
          label: "Create in the library",
          icon: Icons.link,
          applies: toLink.length,
          skipReason: "are linked already",
          noneReason: "All the selected places are linked already.",
          inMenu: true,
          onRun: () => void linkMany(),
        },
      ]}
    />
  );
}
