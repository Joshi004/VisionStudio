import { Anchor, Paper, Text } from "@mantine/core";
import { Link } from "react-router";

import type { HealthResponse } from "../../api/health";
import { Disclosure } from "../../ui/Disclosure";
import { KeyValueList } from "../../ui/KeyValueList";
import { SkeletonRows } from "../../ui/Skeletons";
import { StatusIcon } from "../../ui/StatusBadge";
import { TimeAgo } from "../../ui/TimeAgo";
import type { SystemCheck } from "../shell/systemStatus";
import classes from "./system.module.css";

function CheckRow({ check }: { check: SystemCheck }) {
  return (
    <li className={classes.check}>
      <span className={classes.checkIcon}>
        <StatusIcon status={check.status} label={check.summary} />
      </span>
      <Text size="sm" fw={500} className={classes.checkName}>
        {check.name}
      </Text>
      <div className={classes.checkState}>
        <Text
          size="sm"
          fw={500}
          c={check.status === "problem" ? "red" : check.status === "warning" ? "yellow" : undefined}
        >
          {check.summary}
        </Text>
        {(check.detail || check.time) && (
          <Text size="xs" c="dimmed">
            {check.detail}
            {check.detail && check.time ? " · " : null}
            {check.time && <TimeAgo time={check.time.at} prefix={check.time.prefix} size="xs" />}
          </Text>
        )}
      </div>
      <span className={classes.checkFix}>
        {check.fix && (
          <Anchor component={Link} to={check.fix.to} size="sm">
            {check.fix.label}
          </Anchor>
        )}
      </span>
    </li>
  );
}

/** The versions and settings behind the checks, folded away. */
function TechnicalFacts({ health }: { health: HealthResponse }) {
  const { database, files, ffmpeg, ffprobe } = health;
  return (
    <div className={classes.facts}>
      <Disclosure label="Technical details">
        <KeyValueList
          labelWidth={170}
          items={[
            { label: "Database revision", value: database.revision, mono: true },
            { label: "Journal mode", value: database.journal_mode, mono: true },
            {
              label: "Foreign keys",
              value: database.foreign_keys == null ? null : database.foreign_keys === 1 ? "On" : "Off",
            },
            {
              label: "Files folder",
              value: files.separate ? "A folder of its own on this computer" : "Inside the Docker volume",
            },
            { label: "FFmpeg", value: ffmpeg.ok ? (ffmpeg.version ?? "Found") : "Not found", mono: ffmpeg.ok },
            { label: "ffprobe", value: ffprobe.ok ? (ffprobe.version ?? "Found") : "Not found", mono: ffprobe.ok },
          ]}
        />
      </Disclosure>
    </div>
  );
}

export type SystemChecksProps = {
  checks: SystemCheck[];
  health?: HealthResponse | null;
  /** No answer yet: skeleton rows. */
  loading?: boolean;
};

/**
 * Every check behind the top bar's status dot (§4.17), one row each: its state in a word, the
 * detail, when it was checked, and where to fix it. The versions behind them fold away below.
 */
export function SystemChecks({ checks, health, loading = false }: SystemChecksProps) {
  return (
    <Paper withBorder p={0}>
      {loading ? (
        <div className={classes.loading}>
          <SkeletonRows count={6} />
        </div>
      ) : (
        <ul className={classes.checkList}>
          {checks.map((check) => (
            <CheckRow key={check.key} check={check} />
          ))}
        </ul>
      )}
      {health && <TechnicalFacts health={health} />}
    </Paper>
  );
}
