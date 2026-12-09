import type { ShotGraphic } from "../../api/shotGraphics";

/** The hover text of **Redo…** on the Graphics card (§4.4). */
export const REDO_HOVER =
  "Choose what to make again: a new brief and new graphics, or new graphics from this brief. You can add a note. The earlier graphics stay and can still be used.";

/** What the owner asked **Redo…** to make again (REV-008). */
export type RedoRequest = {
  /** A new brief, then a new graphic from it; else a new graphic from the newest brief. */
  newBrief: boolean;
  /** The owner's note, trimmed; undefined when there is none. */
  note: string | undefined;
};

/** The newest note the owner wrote for this graphic: on a brief, or on a try. */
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
export function redoCost(newBrief: boolean): string {
  return newBrief
    ? "2 paid model calls: the brief, then the graphic"
    : "1 paid model call: the graphic";
}

/** Whether the graphic is being written or drawn now, so a new one cannot be started. */
export function isGraphicBusy(shot: ShotGraphic): boolean {
  return shot.engines.some((engine) => engine.status === "writing" || engine.status === "rendering");
}
