import { Fragment, useEffect, useMemo, useRef } from "react";
import {
  Anchor,
  Button,
  Group,
  Pagination,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  Tooltip,
} from "@mantine/core";
import { Link } from "react-router";

import { loadAllJobs, useJobCounts, useJobsPage, type JobSummary, type JobType } from "../api/jobs";
import { isJobActive } from "../api/polling";
import { useProjects } from "../api/projects";
import { ErrorState } from "../ui/ErrorState";
import { SkeletonRows } from "../ui/Skeletons";
import { EmptyState } from "../ui/EmptyState";
import { FilterMenu, type FilterMenuOption } from "../ui/FilterMenu";
import { PageHeader } from "../ui/PageHeader";
import { ICON_SIZE, Icons } from "../ui/icons";
import { WorkspaceInspector } from "../components/board/Inspector";
import { jobItem, useInspector } from "../components/board/useInspector";
import { JobActions } from "../components/jobs/JobActions";
import { JobStatusBadge } from "../components/jobs/JobStatusBadge";
import { JobBulkActions } from "../components/jobs/JobBulkActions";
import {
  elapsedText,
  jobOwnerPath,
  jobTypeLabel,
  jobTypeOptions,
  priorityText,
  showsPhase,
} from "../components/jobs/jobFormat";
import {
  anyWaitsForSlot,
  queuePlaceDetail,
  queuePlaceText,
  useQueuePositions,
  type QueuePosition,
} from "../components/jobs/queuePosition";
import { ACTIVITY_TABS, useActivityFilters, type ActivityTab } from "../components/jobs/useActivityFilters";
import classes from "../components/jobs/activity.module.css";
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

const PAGE_SIZE = 50;

/** The project filter's value for the jobs of the labs, which belong to no project. */
const LAB_VALUE = "lab";

const TAB_LABELS: Record<ActivityTab, string> = {
  running: "Running",
  queued: "Queued",
  failed: "Failed",
  all: "All",
};

const TYPE_OPTIONS: FilterMenuOption<JobType>[] = jobTypeOptions();

const numberFormat = new Intl.NumberFormat("en-GB");

function firstLine(text: string | null): string {
  return text ? text.split("\n", 1)[0] : "";
}

function jobKey(job: JobSummary): number {
  return job.id;
}

/** The empty list's words: what the tab holds, or that the filters hide everything. */
function emptyWords(tab: ActivityTab, hasFilters: boolean): { title: string; description: string } {
  if (hasFilters) {
    return { title: "No jobs match these filters", description: "Clear the filters to see every job." };
  }
  switch (tab) {
    case "running":
      return { title: "Nothing is running", description: "Jobs show here while they work." };
    case "queued":
      return { title: "Nothing is waiting", description: "Jobs show here while they wait for a free slot." };
    case "failed":
      return { title: "No failed jobs", description: "A job that fails shows here with what went wrong." };
    default:
      return { title: "No jobs yet", description: "Jobs appear here as soon as a step starts one." };
  }
}

type JobGroup = { key: string; name: string; path: string; jobs: JobSummary[] };

/** The page's jobs under their project (or the labs), the group of the newest job first. */
function groupByProject(jobs: JobSummary[]): JobGroup[] {
  const groups = new Map<string, JobGroup>();
  for (const job of jobs) {
    const key = job.project_id === null ? LAB_VALUE : String(job.project_id);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        name: job.project_id === null ? "Labs" : job.project_name,
        path: job.project_id === null ? "/lab" : `/projects/${job.project_id}`,
        jobs: [],
      };
      groups.set(key, group);
    }
    group.jobs.push(job);
  }
  return [...groups.values()];
}

/** Under the status: the place in line of a waiting job, or the remote server's priority. */
function QueueLine({ job, position }: { job: JobSummary; position: QueuePosition | undefined }) {
  const priority = showsPhase(job.status) ? priorityText(job) : "";
  if (!position && priority === "") {
    return null;
  }
  return (
    <Text size="xs" c="dimmed" mt={2}>
      {position && (
        <Tooltip label={queuePlaceDetail(position)} multiline w={280}>
          <span className={classes.queuePlace}>{queuePlaceText(position)}</span>
        </Tooltip>
      )}
      {position && priority !== "" && " · "}
      {priority}
    </Text>
  );
}

