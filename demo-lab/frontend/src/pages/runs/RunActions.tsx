import { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  NumberInput,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";

import { errorText } from "../../api/client";
import {
  csvUrl,
  isActiveRun,
  useRecheckTask,
  useRepriceRun,
  useResumeRun,
  useStartRecheck,
  useStopRun,
  type RunDetail,
} from "../../api/runs";
import { isActiveTask } from "../../api/tasks";
import { TaskState } from "../../components/TaskState";
import { money, plural, todayUtc } from "../../format";

/** Stop, Resume, Re-check, Re-price and the CSV. Only Resume spends money. */
export function RunActions({ run }: { run: RunDetail }) {
  const [dialog, setDialog] = useState<"resume" | "reprice" | null>(null);
  const stop = useStopRun(run.id);
  const active = isActiveRun(run.status);
  const failed = run.progress.counts.failed ?? 0;
  const canResume = run.status === "stopped" || (run.status === "done" && failed > 0);

  return (
    <Stack gap="xs" align="flex-end">
      <Group gap="xs">
        {active && (
          <Button
            color="red"
            loading={stop.isPending}
            disabled={run.status === "stopping"}
            onClick={() => stop.mutate()}
          >
            {run.status === "stopping" ? "Finishing the calls in flight…" : "Stop"}
          </Button>
        )}
        {canResume && (
          <Button onClick={() => setDialog("resume")}>
            {run.status === "stopped" ? "Resume" : "Send failed calls again"}
          </Button>
        )}
        <RecheckButton runId={run.id} />
        <Button
          variant="default"
          disabled={active}
          title={active ? "Stop the run, or wait for it to finish, to re-price it" : undefined}
          onClick={() => setDialog("reprice")}
        >
          Re-price
        </Button>
        <Button variant="default" component="a" href={csvUrl(run.id)} download>
          Download CSV
        </Button>
      </Group>
      {stop.isError && (
        <Text size="sm" c="red">
          {errorText(stop.error, "The run did not stop.")}
        </Text>
      )}
      {dialog === "resume" && <ResumeDialog run={run} onClose={() => setDialog(null)} />}
      {dialog === "reprice" && <RepriceDialog run={run} onClose={() => setDialog(null)} />}
    </Stack>
  );
}

/** Judges every answer again. Free, and allowed while the run is sending calls. */
export function RecheckButton({ runId }: { runId: number }) {
  const task = useRecheckTask(runId);
  const start = useStartRecheck(runId);
  const running = isActiveTask(task.data);
  return (
    <Button
      variant="default"
      loading={start.isPending || running}
      onClick={() => start.mutate()}
      title={start.isError ? errorText(start.error, "The Re-check did not start.") : undefined}
      color={start.isError ? "red" : undefined}
    >
      Re-check
    </Button>
  );
}

/** The latest Re-check, once there is one: running, how it ended, or why it did not start. */
export function RecheckState({ runId }: { runId: number }) {
  const task = useRecheckTask(runId);
  return task.data ? <TaskState task={task.data} what="Re-check" /> : null;
}

function ResumeDialog({ run, onClose }: { run: RunDetail; onClose: () => void }) {
  const resume = useResumeRun(run.id);
  const failed = run.progress.counts.failed ?? 0;
  const onlyFailed = run.status === "done";
  const [cap, setCap] = useState<string | number>(run.cap_usd);
  const [retry, setRetry] = useState(onlyFailed);
  const capUsd = typeof cap === "number" && cap >= run.cap_usd ? cap : null;
  const waiting = (run.progress.counts.waiting ?? 0) + (run.progress.counts.interrupted ?? 0);

  return (
    <Modal opened onClose={onClose} title={onlyFailed ? "Send failed calls again?" : "Resume?"}>
      <Stack gap="sm">
        <Text size="sm">
          {onlyFailed
            ? "Calls that failed on the way (too many requests, provider errors, cut-off streams) are sent again. Refused ones are not."
            : `${plural(waiting, "call")} ${waiting === 1 ? "is" : "are"} left to send.`}{" "}
          This spends money: {money(run.spend_usd)} is spent so far.
        </Text>
        <NumberInput
          label="Budget cap"
          prefix="$"
          decimalScale={2}
          min={run.cap_usd}
          clampBehavior="none"
          value={cap}
          onChange={setCap}
          error={
            capUsd === null ? `Not lower than the current ${money(run.cap_usd)}` : undefined
          }
        />
        {!onlyFailed && failed > 0 && (
          <Checkbox
            label={`Also send the ${plural(failed, "failed call")} again`}
            checked={retry}
            onChange={(event) => setRetry(event.currentTarget.checked)}
          />
        )}
        {resume.isError && (
          <Alert color="red">{errorText(resume.error, "The run did not resume.")}</Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={capUsd === null}
            loading={resume.isPending}
            onClick={() =>
              resume.mutate({ cap_usd: capUsd, retry_failed: retry }, { onSuccess: onClose })
            }
          >
            {onlyFailed ? "Send again" : "Resume"}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function RepriceDialog({ run, onClose }: { run: RunDetail; onClose: () => void }) {
  const reprice = useRepriceRun(run.id);
  const [day, setDay] = useState(todayUtc);
  return (
    <Modal opened onClose={onClose} title="Re-price this run?">
      <Stack gap="sm">
        <Text size="sm">
          Works every cost out again from the saved token counts, with the prices valid on this
          date. Nothing is sent to a model, and the answers and verdicts stay the same.
        </Text>
        <TextInput
          type="date"
          label="Use the prices valid on"
          value={day}
          onChange={(event) => setDay(event.currentTarget.value)}
        />
        {reprice.isError && (
          <Alert color="red">{errorText(reprice.error, "The run was not re-priced.")}</Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={day === ""}
            loading={reprice.isPending}
            onClick={() => reprice.mutate(day, { onSuccess: onClose })}
          >
            Re-price
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
