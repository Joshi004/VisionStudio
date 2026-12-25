import { Group, Text, Tooltip } from "@mantine/core";

import type { JobSummary } from "../../../api/jobs";
import { StatusBadge, toStatus, type StatusKey } from "../../../ui/status";
import { useNow } from "../../../ui/useNow";
import { elapsedText } from "../../jobs/jobFormat";
import { queuePlaceDetail, queuePlaceText, useQueuePositions } from "../../jobs/queuePosition";

type RunJob = Pick<JobSummary, "id" | "status" | "stage" | "created_at" | "started_at" | "finished_at">;

export type RunStatusProps = {
  /** The run's job, when it is made by one (remote server and paid model runs). */
  job?: RunJob | null;
  /** The run's own status, for a run without a job summary (an Image lab run). */
  status?: StatusKey;
  /** The job id of a run that carries only the id: its place in line is still found. */
  jobId?: number | null;
  /** What exactly, on the badge's hover ("Loading the model"). */
  detail?: string | null;
  /** Leave out the time ("running 3 min"). */
  withoutTime?: boolean;
  /** Hide a finished run's status: only waiting, running and failed runs show one (cards). */
  onlyUnfinished?: boolean;
};

/**
 * A run's status in a card or a drawer (§4.16): the status badge, its place in line while it
 * waits ("2nd in line", with what it waits for on hover), and how long it has waited or run.
 */
export function RunStatus({ job, status, jobId, detail, withoutTime = false, onlyUnfinished = false }: RunStatusProps) {
  const key: StatusKey = job ? toStatus(job.status, "job") : (status ?? "not_started");
  const waiting = key === "queued";
  const positions = useQueuePositions(waiting);
  const place = positions.get(job?.id ?? jobId ?? -1);
  const now = useNow();
  if (onlyUnfinished && (key === "done" || key === "cancelled")) {
    return null;
  }
  const time = job && !withoutTime ? elapsedText(job, now) : "";

  return (
    <Group gap={6} wrap="nowrap" miw={0}>
      <StatusBadge status={key} size="xs" detail={detail ?? undefined} />
      {place !== undefined && (
        <Tooltip label={queuePlaceDetail(place)} multiline maw={300}>
          <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
            {queuePlaceText(place)}
          </Text>
        </Tooltip>
      )}
      {time !== "" && place === undefined && (
        <Text size="xs" c="dimmed" truncate>
          {time}
        </Text>
      )}
    </Group>
  );
}
