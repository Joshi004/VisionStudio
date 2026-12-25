import { useState } from "react";
import { Alert, List } from "@mantine/core";
import { useQueries, useQueryClient } from "@tanstack/react-query";

import {
  labSampleDeletionPreviewQuery,
  refreshAfterDeletion,
  requestDeleteLabSample,
  type LabSampleDeletionPreview,
  type LabSampleKind,
} from "../../api/deletion";
import { describeError } from "../../api/errors";
import { ICON_SIZE, Icons } from "../../ui/icons";
import type { BulkNoun, DeleteDialogProps } from "../../ui/selection";
import { SERVER_CLEANUP_CHOICE } from "../library/serverCleanup";

/** What the samples of each lab are called, singular and plural. */
export const LAB_SAMPLE_NOUNS: Record<LabSampleKind, BulkNoun> = {
  image_run: ["image run", "image runs"],
  video_run: ["video run", "video runs"],
  voice_run: ["speech", "speeches"],
  music_run: ["music run", "music runs"],
  av_test: ["Audio video test", "Audio video tests"],
  graphic_run: ["Graphics run", "Graphics runs"],
};

type UseLabSamplesDeletionOptions = {
  kind: LabSampleKind;
  /** The ids of the samples to delete, or null while the dialog is closed. */
  sampleIds: number[] | null;
  onClose: () => void;
  /** After a run, when the dialog closes, with the ids of the samples that were deleted. */
  onFinished?: (deletedIds: number[]) => void;
};

/**
 * The `DeleteDialog` of several samples of one lab. A sample that something still uses, or that
 * is still being made, is kept: the dialog says why and where it is used, as the dialog of one
 * sample does.
 */
export function useLabSamplesDeletion({
  kind,
  sampleIds,
  onClose,
  onFinished,
}: UseLabSamplesDeletionOptions): DeleteDialogProps {
  const queryClient = useQueryClient();
  // Once a run has started the samples are going: their previews are not read again.
  const [frozen, setFrozen] = useState(false);
  const ids = sampleIds ?? [];
  const previews = useQueries({
    queries: ids.map((id) => ({ ...labSampleDeletionPreviewQuery(kind, id), enabled: !frozen })),
  });
  const rows = ids.map((id, index) => ({
    id,
    query: previews[index],
    data: previews[index]?.data as LabSampleDeletionPreview | undefined,
  }));
  const loading = !frozen && previews.some((query) => query.isLoading);
  const takesGoing = rows
    .filter((row) => row.data !== undefined && row.data.blocked_reason === null)
    .flatMap((row) => row.data?.also_deletes ?? []);
  const noun = LAB_SAMPLE_NOUNS[kind];

  return {
    opened: sampleIds !== null,
    onClose: () => {
      setFrozen(false);
      onClose();
    },
    noun,
    loading,
    items: rows.map((row) => ({
      key: String(row.id),
      label: row.data?.label ?? `${noun[0]} ${row.id}`,
      blockedReason:
        row.data?.blocked_reason ??
        (row.query?.error ? describeError(row.query.error) : row.data === undefined ? "Not loaded." : null),
      detail:
        row.data !== undefined && row.data.used_by.length > 0 ? (
          <List size="xs">
            {row.data.used_by.map((place) => (
              <List.Item key={place}>{place}</List.Item>
            ))}
          </List>
        ) : undefined,
    })),
    description: (count) =>
      `This deletes ${count} of the ${ids.length} selected, with their files. It cannot be undone.`,
    // A Graphics run is made on this machine: the remote server holds nothing of it.
    choices: kind === "graphic_run" ? [] : [SERVER_CLEANUP_CHOICE],
    children: () =>
      takesGoing.length > 0 && (
        <Alert
          color="orange"
          icon={<Icons.warning size={ICON_SIZE.nav} />}
          title="The takes that made them go too"
        >
          <List size="sm">
            {takesGoing.map((take) => (
              <List.Item key={take}>{take}</List.Item>
            ))}
          </List>
        </Alert>
      ),
    deleteItem: (key, choices) =>
      requestDeleteLabSample(kind, Number(key), choices[SERVER_CLEANUP_CHOICE.id] ?? false),
    onRunStart: () => setFrozen(true),
    onSettled: () => void refreshAfterDeletion(queryClient),
    onFinished: (keys) => onFinished?.(keys.map(Number)),
  };
}
