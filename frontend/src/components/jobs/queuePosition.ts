import { useMemo } from "react";

import { useQueuedJobs, type JobSummary } from "../../api/jobs";

/** A waiting job's place among the jobs that wait for the same kind of slot. */
export type QueuePosition = {
  /** 1 for the next job to start. */
  place: number;
  /** How many jobs wait for that kind of slot in all. */
  of: number;
  /** What they wait for, in words: "the remote server". */
  line: string;
};

type Line = { key: string; words: string };

/**
 * Which line a job waits in. The dispatcher starts waiting jobs by pool: the remote server's,
 * the paid model APIs', and one per kind of local job. A language-model call routed to the
 * remote server is counted with the paid calls here, so the place is close, not exact.
 */
function lineOf(job: Pick<JobSummary, "provider" | "type">): Line {
  switch (job.provider) {
    case "gpu":
      return { key: "gpu", words: "the remote server" };
    case "local":
      return { key: `local:${job.type}`, words: "this kind of job" };
    default:
      return { key: "paid", words: "the paid model APIs" };
  }
}

/** A job waits for a slot (not paused or being sent again). */
function waitsForSlot(job: Pick<JobSummary, "status" | "stage">): boolean {
  return job.status === "queued" && job.stage === "waiting";
}

/**
 * Each waiting job's place in its line, oldest first, as the dispatcher starts them (a job that
 * others wait for, such as a clip another shot continues, can still go first).
 */
export function queuePositions(queued: JobSummary[]): Map<number, QueuePosition> {
  const lines = new Map<string, JobSummary[]>();
  for (const job of queued) {
    if (!waitsForSlot(job)) {
      continue;
    }
    const { key } = lineOf(job);
    const members = lines.get(key) ?? [];
    members.push(job);
    lines.set(key, members);
  }
  const positions = new Map<number, QueuePosition>();
  for (const members of lines.values()) {
    members.sort((a, b) => a.id - b.id);
    members.forEach((job, index) => {
      positions.set(job.id, { place: index + 1, of: members.length, line: lineOf(job).words });
    });
  }
  return positions;
}

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(value: number): string {
  const lastTwo = value % 100;
  if (lastTwo >= 11 && lastTwo <= 13) {
    return `${value}th`;
  }
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

/** "Next in line" or "3rd in line". */
export function queuePlaceText(position: QueuePosition): string {
  return position.place === 1 ? "Next in line" : `${ordinal(position.place)} in line`;
}

/** The hover of the place: what the job waits for and what can still change the order. */
export function queuePlaceDetail(position: QueuePosition): string {
  const ahead = position.place - 1;
  const before =
    ahead === 0
      ? "No job waiting for"
      : `${ahead} ${ahead === 1 ? "job" : "jobs"} waiting for`;
  return `${before} ${position.line} ${ahead === 1 ? "was" : "were"} queued before it (${position.of} wait in all). A job others wait for, such as a clip another shot continues, can go first.`;
}

/**
 * The place in line of every waiting job, loaded only while `needed` (a waiting job is shown).
 * Empty until the queued jobs are loaded.
 */
export function useQueuePositions(needed: boolean): Map<number, QueuePosition> {
  const queued = useQueuedJobs(needed);
  return useMemo(() => queuePositions(queued.data ?? []), [queued.data]);
}

/** True when a job on the page waits for a slot, so places in line are worth loading. */
export function anyWaitsForSlot(jobs: Pick<JobSummary, "status" | "stage">[] | undefined): boolean {
  return jobs?.some(waitsForSlot) ?? false;
}
