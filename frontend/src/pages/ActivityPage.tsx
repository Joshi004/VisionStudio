import { useEffect, useMemo, useRef, useState } from "react";
import {
  Anchor,
  Button,
  Group,
  MultiSelect,
  Pagination,
  Select,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "react-router";

import { loadAllJobs, useJobsPage, type JobSummary } from "../api/jobs";
import { isJobActive } from "../api/polling";
import { useProjects } from "../api/projects";
import { ErrorState } from "../ui/ErrorState";
import { SkeletonRows } from "../ui/Skeletons";
import { EmptyState } from "../ui/EmptyState";
import { Icons } from "../ui/icons";
import { JobActions } from "../components/jobs/JobActions";
import { JobDetailDrawer } from "../components/jobs/JobDetailDrawer";
import { JobStatusBadge } from "../components/jobs/JobStatusBadge";
import { PoolCapacityPanel } from "../components/jobs/PoolCapacityPanel";
import { JobBulkActions } from "../components/jobs/JobBulkActions";
import { SchedulerHealthPanel } from "../components/jobs/SchedulerHealthPanel";
import {
  JOB_STATUSES,
  elapsedText,
  isJobStatus,
  isJobType,
  jobTypeLabel,
  jobTypeOptions,
  labPathFor,
  priorityText,
  showsPhase,
} from "../components/jobs/jobFormat";
import { useActivityFilters } from "../components/jobs/useActivityFilters";
import { useNow } from "../hooks/useNow";
import { usePageTitle } from "../hooks/usePageTitle";
import { TimeAgo } from "../ui/TimeAgo";
import {
  SelectAllHeader,
  SelectionCheckbox,
  selectableRowProps,
  useListKeyboard,
  useSelection,
} from "../ui/selection";

function firstLine(text: string | null): string {
  if (!text) {
    return "";
  }
  return text.split("\n", 1)[0];
}

const PAGE_SIZE = 50;

/** The project filter's choice for the jobs of the labs, above the projects. */
const LAB_OPTION = { value: "lab", label: "Labs (no project)" };

const TYPE_OPTIONS = jobTypeOptions();

function jobKey(job: JobSummary): number {
  return job.id;
}

export function ActivityPage() {
  const [openJobId, setOpenJobId] = useState<number | null>(null);
  const { filter, page, hasFilters, setProject, setStatuses, setTypes, setPage, clear } =
    useActivityFilters();

  const projects = useProjects();
  const { data, isLoading, isError, error, dataUpdatedAt, refetch, isRefetching } = useJobsPage(
    filter,
    page,
    PAGE_SIZE,
  );
  usePageTitle("Activity");
  const jobs = data?.jobs;
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  // If the jobs of the page are gone (a smaller list after a change, or a page number typed in
  // the address that is too high), go to the last page.
  useEffect(() => {
    if (data && page > pageCount) {
      setPage(pageCount);
    }
  }, [data, page, pageCount, setPage]);
  // The selection survives a filter or page change (§4.10): what is hidden stays selected, and the
  // bulk bar counts it. The jobs are kept as last seen, so the actions know what applies.
  const ids = useMemo(() => (jobs ?? []).map(jobKey), [jobs]);
  const selection = useSelection<number, JobSummary>({ orderedKeys: ids, items: jobs, keyOf: jobKey });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: ids, containerRef, selection, onOpen: setOpenJobId });
  const selectAll = {
    total: data?.total ?? 0,
    onSelect: async () => {
      const all = await loadAllJobs(filter);
      selection.add(all.map(jobKey), all);
    },
  };
  // Elapsed times are worked out from the stored times and the clock, which ticks once a
  // second while any job in the list is waiting or running.
  const now = useNow(jobs?.some(isJobActive) ?? false, dataUpdatedAt);

  return (
    <Stack gap="md" ref={containerRef}>
      <Title order={2}>Activity</Title>

      <Group align="flex-end" gap="sm">
        <Select
          aria-label="Filter by project"
          placeholder="All projects"
          clearable
          data={[
            LAB_OPTION,
            ...(projects.data ?? []).map((project) => ({
              value: String(project.id),
              label: project.name,
            })),
          ]}
          value={filter.project === null ? null : String(filter.project)}
          onChange={(value) => {
            if (value === null) {
              setProject(null);
            } else if (value === LAB_OPTION.value) {
              setProject("lab");
            } else {
              setProject(Number(value));
            }
          }}
          w={240}
        />
        <MultiSelect
          aria-label="Filter by status"
          placeholder={filter.statuses.length === 0 ? "All statuses" : undefined}
          clearable
          data={JOB_STATUSES}
          value={filter.statuses}
          onChange={(values) => setStatuses(values.filter(isJobStatus))}
          w={260}
        />
        <MultiSelect
          aria-label="Filter by job type"
          placeholder={filter.types.length === 0 ? "All job types" : undefined}
          searchable
          clearable
          nothingFoundMessage="No such job type"
          data={TYPE_OPTIONS}
          value={filter.types}
          onChange={(values) => setTypes(values.filter(isJobType))}
          w={320}
        />
        {hasFilters && (
          <Button variant="default" onClick={clear}>
            Clear filters
          </Button>
        )}
      </Group>

      <PoolCapacityPanel />
      <SchedulerHealthPanel />

      {isLoading && <SkeletonRows count={10} />}

      {isError && (
        <ErrorState
          title="Could not load the jobs"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      {jobs && jobs.length === 0 && page === 1 && (
        <EmptyState
          icon={Icons.activity}
          title={hasFilters ? "No jobs match these filters" : "No jobs yet"}
          description={
            hasFilters ? "Clear the filters to see every job." : "Jobs appear here as soon as a step starts one."
          }
          action={
            hasFilters ? (
              <Button variant="default" onClick={clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      )}

      {jobs && jobs.length > 0 && (
        <Table.ScrollContainer minWidth={900}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th w={40}>
                  <SelectAllHeader selection={selection} noun="jobs on this page" compact />
                </Table.Th>
                <Table.Th>Job</Table.Th>
                <Table.Th>Type</Table.Th>
                <Table.Th>Project</Table.Th>
                <Table.Th>Status</Table.Th>
                <Table.Th>Created</Table.Th>
                <Table.Th>Time</Table.Th>
                <Table.Th>Error</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {jobs.map((job) => (
                <Table.Tr
                  key={job.id}
                  onClick={() => setOpenJobId(job.id)}
                  style={{ cursor: "pointer" }}
                  {...selectableRowProps(selection, job.id, { focused: keyboard.focusedKey === job.id })}
                >
                  {/* A click beside the box does not open the job either. */}
                  <Table.Td onClick={(event) => event.stopPropagation()}>
                    <SelectionCheckbox selection={selection} itemKey={job.id} label={`job ${job.id}`} />
                  </Table.Td>
                  <Table.Td>{job.id}</Table.Td>
                  <Table.Td>{jobTypeLabel(job.type)}</Table.Td>
                  <Table.Td>
                    {job.project_id === null ? (
                      // The Lab's jobs belong to no project.
                      <Anchor
                        component={Link}
                        to={labPathFor(job.type)}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {job.project_name}
                      </Anchor>
                    ) : (
                      <Anchor
                        component={Link}
                        to={`/projects/${job.project_id}`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {job.project_name}
                      </Anchor>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <JobStatusBadge job={job} />
                    {showsPhase(job.status) && priorityText(job) !== "" && (
                      <Text size="xs" c="dimmed">
                        {priorityText(job)}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <TimeAgo time={job.created_at} c="inherit" />
                  </Table.Td>
                  <Table.Td>{elapsedText(job, now)}</Table.Td>
                  <Table.Td maw={260}>
                    <Text size="sm" c="red" truncate="end">
                      {firstLine(job.error)}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap">
                      <JobActions job={job} />
                      <Button
                        size="compact-xs"
                        variant="default"
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenJobId(job.id);
                        }}
                      >
                        Details
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}

      {pageCount > 1 && (
        <Group justify="center">
          <Pagination total={pageCount} value={page} onChange={setPage} />
        </Group>
      )}

      <JobDetailDrawer jobId={openJobId} onClose={() => setOpenJobId(null)} />
      <JobBulkActions selection={selection} selected={selection.items} selectAll={selectAll} />
    </Stack>
  );
}