export function ActivityPage() {
  usePageTitle("Activity");
  const inspector = useInspector();
  const {
    tab,
    filter,
    scope,
    page,
    groupByProject: grouped,
    hasFilters,
    setTab,
    setProject,
    setTypes,
    setGroupByProject,
    setPage,
    clear,
  } = useActivityFilters();

  const projects = useProjects();
  const counts = useJobCounts(scope);
  const { data, isLoading, isError, error, dataUpdatedAt, refetch, isRefetching } = useJobsPage(
    filter,
    page,
    PAGE_SIZE,
  );
  const jobs = data?.jobs;
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // If the jobs of the page are gone (a smaller list after a change, or a page number typed in
  // the address that is too high), go to the last page.
  useEffect(() => {
    if (data && page > pageCount) {
      setPage(pageCount);
    }
  }, [data, page, pageCount, setPage]);

  // One project shown: grouping would draw one heading over every row.
  const showGroups = grouped && filter.project === null;
  const groups = useMemo(() => (jobs && showGroups ? groupByProject(jobs) : null), [jobs, showGroups]);
  // The keys in the order they are drawn, so J/K and Shift-click follow the screen.
  const ids = useMemo(
    () => (groups ? groups.flatMap((group) => group.jobs.map(jobKey)) : (jobs ?? []).map(jobKey)),
    [groups, jobs],
  );

  // The selection survives a tab, filter or page change (§4.10): what is hidden stays selected,
  // and the bulk bar counts it. The jobs are kept as last seen, so the actions know what applies.
  const selection = useSelection<number, JobSummary>({ orderedKeys: ids, items: jobs, keyOf: jobKey });
  const containerRef = useRef<HTMLDivElement>(null);
  const openJob = (id: number) => inspector.open(jobItem(id));
  const keyboard = useListKeyboard({ keys: ids, containerRef, selection, onOpen: openJob });
  const selectAll = {
    total,
    onSelect: async () => {
      const all = await loadAllJobs(filter);
      selection.add(all.map(jobKey), all);
    },
  };

  const positions = useQueuePositions(anyWaitsForSlot(jobs));
  // Elapsed times are worked out from the stored times and the clock, which ticks once a
  // second while any job in the list is waiting or running.
  const now = useNow(jobs?.some(isJobActive) ?? false, dataUpdatedAt);
  const openJobId = inspector.item?.startsWith("job:") ? Number(inspector.item.slice(4)) : null;

  const projectOptions = useMemo<FilterMenuOption<string>[]>(
    () => [
      { value: LAB_VALUE, label: "Labs (no project)" },
      ...(projects.data ?? []).map((project) => ({
        value: String(project.id),
        label: project.name,
        group: "Projects",
      })),
    ],
    [projects.data],
  );
  const showProjectColumn = !showGroups && filter.project === null;
  const columns = showProjectColumn ? 7 : 6;
  const empty = emptyWords(tab, hasFilters);
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(total, page * PAGE_SIZE);

  const renderRow = (job: JobSummary) => (
    <Table.Tr
      key={job.id}
      onClick={() => openJob(job.id)}
      data-open={job.id === openJobId || undefined}
      {...selectableRowProps(selection, job.id, {
        focused: keyboard.focusedKey === job.id,
        className: classes.row,
      })}
    >
      {/* A click beside the box does not open the job either. */}
      <Table.Td onClick={(event) => event.stopPropagation()}>
        <SelectionCheckbox selection={selection} itemKey={job.id} label={`job ${job.id}`} />
      </Table.Td>
      <Table.Td className={classes.jobCell}>
        <Text size="sm" fw={500} truncate="end">
          {jobTypeLabel(job.type)}
        </Text>
        <Text size="xs" c="dimmed" className={classes.jobId}>
          Job {job.id}
          {job.attempt > 1 ? ` · attempt ${job.attempt}` : ""}
        </Text>
        {job.error && (
          <Tooltip label={firstLine(job.error)} multiline w={360} openDelay={500}>
            <Text size="xs" c="red" truncate="end" className={classes.error}>
              {firstLine(job.error)}
            </Text>
          </Tooltip>
        )}
      </Table.Td>
      {showProjectColumn && (
        <Table.Td className={classes.projectCell}>
          <Anchor
            component={Link}
            to={jobOwnerPath(job)}
            size="sm"
            onClick={(event) => event.stopPropagation()}
            className={classes.truncate}
          >
            {job.project_id === null ? "Lab" : job.project_name}
          </Anchor>
        </Table.Td>
      )}
      <Table.Td>
        <JobStatusBadge job={job} />
        <QueueLine job={job} position={positions.get(job.id)} />
      </Table.Td>
      <Table.Td className={classes.nowrap}>
        <TimeAgo time={job.created_at} c="inherit" />
      </Table.Td>
      <Table.Td className={classes.nowrap}>
        <Text size="sm" c="dimmed">
          {elapsedText(job, now)}
        </Text>
      </Table.Td>
      <Table.Td onClick={(event) => event.stopPropagation()} className={classes.actionsCell}>
        <JobActions job={job} />
      </Table.Td>
    </Table.Tr>
  );

  return (
    <Stack gap="md" ref={containerRef}>
      <PageHeader
        title="Activity"
        icon={Icons.activity}
        description="Every job the app has run, newest first. Click a job for its details."
        actions={
          <Tooltip label="Job capacity, scheduler health and the remote server">
            <Button
              component={Link}
              to="/system"
              variant="default"
              leftSection={<Icons.systemStatus size={ICON_SIZE.button} />}
            >
              System
            </Button>
          </Tooltip>
        }
      />

      <Tabs value={tab} onChange={(value) => value !== null && setTab(value as ActivityTab)}>
        <Tabs.List>
          {ACTIVITY_TABS.map((value) => (
            <Tabs.Tab
              key={value}
              value={value}
              rightSection={
                <span className={classes.tabCount} data-alert={(value === "failed" && (counts.data?.failed ?? 0) > 0) || undefined}>
                  {counts.data ? numberFormat.format(counts.data[value]) : "–"}
                </span>
              }
            >
              {TAB_LABELS[value]}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>

      <Group justify="space-between" gap="sm" align="center">
        <Group gap="xs" align="center">
          <FilterMenu
            name="Project"
            options={projectOptions}
            loading={projects.isLoading}
            searchPlaceholder="Search projects…"
            nothingFound="No such project"
            value={filter.project === null ? null : String(filter.project)}
            onChange={(value) => setProject(value === null ? null : value === LAB_VALUE ? "lab" : Number(value))}
          />
          <FilterMenu
            name="Job type"
            multiple
            options={TYPE_OPTIONS}
            searchPlaceholder="Search job types…"
            nothingFound="No such job type"
            value={filter.types}
            onChange={setTypes}
          />
          {hasFilters && (
            <Button variant="subtle" size="compact-sm" onClick={clear}>
              Clear filters
            </Button>
          )}
        </Group>
        <Tooltip
          label="One project is shown, so there is nothing to group."
          disabled={filter.project === null}
        >
          <div>
            <Switch
              label="Group by project"
              checked={showGroups}
              disabled={filter.project !== null}
              onChange={(event) => setGroupByProject(event.currentTarget.checked)}
            />
          </div>
        </Tooltip>
      </Group>

      {isLoading && <SkeletonRows count={10} />}

      {isError && (
        <ErrorState title="Could not load the jobs" error={error} onRetry={refetch} retrying={isRefetching} />
      )}

      {jobs && jobs.length === 0 && page === 1 && (
        <EmptyState
          icon={Icons.activity}
          title={empty.title}
          description={empty.description}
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
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={40}>
                <SelectAllHeader selection={selection} noun="jobs on this page" compact />
              </Table.Th>
              <Table.Th>Job</Table.Th>
              {showProjectColumn && <Table.Th>Project</Table.Th>}
              <Table.Th>Status</Table.Th>
              <Table.Th>Created</Table.Th>
              <Table.Th>Time</Table.Th>
              <Table.Th aria-label="Actions" />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {groups
              ? groups.map((group) => (
                  <Fragment key={group.key}>
                    <Table.Tr className={classes.groupRow}>
                      <Table.Td colSpan={columns}>
                        <Group gap="xs" wrap="nowrap">
                          <Anchor component={Link} to={group.path} size="sm" fw={600}>
                            {group.name}
                          </Anchor>
                          <Text size="xs" c="dimmed">
                            {group.jobs.length} {group.jobs.length === 1 ? "job" : "jobs"} on this page
                          </Text>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                    {group.jobs.map(renderRow)}
                  </Fragment>
                ))
              : jobs.map(renderRow)}
          </Table.Tbody>
        </Table>
      )}

      {jobs && total > 0 && (
        <Group justify="space-between" align="center">
          <Text size="sm" c="dimmed" className={classes.range}>
            {numberFormat.format(first)}–{numberFormat.format(last)} of {numberFormat.format(total)}{" "}
            {total === 1 ? "job" : "jobs"}
          </Text>
          {pageCount > 1 && <Pagination total={pageCount} value={page} onChange={setPage} />}
        </Group>
      )}

      <WorkspaceInspector docked={false} />
      <JobBulkActions selection={selection} selected={selection.items} selectAll={selectAll} />
    </Stack>
  );
}
