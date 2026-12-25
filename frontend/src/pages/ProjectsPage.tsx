import {
  Button,
  CloseButton,
  Group,
  Select,
  SegmentedControl,
  SimpleGrid,
  Stack,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { useDisclosure, useLocalStorage } from "@mantine/hooks";
import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { useProjectsOverview, type ProjectSummary } from "../api/projects";
import { EmptyState } from "../ui/EmptyState";
import { FilterChips } from "../ui/FilterChips";
import { ICON_SIZE, Icons } from "../ui/icons";
import { PageHeader } from "../ui/PageHeader";
import { QueryState } from "../ui/QueryState";
import { SkeletonCards, SkeletonRows } from "../ui/Skeletons";
import { useUrlState } from "../ui/useUrlState";
import { BulkActionBar, DeleteDialog, useListKeyboard, useSelection } from "../ui/selection";
import { useProjectsDeletion } from "../components/projects/useProjectsDeletion";
import { CreateProjectModal } from "../components/projects/CreateProjectModal";
import { DeleteProjectModal } from "../components/projects/DeleteProjectModal";
import { PROJECT_KINDS } from "../components/projects/projectKinds";
import { ProjectCard } from "../components/projects/home/ProjectCard";
import { ProjectsTable } from "../components/projects/home/ProjectsTable";
import {
  PROJECTS_URL,
  SORTS,
  SORT_LABELS,
  STATE_FILTERS,
  STATE_LABELS,
  viewProjects,
  type KindFilter,
  type ProjectSort,
} from "../components/projects/home/projectsFilter";
import { usePageTitle } from "../hooks/usePageTitle";

type ProjectsLayout = "cards" | "table";

const KIND_OPTIONS = [
  { value: "all", label: "All kinds" },
  ...PROJECT_KINDS.map((kind) => ({ value: kind.value, label: kind.label })),
];
const SORT_OPTIONS = SORTS.map((sort) => ({ value: sort, label: SORT_LABELS[sort] }));
const NO_PROJECTS: ProjectSummary[] = [];

function projectKey(project: ProjectSummary): number {
  return project.id;
}

/**
 * The projects home (§4.6, UX-011): every project as a card (or a table row) with its picture,
 * kind, progress, what needs the owner and its last activity. Search, filters and sort live in
 * the address; the cards-or-table choice is remembered in the browser.
 */
export function ProjectsPage() {
  usePageTitle("Projects");
  const overview = useProjectsOverview();
  const projects = overview.data ?? NO_PROJECTS;
  const [url, setUrl] = useUrlState(PROJECTS_URL);
  const [layout, setLayout] = useLocalStorage<ProjectsLayout>({
    key: "visionaistd.projectsLayout",
    defaultValue: "cards",
    getInitialValueInEffect: false,
  });
  const view = useMemo(() => viewProjects(projects, url), [projects, url]);
  const filtered = url.q !== "" || url.kind !== "all" || url.state !== "all";

  const [creating, creation] = useDisclosure(false);
  const [toDelete, setToDelete] = useState<{ id: number; name: string } | null>(null);
  const navigate = useNavigate();
  const open = (project: ProjectSummary) => void navigate(`/projects/${project.id}`);

  const shownIds = useMemo(() => view.shown.map(projectKey), [view.shown]);
  const allIds = useMemo(() => projects.map(projectKey), [projects]);
  // What the search or a filter hides stays selected, counted as hidden.
  const selection = useSelection<number, ProjectSummary>({
    orderedKeys: shownIds,
    knownKeys: allIds,
    items: projects,
    keyOf: projectKey,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({
    keys: shownIds,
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
  const askDelete = (project: ProjectSummary) => setToDelete({ id: project.id, name: project.name });

  const newProjectButton = (
    <Button leftSection={<Icons.add size={ICON_SIZE.button} />} onClick={creation.open}>
      New project
    </Button>
  );
  const showToolbar = overview.isLoading || projects.length > 0;

  return (
    <Stack gap="md" ref={containerRef}>
      <PageHeader title="Projects" icon={Icons.projects} actions={newProjectButton} />

      {showToolbar && (
        <Group justify="space-between" gap="sm" align="center">
          <Group gap="sm" align="center">
            <TextInput
              aria-label="Search projects"
              placeholder="Search projects…"
              leftSection={<Icons.search size={ICON_SIZE.button} />}
              rightSection={
                url.q !== "" ? (
                  <CloseButton size="sm" aria-label="Clear the search" onClick={() => setUrl({ q: "" })} />
                ) : null
              }
              value={url.q}
              onChange={(event) => setUrl({ q: event.currentTarget.value })}
              w={220}
            />
            <Select
              aria-label="Kind"
              data={KIND_OPTIONS}
              value={url.kind}
              onChange={(value) => setUrl({ kind: (value ?? "all") as KindFilter })}
              allowDeselect={false}
              w={140}
            />
            <FilterChips
              label="Filter the projects by state"
              value={url.state}
              onChange={(state) => setUrl({ state })}
              loading={overview.isLoading}
              options={STATE_FILTERS.map((state) => ({
                value: state,
                label: STATE_LABELS[state],
                count: view.stateCounts[state],
              }))}
            />
          </Group>
          <Group gap="sm" align="center">
            <Select
              aria-label="Sort"
              data={SORT_OPTIONS}
              value={url.sort}
              onChange={(value) => setUrl({ sort: (value ?? "activity") as ProjectSort })}
              allowDeselect={false}
              leftSection={<Icons.sort size={ICON_SIZE.button} />}
              w={170}
            />
            <SegmentedControl
              aria-label="Show the projects as"
              value={layout}
              onChange={(value) => setLayout(value as ProjectsLayout)}
              data={[
                {
                  value: "cards",
                  label: (
                    <Tooltip label="Cards">
                      <span style={{ display: "flex" }} aria-label="Cards">
                        <Icons.viewCards size={ICON_SIZE.button} />
                      </span>
                    </Tooltip>
                  ),
                },
                {
                  value: "table",
                  label: (
                    <Tooltip label="Table">
                      <span style={{ display: "flex" }} aria-label="Table">
                        <Icons.viewTable size={ICON_SIZE.button} />
                      </span>
                    </Tooltip>
                  ),
                },
              ]}
            />
          </Group>
        </Group>
      )}

      <QueryState
        query={overview}
        errorTitle="Could not load the projects"
        skeleton={
          layout === "cards" ? (
            <SkeletonCards count={8} cols={4} mediaRatio={16 / 9} lines={3} />
          ) : (
            <SkeletonRows count={8} withLeading />
          )
        }
        isEmpty={(loaded) => loaded.length === 0}
        empty={
          <EmptyState
            icon={Icons.projects}
            title="No projects yet"
            description="A project holds one video: its story, its steps and everything made for it."
            action={newProjectButton}
          />
        }
      >
        {() =>
          view.shown.length === 0 ? (
            <EmptyState
              icon={Icons.search}
              title="No projects match"
              description={
                url.q !== ""
                  ? `No project's name contains “${url.q.trim()}” with these filters.`
                  : "No project fits these filters."
              }
              action={
                filtered && (
                  <Button variant="default" onClick={() => setUrl({ q: "", kind: "all", state: "all" })}>
                    Clear the search and filters
                  </Button>
                )
              }
            />
          ) : layout === "cards" ? (
            <SimpleGrid cols={{ base: 1, xs: 2, md: 3, xl: 4 }} spacing="md" verticalSpacing="md">
              {view.shown.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  selection={selection}
                  focused={keyboard.focusedKey === project.id}
                  onOpen={open}
                  onDelete={askDelete}
                />
              ))}
            </SimpleGrid>
          ) : (
            <ProjectsTable
              projects={view.shown}
              selection={selection}
              focusedKey={keyboard.focusedKey}
              onOpen={open}
              onDelete={askDelete}
            />
          )
        }
      </QueryState>

      <CreateProjectModal opened={creating} onClose={creation.close} />
      <DeleteProjectModal project={toDelete} onClose={() => setToDelete(null)} />
      <BulkActionBar
        selection={selection}
        hiddenHint="Hidden by the search or a filter. Actions apply to them too."
        actions={[
          {
            id: "delete",
            label: "Delete…",
            icon: Icons.delete,
            destructive: true,
            onRun: () => setBulkDeleting(selection.items.map((project) => ({ id: project.id, name: project.name }))),
          },
        ]}
      />
      <DeleteDialog {...deletion} />
    </Stack>
  );
}
