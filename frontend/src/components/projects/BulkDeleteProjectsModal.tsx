import { Alert, Button, Checkbox, Group, List, Loader, Modal, Stack, Text } from "@mantine/core";
import { useQueries } from "@tanstack/react-query";
import { useState } from "react";

import {
  projectDeletionPreviewQuery,
  requestDeleteProject,
  useBulkDelete,
  type BulkJob,
  type DeletionItem,
  type ProjectDeletionPreview,
} from "../../api/deletion";
import { describeError } from "../../api/errors";
import { BulkResultList } from "../bulk/BulkResultList";
import { ServerCleanupCheckbox } from "../library/ServerCleanupCheckbox";

type BulkDeleteProjectsModalProps = {
  /** The projects to delete, or null while the dialog is closed. */
  projects: { id: number; name: string }[] | null;
  onClose: () => void;
  /** Called after the run, when the dialog is closed, so the list can leave its Select mode. */
  onFinished: () => void;
};

/** The items of the project that go with it: the ones it made itself that can be deleted now. */
function deletable(items: DeletionItem[]): DeletionItem[] {
  return items.filter((item) => item.owned && item.blocked_reason === null);
}

/**
 * Asks before several projects are deleted at once. A project with work running is skipped, and
 * the dialog says why. One box decides whether the characters and environments the projects made
 * themselves go too (ticked at first); anything the projects only used stays in the library.
 * The projects are deleted one after the other, each on its own, and the result lists every
 * project that was deleted and every one that was refused.
 */
export function BulkDeleteProjectsModal({
  projects,
  onClose,
  onFinished,
}: BulkDeleteProjectsModalProps) {
  const list = projects ?? [];
  const run = useBulkDelete();
  // Once the run is over the projects are gone: their previews are not read again.
  const previews = useQueries({
    queries: list.map((project) => ({
      ...projectDeletionPreviewQuery(project.id),
      enabled: run.data === undefined,
    })),
  });
  const [includeItems, setIncludeItems] = useState(true);
  // Never ticked at first: the GPU server is only cleaned up when the user asks for it.
  const [purgeServer, setPurgeServer] = useState(false);

  const loading = previews.some((query) => query.isLoading);
  const rows = list.map((project, index) => ({
    project,
    query: previews[index],
    data: previews[index]?.data as ProjectDeletionPreview | undefined,
  }));
  const ready = rows.filter((row) => row.data !== undefined && row.data.blocked_reason === null);
  const skipped = rows.filter((row) => row.data === undefined || row.data.blocked_reason !== null);
  const withItems = ready.filter(
    (row) =>
      row.data !== undefined &&
      deletable(row.data.characters).length + deletable(row.data.environments).length > 0,
  );
  const outcomes = run.data;

  function close() {
    const finished = outcomes !== undefined;
    run.reset();
    setIncludeItems(true);
    setPurgeServer(false);
    onClose();
    if (finished) {
      onFinished();
    }
  }

  function confirm() {
    const jobs: BulkJob[] = ready.map((row) => {
      const data = row.data as ProjectDeletionPreview;
      return {
        key: String(row.project.id),
        label: row.project.name,
        run: () =>
          requestDeleteProject(row.project.id, {
            characterIds: includeItems ? deletable(data.characters).map((i) => i.library_id) : [],
            environmentIds: includeItems
              ? deletable(data.environments).map((i) => i.library_id)
              : [],
            purgeServer,
          }),
      };
    });
    run.mutate(jobs);
  }

  return (
    <Modal
      opened={projects !== null}
      onClose={close}
      title={`Delete ${list.length} project${list.length === 1 ? "" : "s"}?`}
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
                  This deletes {ready.length} project{ready.length === 1 ? "" : "s"} with their
                  stories, scenes, shots, takes and files. It cannot be undone.
                </Text>
                <List size="sm">
                  {ready.map((row) => (
                    <List.Item key={row.project.id}>{row.project.name}</List.Item>
                  ))}
                </List>
              </>
            )}

            {skipped.length > 0 && !loading && (
              <Alert color="red" title="These will be skipped">
                <List size="sm">
                  {skipped.map((row) => (
                    <List.Item key={row.project.id}>
                      {row.project.name}:{" "}
                      {row.data?.blocked_reason ??
                        (row.query?.error ? describeError(row.query.error) : "Not loaded.")}
                    </List.Item>
                  ))}
                </List>
              </Alert>
            )}

            {withItems.length > 0 && (
              <Stack gap="xs">
                <Checkbox
                  checked={includeItems}
                  onChange={(event) => setIncludeItems(event.currentTarget.checked)}
                  disabled={run.isPending}
                  label="Also delete the characters and environments these projects created"
                  description="Only what a project made itself. What it merely used stays in the library: delete that in the Laboratory."
                />
                <Stack gap={4} pl="md">
                  {withItems.map((row) => {
                    const data = row.data as ProjectDeletionPreview;
                    const items = [...deletable(data.characters), ...deletable(data.environments)];
                    const shared = items.filter((item) => item.other_projects.length > 0);
                    return (
                      <div key={row.project.id}>
                        <Text size="sm" fw={600}>
                          {row.project.name}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {items.map((item) => item.name).join(", ")}
                        </Text>
                        {includeItems && shared.length > 0 && (
                          <Text size="xs" c="orange">
                            Also used by other projects, which will be flagged:{" "}
                            {shared
                              .map((item) => `${item.name} (${item.other_projects.join(", ")})`)
                              .join("; ")}
                            .
                          </Text>
                        )}
                      </div>
                    );
                  })}
                </Stack>
              </Stack>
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
                Delete {ready.length} project{ready.length === 1 ? "" : "s"}
              </Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
