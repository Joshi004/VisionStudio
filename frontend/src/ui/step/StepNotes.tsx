import { useId, useState } from "react";
import type { ReactNode } from "react";
import { Anchor, UnstyledButton } from "@mantine/core";
import { Link } from "react-router";

import { Icons } from "../icons";
import classes from "./step.module.css";

/** One line of a step's notes or warnings (§4.9, line 3). */
export type StepNote = {
  /** A note says how something was done; a warning says what may be wrong. Note by default. */
  tone?: "note" | "warning";
  text: ReactNode;
  /** A link to the item the line is about, where it fits. */
  action?: { label: string; to?: string; onClick?: () => void };
  /** A stable key; the text is used when it is a string. */
  key?: string;
};

export type StepNotesProps = {
  notes: readonly StepNote[];
  /**
   * `row` (default) draws its own line; `bare` draws only the toggles and the opened list, for a
   * line that already holds other notes (the step header's line 3).
   */
  layout?: "row" | "bare";
};

const TONES = [
  { tone: "note", one: "note", many: "notes", icon: Icons.info },
  { tone: "warning", one: "warning", many: "warnings", icon: Icons.warning },
] as const;

/**
 * A step's notes and warnings, folded into one toggle per kind with its count ("▸ 12 notes
 * ▸ 4 warnings"). Opening one shows a short list, each line with its icon and, where it fits, a
 * link to the item. A reason that blocks the step is never folded: it is an Alert of its own.
 */
export function StepNotes({ notes, layout = "row" }: StepNotesProps) {
  const groups = TONES.map((spec) => ({
    ...spec,
    lines: notes.filter((note) => (note.tone ?? "note") === spec.tone),
  })).filter((group) => group.lines.length > 0);

  if (groups.length === 0) {
    return null;
  }
  const content = groups.map((group) => <NoteGroup key={group.tone} {...group} />);
  return layout === "row" ? <div className={classes.notesRow}>{content}</div> : <>{content}</>;
}

function NoteGroup({
  tone,
  one,
  many,
  icon: Icon,
  lines,
}: {
  tone: "note" | "warning";
  one: string;
  many: string;
  icon: (typeof TONES)[number]["icon"];
  lines: StepNote[];
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  return (
    <>
      <UnstyledButton
        className={classes.noteToggle}
        data-tone={tone}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((now) => !now)}
      >
        <Icons.collapsed size={14} className={classes.noteChevron} aria-hidden />
        <Icon size={14} className={classes.noteIcon} aria-hidden />
        <span>
          {lines.length} {lines.length === 1 ? one : many}
        </span>
      </UnstyledButton>
      {open && (
        <ul id={listId} className={classes.noteList} aria-label={many}>
          {lines.map((line, index) => (
            <li
              key={line.key ?? (typeof line.text === "string" ? `${index}:${line.text}` : index)}
              className={classes.noteLine}
              data-tone={tone}
            >
              <Icon size={14} aria-hidden />
              <span className={classes.noteText}>{line.text}</span>
              {line.action && <NoteAction action={line.action} />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function NoteAction({ action }: { action: NonNullable<StepNote["action"]> }) {
  if (action.to !== undefined) {
    return (
      <Anchor component={Link} to={action.to} size="sm" style={{ whiteSpace: "nowrap" }}>
        {action.label}
      </Anchor>
    );
  }
  return (
    <Anchor component="button" type="button" size="sm" onClick={action.onClick} style={{ whiteSpace: "nowrap" }}>
      {action.label}
    </Anchor>
  );
}
