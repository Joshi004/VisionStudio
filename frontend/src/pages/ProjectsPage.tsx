import {
  Anchor,
  Badge,
  Button,
  Checkbox,
  Group,
  Pagination,
  Stack,
  Table,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useState } from "react";
import { Link } from "react-router";

import { useProjectsPage } from "../api/projects";
import { EmptyState } from "../ui/EmptyState";
import { ICON_SIZE, Icons } from "../ui/icons";
import { QueryState } from "../ui/QueryState";
import { SkeletonRows } from "../ui/Skeletons";
import { BulkSelectionBar } from "../components/bulk/BulkSelectionBar";
import { useSelection } from "../hooks/useSelection";
import { BulkDeleteProjectsModal } from "../components/projects/BulkDeleteProjectsModal";
import { CreateProjectModal } from "../components/projects/CreateProjectModal";
import { DeleteProjectModal } from "../components/projects/DeleteProjectModal";
import { capitalise } from "../format";
import { usePageTitle } from "../hooks/usePageTitle";
import { TimeAgo } from "../ui/TimeAgo";

const PAGE_SIZE = 20;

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
  const selection = useSelection();
  const [bulkDeleting, setBulkDeleting] = useState<{ id: number; name: string }[] | null>(null);

  function changePage(next: number) {
    // What was ticked on one page is not carried to another.
    selection.clear();
    setPage(next);
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Projects</Title>
        <Group gap="md">
          {projects && projects.length > 0 && (
            <BulkSelectionBar
              selection={selection}
              shownIds={projects.map((project) => project.id)}
              onDelete={() =>
                setBulkDeleting(projects.filter((project) => selection.selected.has(project.id)))
              }
            />
          )}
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
                {selection.selecting && (
                  <Table.Th w={40}>
                    <Checkbox
                      aria-label="Select every project on this page"
                      checked={projects.every((project) => selection.selected.has(project.id))}
                      indeterminate={
                        projects.some((project) => selection.selected.has(project.id)) &&
                        !projects.every((project) => selection.selected.has(project.id))
                      }
                      onChange={(event) =>
                        selection.set(
                          event.currentTarget.checked ? projects.map((project) => project.id) : [],
                        )
                      }
                    />
                  </Table.Th>
                )}
                <Table.Th>Name</Table.Th>
                <Table.Th>Orientation</Table.Th>
                <Table.Th>Created</Table.Th>
                <Table.Th>Story</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {projects.map((project) => (
                <Table.Tr key={project.id}>
                  {selection.selecting && (
                    <Table.Td>
                      <Checkbox
                        aria-label={`Select ${project.name}`}
                        checked={selection.selected.has(project.id)}
                        onChange={() => selection.toggle(project.id)}
                      />
                    </Table.Td>
                  )}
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
          <Pagination total={pageCount} value={page} onChange={changePage} />
        </Group>
      )}

      <CreateProjectModal opened={modalOpened} onClose={modal.close} />
      <DeleteProjectModal project={toDelete} onClose={() => setToDelete(null)} />
      <BulkDeleteProjectsModal
        projects={bulkDeleting}
        onClose={() => setBulkDeleting(null)}
        onFinished={selection.stop}
      />
    </Stack>
  );
}
