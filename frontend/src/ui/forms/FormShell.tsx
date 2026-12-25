import type { FormEvent, ReactNode } from "react";
import { Alert, Button, Group, Stack, Text, Tooltip, Transition } from "@mantine/core";

import type { ConfirmActionOptions } from "../confirmAction";
import { ICON_SIZE, Icons } from "../icons";
import { InfoHint } from "../InfoHint";
import kit from "../kit.module.css";
import { SectionHeader } from "../PageHeader";
import classes from "./forms.module.css";
import { DISCARD_CHANGES, useUnsavedChanges } from "./useUnsavedChanges";

export type SaveBarProps = {
  /** Shown while the form has changes (or a save is running). */
  visible: boolean;
  onSave: () => void;
  onDiscard: () => void;
  saving?: boolean;
  /**
   * Why Save cannot be pressed now, one short sentence each ("Name cannot be empty."). Save is
   * disabled while there are any, and says why in its tooltip and in the list on the bar.
   */
  problems?: string[];
  /** The last save failed with a message that names no field. */
  error?: string | null;
  /** "Save" by default. */
  saveLabel?: string;
  /** "Unsaved changes" by default. */
  message?: ReactNode;
  /** Stays in its place instead of sticking to the bottom of the viewport (the gallery). */
  inline?: boolean;
};

/**
 * The sticky save bar of §4.15: "Unsaved changes · [Discard changes] [Save]" at the bottom of the
 * viewport while something changed. When Save cannot be pressed it says why.
 */
