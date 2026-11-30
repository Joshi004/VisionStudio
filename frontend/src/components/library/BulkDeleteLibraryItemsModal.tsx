import { Alert, Button, Group, List, Loader, Modal, Stack, Text } from "@mantine/core";
import { useQueries } from "@tanstack/react-query";
import { useState } from "react";

import {
  characterDeletionPreviewQuery,
  environmentDeletionPreviewQuery,
  requestDeleteCharacter,
  requestDeleteEnvironment,
  useBulkDelete,
  type BulkJob,
  type LibraryDeletionPreview,
} from "../../api/deletion";
import { describeError } from "../../api/errors";
import { BulkResultList } from "../bulk/BulkResultList";
import { ServerCleanupCheckbox } from "./ServerCleanupCheckbox";

type BulkDeleteLibraryItemsModalProps = {
  kind: "character" | "environment";
  /** The items to delete, or null while the dialog is closed. */
  items: { id: number; name: string }[] | null;
  onClose: () => void;
  /** Called after the run, when the dialog is closed, so the list can leave its Select mode. */
  onFinished: () => void;
};

/**
 * Asks before several library characters or environments are deleted at once. The Laboratory can
 * delete any of them, whoever made it. An item that cannot be deleted now (work on it is running)
 * is skipped, and the dialog says why. The projects that use the items are flagged, not changed.
 * The items are deleted one after the other, each on its own, and the result lists every item
 * that was deleted and every one that was refused.
 */
export function BulkDeleteLibraryItemsModal({
  kind,
  items,
  onClose,
  onFinished,
}: BulkDeleteLibraryItemsModalProps) {
  const list = items ?? [];
  const run = useBulkDelete();
  // Once the run is over the items are gone: their previews are not read again.
  const previews = useQueries({
    queries: list.map((item) => ({
      ...(kind === "character"
        ? characterDeletionPreviewQuery(item.id)
        : environmentDeletionPreviewQuery(item.id)),
      enabled: run.data === undefined,
    })),
  });
  // Never ticked at first: the GPU server is only cleaned up when the user asks for it.
  const [purgeServer, setPurgeServer] = useState(false);

  const loading = previews.some((query) => query.isLoading);
  const rows = list.map((item, index) => ({
    item,
    query: previews[index],
    data: previews[index]?.data as LibraryDeletionPreview | undefined,
  }));
  const ready = rows.filter((row) => row.data !== undefined && row.data.blocked_reason === null);
  const skipped = rows.filter((row) => row.data === undefined || row.data.blocked_reason !== null);
  const flagged = [
    ...new Set(
      ready.flatMap((row) => row.data?.projects.map((project) => project.project_name) ?? []),
    ),
  ].sort();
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
      key: String(row.item.id),
      label: row.item.name,
      run: () =>
        kind === "character"
          ? requestDeleteCharacter(row.item.id, purgeServer)
          : requestDeleteEnvironment(row.item.id, purgeServer),
    }));
    run.mutate(jobs);
  }

  const plural = kind === "character" ? "characters" : "environments";

  return (
    <Modal
      opened={items !== null}
      onClose={close}
      title={`Delete ${list.length} ${list.length === 1 ? kind : plural}?`}
      centered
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
                  This deletes {ready.length} {ready.length === 1 ? kind : plural} for good, with
                  their versions and the pictures
                  {kind === "character" ? ", speech and clips" : ""} only they use. It cannot be
                  undone.
                </Text>
                <List size="sm">
                  {ready.map((row) => (
                    <List.Item key={row.item.id}>{row.item.name}</List.Item>
                  ))}
                </List>
              </>
            )}

            {skipped.length > 0 && !loading && (
              <Alert color="red" title="These will be skipped">
                <List size="sm">
                  {skipped.map((row) => (
                    <List.Item key={row.item.id}>
                      {row.item.name}:{" "}
                      {row.data?.blocked_reason ??
                        (row.query?.error ? describeError(row.query.error) : "Not loaded.")}
                    </List.Item>
                  ))}
                </List>
              </Alert>
            )}

            {flagged.length > 0 && !loading && (
              <Alert color="orange" title="Projects that use them will be flagged">
                <Stack gap="xs">
                  <List size="sm">
                    {flagged.map((name) => (
                      <List.Item key={name}>{name}</List.Item>
                    ))}
                  </List>
                  <Text size="sm">
                    What they already made is kept. Each project shows the {kind} as deleted and
                    asks you to create it again or pick another one; the scenes and shots that use
                    it are then marked out of date and need regenerating.
                  </Text>
                </Stack>
              </Alert>
            )}

            {!loading && (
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
                Delete {ready.length} {ready.length === 1 ? kind : plural}
              </Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
