import { Button, Checkbox, Group, MultiSelect, Select, Stack, Text, TextInput, Textarea } from "@mantine/core";

import { describeError } from "../../api/errors";
import type { DiscoveryItem } from "../../api/discovery";
import type { SceneDefinition, SceneDefinitionInput } from "../../api/sceneDefinitions";
import { FormSection, FormShell, useFormDraft } from "../../ui/forms";
import { IconAction } from "../../ui/IconAction";
import { Icons } from "../../ui/icons";

type SceneDefinitionEditorProps = {
  /** The scene's newest definition; the form starts from it. */
  initial: SceneDefinition;
  /** The story's characters and environments: a scene chooses among them. */
  characters: DiscoveryItem[];
  environments: DiscoveryItem[];
  saving: boolean;
  error: unknown;
  onSave: (definition: SceneDefinitionInput) => void;
  /** Discard: closes the editor. */
  onCancel: () => void;
};

/** What the user edits. The scene's id is not here: it is the scene's own. */
type InnerPlace = { environment_id: string; relation: string };
type Draft = SceneDefinitionInput & { off_screen: string[]; inner_places: InnerPlace[] };

/** The most places inside the main place a scene may list (the server checks it as well). */
const MAX_INNER_PLACES = 3;

function toDraft(definition: SceneDefinition): Draft {
  return {
    story_context: { ...definition.story_context },
    environment_id: definition.environment_id,
    environment_state: definition.environment_state,
    inner_places: (definition.inner_places ?? []).map((place) => ({ ...place })),
    time: { ...definition.time },
    characters: [...definition.characters],
    off_screen: [...(definition.off_screen ?? [])],
    character_looks: { ...definition.character_looks },
    mood: { ...definition.mood },
    dramatic_goal: definition.dramatic_goal,
    continuity_start: { ...definition.continuity_start },
    continuity_end: { ...definition.continuity_end },
    continues_previous: definition.continues_previous ?? false,
  };
}

/** The entries of a map for the scene's characters, without the blank ones (blank means none). */
function pickFilled(map: Record<string, string>, characters: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const id of characters) {
    const text = (map[id] ?? "").trim();
    if (text !== "") {
      result[id] = text;
    }
  }
  return result;
}

/** Why Save cannot be pressed yet, one sentence each. */
function problemsOf(draft: Draft): string[] {
  const problems: string[] = [];
  if (draft.environment_id === "") {
    problems.push("Choose the place of the scene.");
  }
  draft.inner_places.forEach((place, index) => {
    if (place.environment_id === "") {
      problems.push(`Choose the place inside (${index + 1}).`);
    }
  });
  return problems;
}

/**
 * One scene's definition as a form (UX-026, §4.15): sections, the sticky save bar that says why it
 * cannot save, and the leave guard. The place and the characters are chosen from the story's lists
 * by name. A look or a continuity note is kept only for a character in the scene, and a blank one
 * means "nothing to say". The server checks the sizes and the choices, and says what is wrong.
 */