export function SaveBar({
  visible,
  onSave,
  onDiscard,
  saving = false,
  problems = [],
  error = null,
  saveLabel = "Save",
  message = "Unsaved changes",
  inline = false,
}: SaveBarProps) {
  const blocked = problems.length > 0;
  const why = blocked
    ? problems.length === 1
      ? problems[0]
      : `Fix these ${problems.length} things first.`
    : null;
  const save = (
    <Button
      type="submit"
      onClick={(event) => {
        // Inside a FormShell the form's submit saves; outside one (the gallery) the click does.
        if (event.currentTarget.form === null) {
          onSave();
        }
      }}
      disabled={blocked}
      loading={saving}
    >
      {saveLabel}
    </Button>
  );
  return (
    <Transition mounted={visible} transition="slide-up" duration={180} timingFunction="ease-out">
      {(style) => (
        <div
          className={classes.saveBar}
          data-inline={inline || undefined}
          style={style}
          role="region"
          aria-label="Save changes"
        >
          <div className={classes.saveBarRow}>
            <span className={classes.saveBarText}>
              <span className={classes.dirtyDot} aria-hidden />
              {message}
            </span>
            <Button variant="default" onClick={onDiscard} disabled={saving}>
              Discard changes
            </Button>
            {why !== null ? (
              <Tooltip label={why} multiline maw={280}>
                <span className={kit.tooltipWrap}>{save}</span>
              </Tooltip>
            ) : (
              save
            )}
          </div>
          {blocked && (
            <ul className={classes.saveBarProblems} aria-label="Why it cannot be saved yet">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
          {!blocked && error && (
            <Text className={classes.saveBarError} role="alert">
              Not saved: {error}
            </Text>
          )}
        </div>
      )}
    </Transition>
  );
}

export type FormShellProps = {
  children: ReactNode;
  /** The form differs from what is saved (`useFormDraft().dirty`). */
  dirty: boolean;
  onSave: () => void;
  onDiscard: () => void;
  saving?: boolean;
  /** Why Save cannot be pressed now; see `SaveBar`. */
  problems?: string[];
  /** The last save's error when it names no field; field errors go to their fields. */
  error?: string | null;
  /**
   * The saved values changed elsewhere (another tab, a job) while this form had changes: the
   * changes are kept, and this loads the newer version instead (`useFormDraft().loadNewer`).
   */
  onLoadNewer?: (() => void) | null;
  /** The question asked before leaving with changes. */
  leavePrompt?: ConfirmActionOptions;
  saveLabel?: string;
};

/**
 * A form of sections with the sticky save bar and the leave guard (§4.15). Enter in a field saves
 * when nothing stops it; leaving the page (or closing the modal or drawer it sits in) with
 * changes asks first.
 */
export function FormShell({
  children,
  dirty,
  onSave,
  onDiscard,
  saving = false,
  problems = [],
  error = null,
  onLoadNewer = null,
  leavePrompt = DISCARD_CHANGES,
  saveLabel,
}: FormShellProps) {
  useUnsavedChanges(dirty, leavePrompt);
  const canSave = dirty && !saving && problems.length === 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSave) {
      onSave();
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="lg">
        {onLoadNewer !== null && dirty && (
          <Alert
            color="yellow"
            icon={<Icons.warning size={ICON_SIZE.button} />}
            title="Changed somewhere else"
          >
            <Group justify="space-between" gap="sm" wrap="nowrap" align="flex-start">
              <Text size="sm">
                These settings were saved from another tab while you were editing. Your changes are
                kept; saving them keeps the other changes too, unless you changed the same thing.
              </Text>
              <Button size="xs" variant="default" onClick={onLoadNewer} style={{ flexShrink: 0 }}>
                Load the newer version
              </Button>
            </Group>
          </Alert>
        )}
        {children}
        <SaveBar
          visible={dirty || saving}
          onSave={onSave}
          onDiscard={onDiscard}
          saving={saving}
          problems={problems}
          error={error}
          saveLabel={saveLabel}
        />
      </Stack>
    </form>
  );
}

export type FormSectionProps = {
  title: ReactNode;
  /** At most one line (§4.15); longer help goes in `info`. */
  description?: ReactNode;
  /** Help in Markdown behind the info mark. */
  info?: string;
  /** For a link to the section ("#voice"). */
  id?: string;
  actions?: ReactNode;
  children: ReactNode;
};

/** A section of a `FormShell`: a heading, one line, and its fields. */
export function FormSection({ title, description, info, id, actions, children }: FormSectionProps) {
  return (
    <section className={classes.section} id={id}>
      <Stack gap="md">
        <SectionHeader title={title} description={description} info={info} actions={actions} />
        {children}
      </Stack>
    </section>
  );
}

/** Words for the lock mark: what cannot be changed, and when. */
export const LOCKED_LATER = "It cannot be changed after the project is created.";

/** The lock icon next to a choice that cannot be changed later, with the reason on hover. */
export function LockMark({ reason = LOCKED_LATER }: { reason?: string }) {
  return (
    <Tooltip label={reason} multiline maw={280}>
      <span className={classes.lockMark} aria-label={reason} role="img" tabIndex={0}>
        <Icons.locked size={ICON_SIZE.inline} />
      </span>
    </Tooltip>
  );
}

/** A field's label with an optional lock mark and info mark after it. */
export function FieldLabel({
  children,
  locked = false,
  lockReason,
  info,
}: {
  children: ReactNode;
  locked?: boolean;
  lockReason?: string;
  info?: string;
}) {
  return (
    <Group gap={6} wrap="nowrap" component="span" style={{ display: "inline-flex" }}>
      <span>{children}</span>
      {locked && <LockMark reason={lockReason} />}
      {info && <InfoHint>{info}</InfoHint>}
    </Group>
  );
}

export type LockedValueProps = {
  label: ReactNode;
  /** The value as words; a picture or icon may come first in `visual`. */
  value: ReactNode;
  visual?: ReactNode;
  /** One line under the value. */
  description?: ReactNode;
  /** Why it is read-only, on the lock's tooltip. */
  reason?: string;
};

/**
 * A choice made when the item was created, shown read-only with the lock (project settings: the
 * orientation, the kind, the presenter…).
 */
export function LockedValue({
  label,
  value,
  visual,
  description,
  reason = "Chosen when the project was created. It cannot be changed.",
}: LockedValueProps) {
  return (
    <Stack gap={4}>
      <Text size="sm" fw={500} component="div">
        <FieldLabel locked lockReason={reason}>
          {label}
        </FieldLabel>
      </Text>
      <div className={classes.lockedValue}>
        {visual}
        <span>{value}</span>
      </div>
      {description && (
        <Text size="xs" c="dimmed">
          {description}
        </Text>
      )}
    </Stack>
  );
}
