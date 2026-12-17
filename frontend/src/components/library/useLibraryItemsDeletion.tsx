import { useState } from "react";
import { Alert, List, Stack, Text } from "@mantine/core";
import { useQueries, useQueryClient } from "@tanstack/react-query";

import {
  characterDeletionPreviewQuery,
  environmentDeletionPreviewQuery,
  refreshAfterDeletion,
  requestDeleteCharacter,
  requestDeleteEnvironment,
  type LibraryDeletionPreview,
} from "../../api/deletion";
import { describeError } from "../../api/errors";
import { ICON_SIZE, Icons } from "../../ui/icons";
import type { DeleteDialogProps } from "../../ui/selection";
import { SERVER_CLEANUP_CHOICE } from "./serverCleanup";

type UseLibraryItemsDeletionOptions = {
  kind: "character" | "environment";
  /** The items to delete, or null while the dialog is closed. */
  items: { id: number; name: string }[] | null;
  onClose: () => void;
  /** After a run, when the dialog closes, with the ids of the items that were deleted. */
  onFinished?: (deletedIds: number[]) => void;
};

/**
 * The `DeleteDialog` of several library characters or environments. The Laboratory can delete
 * any of them, whoever made it. An item that cannot be deleted now (work on it is running) is
 * kept, with the reason. The projects that use the items are flagged, not changed.
 */
export function useLibraryItemsDeletion({
  kind,
  items,
  onClose,
  onFinished,
}: UseLibraryItemsDeletionOptions): DeleteDialogProps {
  const queryClient = useQueryClient();
  // Once a run has started the items are going: their previews are not read again.
  const [frozen, setFrozen] = useState(false);
  const list = items ?? [];
  const previews = useQueries({
    queries: list.map((item) => ({
      ...(kind === "character"
        ? characterDeletionPreviewQuery(item.id)
        : environmentDeletionPreviewQuery(item.id)),
      enabled: !frozen,
    })),
  });
  const rows = list.map((item, index) => ({
    item,
    query: previews[index],
    data: previews[index]?.data as LibraryDeletionPreview | undefined,
  }));
  const loading = !frozen && previews.some((query) => query.isLoading);
  const flagged = [
    ...new Set(
      rows
        .filter((row) => row.data !== undefined && row.data.blocked_reason === null)
        .flatMap((row) => row.data?.projects.map((project) => project.project_name) ?? []),
    ),
  ].sort();
  const noun = kind === "character" ? (["character", "characters"] as const) : (["environment", "environments"] as const);

  return {
    opened: items !== null,
    onClose: () => {
      setFrozen(false);
      onClose();
    },
    noun,
    loading,
    items: rows.map((row) => ({
      key: String(row.item.id),
      label: row.item.name,
      blockedReason:
        row.data?.blocked_reason ??
        (row.query?.error ? describeError(row.query.error) : row.data === undefined ? "Not loaded." : null),
    })),
    description: (count) =>
      `This deletes ${count} ${count === 1 ? noun[0] : noun[1]} for good, with their versions and the pictures${
        kind === "character" ? ", speech and clips" : ""
      } only they use. It cannot be undone.`,
    choices: [SERVER_CLEANUP_CHOICE],
    children: () =>
      flagged.length > 0 && (
        <Alert
          color="orange"
          icon={<Icons.warning size={ICON_SIZE.nav} />}
          title="Projects that use them will be flagged"
        >
          <Stack gap="xs">
            <List size="sm">
              {flagged.map((name) => (
                <List.Item key={name}>{name}</List.Item>
              ))}
            </List>
            <Text size="sm">
              What they already made is kept. Each project shows the {kind} as deleted and asks you to
              create it again or pick another one; the scenes and shots that use it are then marked out
              of date and need regenerating.
            </Text>
          </Stack>
        </Alert>
      ),
    deleteItem: (key, choices) => {
      const purgeServer = choices[SERVER_CLEANUP_CHOICE.id];
      return kind === "character"
        ? requestDeleteCharacter(Number(key), purgeServer)
        : requestDeleteEnvironment(Number(key), purgeServer);
    },
    onRunStart: () => setFrozen(true),
    onSettled: () => void refreshAfterDeletion(queryClient),
    onFinished: (keys) => onFinished?.(keys.map(Number)),
  };
}
