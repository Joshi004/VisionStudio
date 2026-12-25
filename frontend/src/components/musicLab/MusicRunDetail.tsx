import { Alert, Anchor, Button, Group, Stack, Text } from "@mantine/core";

import type { LabMusicRun, MusicCatalog } from "../../api/musicLab";
import { isJobActive } from "../../api/polling";
import { formatBytes } from "../../format";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { AudioPlayer } from "../../ui/media";
import { WhatWasSent } from "../lab/playground";
import { LicenseNotice } from "./MusicLicense";
import { Measurements, OutsideWindowLine } from "./MusicRunRating";
import { MusicRunVerdict } from "./MusicRunVerdict";
import { sourceLine } from "./musicEditView";
import { descriptionOf, musicFileName, seedOf, sentItems } from "./musicLabView";

type MusicRunDetailProps = {
  run: LabMusicRun;
  catalog: MusicCatalog | undefined;
  /** Opens another run (the source of an edit). */
  onOpenRun: (runId: number) => void;
};

/**
 * One Music lab run, in the run drawer (§4.16): the sound with its waveform, what was measured,
 * the source of an edit, the verdict and note, and "What was sent": the description, the model,
 * the kind and the fields in words, with the exact brief, fields and settings folded under
 * Technical.
 */
export function MusicRunDetail({ run, catalog, onOpenRun }: MusicRunDetailProps) {
  const info = catalog?.models.find((entry) => entry.id === run.model);
  const operation = catalog?.operations.find((entry) => entry.id === run.operation);
  const kind = catalog?.kinds.find((entry) => entry.id === run.kind);
  const seed = seedOf(run);

  return (
    <Stack gap="md">
      {run.url !== null ? (
        <Stack gap={4}>
          <AudioPlayer key={run.id} src={run.url} label={`Run ${run.id}`} duration={run.duration_s} />
          <Group justify="space-between" gap="xs">
            <Measurements run={run} />
            <Button
              size="compact-xs"
              variant="default"
              component="a"
              href={run.url}
              download={musicFileName(run)}
              leftSection={<Icons.download size={ICON_SIZE.inline} />}
            >
              Download
            </Button>
          </Group>
          <OutsideWindowLine run={run} />
        </Stack>
      ) : isJobActive(run.job) ? (
        <Text size="sm" c="dimmed">
          Waiting for the sound. It updates by itself; the first run on a model can take a few
          minutes.
        </Text>
      ) : null}

      {run.job?.status === "failed" && run.job.error && (
        <Alert color="red" title="The run failed">
          <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {run.job.error}
          </Text>
        </Alert>
      )}

      {run.source !== null && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            {operation?.label ?? "Edit"}
          </Text>
          <Text size="xs" c="dimmed">
            {run.source.type === "run" && run.source.run_id !== null ? (
              <>
                Edit of{" "}
                <Anchor component="button" type="button" size="xs" onClick={() => onOpenRun(run.source?.run_id ?? 0)}>
                  run {run.source.run_id}
                </Anchor>
              </>
            ) : (
              sourceLine(run.source)
            )}
          </Text>
          {run.source.url !== null && <AudioPlayer src={run.source.url} label="The source" variant="compact" />}
        </Stack>
      )}

      {run.url !== null && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            Verdict
          </Text>
          <MusicRunVerdict run={run} />
        </Stack>
      )}

      {info && <LicenseNotice model={info} />}

      <WhatWasSent
        prompt={descriptionOf(run)}
        promptLabel={run.operation === null ? "Description" : "What was wanted from the edit"}
        items={[
          { label: "Model", value: run.model_label },
          { label: "Kind of sound", value: kind?.label ?? run.kind },
          ...(operation ? [{ label: "Operation", value: operation.label }] : []),
          { label: "Seed", value: seed === null ? "random" : String(seed) },
          ...sentItems(run, catalog),
          { label: "Sample rate", value: run.sample_rate !== null ? `${run.sample_rate} Hz` : null },
          {
            label: "Channels",
            value: run.channels === 1 ? "mono" : run.channels === 2 ? "stereo" : run.channels !== null ? String(run.channels) : null,
          },
          { label: "File", value: run.size_bytes !== null ? formatBytes(run.size_bytes) : null },
        ]}
        raw={[
          { label: "The brief", value: run.brief },
          { label: "The fields", value: run.fields },
          { label: "The settings", value: run.params },
        ]}
      />
    </Stack>
  );
}
