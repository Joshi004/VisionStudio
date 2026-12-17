import { createContext, useContext } from "react";

import type { StepNote } from "./StepNotes";

/**
 * What the step header lends the panel below it (§4.9). The board's open step provides it; the
 * panel's `PanelHeader` reads it and, instead of drawing a title of its own, hands its actions,
 * notes, blocking reason and "updated" time up to the header. Without it (the classic view, or a
 * section of a step made of two panels) a `PanelHeader` draws itself as a section heading.
 */
export type StepChrome = {
  /** Where the panel's actions go: line 1 of the header, on the right. */
  actionsTarget: HTMLElement | null;
  /** Where the panel's notes and warnings go: line 3 of the header. */
  notesTarget: HTMLElement | null;
  /** The time the panel's main query last loaded (ms), for "updated n s ago". */
  setUpdatedAt: (at: number | null) => void;
  /** A reason the step cannot go on, from the panel; shown as one Alert under the header. */
  setBlocked: (reason: string | null) => void;
  /** The board's notes on the step. A panel that draws notes draws these with its own, so each kind has one count. */
  boardNotes: readonly StepNote[];
  /** A panel says it draws the notes line (the header then leaves the board's notes to it). */
  setNotesClaimed: (claimed: boolean) => void;
};

export const StepChromeContext = createContext<StepChrome | null>(null);

/** The open step's header, or null where a panel draws its own heading. */
export function useStepChrome(): StepChrome | null {
  return useContext(StepChromeContext);
}
