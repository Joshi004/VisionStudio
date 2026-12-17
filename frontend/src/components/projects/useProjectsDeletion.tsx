import { useState } from "react";
import { Checkbox, Stack, Text } from "@mantine/core";
import { useQueries, useQueryClient } from "@tanstack/react-query";

import {
  projectDeletionPreviewQuery,
  refreshAfterDeletion,
  requestDeleteProject,
  type DeletionItem,
  type ProjectDeletionPreview,
} from "../../api/deletion";
import { ApiError, describeError } from "../../api/errors";
import type { DeleteDialogProps } from "../../ui/selection";
import { SERVER_CLEANUP_CHOICE } from "../library/serverCleanup";

const INCLUDE_ITEMS = "includeItems";

/** The items of the project that go with it: the ones it made itself that can be deleted now. */
function deletable(items: DeletionItem[]): DeletionItem[] {
  return items.filter((item) => item.owned && item.blocked_reason === null);
}

type UseProjectsDeletionOptions = {
  /** The projects to delete, or null while the dialog is closed. */
  projects: { id: number; name: string }[] | null;
  onClose: () => void;
  /** After a run, when the dialog closes, with the ids of the projects that were deleted. */
  onFinished?: (deletedIds: number[]) => void;
};

/**
 * The `DeleteDialog` of several projects. A project with work running is kept, with the reason.
 * One box decides whether the characters and environments the projects made themselves go too
 * (ticked at first); anything the projects only used stays in the library.
 */
export function useProjectsDeletion({
  projects,
  onClose,
  onFinished,
}: UseProjectsDeletionOptions): DeleteDialogProps {
  const queryClient = useQueryClient();
  // Once a run has started the projects are going: their previews are not read again.
  const [frozen, setFrozen] = useState(false);
  const list = projects ?? [];
  const previews = useQueries({
    queries: list.map((project) => ({
      ...projectDeletionPreviewQuery(project.id),
      enabled: !frozen,
    })),
  });
  const rows = list.map((project, index) => ({
    project,
    query: previews[index],
    data: previews[index]?.data as ProjectDeletionPreview | undefined,
  }));
  const loading = !frozen && previews.some((query) => query.isLoading);
  const withItems = rows.filter(
    (row) =>
      row.data !== undefined &&
      row.data.blocked_reason === null &&
      deletable(row.data.characters).length + deletable(row.data.environments).length > 0,
  );

  return {
    opened: projects !== null,
    onClose: () => {
      setFrozen(false);
      onClose();
    },
    noun: ["project", "projects"],
    loading,
    items: rows.map((row) => ({
      key: String(row.project.id),
      label: row.project.name,
      blockedReason:
        row.data?.blocked_reason ??
        (row.query?.error ? describeError(row.query.error) : row.data === undefined ? "Not loaded." : null),
    })),
    description: (count) =>
      `This deletes ${count} ${count === 1 ? "project" : "projects"} with their stories, scenes, shots, takes and files. It cannot be undone.`,
    choices: [
      { id: INCLUDE_ITEMS, label: "", defaultChecked: true, hidden: true },
      SERVER_CLEANUP_CHOICE,
    ],
    children: (choices, setChoice) =>
      withItems.length > 0 && (
        <Stack gap="xs">
          <Checkbox
            checked={choices[INCLUDE_ITEMS]}
            onChange={(event) => setChoice(INCLUDE_ITEMS, event.currentTarget.checked)}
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
                  {choices[INCLUDE_ITEMS] && shared.length > 0 && (
                    <Text size="xs" c="orange">
                      Also used by other projects, which will be flagged:{" "}
                      {shared.map((item) => `${item.name} (${item.other_projects.join(", ")})`).join("; ")}.
                    </Text>
                  )}
                </div>
              );
            })}
          </Stack>
        </Stack>
      ),
    deleteItem: (key, choices) => {
      const row = rows.find((each) => String(each.project.id) === key);
      const data = row?.data;
      if (row === undefined || data === undefined) {
        return Promise.reject(new ApiError("The project could not be checked, so it was kept.", 0));
      }
      const include = choices[INCLUDE_ITEMS];
      return requestDeleteProject(row.project.id, {
        characterIds: include ? deletable(data.characters).map((item) => item.library_id) : [],
        environmentIds: include ? deletable(data.environments).map((item) => item.library_id) : [],
        purgeServer: choices[SERVER_CLEANUP_CHOICE.id],
      });
    },
    onRunStart: () => setFrozen(true),
    onSettled: () => void refreshAfterDeletion(queryClient),
    onFinished: (keys) => onFinished?.(keys.map(Number)),
  };
}
