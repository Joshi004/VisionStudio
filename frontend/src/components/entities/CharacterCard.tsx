import { Alert, Anchor, Badge, Button, Group, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import { useProject } from "../../api/projects";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { KeyValueList } from "../../ui/KeyValueList";
import { AudioPlayer } from "../../ui/media";
import { SkeletonRows } from "../../ui/Skeletons";
import { StatusIcon } from "../../ui/StatusBadge";
import { toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { ANGLE_LABELS, ANGLES } from "../characterLab/characterLabView";
import { CharacterDefinitionView } from "../characterLab/CharacterDefinitionView";
import { stepPath } from "../board/boardSteps";
import { CardSection } from "./CardSection";
import {
  characterName,
  DEFINE_COST,
  imagesVerb,
  isDefined,
  lookCost,
  useCharacterActions,
  voiceCost,
  voiceVerb,
} from "./characterActions";
import { useCharacterCards, type CharacterCardData } from "./entityData";
import { LinkBadges, LinkControls, MissingNote } from "./LinkControls";
import { useCharacterLinkModel, LINK_WORDS, type LinkModel } from "./linkModel";
import { lookStateCost, useLookStateActions } from "./lookStateActions";
import { StartButton } from "./parts";
import { RELATION_TEXT, RELATION_TEXT_BACK, SAME_FACE } from "./relations";
import { AngleStrip } from "./AngleStrip";
import { shownReferences, usePinnedCharacterVersion } from "./pictures";
import { PromptDetails } from "./PromptDetails";
import classes from "./entities.module.css";

type CharacterCardProps = {
  projectId: number;
  /** The character's id in the story. */
  id: string;
  tab: string;
};

/**
 * One character of the project on one card (UX-025): its pictures, link, definition, voice and
 * relations on the first tab; the whole definition, its looks and the prompts behind it on the
 * others. It is the inspector's body for `character:<id>`, and unfolds under a row outside the
 * workspace.
 */
export function CharacterCard({ projectId, id, tab }: CharacterCardProps) {
  const project = useProject(projectId);
  const links = useCharacterLinkModel(projectId);
  const withVoices = (project.data?.speech_mode ?? "both") !== "no_dialogue";
  const data = useCharacterCards(projectId, links, withVoices);
  const card = data.cards.find((item) => item.id === id) ?? null;

  if (data.isLoading) {
    return <SkeletonRows count={6} />;
  }
  if (data.isError) {
    return <ErrorState size="sm" title="Could not load the character" error={data.error} onRetry={data.refetch} retrying={data.isRefetching} />;
  }
  if (card === null) {
    return (
      <EmptyState
        size="sm"
        title="This character is not in the newest list"
        description={`"${id}" was not found in the project's characters. It may have been found again with another id.`}
      />
    );
  }
  switch (tab) {
    case "definition":
      return <DefinitionTab projectId={projectId} card={card} />;
    case "looks":
      return <LooksTab projectId={projectId} card={card} />;
    case "details":
      return <DetailsTab card={card} />;
    default:
      return <OverviewTab projectId={projectId} card={card} links={links} withVoices={withVoices} />;
  }
}

function OverviewTab({ projectId, card, links, withVoices }: { projectId: number; card: CharacterCardData; links: LinkModel; withVoices: boolean }) {
  const actions = useCharacterActions(projectId);
  const pinned = usePinnedCharacterVersion(card.characterId, card.pinnedVersion);
  const images = card.images;
  const look = images?.look ?? null;
  const references = shownReferences(look, pinned.version);
  const definition = card.definition;
  const voice = card.voice;

  return (
    <Stack gap="md">
      <CardSection
        title="Pictures"
        icon={Icons.characters}
        status={images ? toStatus(images.status) : undefined}
        actions={
          images && (
            <StartButton
              cost={lookCost(1)}
              loading={images.status === "in_progress" || actions.makingImages(images.id)}
              disabled={!images.can_run}
              onClick={() => actions.makeImages(images)}
            >
              {imagesVerb(images)}
            </StartButton>
          )
        }
      >
        {references.length > 0 || images?.status === "in_progress" ? (
          <AngleStrip
            references={references}
            name={card.name}
            pending={images?.status === "in_progress"}
            onRedo={look && look.status === "ready" ? (angle) => actions.redoAngle(look.id, angle) : undefined}
            redoingAngle={actions.redoingAngle(look?.id ?? null)}
          />
        ) : (
          <Text size="sm" c="dimmed">
            {pinned.isLoading ? "Loading the pictures…" : "No pictures yet."}
          </Text>
        )}
        {images?.blocked_reason && images.status !== "in_progress" && images.status !== "ready" && (
          <Text size="xs" c="dimmed">
            {images.blocked_reason}
          </Text>
        )}
        {images?.status === "failed" && images.error && (
          <Alert color="red" p="xs" title="The pictures could not be made">
            {images.error}
          </Alert>
        )}
        {images && images.failed_angles.length > 0 && images.status !== "failed" && (
          <Text size="xs" c="red">
            {images.failed_angles.length === 1 ? "One angle" : `${images.failed_angles.length} angles`} could not be made; regenerate them one by one.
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
            Not in the newest list of characters.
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
              cost={DEFINE_COST}
              loading={actions.defining(definition.id) || definition.job?.status === "running" || definition.job?.status === "queued"}
              disabled={!definition.can_run}
              onClick={() => actions.define(definition)}
            >
              {isDefined(definition) ? "Regenerate" : "Generate"}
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
            {summaryOfDefinition(definition.definition)}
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

      {withVoices && (
        <CardSection
          title="Voice"
          icon={Icons.speech}
          status={voice ? toStatus(voice.status) : undefined}
          actions={
            voice && (
              <StartButton
                cost={voiceCost(1)}
                loading={voice.status === "in_progress" || actions.makingVoice(voice.id)}
                disabled={!voice.can_run}
                onClick={() => actions.makeVoice(voice)}
              >
                {voiceVerb(voice)}
              </StartButton>
            )
          }
        >
          {voice?.voice ? (
            <AudioPlayer src={voice.voice.url} label={`The voice of ${card.name}`} duration={voice.voice.duration_s} variant="compact" />
          ) : (
            <Text size="sm" c="dimmed">
              No voice sample yet.
            </Text>
          )}
          {voice?.instruction && (
            <Text size="xs" c="dimmed">
              Designed from: {voice.instruction}
            </Text>
          )}
          {voice?.status === "failed" && voice.error && (
            <Alert color="red" p="xs" title="The voice could not be made">
              {voice.error}
            </Alert>
          )}
        </CardSection>
      )}

      <CardSection
        title="Relations"
        icon={Icons.characters}
        actions={
          <Anchor component={Link} to={stepPath(projectId, "relations")} size="xs">
            Open the relations
          </Anchor>
        }
      >
        {card.relations.length === 0 ? (
          <Text size="sm" c="dimmed">
            Not related to another character in a way that changes how it looks.
          </Text>
        ) : (
          <Stack gap={6}>
            {card.relations.map((relation, index) => (
              <Group key={index} gap="xs" wrap="nowrap">
                <Text size="sm" c="dimmed">
                  {card.name} {relation.mine ? RELATION_TEXT[relation.kind] : RELATION_TEXT_BACK[relation.kind]}
                </Text>
                <Text size="sm" fw={500}>
                  {relation.otherName}
                </Text>
                <Badge variant="light" color={SAME_FACE.includes(relation.kind) ? "grape" : "teal"} style={{ textTransform: "none" }}>
                  {SAME_FACE.includes(relation.kind) ? "Same face" : "Family"}
                </Badge>
              </Group>
            ))}
          </Stack>
        )}
      </CardSection>
    </Stack>
  );
}

/** A line about how the character looks, from its definition. */
function summaryOfDefinition(definition: NonNullable<NonNullable<CharacterCardData["definition"]>["definition"]>): string {
  const visual = definition.visual_identity;
  const age = visual.apparent_age !== null ? `about ${visual.apparent_age}` : null;
  return [age, visual.build, visual.hair, visual.distinctive_features]
    .filter((part): part is string => part !== null && part.trim() !== "")
    .join(" · ");
}

function DefinitionTab({ projectId, card }: { projectId: number; card: CharacterCardData }) {
  const actions = useCharacterActions(projectId);
  const definition = card.definition;
  if (!definition?.definition || !definition.version) {
    return (
      <EmptyState
        size="sm"
        title="No definition yet"
        description={definition?.blocked_reason ?? "The model writes the character's looks, default clothes, voice and behaviour."}
        action={
          definition && (
            <StartButton cost={DEFINE_COST} disabled={!definition.can_run} onClick={() => actions.define(definition)}>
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
      <CharacterDefinitionView definition={definition.definition} />
    </Stack>
  );
}

function LooksTab({ projectId, card }: { projectId: number; card: CharacterCardData }) {
  const pinned = usePinnedCharacterVersion(card.characterId, card.pinnedVersion);
  const lookActions = useLookStateActions(projectId);
  const named = pinned.version?.named_looks ?? [];

  if (named.length === 0 && card.looks.length === 0) {
    return (
      <EmptyState
        size="sm"
        title="No other looks"
        description="The character wears its default clothes in every scene. A look a scene needs is made by Draw the looks and states."
        action={
          <Button component={Link} to={stepPath(projectId, "look_state_images")} variant="default" size="xs">
            Open Draw the looks and states
          </Button>
        }
      />
    );
  }
  return (
    <Stack gap="md">
      {card.looks.map((item) => (
        <CardSection
          key={item.id}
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
            {item.description}
          </Text>
          {item.scenes.length > 0 && (
            <Text size="xs" c="dimmed">
              Used in: {item.scenes.join(", ")}
            </Text>
          )}
          {item.look && item.look.references.length > 0 && (
            <AngleStrip
              references={item.look.references}
              name={`${card.name}, ${item.name}`}
              size="compact"
              onRedo={item.look.status === "ready" ? (angle) => lookActions.redoAngle(item.look!.id, angle) : undefined}
              redoingAngle={lookActions.redoingAngle(item.look.id)}
            />
          )}
          {item.status === "failed" && item.error && (
            <Alert color="red" p="xs" title="The pictures could not be made">
              {item.error}
            </Alert>
          )}
        </CardSection>
      ))}
      {named
        .filter((look) => !card.looks.some((item) => item.slug === look.slug))
        .map((look) => (
          <CardSection key={look.slug} title={look.name} status="done">
            <AngleStrip references={look.references} name={`${card.name}, ${look.name}`} size="compact" />
          </CardSection>
        ))}
    </Stack>
  );
}

function DetailsTab({ card }: { card: CharacterCardData }) {
  const pinned = usePinnedCharacterVersion(card.characterId, card.pinnedVersion);
  const references = shownReferences(card.images?.look, pinned.version);
  const byAngle = new Map(references.map((reference) => [reference.angle, reference]));
  const definitionVersion = card.definition?.version ?? null;
  const words = LINK_WORDS.characters;

  return (
    <Stack gap="md">
      <CardSection title="Prompts" icon={Icons.story}>
        <Stack gap={4}>
          {definitionVersion && (
            <PromptDetails label="The definition" jobId={definitionVersion.job_id} manual={definitionVersion.source === "manual"} />
          )}
          {ANGLES.map((angle) => {
            const reference = byAngle.get(angle);
            return reference ? (
              <PromptDetails key={angle} label={`The ${ANGLE_LABELS[angle].toLowerCase()} picture`} imageId={reference.lab_image_id ?? null} />
            ) : null;
          })}
          {card.voice?.instruction && (
            <Stack gap={2} pt={4}>
              <Text size="xs" c="dimmed">
                The voice was designed from
              </Text>
              <Text size="sm">{card.voice.instruction}</Text>
            </Stack>
          )}
        </Stack>
      </CardSection>
      <CardSection title="Technical" icon={Icons.info}>
        <KeyValueList
          labelWidth={150}
          items={[
            { label: "Id in the story", value: card.id, mono: true },
            {
              label: "Library character",
              value:
                card.characterId === null ? null : (
                  <Anchor component={Link} to={words.libraryPath(card.characterId)} size="sm">
                    #{card.characterId} {characterName({ name: card.name, character_name: card.link?.link?.name ?? null })}
                  </Anchor>
                ),
            },
            { label: "Version used", value: card.pinnedVersion === null ? null : `v${card.pinnedVersion}` },
            { label: "Look", value: pinned.version?.look_id ? `#${pinned.version.look_id}` : null, mono: true },
            { label: "Voice", value: pinned.version?.voice ? `${pinned.version.voice.name} (#${pinned.version.voice.id})` : null },
          ]}
        />
      </CardSection>
      <Group gap={6}>
        {card.aspects.map((aspect) => (
          <Group key={aspect.label} gap={4} className={classes.aspect}>
            <StatusIcon status={aspect.status} size={ICON_SIZE.inline} />
            <Text size="xs" c="dimmed">
              {aspect.label}: {aspect.detail}
            </Text>
          </Group>
        ))}
      </Group>
    </Stack>
  );
}
