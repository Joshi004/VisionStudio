import { Alert, Group, Stack, Text } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import type { VoiceLabRun } from "../../api/voiceLab";
import { formatBytes, formatSeconds } from "../../format";
import { AudioPlayer } from "../../ui/media";
import { JobActions } from "../jobs/JobActions";
import { WhatWasSent } from "../lab/playground";
import { MODES } from "./voiceLabView";

function param(run: VoiceLabRun, key: string): string | null {
  const value = run.params[key];
  return typeof value === "number" || typeof value === "string" ? String(value) : null;
}

/**
 * One Voice lab run in the run drawer (§4.16): the speech on the full player, the job (with
 * Cancel while it waits or runs), why it failed, and "What was sent": the text, the instruction,
 * the voice and the settings, with the exact parameters under Technical.
 */
export function VoiceRunView({ run }: { run: VoiceLabRun }) {
  const job = run.job;
  return (
    <Stack gap="md">
      {run.url !== null ? (
        <AudioPlayer key={run.id} src={run.url} label={`Speech ${run.id}`} duration={run.duration_s} />
      ) : (
        job !== null &&
        isJobActive(job) && (
          <Group justify="space-between" wrap="nowrap" align="flex-start">
            <Text size="sm" c="dimmed">
              The speech takes one to three minutes. This updates by itself.
            </Text>
            <JobActions job={job} />
          </Group>
        )
      )}
      {job !== null && job.attempt > 1 && (
        <Text size="xs" c="dimmed">
          Attempt {job.attempt}: the same request was sent again.
        </Text>
      )}
      {job?.status === "failed" && job.error && (
        <Alert color="red" title="The run failed">
          <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {job.error}
          </Text>
        </Alert>
      )}
      <WhatWasSent
        prompt={run.text}
        promptLabel="Text"
        items={[
          { label: "Mode", value: MODES.find((entry) => entry.value === run.mode)?.label ?? run.mode },
          { label: "Voice", value: run.voice?.name ?? (run.mode === "design" ? "made from the description" : "deleted") },
          { label: run.mode === "design" ? "Voice description" : "Instruction", value: run.instruction },
          { label: "Seed", value: param(run, "seed") ?? "random" },
          { label: "Guidance", value: param(run, "cfg_scale") ?? "the server's own" },
          { label: "Length", value: run.duration_s !== null ? formatSeconds(run.duration_s) : null },
          { label: "File", value: run.size_bytes !== null ? formatBytes(run.size_bytes) : null },
          { label: "Job", value: job !== null ? String(job.id) : null, mono: true },
        ].filter((item) => item.value !== null)}
        raw={[{ label: "The parameters sent", value: run.params }]}
      />
    </Stack>
  );
}
