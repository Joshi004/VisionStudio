import { useState } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";

import { describeError } from "../../api/errors";
import type {
  ThumbnailCastOption,
  ThumbnailConcept,
  ThumbnailConceptInput,
  ThumbnailPlaceOption,
  ThumbnailTextArea,
} from "../../api/thumbnails";

/** The most people the model may put on one thumbnail. */
const MAX_PEOPLE = 1;
/** The longest headline the backend accepts. */
const MAX_HEADLINE_CHARS = 40;

/** The longest image prompt the backend accepts. */
const MAX_IMAGE_PROMPT_CHARS = 1200;

/** A strategy id such as "curiosity_gap" as words. */
function strategyLabel(strategy: string): string {
  return strategy.replace(/_/g, " ");
}

/**
 * A stored idea as the owner edits it. Only an idea made with the click hooks can be edited:
 * one made before them has no image prompt and is shown as it is.
 */
function toInput(concept: ThumbnailConcept): ThumbnailConceptInput {
  return {
    label: concept.label,
    strategy: concept.strategy ?? "",
    hook_id: concept.hook_id ?? "",
    click_reason: concept.click_reason ?? "",
    headline: concept.headline,
    text_area: concept.text_area,
    people: concept.people.map((person) => ({
      id: person.id,
      look: person.look,
    })),
    environment: concept.environment ?? null,
    people_reason: concept.people_reason,
    image_prompt: concept.image_prompt ?? "",
  };
}

const TEXT_AREA_LABELS: Record<ThumbnailTextArea, string> = {
  left: "Left",
  right: "Right",
  top: "Top",
  bottom: "Bottom",
  top_left: "Top left",
  top_right: "Top right",
  bottom_left: "Bottom left",
  bottom_right: "Bottom right",
};

const TEXT_AREA_OPTIONS = (
  Object.keys(TEXT_AREA_LABELS) as ThumbnailTextArea[]
).map((value) => ({
  value,
  label: TEXT_AREA_LABELS[value],
}));

type ThumbnailIdeasEditorProps = {
  concepts: ThumbnailConcept[];
  cast: ThumbnailCastOption[];
  /** The places that may be the setting; empty for an explainer. */
  places: ThumbnailPlaceOption[];
  /** True while the ideas or a picture are being made: nothing can be changed or started. */
  busy: boolean;
  saving: boolean;
  saveError: unknown;
  making: boolean;
  makeError: unknown;
  onSave: (concepts: ThumbnailConceptInput[]) => void;
  onMake: (indexes: number[]) => void;
};

/**
 * The four ideas, one card each. The owner can change the headline, where it goes, who is on
 * the picture and the prompt the image model draws from. Saving adds a version written by the
 * owner. Ticked ideas are the ones that "Make pictures" turns into pictures; it only works on
 * saved ideas. Ideas made before the click hooks cannot be edited: they are shown as they are,
 * and can still be made into pictures.
 */
