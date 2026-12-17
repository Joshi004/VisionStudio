import { Alert, Button, Group, List, Loader, Modal, Stack, Text } from "@mantine/core";
import { useQueries } from "@tanstack/react-query";
import { useState } from "react";

import {
  labSampleDeletionPreviewQuery,
  requestDeleteLabSample,
  useBulkDelete,
  type BulkJob,
  type LabSampleDeletionPreview,
  type LabSampleKind,
} from "../../api/deletion";
import { describeError } from "../../api/errors";
import { BulkResultList } from "../bulk/BulkResultList";
import { ServerCleanupCheckbox } from "../library/ServerCleanupCheckbox";

/** What the samples are called in the title of the dialog, in the plural. */
const PLURAL_NAMES: Record<LabSampleKind, string> = {
  image_run: "image runs",
  video_run: "video runs",
  voice_run: "speeches",
  music_run: "music runs",
  av_test: "Audio video tests",
  graphic_run: "Graphics runs",
};

/** One sample, for the button when only one is deleted. */
const SINGULAR_NAMES: Record<LabSampleKind, string> = {
  image_run: "image run",
  video_run: "video run",
  voice_run: "speech",
  music_run: "music run",
  av_test: "Audio video test",
  graphic_run: "Graphics run",
};

type BulkDeleteLabSamplesModalProps = {
  kind: LabSampleKind;
  /** The ids of the samples to delete, or null while the dialog is closed. */
  sampleIds: number[] | null;
  onClose: () => void;
  /** Called after the run, when the dialog is closed, so the list can leave its Select mode. */
  onFinished: () => void;
};

/**
 * Asks before several samples of one lab are deleted at once. A sample that something still uses,
 * or that is still being made, is skipped: the dialog says why and where it is used, as the
 * dialog of one sample does. The samples are deleted one after the other, each on its own, and
 * the result lists every sample that was deleted and every one that was refused.
 */
export function BulkDeleteLabSamplesModal({
  kind,
  sampleIds,
  onClose,
  onFinished,
}: BulkDeleteLabSamplesModalProps) {
  const ids = sampleIds ?? [];
  const run = useBulkDelete();
  // Once the run is over the samples are gone: their previews are not read again.
  const previews = useQueries({
    queries: ids.map((id) => ({
      ...labSampleDeletionPreviewQuery(kind, id),
      enabled: run.data === undefined,
    })),
  });
  // Never ticked at first: the GPU server is only cleaned up when the user asks for it.
  const [purgeServer, setPurgeServer] = useState(false);

  const loading = previews.some((query) => query.isLoading);
  const rows = ids.map((id, index) => ({
    id,
    query: previews[index],
    data: previews[index]?.data as LabSampleDeletionPreview | undefined,
  }));
  const ready = rows.filter((row) => row.data !== undefined && row.data.blocked_reason === null);
  const skipped = rows.filter((row) => row.data === undefined || row.data.blocked_reason !== null);
  const takesGoing = ready.flatMap((row) => row.data?.also_deletes ?? []);
  const outcomes = run.data;

  function close() {
    const finished = outcomes !== undefined;
    run.reset();
    setPurgeServer(false);
    onClose();
    if (finished) {
      onFinished();
    }
  }

  function confirm() {
    const jobs: BulkJob[] = ready.map((row) => ({
      key: String(row.id),
      label: row.data?.label ?? `${kind} ${row.id}`,
      run: () => requestDeleteLabSample(kind, row.id, purgeServer),
    }));
    run.mutate(jobs);
  }

  return (
    <Modal
      opened={sampleIds !== null}
      onClose={close}
      title={`Delete ${ids.length} ${PLURAL_NAMES[kind]}?`}
      centered
      size="lg"
    >
      <Stack gap="md">
        {outcomes !== undefined ? (
          <BulkResultList outcomes={outcomes} />
        ) : (
          <>
            {loading && <Loader size="sm" />}

            {!loading && (
              <>
                <Text size="sm">
                  This deletes {ready.length} of the {ids.length} selected, with their files. It
                  cannot be undone.
                </Text>
                <List size="sm">
                  {ready.map((row) => (
                    <List.Item key={row.id} style={{ wordBreak: "break-word" }}>
                      {row.data?.label}
                    </List.Item>
                  ))}
                </List>
              </>
            )}

            {!loading && takesGoing.length > 0 && (
              <Alert color="orange" title="The takes that made them go too">
                <List size="sm">
                  {takesGoing.map((take) => (
                    <List.Item key={take}>{take}</List.Item>
                  ))}
                </List>
              </Alert>
            )}

            {!loading && skipped.length > 0 && (
              <Alert color="red" title="These will be kept">
                <Stack gap="xs">
                  {skipped.map((row) => (
                    <div key={row.id}>
                      <Text size="sm" style={{ wordBreak: "break-word" }}>
                        {row.data?.label ?? `${kind} ${row.id}`}:{" "}
                        {row.data?.blocked_reason ??
                          (row.query?.error ? describeError(row.query.error) : "Not loaded.")}
                      </Text>
                      {row.data !== undefined && row.data.used_by.length > 0 && (
                        <List size="xs">
                          {row.data.used_by.map((place) => (
                            <List.Item key={place}>{place}</List.Item>
                          ))}
                        </List>
                      )}
                    </div>
                  ))}
                </Stack>
              </Alert>
            )}

            {/* A Graphics run is made on this machine: the GPU server holds nothing of it. */}
            {!loading && kind !== "graphic_run" && (
              <ServerCleanupCheckbox
                checked={purgeServer}
                onChange={setPurgeServer}
                disabled={run.isPending}
              />
            )}
          </>
        )}

        <Group justify="flex-end">
          {outcomes !== undefined ? (
            <Button onClick={close}>Close</Button>
          ) : (
            <>
              <Button variant="default" onClick={close} disabled={run.isPending}>
                Cancel
              </Button>
              <Button
                color="red"
                onClick={confirm}
                loading={run.isPending}
                disabled={loading || ready.length === 0}
              >
                Delete {ready.length} {ready.length === 1 ? SINGULAR_NAMES[kind] : PLURAL_NAMES[kind]}
              </Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
