import { Alert, Anchor, Code, Drawer, Group, Stack, Text, Title, Tooltip } from "@mantine/core";
import { Link } from "react-router";

import { useJob, type JobDetail } from "../../api/jobs";
import { isJobActive } from "../../api/polling";
import { TimeAgo } from "../../ui/TimeAgo";
import { useNow } from "../../hooks/useNow";
import { KeyValueList, type KeyValueItem } from "../../ui/KeyValueList";
import { SkeletonRows } from "../../ui/Skeletons";
import { elapsedText, jobOwnerPath, jobTypeLabel, priorityText, providerLabel, showsPhase } from "./jobFormat";
import { JobActions } from "./JobActions";
import { JobStatusBadge } from "./JobStatusBadge";
import { ErrorState } from "../../ui/ErrorState";
import { anyWaitsForSlot, queuePlaceDetail, queuePlaceText, useQueuePositions } from "./queuePosition";

function when(iso: string | null | undefined) {
  return iso ? <TimeAgo time={iso} size="sm" c="inherit" /> : null;
}

function Json({ title, value }: { title: string; value: unknown }) {
  return (
    <Stack gap={4}>
      <Title order={5}>{title}</Title>
      {value === null || value === undefined ? (
        <Text size="sm" c="dimmed">
          None yet.
        </Text>
      ) : (
        <Code block style={{ maxHeight: 320, overflow: "auto" }}>
          {JSON.stringify(value, null, 2)}
        </Code>
      )}
    </Stack>
  );
}

/** "3rd in line", with what it waits for on hover; nothing for a job that is not waiting. */
function QueuePlace({ job }: { job: JobDetail }) {
  const waiting = anyWaitsForSlot([job]);
  const positions = useQueuePositions(waiting);
  const position = waiting ? positions.get(job.id) : undefined;
  if (!position) {
    return null;
  }
  return (
    <Tooltip label={queuePlaceDetail(position)} multiline w={280}>
      <span>{queuePlaceText(position)}</span>
    </Tooltip>
  );
}

/** The job's status, actions, facts and error: the inspector's Details tab (UX-013, UX-027). */
export function JobSummary({ job, now }: { job: JobDetail; now: number }) {
  const waiting = anyWaitsForSlot([job]);
  const items: KeyValueItem[] = [
    { label: "Makes", value: jobTypeLabel(job.type) },
    {
      label: job.project_id === null ? "Lab" : "Project",
      value: (
        <Anchor component={Link} to={jobOwnerPath(job)} size="sm">
          {job.project_name}
        </Anchor>
      ),
    },
    ...(waiting ? [{ label: "In line", value: <QueuePlace job={job} /> }] : []),
    ...(showsPhase(job.status) && priorityText(job) !== ""
      ? [{ label: "On the server", value: priorityText(job) }]
      : []),
    { label: "Time", value: elapsedText(job, now) },
    { label: "Created", value: when(job.created_at) },
    { label: "Started", value: when(job.started_at) },
    { label: "Finished", value: when(job.finished_at) },
    { label: "Last checked", value: when(job.last_checked_at) },
    { label: "Runs on", value: providerLabel(job.provider) },
    { label: "Attempt", value: String(job.attempt) },
    { label: "Job id", value: String(job.id), mono: true },
    ...(job.provider_job_id ? [{ label: "Server job id", value: job.provider_job_id, mono: true }] : []),
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <JobStatusBadge job={job} />
        <JobActions job={job} />
      </Group>

      {job.error && (
        <Alert color="red" title="What went wrong">
          <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {job.error}
          </Text>
        </Alert>
      )}

      <KeyValueList items={items} labelWidth={120} />
    </Stack>
  );
}

/** What the job was given and what it gave back, as JSON. */
export function JobData({ job }: { job: JobDetail }) {
  return (
    <Stack gap="sm">
      <Json title="Input" value={job.input} />
      <Json title="Output" value={job.output} />
    </Stack>
  );
}

function JobDetails({ job, now }: { job: JobDetail; now: number }) {
  return (
    <Stack gap="lg">
      <JobSummary job={job} now={now} />
      <JobData job={job} />
    </Stack>
  );
}

/**
 * The whole job in a drawer on the right: its facts, its error, and its input and output JSON.
 * Pages outside the workspace (a story artifact) use it; Activity and the project's workspace
 * open jobs in the inspector, which shows the same parts in two tabs.
 */
export function JobDetailDrawer({ jobId, onClose }: { jobId: number | null; onClose: () => void }) {
  const { data: job, isLoading, isError, error, dataUpdatedAt, refetch, isRefetching } =
    useJob(jobId);
  // The clock ticks once a second while the job is waiting or running.
  const now = useNow(isJobActive(job), dataUpdatedAt);

  return (
    <Drawer
      opened={jobId !== null}
      onClose={onClose}
      position="right"
      size={440}
      title={job && job.id === jobId ? `${jobTypeLabel(job.type)} · job ${jobId}` : jobId === null ? "Job" : `Job ${jobId}`}
    >
      {isLoading && <SkeletonRows count={8} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the job"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {job && jobId !== null && job.id === jobId && <JobDetails job={job} now={now} />}
    </Drawer>
  );
}
