import type { ReactNode } from "react";
import { Stack, Text } from "@mantine/core";

import type { SceneEvent } from "../../api/sceneEvents";
import type { SceneStagingContent, StagingEnvironment } from "../../api/sceneStaging";
import { EntityChips } from "../../ui/EntityChip";
import { KeyValueList } from "../../ui/KeyValueList";
import { eventName, zoneName } from "../scenes/sceneWords";
import { CharacterChip } from "../scenes/storyNames";
import { type StoryNames } from "../scenes/storyNamesData";

type SceneStagingViewProps = {
  staging: SceneStagingContent;
  /** The story's names (characters by id). */
  names: StoryNames;
  /** The places of the story with their zones, so a zone is shown by its name. */
  environments: readonly StagingEnvironment[];
  /** The scene's events, so "after evt_3" reads "after event 3 (…)". */
  events: readonly SceneEvent[];
};

/**
 * One scene's staging, read only (UX-026): who stands where, which way they face and what is
 * behind them, with characters, zones and events by name, never by id.
 */
export function SceneStagingView({ staging, names, environments, events }: SceneStagingViewProps) {
  const isCharacter = (id: string) => names.character(id) !== null || staging.placements.some((item) => item.character_id === id);
  // What a character faces: another character (a chip), a zone (its name) or a side.
  const faces = (value: string): ReactNode =>
    isCharacter(value) ? <CharacterChip id={value} names={names} /> : zoneName(environments, value);
  const after = (id: string) => eventName(events, id, names.characterName);
  const axis = staging.axis;
  const offScreen = staging.off_screen ?? [];
  const presence = staging.presence ?? [];

  return (
    <Stack gap="md">
      {staging.placements.map((placement) => (
        <Stack key={placement.character_id} gap={4}>
          <div>
            <CharacterChip id={placement.character_id} names={names} />
          </div>
          <KeyValueList
            labelWidth={120}
            items={[
              { label: "Stands at", value: zoneName(environments, placement.zone) },
              { label: "Posture", value: placement.posture },
              { label: "Faces", value: faces(placement.faces) },
              { label: "Screen side", value: placement.screen_side },
              { label: "Behind them", value: placement.background_side },
            ]}
          />
        </Stack>
      ))}
      {offScreen.length > 0 && (
        <Text size="sm" c="dimmed" component="div">
          Only heard, not placed:{" "}
          <EntityChips>
            {offScreen.map((id) => (
              <CharacterChip key={id} id={id} names={names} />
            ))}
          </EntityChips>
        </Text>
      )}
      <KeyValueList
        labelWidth={120}
        items={[
          { label: "Group background", value: staging.group_side },
          ...(axis.between.length === 2
            ? [
                {
                  label: "Axis",
                  value: (
                    <EntityChips>
                      <CharacterChip id={axis.between[0]} names={names} />
                      <Text component="span" size="sm">
                        and
                      </Text>
                      <CharacterChip id={axis.between[1]} names={names} />
                      {axis.camera_half !== null && (
                        <Text component="span" size="sm" c="dimmed">
                          camera on the {axis.camera_half} side
                        </Text>
                      )}
                    </EntityChips>
                  ),
                },
              ]
            : []),
          ...(axis.note !== "" ? [{ label: "Axis note", value: axis.note }] : []),
        ]}
      />
      {presence.length > 0 && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            Comes and goes
          </Text>
          {presence.map((item) => (
            <Text key={item.character_id} size="sm" component="div">
              <CharacterChip id={item.character_id} names={names} />{" "}
              {[
                item.arrives_after_event_id !== null && `arrives after ${after(item.arrives_after_event_id)}`,
                item.leaves_after_event_id !== null && `leaves after ${after(item.leaves_after_event_id)}`,
              ]
                .filter(Boolean)
                .join(", ")}
              .
            </Text>
          ))}
        </Stack>
      )}
      {staging.moves.length > 0 && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            Moves
          </Text>
          {staging.moves.map((move, index) => (
            <Text key={index} size="sm" component="div">
              After {after(move.after_event_id)}: <CharacterChip id={move.character_id} names={names} /> goes to{" "}
              {zoneName(environments, move.zone)}, faces {faces(move.faces)}, {move.screen_side} of the screen,{" "}
              {move.background_side} behind them.
            </Text>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
