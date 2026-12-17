import { Alert, Group, SimpleGrid, Stack, Text } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import type { LabVideoRun } from "../../api/videoLab";
import { formatSeconds } from "../../format";
import { ImageThumb, VideoPlayer, ratioOf, type LightboxItem } from "../../ui/media";
import { videoModelLabel } from "../../videoModels";
import { JobActions } from "../jobs/JobActions";
import { WhatWasSent } from "../lab/playground";
import { negativePromptOf, runStats } from "./videoLabView";
import { makeText, waitText } from "./videoRunText";

function param(run: LabVideoRun, key: string): string | null {
  const value = run.params[key];
  return typeof value === "number" || typeof value === "string" ? String(value) : null;
}

/**
 * One Video lab run in the run drawer (§4.16): the clip on the player, the job (with Cancel while
 * it waits or runs), why it failed, and "What was sent": the prompt, the settings in words, the
 * pictures and voices it was made from, and the exact parameters under Technical.
 */
export function VideoRunView({ run }: { run: LabVideoRun }) {
  const job = run.job;
  const negative = negativePromptOf(run);
  const pictures = [
    ...(run.first_frame?.url ? [{ src: run.first_frame.url, label: "First frame" }] : []),
    ...(run.last_frame?.url ? [{ src: run.last_frame.url, label: "Last frame" }] : []),
    ...run.references.flatMap((picture, index) => (picture.url ? [{ src: picture.url, label: `Picture ${index + 1}` }] : [])),
  ];
  const gallery: LightboxItem[] = pictures.map((picture) => ({ src: picture.src, alt: picture.label, title: picture.label }));
  const audio = [...(run.audio_input ? [run.audio_input] : []), ...run.audio_references];
  const fps = Number(param(run, "fps") ?? param(run, "frame_rate") ?? 24) || 24;

  return (
    <Stack gap="md">
      {run.url !== null ? (
        <Stack gap={4}>
          <VideoPlayer
            key={run.id}
            src={run.url}
            poster={run.poster_url}
            ratio={ratioOf(run.width, run.height)}
            maxHeight={560}
            fps={fps}
            duration={run.duration_s}
            label={`Clip ${run.id}`}
          />
          <Text size="xs" c="dimmed">
            {runStats(run)}
          </Text>
        </Stack>
      ) : (
        job !== null &&
        isJobActive(job) && (
          <Group justify="space-between" wrap="nowrap" align="flex-start">
            <Text size="sm" c="dimmed">
              {waitText(run)}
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
        prompt={run.prompt}
        items={[
          { label: "Model", value: videoModelLabel(run.video_model) },
          { label: "Made", value: makeText(run) },
          { label: "Recipe", value: param(run, "mode") },
          { label: "Shape", value: param(run, "orientation") },
          {
            label: "Length",
            value:
              typeof run.params.duration_s === "number"
                ? run.params.match_audio_duration === true
                  ? `${formatSeconds(run.params.duration_s, 2)} (the voice's)`
                  : `${formatSeconds(run.params.duration_s, 2)} asked`
                : null,
          },
          { label: "Seed", value: param(run, "seed") ?? "random" },
          { label: "Steps", value: param(run, "num_inference_steps") },
          { label: "Negative prompt", value: negative },
          { label: "Frames", value: param(run, "num_frames") !== null ? `${param(run, "num_frames")} asked` : null },
          { label: "Endpoint", value: run.endpoint, mono: true },
          { label: "Remote server", value: run.gpus !== null ? `${run.gpus} ${run.gpus === 1 ? "GPU" : "GPUs"}` : null },
          { label: "Job", value: job !== null ? String(job.id) : null, mono: true },
        ].filter((item) => item.value !== null)}
        raw={[{ label: "The parameters sent", value: run.params }]}
      >
        {pictures.length > 0 && (
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              Pictures sent ({pictures.length})
            </Text>
            <SimpleGrid cols={5} spacing="xs">
              {pictures.map((picture, index) => (
                <Stack key={`${picture.label}-${index}`} gap={2}>
                  <ImageThumb src={picture.src} alt={picture.label} ratio="3:4" gallery={gallery} galleryIndex={index} />
                  <Text size="xs" c="dimmed">
                    {picture.label}
                  </Text>
                </Stack>
              ))}
            </SimpleGrid>
          </Stack>
        )}
        {audio.length > 0 && (
          <Text size="xs" c="dimmed">
            Sound sent:{" "}
            {audio
              .map((entry) => (entry.source === "voice" ? `saved voice ${entry.id}` : `speech ${entry.id} of the Voice lab`))
              .join(", ")}
          </Text>
        )}
      </WhatWasSent>
    </Stack>
  );
}
