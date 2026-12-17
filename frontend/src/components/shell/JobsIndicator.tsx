import { Anchor, Button, Popover, Text } from "@mantine/core";
import { useState } from "react";
import { Link } from "react-router";

import { ACTIVE_JOBS_LIMIT, useActiveJobs, type ActiveJobs, type JobSummary } from "../../api/jobs";
import { useNow } from "../../hooks/useNow";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { StatusIcon, toStatus } from "../../ui/status";
import { elapsedText, jobTypeLabel, labPathFor, stageWords } from "../jobs/jobFormat";
import classes from "./shell.module.css";

/** The jobs the popover lists; the rest are a link to Activity. */
const SHOWN = 8;

/** Activity on its Running tab, or on Queued when nothing runs (UX-027: one status per tab). */
function activeJobsActivity(running: number): string {
  return running > 0 ? "/activity?status=running" : "/activity?status=queued";
}

function count(value: number, total: number, listed: number): string {
  return total > listed && listed >= ACTIVE_JOBS_LIMIT ? `${value}+` : String(value);
}

function jobLink(job: JobSummary): string {
  return job.project_id !== null ? `/projects/${job.project_id}` : labPathFor(job.type);
}

type JobRowProps = { job: JobSummary; now: number; onOpen?: () => void };

/** One active job: what it makes, for which project, and how long it has waited or run. */
function JobRow({ job, now, onOpen }: JobRowProps) {
  const status = job.stage ? toStatus(job.stage, "jobStage") : toStatus(job.status, "job");
  const stage = job.stage ? stageWords(job.stage) : null;
  const owner = job.project_id !== null ? job.project_name : "Lab";
  return (
    <li>
      <Link to={jobLink(job)} className={classes.jobRow} onClick={onOpen}>
        <span className={classes.jobIcon}>
          <StatusIcon status={status} detail={stage} />
        </span>
        <span className={classes.jobText}>
          <Text size="sm" fw={500} truncate>
            {jobTypeLabel(job.type)}
          </Text>
          <Text size="xs" c="dimmed" truncate className={classes.jobMeta}>
            {[owner, stage, elapsedText(job, now)].filter(Boolean).join(" · ")}
          </Text>
        </span>
      </Link>
    </li>
  );
}

export type ActiveJobsListProps = {
  data: ActiveJobs;
  /** When the list was loaded, so a new job never shows a negative time. */
  loadedAt: number;
  onNavigate?: () => void;
};

/** The popover's body: the newest active jobs and the way to all of them. Also on /dev/ui. */
export function ActiveJobsList({ data, loadedAt, onNavigate }: ActiveJobsListProps) {
  const now = useNow(data.total > 0, loadedAt);
  const shown = data.jobs.slice(0, SHOWN);
  const more = data.total - shown.length;
  return (
    <>
      <div className={classes.panelHeader}>
        <span className={classes.panelTitle}>Active jobs</span>
        <Text size="sm" c="dimmed" className="tabular-nums">
          {count(data.running, data.total, data.jobs.length)} running · {count(data.queued, data.total, data.jobs.length)} queued
        </Text>
      </div>
      {shown.length === 0 ? (
        <Text size="sm" c="dimmed" px={14} py="md">
          Nothing is waiting or running.
        </Text>
      ) : (
        <ul className={classes.jobList}>
          {shown.map((job) => (
            <JobRow key={job.id} job={job} now={now} onOpen={onNavigate} />
          ))}
        </ul>
      )}
      <div className={classes.panelFooter}>
        <Text size="xs" c="dimmed">
          {more > 0 ? `${more} more not shown` : "Newest first"}
        </Text>
        <Anchor component={Link} to={activeJobsActivity(data.running)} size="sm" onClick={onNavigate}>
          Open in Activity
        </Anchor>
      </div>
    </>
  );
}

/**
 * The top bar's Jobs count (§4.4): how many jobs run and wait, in every project and lab, with
 * the newest in a popover. Hidden while nothing is active.
 */
export function JobsIndicator() {
  const { data, dataUpdatedAt } = useActiveJobs();
  const [opened, setOpened] = useState(false);
  const close = () => setOpened(false);

  if (!data || data.total === 0) {
    return null;
  }
  const running = count(data.running, data.total, data.jobs.length);
  const queued = count(data.queued, data.total, data.jobs.length);
  const label = `${running} running, ${queued} queued`;

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-end" width={400} shadow="md" offset={6}>
      <Popover.Target>
        <Button
          variant="subtle"
          color="gray"
          size="sm"
          onClick={() => setOpened((value) => !value)}
          aria-label={`Jobs: ${label}`}
          aria-expanded={opened}
          className={classes.jobsButton}
          leftSection={
            data.running > 0 ? (
              <Icons.running size={ICON_SIZE.button} className={`app-spin ${classes.jobsRunningIcon}`} />
            ) : (
              <Icons.queued size={ICON_SIZE.button} />
            )
          }
        >
          {data.running > 0 ? `${running} running` : `${queued} queued`}
          {data.running > 0 && data.queued > 0 && <span className={classes.jobsQueued}>&nbsp;· {queued} queued</span>}
        </Button>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <ActiveJobsList data={data} loadedAt={dataUpdatedAt} onNavigate={close} />
      </Popover.Dropdown>
    </Popover>
  );
}
