import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Alert, Menu, Text } from "@mantine/core";

import { IconAction } from "../IconAction";
import { Icons } from "../icons";
import { SectionHeader } from "../PageHeader";
import { useStepChrome, StepChromeContext } from "./stepChrome";
import { AboutThisStep } from "./StepHeader";
import { StepNotes, type StepNote } from "./StepNotes";
import classes from "./step.module.css";

/** A help entry: one line of summary and the long text behind ⓘ (`frontend/src/help/`). */
export type PanelHelp = { summary: string; about?: string };

export type PanelHeaderProps = {
  /**
   * The panel's name. In the board the step header already shows the step's name, so this is
   * drawn only where the panel stands alone: the classic view, or one section of a step made of
   * two panels.
   */
  title: string;
  /** The panel's help from the registry; drawn only where the title is. */
  help?: PanelHelp;
  /** The one primary action (a filled button). */
  primary?: ReactNode;
  /** Up to two secondary actions (default or subtle buttons). */
  secondary?: ReactNode;
  /** The rest, as `Menu.Item`s, behind ⋯. */
  more?: ReactNode;
  /** The panel's notes and warnings, folded on the header's third line. */
  notes?: readonly StepNote[];
  /** Why the step cannot go on now; one Alert, never folded. */
  blocked?: string | null;
  /** When the panel's main query last loaded (`dataUpdatedAt`), for "updated n s ago". */
  updatedAt?: number;
};

/**
 * The panel's half of the step anatomy (§4.9, UX-015). Every step panel renders one, at its top,
 * instead of its own title and paragraph. Inside the board's open step it draws nothing in place:
 * its actions, notes, blocking reason and "updated" time go up into the `StepHeader`. Elsewhere it
 * is a section heading with the title, the summary, ⓘ and the actions on the right.
 */
export function PanelHeader(props: PanelHeaderProps) {
  const chrome = useStepChrome();
  return chrome ? <InStepHeader {...props} /> : <AsSection {...props} />;
}

function Actions({ primary, secondary, more }: Pick<PanelHeaderProps, "primary" | "secondary" | "more">) {
  return (
    <>
      {primary}
      {secondary}
      {more && (
        <Menu position="bottom-end" shadow="md" withinPortal>
          <Menu.Target>
            <IconAction icon={Icons.moreActions} label="More actions" variant="default" size="lg" />
          </Menu.Target>
          <Menu.Dropdown>{more}</Menu.Dropdown>
        </Menu>
      )}
    </>
  );
}

function InStepHeader({ primary, secondary, more, notes = [], blocked = null, updatedAt }: PanelHeaderProps) {
  const chrome = useStepChrome();
  const setUpdatedAt = chrome?.setUpdatedAt;
  const setBlocked = chrome?.setBlocked;
  const setNotesClaimed = chrome?.setNotesClaimed;

  useEffect(() => {
    setUpdatedAt?.(updatedAt ? updatedAt : null);
  }, [setUpdatedAt, updatedAt]);
  useEffect(() => () => setUpdatedAt?.(null), [setUpdatedAt]);

  useEffect(() => {
    setBlocked?.(blocked);
  }, [setBlocked, blocked]);
  useEffect(() => () => setBlocked?.(null), [setBlocked]);

  // This panel draws the notes line, the board's notes and its own together, one toggle per kind.
  useEffect(() => {
    setNotesClaimed?.(true);
    return () => setNotesClaimed?.(false);
  }, [setNotesClaimed]);

  if (!chrome) {
    return null;
  }
  return (
    <>
      {chrome.actionsTarget &&
        createPortal(<Actions primary={primary} secondary={secondary} more={more} />, chrome.actionsTarget)}
      {chrome.notesTarget &&
        createPortal(<StepNotes notes={[...chrome.boardNotes, ...notes]} layout="bare" />, chrome.notesTarget)}
    </>
  );
}

function AsSection({ title, help, primary, secondary, more, notes = [], blocked }: PanelHeaderProps) {
  const hasActions = primary !== undefined || secondary !== undefined || more !== undefined;
  return (
    <div className={classes.section}>
      <SectionHeader
        title={title}
        actions={hasActions ? <Actions primary={primary} secondary={secondary} more={more} /> : undefined}
      />
      {help && (help.summary || help.about) && (
        <div className={classes.lineTwo}>
          {help.summary && <span className={classes.summary}>{help.summary}</span>}
          {help.about && <AboutThisStep title={title} about={help.about} label="About" />}
        </div>
      )}
      <StepNotes notes={notes} />
      {blocked && (
        <Alert color="gray" variant="light" icon={<Icons.waiting size={16} />} py={8}>
          <Text size="sm">{blocked}</Text>
        </Alert>
      )}
    </div>
  );
}

/**
 * One section of a step made of several panels (Links: characters and environments; Voices;
 * Callout graphics). The panels inside draw their own heading and actions, since the step
 * header can hold only one set.
 */
export function StepSection({ children }: { children: ReactNode }) {
  return <StepChromeContext.Provider value={null}>{children}</StepChromeContext.Provider>;
}
