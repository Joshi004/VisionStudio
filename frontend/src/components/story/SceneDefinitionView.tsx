import { Stack, Text } from "@mantine/core";

import type { SceneDefinition } from "../../api/sceneDefinitions";
import { EntityChips } from "../../ui/EntityChip";
import { KeyValueList, type KeyValueItem } from "../../ui/KeyValueList";
import { CharacterChip, CharacterChips, EnvironmentChip } from "../scenes/storyNames";
import { type StoryNames } from "../scenes/storyNamesData";

function Section({ title, items }: { title: string; items: KeyValueItem[] }) {
  return (
    <Stack gap={4}>
      <Text size="sm" fw={600}>
        {title}
      </Text>
      <KeyValueList items={items} labelWidth={120} />
    </Stack>
  );
}

/** The scene's characters, each with what it is asked to look like and how it is at the start and end. */
function Characters({ definition, names }: { definition: SceneDefinition; names?: StoryNames }) {
  const offScreen = definition.off_screen ?? [];
  return (
    <Stack gap={6}>
      <Text size="sm" fw={600}>
        Characters
      </Text>
      {definition.characters.length === 0 && (
        <Text size="sm" c="dimmed">
          Nobody appears in this scene.
        </Text>
      )}
      {definition.characters.map((id) => (
        <Stack key={id} gap={2}>
          <div>
            <CharacterChip id={id} names={names} />
            {offScreen.includes(id) && (
              <Text component="span" size="xs" c="dimmed" ml="xs">
                only heard
              </Text>
            )}
          </div>
          <KeyValueList
            labelWidth={120}
            items={[
              { label: "Look requested", value: definition.character_looks[id] ?? "As defined" },
              ...(definition.continuity_start[id] !== undefined ? [{ label: "At the start", value: definition.continuity_start[id] }] : []),
              ...(definition.continuity_end[id] !== undefined ? [{ label: "At the end", value: definition.continuity_end[id] }] : []),
            ]}
          />
        </Stack>
      ))}
      {offScreen.some((id) => !definition.characters.includes(id)) && (
        <Text size="sm" c="dimmed" component="div">
          Only heard: <CharacterChips ids={offScreen.filter((id) => !definition.characters.includes(id))} names={names} />
        </Text>
      )}
    </Stack>
  );
}

/**
 * One structured scene definition (`Path_ahead.md` Section 16), read only, with the characters and
 * places by name and picture (UX-026). The environment state and the looks are requests in the
 * model's own words: they are settled later, when the looks and states are resolved.
 */
export function SceneDefinitionView({ definition, names }: { definition: SceneDefinition; names?: StoryNames }) {
  const innerPlaces = definition.inner_places ?? [];
  const place: KeyValueItem[] = [
    { label: "Place", value: <EnvironmentChip id={definition.environment_id} names={names} /> },
    { label: "State requested", value: definition.environment_state },
  ];
  // Places inside the main place (a car in a garage), only when the scene has any.
  if (innerPlaces.length > 0) {
    place.push({
      label: "Inside it",
      value: (
        <Stack gap={4}>
          {innerPlaces.map((inner) => (
            <EntityChips key={`${inner.environment_id}:${inner.relation}`}>
              <EnvironmentChip id={inner.environment_id} names={names} />
              <Text component="span" size="sm" c="dimmed">
                {inner.relation}
              </Text>
            </EntityChips>
          ))}
        </Stack>
      ),
    });
  }
  if (definition.continues_previous === true) {
    place.push({ label: "Follows", value: "Continues straight from the previous scene" });
  }
  place.push(
    { label: "Time of day", value: definition.time.time_of_day },
    { label: "Lighting", value: definition.time.lighting_state },
  );
  return (
    <Stack gap="md">
      <Section
        title="Story context"
        items={[
          { label: "Before", value: definition.story_context.before },
          { label: "This scene", value: definition.story_context.current },
          { label: "After", value: definition.story_context.after },
        ]}
      />
      <Section title="Place and time" items={place} />
      <Characters definition={definition} names={names} />
      <Section
        title="Mood and goal"
        items={[
          { label: "Start", value: definition.mood.start },
          { label: "Middle", value: definition.mood.middle },
          { label: "End", value: definition.mood.end },
          { label: "Dramatic goal", value: definition.dramatic_goal },
        ]}
      />
    </Stack>
  );
}
