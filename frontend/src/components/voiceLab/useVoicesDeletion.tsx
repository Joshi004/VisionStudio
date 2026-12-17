import { useState } from "react";
import { List, Text } from "@mantine/core";
import { useQueries, useQueryClient } from "@tanstack/react-query";

import { refreshAfterDeletion } from "../../api/deletion";
import { describeError } from "../../api/errors";
import { requestDeleteVoice, voiceDeletionPreviewQuery, type VoiceDeletionPreview } from "../../api/voiceLab";
import type { DeleteDialogProps } from "../../ui/selection";

type UseVoicesDeletionOptions = {
  /** The voices to delete, or null while the dialog is closed. */
  items: { id: number; name: string }[] | null;
  onClose: () => void;
  /** When the dialog closes after a run, with the ids of the voices that were deleted. */
  onFinished?: (deletedIds: number[]) => void;
};

/**
 * The `DeleteDialog` of saved voices (UX-030, B-8). Each voice's preview says where it is still
 * used: a voice a character or a project's narrator speaks with is kept, with the places named,
 * and so is one a speech is being made with. The others go, with their recordings, unless a
 * Voice playground run made the recording (the run keeps it).
 */
export function useVoicesDeletion({ items, onClose, onFinished }: UseVoicesDeletionOptions): DeleteDialogProps {
  const queryClient = useQueryClient();
  // Once a run has started the voices are going: their previews are not read again.
  const [frozen, setFrozen] = useState(false);
  const list = items ?? [];
  const previews = useQueries({
    queries: list.map((item) => ({ ...voiceDeletionPreviewQuery(item.id), enabled: !frozen })),
  });
  const rows = list.map((item, index) => ({
    item,
    query: previews[index],
    data: previews[index]?.data as VoiceDeletionPreview | undefined,
  }));
  const loading = !frozen && previews.some((query) => query.isLoading);
  const shared = rows.filter((row) => row.data?.shares_file && row.data.blocked_reason === null).length;

  return {
    opened: items !== null,
    onClose: () => {
      setFrozen(false);
      onClose();
    },
    noun: ["saved voice", "saved voices"],
    loading,
    items: rows.map((row) => ({
      key: String(row.item.id),
      label: row.item.name,
      blockedReason:
        row.data?.blocked_reason ??
        (row.query?.error ? describeError(row.query.error) : row.data === undefined ? "Not loaded." : null),
      detail:
        row.data && row.data.used_by.length > 0 ? (
          <List size="xs" c="dimmed">
            {row.data.used_by.map((place) => (
              <List.Item key={place}>{place}</List.Item>
            ))}
          </List>
        ) : undefined,
    })),
    description: (count) =>
      `This deletes ${count === 1 ? "this saved voice" : `${count} saved voices`} for good, with ${
        count === 1 ? "its recording" : "their recordings"
      }. Speech already made with ${count === 1 ? "it" : "them"} stays. It cannot be undone.`,
    children: () =>
      shared > 0 && (
        <Text size="sm" c="dimmed">
          {shared === 1 ? "One recording was" : `${shared} recordings were`} made in the Voice playground: the
          run keeps {shared === 1 ? "it" : "them"}, so {shared === 1 ? "it stays" : "they stay"} there.
        </Text>
      ),
    deleteItem: (key) => requestDeleteVoice(Number(key)),
    onRunStart: () => setFrozen(true),
    onSettled: () => void refreshAfterDeletion(queryClient),
    onFinished: (keys) => onFinished?.(keys.map(Number)),
  };
}
