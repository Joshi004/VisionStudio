import { Button, Group, Stack } from "@mantine/core";

import { useCancelJob, useResubmitJob, type JobSummary } from "../../api/jobs";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";
import { CANCEL_JOB_BODY } from "./jobWords";

/** A resubmitted job runs once more on the remote server. */
const RESUBMIT_COST: Cost = { remoteJobs: 1 };

/**
 * Cancel (a job that has not started, or one the remote server does not know) and Resubmit
 * (a job the remote server does not know). Both ask first. It shows nothing when neither applies.
 */
export function JobActions({ job }: { job: Pick<JobSummary, "id" | "can_cancel" | "can_resubmit"> }) {
  const cancel = useCancelJob();
  const resubmit = useResubmitJob();

  if (!job.can_cancel && !job.can_resubmit) {
    return null;
  }

  return (
    <Stack gap={4} align="flex-start">
      <Group gap="xs">
        {job.can_resubmit && (
          <Button
            size="compact-xs"
            variant="light"
            loading={resubmit.isPending}
            rightSection={<CostIcon cost={RESUBMIT_COST} size={12} />}
            onClick={(event) => {
              event.stopPropagation();
              confirmThen(
                {
                  title: "Resubmit this job?",
                  body: "The job is sent to the remote server again and runs from the start.",
                  cost: RESUBMIT_COST,
                  confirmLabel: "Resubmit",
                },
                () => resubmit.mutate(job.id),
              );
            }}
          >
            Resubmit
          </Button>
        )}
        {job.can_cancel && (
          <Button
            size="compact-xs"
            variant="subtle"
            color="red"
            loading={cancel.isPending}
            onClick={(event) => {
              event.stopPropagation();
              confirmThen(
                {
                  title: "Cancel this job?",
                  body: CANCEL_JOB_BODY,
                  confirmLabel: "Cancel the job",
                  cancelLabel: "Keep it",
                  destructive: true,
                },
                () => cancel.mutate(job.id),
              );
            }}
          >
            Cancel
          </Button>
        )}
      </Group>
    </Stack>
  );
}