export function SceneDefinitionEditor({
  initial,
  characters,
  environments,
  saving,
  error,
  onSave,
  onCancel,
}: SceneDefinitionEditorProps) {
  const form = useFormDraft<Draft>(toDraft(initial));
  const draft = form.draft;
  const change = (part: Partial<Draft>) => form.update((current) => ({ ...current, ...part }));

  // A choice the definition already made stays in the list, even if the story's list lost it,
  // so the form does not hide it; the server then refuses the save and says why.
  const characterOptions = [
    ...characters.map((item) => ({ value: item.id, label: item.name })),
    ...draft.characters
      .filter((id) => !characters.some((item) => item.id === id))
      .map((id) => ({ value: id, label: `${id} (not in the story now)` })),
  ];
  const environmentOptions = [
    ...environments.map((item) => ({ value: item.id, label: item.name })),
    ...(draft.environment_id !== "" && !environments.some((item) => item.id === draft.environment_id)
      ? [{ value: draft.environment_id, label: `${draft.environment_id} (not in the story now)` }]
      : []),
  ];
  const innerOptions = environmentOptions.filter((option) => option.value !== draft.environment_id);
  const setInnerPlace = (index: number, part: Partial<InnerPlace>) =>
    change({ inner_places: draft.inner_places.map((place, at) => (at === index ? { ...place, ...part } : place)) });
  const nameOf = (id: string) => characters.find((item) => item.id === id)?.name ?? id;
  const setCharacterText = (field: "character_looks" | "continuity_start" | "continuity_end", id: string, text: string) =>
    change({ [field]: { ...draft[field], [id]: text } });

  const save = () =>
    onSave({
      ...draft,
      character_looks: pickFilled(draft.character_looks, draft.characters),
      continuity_start: pickFilled(draft.continuity_start, draft.characters),
      continuity_end: pickFilled(draft.continuity_end, draft.characters),
    });

  return (
    <FormShell
      dirty={form.dirty}
      onSave={save}
      onDiscard={() => {
        form.discard();
        onCancel();
      }}
      saving={saving}
      problems={problemsOf(draft)}
      error={error ? describeError(error) : null}
      onLoadNewer={form.hasNewer ? form.loadNewer : null}
    >
      <FormSection title="Story context">
        <Textarea
          label="Before"
          autosize
          minRows={2}
          value={draft.story_context.before}
          onChange={(event) => change({ story_context: { ...draft.story_context, before: event.currentTarget.value } })}
        />
        <Textarea
          label="In this scene"
          autosize
          minRows={2}
          value={draft.story_context.current}
          onChange={(event) => change({ story_context: { ...draft.story_context, current: event.currentTarget.value } })}
        />
        <Textarea
          label="After"
          autosize
          minRows={2}
          value={draft.story_context.after}
          onChange={(event) => change({ story_context: { ...draft.story_context, after: event.currentTarget.value } })}
        />
      </FormSection>

      <FormSection title="Place and time">
        <Select
          label="Place"
          data={environmentOptions}
          value={draft.environment_id === "" ? null : draft.environment_id}
          allowDeselect={false}
          searchable
          onChange={(value) => change({ environment_id: value ?? "" })}
        />
        <TextInput
          label="How the place looks"
          description="Its state in this scene, in your words."
          value={draft.environment_state}
          onChange={(event) => change({ environment_state: event.currentTarget.value })}
        />
        <Stack gap={6}>
          <Text size="sm" fw={500}>
            Places inside the place
          </Text>
          <Text size="xs" c="dimmed">
            A car, a lift or a booth some shots happen inside. Leave empty when the whole scene is in the place above.
          </Text>
          {draft.inner_places.map((place, index) => (
            <Group key={index} align="flex-end" wrap="nowrap" gap="xs">
              <Select
                aria-label={`Place inside ${index + 1}`}
                placeholder="Choose a place"
                data={innerOptions}
                value={place.environment_id === "" ? null : place.environment_id}
                allowDeselect={false}
                searchable
                style={{ flex: 1 }}
                onChange={(value) => setInnerPlace(index, { environment_id: value ?? "" })}
              />
              <TextInput
                aria-label={`How place inside ${index + 1} stands in the place`}
                placeholder="parked on level P1"
                style={{ flex: 1 }}
                value={place.relation}
                onChange={(event) => setInnerPlace(index, { relation: event.currentTarget.value })}
              />
              <IconAction
                icon={Icons.remove}
                label={`Remove place inside ${index + 1}`}
                onClick={() => change({ inner_places: draft.inner_places.filter((_, at) => at !== index) })}
              />
            </Group>
          ))}
          {draft.inner_places.length < MAX_INNER_PLACES && (
            <Group>
              <Button
                variant="default"
                size="xs"
                leftSection={<Icons.add size={14} />}
                onClick={() => change({ inner_places: [...draft.inner_places, { environment_id: "", relation: "" }] })}
              >
                Add a place inside
              </Button>
            </Group>
          )}
        </Stack>
        <Checkbox
          label="Continues straight from the previous scene"
          description="Same moment and place; its first cut is checked against the scene before."
          checked={draft.continues_previous ?? false}
          onChange={(event) => change({ continues_previous: event.currentTarget.checked })}
        />
        <Group grow gap="xs" align="flex-start">
          <TextInput
            label="Time of day"
            value={draft.time.time_of_day}
            onChange={(event) => change({ time: { ...draft.time, time_of_day: event.currentTarget.value } })}
          />
          <TextInput
            label="Lighting"
            value={draft.time.lighting_state}
            onChange={(event) => change({ time: { ...draft.time, lighting_state: event.currentTarget.value } })}
          />
        </Group>
      </FormSection>

      <FormSection title="Characters">
        <MultiSelect
          label="Who is in the scene"
          data={characterOptions}
          value={draft.characters}
          searchable
          onChange={(value) =>
            change({
              characters: value,
              // Someone who leaves the scene cannot be "only heard" in it.
              off_screen: draft.off_screen.filter((id) => value.includes(id)),
            })
          }
        />
        <MultiSelect
          label="Only heard, not seen"
          description="A voice on the phone or behind a door: no place on screen."
          data={characterOptions.filter((option) => draft.characters.includes(option.value))}
          value={draft.off_screen}
          searchable
          onChange={(value) => change({ off_screen: value })}
        />
        {draft.characters.map((id) => (
          <Stack key={id} gap={4}>
            <Text size="sm" fw={600}>
              {nameOf(id)}
            </Text>
            <TextInput
              label="Look in this scene"
              description="Blank when the character looks as usual."
              value={draft.character_looks[id] ?? ""}
              onChange={(event) => setCharacterText("character_looks", id, event.currentTarget.value)}
            />
            <Group grow gap="xs" align="flex-start">
              <TextInput
                label="At the start"
                value={draft.continuity_start[id] ?? ""}
                onChange={(event) => setCharacterText("continuity_start", id, event.currentTarget.value)}
              />
              <TextInput
                label="At the end"
                value={draft.continuity_end[id] ?? ""}
                onChange={(event) => setCharacterText("continuity_end", id, event.currentTarget.value)}
              />
            </Group>
          </Stack>
        ))}
      </FormSection>

      <FormSection title="Mood and goal" description="Saving adds a version written by you; later steps go out of date.">
        <Stack gap="xs">
          <TextInput
            label="Mood at the start"
            value={draft.mood.start}
            onChange={(event) => change({ mood: { ...draft.mood, start: event.currentTarget.value } })}
          />
          <TextInput
            label="Mood in the middle"
            value={draft.mood.middle}
            onChange={(event) => change({ mood: { ...draft.mood, middle: event.currentTarget.value } })}
          />
          <TextInput
            label="Mood at the end"
            value={draft.mood.end}
            onChange={(event) => change({ mood: { ...draft.mood, end: event.currentTarget.value } })}
          />
        </Stack>
        <Textarea
          label="Dramatic goal"
          autosize
          minRows={2}
          value={draft.dramatic_goal}
          onChange={(event) => change({ dramatic_goal: event.currentTarget.value })}
        />
      </FormSection>
    </FormShell>
  );
}
