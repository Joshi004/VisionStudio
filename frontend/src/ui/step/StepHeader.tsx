import { useState } from "react";
import type { ReactNode, Ref } from "react";
import { Alert, Drawer, Group, Popover, Stack, Text, Title, UnstyledButton } from "@mantine/core";

import { Icons, type AppIcon } from "../icons";
import { MarkdownText } from "../MarkdownText";
import { StatusBadge } from "../StatusBadge";
import type { StatusKey } from "../status";
import { TimeAgo } from "../TimeAgo";
import classes from "./step.module.css";
import { StepNotes, type StepNote } from "./StepNotes";

/** A help text longer than this opens in a side panel instead of a popover. */
const LONG_ABOUT = 900;

export type StepHeaderProps = {
  title: ReactNode;
  icon?: AppIcon;
  /** The step's status; none for a project item without one. */
  status?: StatusKey | null;
  /** The status badge's tooltip: what exactly is happening. */
  statusDetail?: string;
  /** "62 of 64 · 2 out of date". */
  progress?: ReactNode;
  /** When the step's main data last loaded (ms), for "updated n s ago". */
  updatedAt?: number | null;
  /** Line 2: what the step does, in at most 100 characters. */
  summary?: string;
  /** The long help, in Markdown, behind "About this step". */
  about?: string;
  /** Line 1, right: one primary action, up to two secondary ones, then ⋯. */
  actions?: ReactNode;
  /** The element the open panel draws its actions into (see `PanelHeader`). */
  actionsRef?: Ref<HTMLDivElement>;
  /** Line 3: the step's notes and warnings, folded. */
  notes?: readonly StepNote[];
  /** The element the open panel draws its own notes into, on the same line. */
  notesRef?: Ref<HTMLDivElement>;
  /** A reason the step cannot go on. Never folded: one Alert, with its action. */
  blocked?: ReactNode;
  blockedAction?: ReactNode;
};

/**
 * The top of an open step (§4.9): the step's one name with its status, progress and "updated
 * n s ago", its actions; a one-line summary with "About this step"; its notes and warnings
 * folded; and, never folded, what blocks it. The panel below never repeats the title.
 */
export function StepHeader({
  title,
  icon: Icon,
  status,
  statusDetail,
  progress,
  updatedAt,
  summary,
  about,
  actions,
  actionsRef,
  notes = [],
  notesRef,
  blocked,
  blockedAction,
}: StepHeaderProps) {
  return (
    <header className={classes.header}>
      <div className={classes.lineOne}>
        <div className={classes.identity}>
          <div className={classes.titleGroup}>
            {Icon && <Icon size={20} className={classes.icon} aria-hidden />}
            <Title order={3} className={classes.title}>
              {title}
            </Title>
          </div>
          {status && <StatusBadge status={status} detail={statusDetail} />}
          {(progress || updatedAt) && (
            <span className={classes.facts}>
              {progress}
              {progress && updatedAt ? (
                <span className={classes.factSeparator} aria-hidden>
                  ·
                </span>
              ) : null}
              {updatedAt ? <TimeAgo time={new Date(updatedAt)} prefix="updated" size="sm" /> : null}
            </span>
          )}
        </div>
        <div className={classes.actions} ref={actionsRef}>
          {actions}
        </div>
      </div>
      {(summary || about) && (
        <div className={classes.lineTwo}>
          {summary && <span className={classes.summary}>{summary}</span>}
          {about && <AboutThisStep title={title} about={about} />}
        </div>
      )}
      <div className={classes.notesRow}>
        <StepNotes notes={notes} layout="bare" />
        <div className={classes.notesSlot} ref={notesRef} />
      </div>
      {blocked && (
        <Alert color="gray" variant="light" icon={<Icons.waiting size={16} />} mt={6} py={8}>
          <Group justify="space-between" gap="sm" wrap="nowrap">
            <Text size="sm">{blocked}</Text>
            {blockedAction}
          </Group>
        </Alert>
      )}
    </header>
  );
}

/** "ⓘ About this step": the long help in a popover, or in a side panel when it is long. */
export function AboutThisStep({
  title,
  about,
  label = "About this step",
}: {
  title: ReactNode;
  about: string;
  label?: string;
}) {
  const [opened, setOpened] = useState(false);
  const trigger = (
    <UnstyledButton
      className={classes.about}
      aria-expanded={opened}
      data-expanded={opened || undefined}
      onClick={() => setOpened((now) => !now)}
    >
      <Icons.info size={14} aria-hidden />
      {label}
    </UnstyledButton>
  );

  if (about.length > LONG_ABOUT) {
    return (
      <>
        {trigger}
        <Drawer
          opened={opened}
          onClose={() => setOpened(false)}
          position="right"
          size={480}
          title={<Text fw={600}>{title}</Text>}
        >
          <MarkdownText>{about}</MarkdownText>
        </Drawer>
      </>
    );
  }

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      width={400}
      position="bottom-start"
      withArrow
      shadow="md"
      trapFocus={false}
      returnFocus
    >
      <Popover.Target>{trigger}</Popover.Target>
      <Popover.Dropdown>
        <Stack gap={6}>
          <Text size="sm" fw={600}>
            {title}
          </Text>
          <MarkdownText variant="compact">{about}</MarkdownText>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
