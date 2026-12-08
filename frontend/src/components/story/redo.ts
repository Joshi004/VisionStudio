import type { ShotGraphic, ShotGraphicEngineKey } from "../../api/shotGraphics";

/** The hover text of **Redo…** on the Graphics card (§4.4). */
export const REDO_HOVER =
  "Choose what to make again: a new brief and new graphics, or new graphics from this brief. You can add a note. The earlier graphics stay and can still be used.";

/** What the owner asked **Redo…** to make again (REV-008). */
export type RedoRequest = {
  /** A new brief, then new graphics from it; else new graphics from the newest brief. */
  newBrief: boolean;
  engines: ShotGraphicEngineKey[];
  /** The owner's note, trimmed; undefined when there is none. */
  note: string | undefined;
};

/** The newest note the owner wrote for this graphic: on a brief, or on a try of a version. */
export function lastNote(shot: ShotGraphic): string {
  const notes = [
    ...shot.briefs.map((brief) => ({
      at: brief.created_at,
      text: brief.feedback,
    })),
    ...shot.engines.flatMap((engine) =>
      engine.attempts.map((attempt) => ({
        at: attempt.created_at,
        text: attempt.note,
      })),
    ),
  ].filter((entry): entry is { at: string; text: string } => !!entry.text);
  notes.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return notes[0]?.text ?? "";
}

/** Why the newest brief cannot be drawn from again now, or null when it can. */
export function graphicsRefusal(shot: ShotGraphic): string | null {
  if (shot.brief_id === null) return "There is no brief yet.";
  if (shot.brief_status === "out_of_date") return "The brief is out of date.";
  if (shot.brief_status !== "ready") return "The brief is not ready.";
  return null;
}

/** The cost line, from what is chosen. */
export function redoCost(newBrief: boolean, versions: number): string {
  const calls = (newBrief ? 1 : 0) + versions;
  const what = newBrief ? "the brief, then 1 per version" : "1 per version";
  return `${calls} paid model call${calls === 1 ? "" : "s"}: ${what}`;
}