export function ThumbnailIdeasEditor({
  concepts,
  cast,
  places,
  busy,
  saving,
  saveError,
  making,
  makeError,
  onSave,
  onMake,
}: ThumbnailIdeasEditorProps) {
  const saved = concepts.map(toInput);
  const editable = concepts.every((concept) => concept.image_prompt != null);
  const [draft, setDraft] = useState<ThumbnailConceptInput[]>(saved);
  const [ticked, setTicked] = useState<number[]>(() =>
    concepts.map((_, index) => index),
  );
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);

  const change = (index: number, patch: Partial<ThumbnailConceptInput>) =>
    setDraft((current) =>
      current.map((concept, at) =>
        at === index ? { ...concept, ...patch } : concept,
      ),
    );

  const toggle = (index: number, on: boolean) =>
    setTicked((current) =>
      on
        ? [...current, index].sort((a, b) => a - b)
        : current.filter((at) => at !== index),
    );

  return (
    <Stack gap="sm">
      {!editable && (
        <Alert color="gray" title="These ideas cannot be edited">
          They were made before the model looked for what makes people click.
          You can still make pictures from them, or write the ideas again to get
          ideas you can edit.
        </Alert>
      )}
      {draft.map((concept, index) => (
        <Paper key={index} withBorder p="md" radius="md">
          <Stack gap="xs">
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              <Checkbox
                label={`${index + 1}. ${concept.label}`}
                fw={600}
                checked={ticked.includes(index)}
                onChange={(event) => toggle(index, event.currentTarget.checked)}
              />
              {concept.strategy !== "" && (
                <Badge variant="light" color="grape">
                  {strategyLabel(concept.strategy)}
                </Badge>
              )}
            </Group>
            {editable ? (
              <Text size="sm">{concept.click_reason}</Text>
            ) : (
              <>
                <Text size="sm">{concepts[index].idea}</Text>
                <Text size="xs" c="dimmed">
                  Picture: {concepts[index].composition} Background:{" "}
                  {concepts[index].background} Mood: {concepts[index].mood}
                </Text>
              </>
            )}
            {editable && (
              <Textarea
                label="Image prompt"
                description={`What the image model draws, up to ${MAX_IMAGE_PROMPT_CHARS} characters. When you change the person, change their name here too. Do not describe their face or clothes: their photo gives that.`}
                autosize
                minRows={3}
                maxRows={10}
                maxLength={MAX_IMAGE_PROMPT_CHARS}
                value={concept.image_prompt}
                onChange={(event) =>
                  change(index, { image_prompt: event.currentTarget.value })
                }
              />
            )}
            <Group align="flex-end" grow>
              <TextInput
                label="Headline"
                description="Up to 6 words, or empty for no text. Drawn on the picture by the app, not by the image model."
                maxLength={MAX_HEADLINE_CHARS}
                disabled={!editable}
                value={concept.headline}
                onChange={(event) =>
                  change(index, { headline: event.currentTarget.value })
                }
              />
              <Select
                label="Where the headline goes"
                allowDeselect={false}
                disabled={!editable}
                data={TEXT_AREA_OPTIONS}
                value={concept.text_area}
                onChange={(value) =>
                  value &&
                  change(index, { text_area: value as ThumbnailTextArea })
                }
              />
            </Group>
            {places.length > 0 && (
              <Select
                label="Place"
                description="The setting of the picture. Its picture is shown to the image model."
                placeholder="No place"
                clearable
                disabled={!editable}
                data={places.map((place) => ({
                  value: place.id,
                  label: place.name,
                }))}
                value={concept.environment ?? null}
                onChange={(value) => change(index, { environment: value })}
              />
            )}
            <PeopleEditor
              people={concept.people}
              cast={cast}
              disabled={!editable}
              reason={concept.people_reason}
              onChange={(people) => change(index, { people })}
            />
          </Stack>
        </Paper>
      ))}

      {saveError != null && (
        <Alert color="red" title="Could not save the ideas">
          {describeError(saveError)}
        </Alert>
      )}
      {makeError != null && (
        <Alert color="red" title="Could not start the pictures">
          {describeError(makeError)}
        </Alert>
      )}
      <Group justify="space-between">
        <Group gap="xs">
          <Button
            variant="default"
            onClick={() => onSave(draft)}
            loading={saving}
            disabled={!changed || busy || !editable}
          >
            Save as my version
          </Button>
          {changed && (
            <Button
              variant="subtle"
              color="gray"
              onClick={() => setDraft(saved)}
            >
              Undo changes
            </Button>
          )}
        </Group>
        <Group gap="xs">
          {changed && (
            <Text size="sm" c="dimmed">
              Save your changes first.
            </Text>
          )}
          <Button
            onClick={() => onMake(ticked)}
            loading={making}
            disabled={changed || busy || ticked.length === 0}
          >
            Make pictures ({ticked.length})
          </Button>
        </Group>
      </Group>
    </Stack>
  );
}

type PeopleEditorProps = {
  people: ThumbnailConceptInput["people"];
  cast: ThumbnailCastOption[];
  reason: string;
  disabled: boolean;
  onChange: (people: ThumbnailConceptInput["people"]) => void;
};

/**
 * Who is on the picture: nobody, or one person from the cast with a look. How they look in the
 * picture (expression, pose) is in the idea's image prompt.
 */
function PeopleEditor({
  people,
  cast,
  reason,
  disabled,
  onChange,
}: PeopleEditorProps) {
  const looksOf = (id: string) =>
    cast.find((option) => option.id === id)?.looks ?? [];

  const update = (
    at: number,
    patch: Partial<ThumbnailConceptInput["people"][number]>,
  ) =>
    onChange(
      people.map((person, index) =>
        index === at ? { ...person, ...patch } : person,
      ),
    );

  const add = () => {
    const first = cast[0];
    if (!first || !first.looks[0]) return;
    onChange([...people, { id: first.id, look: first.looks[0].slug }]);
  };

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text size="sm" fw={500}>
          {people.length === 0
            ? "No people on this picture"
            : "People on this picture"}
        </Text>
        <Button
          variant="subtle"
          size="compact-sm"
          onClick={add}
          disabled={
            disabled || people.length >= MAX_PEOPLE || cast.length === 0
          }
        >
          Add a person
        </Button>
      </Group>
      {reason && (
        <Text size="xs" c="dimmed">
          {reason}
        </Text>
      )}
      {people.map((person, at) => (
        <Group key={at} align="flex-end" wrap="nowrap">
          <Select
            label="Person"
            allowDeselect={false}
            disabled={disabled}
            data={cast.map((option) => ({
              value: option.id,
              label: option.name,
            }))}
            value={person.id}
            onChange={(value) => {
              const first = value ? looksOf(value)[0] : undefined;
              if (value && first) update(at, { id: value, look: first.slug });
            }}
          />
          <Select
            label="Look"
            allowDeselect={false}
            disabled={disabled}
            data={looksOf(person.id).map((look) => ({
              value: look.slug,
              label: look.slug,
            }))}
            value={person.look}
            onChange={(value) => value && update(at, { look: value })}
          />
          <ActionIcon
            variant="subtle"
            color="red"
            aria-label="Remove this person"
            disabled={disabled}
            onClick={() => onChange(people.filter((_, index) => index !== at))}
          >
            ×
          </ActionIcon>
        </Group>
      ))}
    </Stack>
  );
}
