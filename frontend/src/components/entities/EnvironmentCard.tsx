import { Alert, Anchor, Badge, Group, Loader, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import { entryIsBusy } from "../../api/environmentDefinitions";
import { Disclosure } from "../../ui/Disclosure";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { KeyValueList } from "../../ui/KeyValueList";
import { ImageThumb } from "../../ui/media";
import { SkeletonRows } from "../../ui/Skeletons";
import { toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { stepPath } from "../board/boardSteps";
import { EnvironmentDefinitionView } from "../environmentLab/EnvironmentDefinitionView";
import { CardSection } from "./CardSection";
import {
  defineEnvironmentCost,
  isEnvironmentDefined,
  PICTURE_COST,
  PLAN_COST,
  useEnvironmentActions,
  viewCost,
  viewsToDraw,
} from "./environmentActions";
import { useEnvironmentCards, type EnvironmentCardData } from "./entityData";
import { LinkBadges, LinkControls, MissingNote } from "./LinkControls";
import { LINK_WORDS, useEnvironmentLinkModel, type LinkModel } from "./linkModel";
import { lookStateCost, useLookStateActions, LOOK_STATE_KIND_LABELS } from "./lookStateActions";
import { StartButton } from "./parts";
import { usePinnedEnvironmentVersion, viewGallery } from "./pictures";
import { PromptDetails } from "./PromptDetails";
import { ViewTiles } from "./ViewTiles";

type EnvironmentCardProps = {
  projectId: number;
  /** The place's id in the story. */
  id: string;
  tab: string;
};

/**
 * One place of the project on one card (UX-025): its reference picture, link, definition and
 * views on the first tab; every view, its states, the whole definition and the prompts on the
 * others. It is the inspector's body for `environment:<id>`.
 */
export function EnvironmentCard({ projectId, id, tab }: EnvironmentCardProps) {
  const links = useEnvironmentLinkModel(projectId);
  const data = useEnvironmentCards(projectId, links);
  const card = data.cards.find((item) => item.id === id) ?? null;

  if (data.isLoading) {
    return <SkeletonRows count={6} />;
  }
  if (data.isError) {
    return <ErrorState size="sm" title="Could not load the place" error={data.error} onRetry={data.refetch} retrying={data.isRefetching} />;
  }
  if (card === null) {
    return (
      <EmptyState
        size="sm"
        title="This place is not in the newest list"
        description={`"${id}" was not found in the project's environments. It may have been found again with another id.`}
      />
    );
  }
  switch (tab) {
    case "views":
      return <ViewsTab projectId={projectId} card={card} />;
    case "states":
      return <StatesTab projectId={projectId} card={card} />;
    case "definition":
      return <DefinitionTab projectId={projectId} card={card} />;
    case "details":
      return <DetailsTab card={card} />;
    default:
      return <OverviewTab projectId={projectId} card={card} links={links} />;
  }
}

/** The reference picture of a place, whole, with its views in the Lightbox. */
export function PlacePicture({ card }: { card: EnvironmentCardData }) {
  const picture = card.definition?.picture;
  const image = picture?.image ?? null;
  if (!picture || picture.status === "unavailable") {
    return (
      <Text size="sm" c="dimmed">
        The picture is drawn once the place is defined.
      </Text>
    );
  }
  if (picture.status === "in_progress") {
    return (
      <Group gap="xs">
        <Loader size="xs" />
        <Text size="sm" c="dimmed">
          {picture.stage === "writing_prompt" ? "Writing the picture prompt…" : "Drawing the picture. This takes a few minutes."}
        </Text>
      </Group>
    );
  }
  if (image === null) {
    return (
      <Text size="sm" c="dimmed">
        No picture for this version yet.
      </Text>
    );
  }
  const gallery = viewGallery(card.name, card.views?.views ?? [], image);
  return <ImageThumb src={image.url} alt={`${card.name}, reference picture`} ratio="16:9" gallery={gallery} galleryIndex={0} />;
}

function OverviewTab({ projectId, card, links }: { projectId: number; card: EnvironmentCardData; links: LinkModel }) {
  const actions = useEnvironmentActions(projectId);
  const definition = card.definition;
  const picture = definition?.picture;
  const plan = card.views;
  const drawn = plan?.views.filter((view) => view.image !== null).length ?? 0;
  const toDraw = plan ? viewsToDraw(plan).length : 0;

  return (
    <Stack gap="md">
      <CardSection
        title="Picture"
        icon={Icons.environments}
        status={picture && picture.status !== "unavailable" ? toStatus(picture.status) : undefined}
        actions={
          definition &&
          picture &&
          (picture.status === "ready" && definition.status === "defined" ? (
            <StartButton cost={PICTURE_COST} loading={actions.pictureStarting(definition.id)} onClick={() => actions.replacePicture(definition)}>
              Replace picture
            </StartButton>
          ) : picture.status === "failed" || picture.status === "none" ? (
            <StartButton
              cost={PICTURE_COST}
              loading={actions.pictureStarting(definition.id)}
              disabled={!picture.can_run}
              onClick={() => actions.retryPicture(definition)}
            >
              {picture.status === "failed" ? "Retry" : "Generate"}
            </StartButton>
          ) : null)
        }
      >
        <PlacePicture card={card} />
        {picture?.status === "failed" && (
          <Alert color="red" p="xs" title="The picture could not be made">
            {picture.error ?? "No reason was given."}
          </Alert>
        )}
        {picture && !picture.can_run && picture.blocked_reason && (picture.status === "failed" || picture.status === "none") && (
          <Text size="xs" c="dimmed">
            {picture.blocked_reason}
          </Text>
        )}
      </CardSection>

      <CardSection title="Link" icon={Icons.link} status={card.aspects[0].status} statusDetail={card.aspects[0].detail}>
        {card.link ? (
          <Stack gap={6}>
            {card.link.link && (
              <Group gap={6}>
                <LinkBadges model={links} link={card.link.link} />
              </Group>
            )}
            <MissingNote model={links} row={card.link} />
            <LinkControls model={links} row={card.link} withName />
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">
            Not in the newest list of environments.
          </Text>
        )}
      </CardSection>

      <CardSection
        title="Definition"
        icon={Icons.story}
        status={card.aspects[1].status}
        statusDetail={card.aspects[1].detail}
        actions={
          definition && (
            <StartButton
              cost={defineEnvironmentCost(1)}
              loading={actions.defining(definition.id) || entryIsBusy(definition)}
              disabled={!definition.can_run}
              onClick={() => actions.define(definition)}
            >
              {isEnvironmentDefined(definition) ? "Regenerate" : "Generate"}
            </StartButton>
          )
        }
      >
        {card.description && (
          <Text size="sm" c="dimmed">
            {card.description}
          </Text>
        )}
        {definition?.definition && (
          <Text size="sm" lineClamp={3}>
            {definition.definition.atmosphere.baseline || definition.definition.architecture}
          </Text>
        )}
        {definition?.reasons.map((reason, index) => (
          <Text key={index} size="xs" c="dimmed">
            {reason}
          </Text>
        ))}
        {definition?.job?.status === "failed" && (
          <Alert color="red" p="xs" title="The last definition failed">
            {definition.job.error ?? "The job failed."}
          </Alert>
        )}
      </CardSection>

      {plan && (
        <CardSection
          title="Views"
          icon={Icons.environments}
          status={toStatus(plan.status === "planned" ? plan.pictures_status : plan.status)}
          statusLabel={plan.status === "planned" ? `${drawn} of ${plan.views.length} drawn` : undefined}
          actions={
            toDraw > 0 && (
              <StartButton cost={viewCost(toDraw)} loading={actions.drawing(plan.id)} disabled={!plan.can_make_pictures} onClick={() => actions.drawViews(plan)}>
                Generate missing ({toDraw})
              </StartButton>
            )
          }
        >
          {plan.views.length > 0 ? (
            <ViewTiles placeName={card.name} views={plan.views} master={plan.master} />
          ) : (
            <Text size="sm" c="dimmed">
              {plan.status === "not_planned" ? "The views are planned once every scene is staged." : "The plan needs no other views."}
            </Text>
          )}
        </CardSection>
      )}

      {card.states.length > 0 && (
        <CardSection title="States" icon={Icons.scenes}>
          <Text size="sm" c="dimmed">
            {card.states.map((state) => state.name).join(", ")}
          </Text>
          <Anchor component={Link} to={stepPath(projectId, "look_state_images")} size="xs">
            Open Draw the looks and states
          </Anchor>
        </CardSection>
      )}
    </Stack>
  );
}

function ViewsTab({ projectId, card }: { projectId: number; card: EnvironmentCardData }) {
  const actions = useEnvironmentActions(projectId);
  const plan = card.views;
  if (!plan) {
    return <EmptyState size="sm" title="No view plan" description="The views are planned once every scene is staged." />;
  }
  const toDraw = viewsToDraw(plan).length;
  const planned = plan.status !== "not_planned";
  return (
    <Stack gap="md">
      <CardSection
        title="View plan"
        status={toStatus(plan.status)}
        actions={
          <>
            <StartButton cost={PLAN_COST} loading={actions.planning(plan.id) || plan.job?.status === "running"} disabled={!plan.can_plan} onClick={() => actions.planViews(plan)}>
              {planned ? "Regenerate the plan" : "Generate the plan"}
            </StartButton>
            {toDraw > 0 && (
              <StartButton cost={viewCost(toDraw)} loading={actions.drawing(plan.id)} disabled={!plan.can_make_pictures} onClick={() => actions.drawViews(plan)}>
                Generate missing ({toDraw})
              </StartButton>
            )}
          </>
        }
      >
        {(plan.version || plan.scenes.length > 0) && (
          <Group gap="xs">
            {plan.version && (
              <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
                Plan v{plan.version.version}
              </Badge>
            )}
            {plan.scenes.length > 0 && (
              <Text size="xs" c="dimmed">
                {plan.views.length} {plan.views.length === 1 ? "view" : "views"} for {plan.scenes.length}{" "}
                {plan.scenes.length === 1 ? "scene" : "scenes"}
              </Text>
            )}
          </Group>
        )}
        {plan.plan_blocked_reason && !planned && (
          <Text size="xs" c="dimmed">
            {plan.plan_blocked_reason}
          </Text>
        )}
        {plan.reasons.map((reason, index) => (
          <Text key={index} size="xs" c="dimmed">
            {reason}
          </Text>
        ))}
        {plan.job?.status === "failed" && (
          <Alert color="red" p="xs" title="The last planning failed">
            {plan.job.error ?? "The job failed."}
          </Alert>
        )}
        {plan.coverage.length > 0 && (
          <Disclosure label="Which views each scene uses" count={plan.coverage.length}>
            <Stack gap={6}>
              {plan.coverage.map((scene) => (
                <div key={scene.scene_id}>
                  <Text size="xs" fw={600}>
                    {scene.title}
                  </Text>
                  {Object.entries(scene.by_side).map(([side, slugs]) => (
                    <Text key={side} size="xs" c="dimmed">
                      Behind a character facing {side}: {viewNames(plan.views, slugs)}
                    </Text>
                  ))}
                  {scene.group.length > 0 && (
                    <Text size="xs" c="dimmed">
                      Behind the group: {viewNames(plan.views, scene.group)}
                    </Text>
                  )}
                </div>
              ))}
            </Stack>
          </Disclosure>
        )}
      </CardSection>
      {plan.views.length > 0 && (
        <ViewTiles placeName={card.name} views={plan.views} master={plan.master} wide onRemake={actions.remakeView} remaking={actions.remaking} />
      )}
    </Stack>
  );
}

/** The names of views, by their slugs. */
function viewNames(views: readonly { slug: string; name: string }[], slugs: readonly string[]): string {
  return slugs.map((slug) => views.find((view) => view.slug === slug)?.name ?? slug).join(", ");
}

function StatesTab({ projectId, card }: { projectId: number; card: EnvironmentCardData }) {
  const lookActions = useLookStateActions(projectId);
  const pinned = usePinnedEnvironmentVersion(card.environmentId, card.pinnedVersion);
  const versionStates = (pinned.version?.states ?? []).filter((state) => !card.states.some((item) => item.slug === state.slug));

  if (card.states.length === 0 && versionStates.length === 0) {
    return (
      <EmptyState
        size="sm"
        title="No other states"
        description="The place looks the same in every scene. A condition a scene needs (night, after the fire) is drawn by Draw the looks and states."
      />
    );
  }
  return (
    <Stack gap="md">
      {card.states.map((item) => (
        <CardSection
          key={`${item.kind}-${item.id}-${item.view_id ?? 0}`}
          title={item.name}
          status={toStatus(item.status)}
          actions={
            item.status !== "ready" && (
              <StartButton cost={lookStateCost(item)} loading={item.status === "in_progress" || lookActions.starting(item)} disabled={!item.can_run} onClick={() => lookActions.make(item)}>
                {item.status === "failed" ? "Retry" : "Generate"}
              </StartButton>
            )
          }
        >
          <Text size="xs" c="dimmed">
            {LOOK_STATE_KIND_LABELS[item.kind]} · {item.description}
          </Text>
          {item.image && <ImageThumb src={item.image.url} alt={`${card.name}, ${item.name}`} ratio="16:9" />}
          {item.status === "failed" && item.error && (
            <Alert color="red" p="xs" title="The picture could not be made">
              {item.error}
            </Alert>
          )}
        </CardSection>
      ))}
      {versionStates.map((state) => (
        <CardSection key={state.slug} title={state.name} status="done">
          {state.image && <ImageThumb src={state.image.url} alt={`${card.name}, ${state.name}`} ratio="16:9" />}
        </CardSection>
      ))}
    </Stack>
  );
}

function DefinitionTab({ projectId, card }: { projectId: number; card: EnvironmentCardData }) {
  const actions = useEnvironmentActions(projectId);
  const definition = card.definition;
  if (!definition?.definition || !definition.version) {
    return (
      <EmptyState
        size="sm"
        title="No definition yet"
        description={definition?.blocked_reason ?? "The model writes the place's architecture, layout, look and mood."}
        action={
          definition && (
            <StartButton cost={defineEnvironmentCost(1)} disabled={!definition.can_run} onClick={() => actions.define(definition)}>
              Generate
            </StartButton>
          )
        }
      />
    );
  }
  const version = definition.version;
  return (
    <Stack gap="sm">
      <Group gap="xs">
        <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
          Version {version.version}
        </Badge>
        <Badge variant="light" color={version.source === "ai" ? "violet" : "teal"} style={{ textTransform: "none" }}>
          {version.source === "ai" ? "Written by the model" : "Edited by you"}
        </Badge>
        <TimeAgo time={version.created_at} size="xs" prefix="Made" />
      </Group>
      <EnvironmentDefinitionView definition={definition.definition} />
    </Stack>
  );
}

function DetailsTab({ card }: { card: EnvironmentCardData }) {
  const definitionVersion = card.definition?.version ?? null;
  const image = card.definition?.picture.image ?? null;
  const words = LINK_WORDS.environments;
  const views = card.views?.views ?? [];
  return (
    <Stack gap="md">
      <CardSection title="Prompts" icon={Icons.story}>
        <Stack gap={4}>
          {definitionVersion && (
            <PromptDetails label="The definition" jobId={definitionVersion.job_id} manual={definitionVersion.source === "manual"} />
          )}
          {image && <PromptDetails label="The reference picture" imageId={image.id} />}
          {views
            .filter((view) => view.prompt)
            .map((view) => (
              <ViewPrompt key={view.id} name={view.name} prompt={view.prompt ?? ""} />
            ))}
        </Stack>
      </CardSection>
      <CardSection title="Technical" icon={Icons.info}>
        <KeyValueList
          labelWidth={150}
          items={[
            { label: "Id in the story", value: card.id, mono: true },
            {
              label: "Library environment",
              value:
                card.environmentId === null ? null : (
                  <Anchor component={Link} to={words.libraryPath(card.environmentId)} size="sm">
                    #{card.environmentId} {card.link?.link?.name ?? card.name}
                  </Anchor>
                ),
            },
            { label: "Version used", value: card.pinnedVersion === null ? null : `v${card.pinnedVersion}` },
            { label: "Picture", value: image ? `#${image.id}` : null, mono: true },
          ]}
        />
      </CardSection>
    </Stack>
  );
}

/** A view's edit prompt, which the payload carries in full. */
function ViewPrompt({ name, prompt }: { name: string; prompt: string }) {
  return (
    <Stack gap={2} pt={4}>
      <Text size="xs" c="dimmed">
        The view “{name}”
      </Text>
      <Text size="sm" style={{ whiteSpace: "pre-wrap" }} lineClamp={6}>
        {prompt}
      </Text>
    </Stack>
  );
}

