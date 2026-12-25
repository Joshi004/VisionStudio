import type { MantineColor } from "@mantine/core";

import type { SceneEvent } from "../../api/sceneEvents";

/*
 * Events by their place and words, never by their id (`evt_3`), UX-026. The staging's moves and
 * arrivals happen "after an event": these name it ("after 3 · Narration: “The first…”") and give
 * the editor's picker its choices.
 */

/** How an event's type is shown: a kind, not a status. */
export const EVENT_TYPE: Record<SceneEvent["type"], { label: string; color: MantineColor }> = {
  narration: { label: "Narration", color: "blue" },
  dialogue: { label: "Dialogue", color: "teal" },
  action: { label: "Action", color: "grape" },
  sound_event: { label: "Sound", color: "orange" },
  pause: { label: "Pause", color: "gray" },
};

/** The first words of a text, cut at a word near `max` characters. */
export function firstWords(text: string, max = 48): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) {
    return clean;
  }
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[,.;:]$/, "")}…`;
}

/** "Narration: “The first words…”", "Mira: “Hello…”", "Action: She opens the door". */
export function eventSummary(event: SceneEvent, characterName: (id: string) => string): string {
  const body = event.text ?? event.description ?? "";
  if (event.type === "dialogue" && event.speaker_id) {
    return `${characterName(event.speaker_id)}: “${firstWords(body)}”`;
  }
  const label = EVENT_TYPE[event.type].label;
  if (body === "") {
    return label;
  }
  return event.type === "narration" ? `${label}: “${firstWords(body)}”` : `${label}: ${firstWords(body)}`;
}

/** The event's place in the scene (1, 2, …), or null when the scene has no event with that id. */
export function eventPlace(events: readonly SceneEvent[], id: string): number | null {
  const at = events.findIndex((event) => event.id === id);
  return at < 0 ? null : at + 1;
}

/** "event 3 (Narration: “The first…”)", or the id itself when the events do not have it. */
export function eventName(events: readonly SceneEvent[], id: string, characterName: (id: string) => string): string {
  const at = events.findIndex((event) => event.id === id);
  if (at < 0) {
    return id === "" ? "an event not chosen yet" : `an event that is gone (${id})`;
  }
  return `event ${at + 1} (${eventSummary(events[at], characterName)})`;
}

/** The choices of an "after event" picker: "3 · Narration: “The first…”". */
export function eventOptions(
  events: readonly SceneEvent[],
  characterName: (id: string) => string,
  keep: readonly string[] = [],
): { value: string; label: string }[] {
  const options = events.map((event, index) => ({ value: event.id, label: `${index + 1} · ${eventSummary(event, characterName)}` }));
  // A choice already made stays in the list even when the events lost it; the server then says why.
  for (const id of keep) {
    if (id !== "" && !events.some((event) => event.id === id)) {
      options.push({ value: id, label: `An event that is gone (${id})` });
    }
  }
  return options;
}

/** A zone's name ("Desk seat"), or the id when no place of the story has it. */
export function zoneName(environments: readonly { zones: readonly { id: string; name: string }[] }[], id: string): string {
  for (const environment of environments) {
    const zone = environment.zones.find((item) => item.id === id);
    if (zone) {
      return zone.name;
    }
  }
  return id;
}
