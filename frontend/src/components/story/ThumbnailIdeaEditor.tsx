import { useState } from "react";
import {
  Alert,
  Button,
  Group,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";

import { describeError } from "../../api/errors";
import type {
  ThumbnailCastOption,
  ThumbnailIdeaContent,
  ThumbnailIdeaInput,
  ThumbnailPlaceOption,
  ThumbnailTextArea,
} from "../../api/thumbnails";
import { TEXT_AREA_LABELS } from "./thumbnailLabels";
import { IconAction } from "../../ui/IconAction";
import { Icons } from "../../ui/icons";

/** The most people the model may put on one thumbnail. */
const MAX_PEOPLE = 1;
/** The longest headline the backend accepts. */
const MAX_HEADLINE_CHARS = 40;
/** The longest scene the backend accepts. */
const MAX_SCENE_CHARS = 400;

const TEXT_AREA_OPTIONS = (
  Object.keys(TEXT_AREA_LABELS) as ThumbnailTextArea[]
).map((value) => ({
  value,
  label: TEXT_AREA_LABELS[value],
}));

/** A stored idea as the owner edits it. */
function toInput(content: ThumbnailIdeaContent): ThumbnailIdeaInput {
  return {
    label: content.label,
    strategy: content.strategy ?? null,
    hook_id: content.hook_id ?? null,
    click_reason: content.click_reason ?? null,
    scene: content.scene,
    headline: content.headline,
    text_area: content.text_area,
    people: content.people.map((person) => ({
      id: person.id,
      look: person.look,
    })),
    environment: content.environment ?? null,
    people_reason: content.people_reason ?? "",
  };
}

type ThumbnailIdeaEditorProps = {
  content: ThumbnailIdeaContent;
  cast: ThumbnailCastOption[];
  /** The places that may be the setting; empty for an explainer. */
  places: ThumbnailPlaceOption[];
  saving: boolean;
  saveError: unknown;
  onSave: (content: ThumbnailIdeaInput) => void;
  onCancel: () => void;
};

/**
 * One idea as the owner edits it: the name, what the picture shows, the headline and where it
 * goes, who is on the picture and the place. Saving makes a new idea and hides this one. When
 * only the name or the headline changed, the new idea keeps this idea's prompt; otherwise its
 * prompt is written again.
 */
export function ThumbnailIdeaEditor({
  content,
  cast,
  places,
  saving,
  saveError,
  onSave,
  onCancel,
}: ThumbnailIdeaEditorProps) {
  const saved = toInput(content);
  const [draft, setDraft] = useState<ThumbnailIdeaInput>(saved);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const change = (patch: Partial<ThumbnailIdeaInput>) =>
    setDraft((current) => ({ ...current, ...patch }));

  return (
    <Stack gap="xs">
      <TextInput
        label="Name"
        maxLength={40}
        value={draft.label}
        onChange={(event) => change({ label: event.currentTarget.value })}
      />
      <Textarea
        label="What the picture shows"
        description="The prompt is written from this. Do not describe the person's face or clothes: their photo gives that."
        autosize
        minRows={2}
        maxRows={6}
        maxLength={MAX_SCENE_CHARS}
        value={draft.scene}
        onChange={(event) => change({ scene: event.currentTarget.value })}
      />
      <Group align="flex-end" grow>
        <TextInput
          label="Headline"
          description="Up to 6 words, or empty for no text. Drawn by the app."
          maxLength={MAX_HEADLINE_CHARS}
          value={draft.headline}
          onChange={(event) => change({ headline: event.currentTarget.value })}
        />
        <Select
          label="Where the headline goes"
          allowDeselect={false}
          data={TEXT_AREA_OPTIONS}
          value={draft.text_area}
          onChange={(value) =>
            value && change({ text_area: value as ThumbnailTextArea })
          }
        />
      </Group>
      {places.length > 0 && (
        <Select
          label="Place"
          description="The setting of the picture. Its picture is shown to the image model."
          placeholder="No place"
          clearable
          data={places.map((place) => ({ value: place.id, label: place.name }))}
          value={draft.environment ?? null}
          onChange={(value) => change({ environment: value })}
        />
      )}
      <PeopleEditor
        people={draft.people}
        cast={cast}
        onChange={(people) => change({ people })}
      />
      {saveError != null && (
        <Alert color="red" title="Could not save the idea">
          {describeError(saveError)}
        </Alert>
      )}
      <Group gap="xs">
        <Button
          size="compact-sm"
          onClick={() => onSave(draft)}
          loading={saving}
          disabled={!changed}
        >
          Save as new
        </Button>
        <Button
          size="compact-sm"
          variant="subtle"
          color="gray"
          onClick={onCancel}
        >
          {changed ? "Discard changes" : "Cancel"}
        </Button>
      </Group>
    </Stack>
  );
}

type PeopleEditorProps = {
  people: ThumbnailIdeaInput["people"];
  cast: ThumbnailCastOption[];
  onChange: (people: ThumbnailIdeaInput["people"]) => void;
};

/**
 * Who is on the picture: nobody, or one person from the cast with a look. How they look in the
 * picture (expression, pose) is in what the picture shows.
 */
function PeopleEditor({ people, cast, onChange }: PeopleEditorProps) {
  const looksOf = (id: string) =>
    cast.find((option) => option.id === id)?.looks ?? [];

  const update = (
    at: number,
    patch: Partial<ThumbnailIdeaInput["people"][number]>,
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
          disabled={people.length >= MAX_PEOPLE || cast.length === 0}
        >
          Add a person
        </Button>
      </Group>
      {people.map((person, at) => (
        <Group key={at} align="flex-end" wrap="nowrap">
          <Select
            label="Person"
            allowDeselect={false}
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
            data={looksOf(person.id).map((look) => ({
              value: look.slug,
              label: look.slug,
            }))}
            value={person.look}
            onChange={(value) => value && update(at, { look: value })}
          />
          <IconAction
            icon={Icons.remove}
            label="Remove this person"
            color="gray"
            onClick={() => onChange(people.filter((_, index) => index !== at))}
          />
        </Group>
      ))}
    </Stack>
  );
}
