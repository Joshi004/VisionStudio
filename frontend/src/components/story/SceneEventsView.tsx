import { Alert, Badge, Stack, Text } from "@mantine/core";

import type { SceneEvent, SceneEventsContent } from "../../api/sceneEvents";
import { EVENT_TYPE } from "../scenes/sceneWords";
import { CharacterChip } from "../scenes/storyNames";
import { type StoryNames } from "../scenes/storyNamesData";
import classes from "../scenes/scenes.module.css";

type SceneEventsViewProps = {
  events: SceneEventsContent;
  /** The story's names, when the caller has them already. */
  names?: StoryNames;
};

function EventRow({ event, place, names }: { event: SceneEvent; place: number; names?: StoryNames }) {
  const type = EVENT_TYPE[event.type];
  const body = event.text ?? event.description ?? null;
  return (
    <div className={classes.eventRow}>
      <span className={classes.eventPlace}>{place}</span>
      <Badge variant="light" color={type.color} className={classes.eventType}>
        {type.label}
      </Badge>
      <Stack gap={2} className={classes.eventBody}>
        {event.speaker_id != null && (
          <div>
            <CharacterChip id={event.speaker_id} names={names} />
            {event.delivery && (
              <Text component="span" size="xs" c="dimmed" ml="xs">
                {event.delivery.emotion}
              </Text>
            )}
          </div>
        )}
        {body !== null && (
          <Text size="sm" style={{ wordBreak: "break-word" }}>
            {event.type === "dialogue" ? `“${body}”` : body}
          </Text>
        )}
      </Stack>
    </div>
  );
}

/**
 * One scene's events in story order (`Path_ahead.md` Section 17), read only: each by its place in
 * the scene, with the speaker by name and picture (UX-026). Text of the scene that no narration or
 * dialogue event covers is shown after the event it follows: it is a warning, not an error,
 * because a sentence such as "Thump." legitimately becomes a sound.
 */
export function SceneEventsView({ events, names }: SceneEventsViewProps) {
  const uncoveredAfter = (eventId: string | null) => events.uncovered.filter((piece) => piece.after_event_id === eventId);

  return (
    <Stack gap={6}>
      {events.uncovered.length > 0 && (
        <Alert color="yellow" p="xs" title="Text not covered by speech">
          {events.uncovered.length} piece{events.uncovered.length === 1 ? "" : "s"} of the scene&apos;s text
          {events.uncovered.length === 1 ? " is" : " are"} not spoken by any narration or dialogue event. This is
          expected when the text became an action or a sound.
        </Alert>
      )}
      {uncoveredAfter(null).map((piece) => (
        <Text key={`start-${piece.text}`} size="xs" c="yellow" className={classes.uncovered}>
          Not covered: {piece.text}
        </Text>
      ))}
      {events.events.map((event, index) => (
        <Stack key={event.id} gap={2}>
          <EventRow event={event} place={index + 1} names={names} />
          {uncoveredAfter(event.id).map((piece) => (
            <Text key={`${event.id}-${piece.text}`} size="xs" c="yellow" className={classes.uncovered}>
              Not covered: {piece.text}
            </Text>
          ))}
        </Stack>
      ))}
      {events.events.length === 0 && (
        <Text size="sm" c="dimmed">
          This scene has no events.
        </Text>
      )}
    </Stack>
  );
}
