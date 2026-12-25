import type { CSSProperties } from "react";
import { ActionIcon, Anchor, Button, Group, Popover, Text, Tooltip } from "@mantine/core";
import { Link } from "react-router";

import { STATUS } from "../../ui/status";
import { StatusIcon } from "../../ui/StatusBadge";
import { TimeAgo } from "../../ui/TimeAgo";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { overallLabel, SYSTEM_PAGE, type SystemCheck, type SystemSummary } from "./systemStatus";
import type { SystemStatus } from "./useSystemStatus";
import classes from "./shell.module.css";

/** The dot in the colour of the worst check (gray ring while the first answer is awaited). */
export function SystemDot({ overall }: { overall: SystemSummary["overall"] }) {
  const key = overall === "loading" ? "not_started" : overall;
  return (
    <span
      className={classes.statusDot}
      data-status={key}
      style={{ "--dot-color": `var(--mantine-color-${STATUS[key].color}-filled)` } as CSSProperties}
      aria-hidden
    />
  );
}

function CheckRow({ check, onNavigate }: { check: SystemCheck; onNavigate?: () => void }) {
  return (
    <li className={classes.check}>
      <span className={classes.checkIcon}>
        <StatusIcon status={check.status} label={check.summary} />
      </span>
      <Text size="sm" fw={500} className={classes.checkName}>
        {check.name}
      </Text>
      <Text
        size="sm"
        className={classes.checkSummary}
        c={check.status === "problem" ? "red" : check.status === "warning" ? "yellow" : "dimmed"}
      >
        {check.summary}
      </Text>
      {(check.detail || check.time) && (
        <Text size="xs" c="dimmed" className={classes.checkDetail}>
          {check.detail}
          {check.detail && check.time ? " · " : null}
          {check.time && <TimeAgo time={check.time.at} prefix={check.time.prefix} size="xs" />}
        </Text>
      )}
      <span className={classes.checkFix}>
        {check.fix && (
          <Anchor component={Link} to={check.fix.to} size="xs" onClick={onNavigate}>
            {check.fix.label}
          </Anchor>
        )}
      </span>
    </li>
  );
}

export type SystemStatusPanelProps = {
  summary: SystemSummary;
  /** When the backend last answered (ms since 1970; 0 for never). */
  checkedAt: number;
  onRecheck?: () => void;
  rechecking?: boolean;
  onNavigate?: () => void;
};

/** The popover's body: each check with its state and a link to fix it. Also on /dev/ui. */
export function SystemStatusPanel({ summary, checkedAt, onRecheck, rechecking, onNavigate }: SystemStatusPanelProps) {
  return (
    <>
      <div className={classes.panelHeader}>
        <span className={classes.panelTitle}>System status</span>
        <Group gap="sm" wrap="nowrap">
          <Anchor component={Link} to={SYSTEM_PAGE} size="xs" onClick={onNavigate}>
            Open System
          </Anchor>
          <SystemDot overall={summary.overall} />
        </Group>
      </div>
      <ul className={classes.checkList}>
        {summary.checks.map((check) => (
          <CheckRow key={check.key} check={check} onNavigate={onNavigate} />
        ))}
      </ul>
      <div className={classes.panelFooter}>
        <Text size="xs" c="dimmed">
          {checkedAt > 0 ? <TimeAgo time={new Date(checkedAt)} prefix="Checked" size="xs" /> : "Not checked yet"}
          {" · every 30 s"}
        </Text>
        {onRecheck && (
          <Button
            variant="subtle"
            size="xs"
            onClick={onRecheck}
            loading={rechecking}
            leftSection={<Icons.reload size={ICON_SIZE.inline} />}
          >
            Check now
          </Button>
        )}
      </div>
    </>
  );
}

export type SystemStatusButtonProps = {
  status: SystemStatus;
  opened: boolean;
  onOpenedChange: (opened: boolean) => void;
};

/**
 * The top bar's status dot (§4.4): green, amber or red, with every check in its popover. It
 * replaces the header's "Backend OK · FFmpeg" text and the banners that did not block work.
 */
export function SystemStatusButton({ status, opened, onOpenedChange }: SystemStatusButtonProps) {
  const label = overallLabel(status);
  return (
    <Popover opened={opened} onChange={onOpenedChange} position="bottom-end" width={400} shadow="md" offset={6}>
      <Popover.Target>
        <Tooltip label={label} disabled={opened}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label={label}
            aria-expanded={opened}
            onClick={() => onOpenedChange(!opened)}
          >
            <SystemDot overall={status.overall} />
          </ActionIcon>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <SystemStatusPanel
          summary={status}
          checkedAt={status.checkedAt}
          onRecheck={status.recheck}
          rechecking={status.rechecking}
          onNavigate={() => onOpenedChange(false)}
        />
      </Popover.Dropdown>
    </Popover>
  );
}
