import {
  Anchor,
  Badge,
  Button,
  Group,
  Pagination,
  Stack,
  Table,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";

import { loadAllProjects, useProjectsPage, type ProjectSummary } from "../api/projects";
import { EmptyState } from "../ui/EmptyState";
import { ICON_SIZE, Icons } from "../ui/icons";
import { QueryState } from "../ui/QueryState";
import { SkeletonRows } from "../ui/Skeletons";
import {
  BulkActionBar,
  DeleteDialog,
  SelectAllHeader,
  SelectionCheckbox,
  selectableRowProps,
  useListKeyboard,
  useSelection,
} from "../ui/selection";
import { useProjectsDeletion } from "../components/projects/useProjectsDeletion";
import { CreateProjectModal } from "../components/projects/CreateProjectModal";
import { DeleteProjectModal } from "../components/projects/DeleteProjectModal";
import { capitalise } from "../format";
import { usePageTitle } from "../hooks/usePageTitle";
import { TimeAgo } from "../ui/TimeAgo";

const PAGE_SIZE = 20;

function projectKey(project: ProjectSummary): number {
  return project.id;
}

export function ProjectsPage() {
  const [page, setPage] = useState(1);
  const projectsPage = useProjectsPage(page, PAGE_SIZE);
  const { data } = projectsPage;
  usePageTitle("Projects");
  const projects = data?.projects;
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  // After the last project of the last page is deleted, that page is gone: go to the new last one.
  if (data && page > pageCount) {
    setPage(pageCount);
  }
  const [modalOpened, modal] = useDisclosure(false);
  const [toDelete, setToDelete] = useState<{ id: number; name: string } | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ids = useMemo(() => (projects ?? []).map(projectKey), [projects]);
  // The selection survives a page change: what is on other pages stays selected, counted as hidden.
  const selection = useSelection<number, ProjectSummary>({
    orderedKeys: ids,
    items: projects,
    keyOf: projectKey,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({
    keys: ids,
    containerRef,
    selection,
    onOpen: (id) => void navigate(`/projects/${id}`),
  });
  const [bulkDeleting, setBulkDeleting] = useState<{ id: number; name: string }[] | null>(null);
  const deletion = useProjectsDeletion({
    projects: bulkDeleting,
    onClose: () => setBulkDeleting(null),
    onFinished: (deleted) => selection.remove(deleted),
  });
  const selectAll = {
    total: data?.total ?? 0,
    onSelect: async () => {
      const all = await loadAllProjects(queryClient);
      selection.add(all.map(projectKey), all);
    },
  };

  return (
    <Stack gap="md" ref={containerRef}>
      <Group justify="space-between">
        <Title order={2}>Projects</Title>
        <Group gap="md">
          <Button onClick={modal.open}>New project</Button>
        </Group>
      </Group>

      <QueryState
        query={projectsPage}
        errorTitle="Could not load the projects"
        skeleton={<SkeletonRows count={8} />}
        isEmpty={(loaded) => loaded.projects.length === 0 && page === 1}
        empty={
          <EmptyState
            icon={Icons.projects}
            title="No projects yet"
            description="A project holds one video: its story, its steps and everything made for it."
            action={
              <Button leftSection={<Icons.add size={ICON_SIZE.button} />} onClick={modal.open}>
                New project
              </Button>
            }
          />
        }
      >
        {({ projects }) => (
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th w={40}>
                  <SelectAllHeader selection={selection} noun="projects on this page" compact />
                </Table.Th>
                <Table.Th>Name</Table.Th>
                <Table.Th>Orientation</Table.Th>
                <Table.Th>Created</Table.Th>
                <Table.Th>Story</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {projects.map((project) => (
                <Table.Tr
                  key={project.id}
                  {...selectableRowProps(selection, project.id, {
                    focused: keyboard.focusedKey === project.id,
                  })}
                >
                  <Table.Td>
                    <SelectionCheckbox selection={selection} itemKey={project.id} label={project.name} />
                  </Table.Td>
                  <Table.Td>
                    <Anchor component={Link} to={`/projects/${project.id}`}>
                      {project.name}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>
                    <Badge variant="light">{capitalise(project.orientation)}</Badge>
                  </Table.Td>
                  <Table.Td>
                    <TimeAgo time={project.created_at} c="inherit" />
                  </Table.Td>
                  <Table.Td>{project.has_script ? "Yes" : "No"}</Table.Td>
                  <Table.Td>
                    <Button
                      variant="subtle"
                      color="red"
                      size="compact-sm"
                      onClick={() => setToDelete({ id: project.id, name: project.name })}
                    >
                      Delete
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </QueryState>

      {pageCount > 1 && (
        <Group justify="center">
          <Pagination total={pageCount} value={page} onChange={setPage} />
        </Group>
      )}

      <CreateProjectModal opened={modalOpened} onClose={modal.close} />
      <DeleteProjectModal project={toDelete} onClose={() => setToDelete(null)} />
      <BulkActionBar
        selection={selection}
        hiddenHint="Selected on other pages. Actions apply to them too."
        selectAll={selectAll}
        actions={[
          {
            id: "delete",
            label: "Delete…",
            icon: Icons.delete,
            destructive: true,
            onRun: () =>
              setBulkDeleting(selection.items.map((project) => ({ id: project.id, name: project.name }))),
          },
        ]}
      />
      <DeleteDialog {...deletion} />
    </Stack>
  );
}
