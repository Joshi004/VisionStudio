import type { ReactNode } from "react";
import { Button, Code, Stack, Text, Tooltip } from "@mantine/core";
import { Link } from "react-router";

import { CopyField } from "../../../ui/CopyField";
import { Disclosure } from "../../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { ReviewProgress, reviewPath, type ReviewCounts, type ReviewKind } from "../../../ui/review";
import { StatusBadge, statusLabel, toStatus } from "../../../ui/status";
import { TimeAgo } from "../../../ui/TimeAgo";
import classes from "./research.module.css";

/*
 * The parts the Evidence and Footage steps share (UX-018): the review's status with **Open
 * review**, and the research round (its folder, prompt, import and report) folded after it.
 */

/** **Open review · n** for the step's header: the review screen at the first item that waits. */
export function OpenReviewButton({
  projectId,
  kind,
  open,
  firstKey,
  hint,
}: {
  projectId: number;
  kind: ReviewKind;
  open: number;
  firstKey: string | null;
  hint: string;
}) {
  return (
    <Tooltip label={hint} openDelay={400}>
      <Button
        component={Link}
        to={reviewPath(projectId, kind, firstKey)}
        variant={open > 0 ? "filled" : "default"}
        leftSection={<Icons.openReview size={ICON_SIZE.button} />}
      >
        {open > 0 ? `Open review · ${open}` : "Open review"}
      </Button>
    </Tooltip>
  );
}

/**
 * The review in one line: "33 claims · 12 to decide", the progress, and whether the round's
 * review is done. `extra` adds the step's own badges (waiting for research, out of date).
 */
export function ReviewStatusLine({
  counts,
  noun,
  done,
  extra,
}: {
  counts: ReviewCounts;
  noun: [string, string];
  done: boolean;
  extra?: ReactNode;
}) {
  return (
    <div className={classes.status}>
      <span className={classes.statusCount}>
        {counts.all} {counts.all === 1 ? noun[0] : noun[1]}
      </span>
      <div className={classes.statusProgress}>
        <ReviewProgress counts={counts} size="xs" />
      </div>
      {done ? (
        <StatusBadge status="done" label="Review done" />
      ) : (
        <StatusBadge status="to_review" label="Review not done" detail="Decide every item, then press Review done at the end of the review." />
      )}
      {extra}
    </div>
  );
}

type Round = {
  round_no: number;
  status: "brief_written" | "imported" | "reviewed";
  host_folder: string | null;
  folder: string;
  created_at: string;
  out_of_date: boolean;
};

/** A research round's status, with what it waits for on hover. */
export function RoundBadge({ round }: { round: Round }) {
  const status = toStatus(round.status, "round");
  const detail =
    round.status === "brief_written"
      ? "The brief is written; the research has not come back yet."
      : round.status === "imported"
        ? "The results are imported; your review is next."
        : undefined;
  return <StatusBadge status={status} label={`Round ${round.round_no}: ${statusLabel(status).toLowerCase()}`} detail={detail} />;
}

/**
 * The research round, after the review: what it carries, the folder and the prompt to paste into
 * Cursor or Claude, what importing does, and the import's report (folded). Open while the round
 * waits for its results; folded once they are in, so the review leads.
 */
export function ResearchRoundSection({
  round,
  count,
  noun,
  skill,
  prompt,
  importNote,
  imported,
  report,
  badges,
}: {
  round: Round;
  /** How many claims or marks the round carries. */
  count: number;
  noun: [string, string];
  skill: string;
  prompt: string;
  /** Why importing cannot be done now, or what it does. */
  importNote: string;
  /** Results are in: the section starts folded. */
  imported: boolean;
  /** The newest import's report, folded inside. */
  report?: { label: string; content: ReactNode };
  /** The round's own status and jobs, beside the label. */
  badges?: ReactNode;
}) {
  return (
    <Disclosure
      key={imported ? "folded" : "open"}
      label={`Research round ${round.round_no}`}
      defaultOpened={!imported}
      rightSection={badges}
    >
      <Stack gap="sm">
        <Text size="sm">
          Round {round.round_no} carries {count} {count === 1 ? noun[0] : noun[1]} and was written{" "}
          <TimeAgo time={round.created_at} c="inherit" size="sm" />. Research happens outside the app: paste the prompt
          into Cursor or Claude, in the round&apos;s folder.
        </Text>
        {round.host_folder !== null ? (
          <CopyField label="Folder (on your Mac)" value={round.host_folder} copyLabel="Copy the folder" />
        ) : (
          <Text size="sm">
            The folder is <Code>{round.folder}</Code> inside the files folder. Set the files folder through{" "}
            <Code>docker-compose.files.yml</Code> to see its path on your Mac here.
          </Text>
        )}
        <CopyField label={`Prompt (skill: ${skill})`} value={prompt} mono={false} maxHeight={160} copyLabel="Copy the prompt" />
        <Text size="xs" c="dimmed">
          {importNote}
        </Text>
        {report !== undefined && <Disclosure label={report.label}>{report.content}</Disclosure>}
      </Stack>
    </Disclosure>
  );
}
