import { useMemo, useRef, type ReactNode } from "react";
import { ActionIcon, CloseButton, Collapse, Menu, ScrollArea, TextInput, Tooltip } from "@mantine/core";
import { Link, useNavigate } from "react-router";

import type { BoardStep, PipelineBoard } from "../../api/pipelineBoard";
import { useProjectCast } from "../../api/projectCast";
import type { ProjectDetail } from "../../api/projects";
import { FilterChips } from "../../ui/FilterChips";
import { ICON_SIZE, Icons, type AppIcon } from "../../ui/icons";
import { useShortcut } from "../../ui/keyboard";
import { StatusIcon, type StatusKey } from "../../ui/status";
import { KEY_SCOPES } from "../shell/keyboardMap";
import {
  GROUP_ICONS,
  PROJECT_ITEMS,
  PUBLISH_ITEMS,
  PUBLISH_LABEL,
  overviewPath,
  stepPath,
  type WorkspaceItem,
} from "./boardSteps";
import {
  RAIL_FILTERS,
  boardProgress,
  filterCounts,
  matchesFilter,
  matchesSearch,
  railGroups,
  stepDetail,
  stepStatus,
  type RailGroup,
} from "./railModel";
import { PUBLISH_GROUP, useRailState } from "./useRailState";
import classes from "./workspace.module.css";

export type StepRailProps = {
  project: ProjectDetail;
  board: PipelineBoard;
  /** The open step or project item; null on the Overview. */
  selectedKey: string | null;
  /** The open step holds changes that are not saved. */
  unsaved: boolean;
  /** Folded to icons (the docked rail only). */
  collapsed?: boolean;
  /** Folds or unfolds the docked rail. Left out in the drawer. */
  onToggleCollapsed?: () => void;
  /** Called after a row was chosen: the drawer closes. */
  onNavigate?: () => void;
};

/** The words of a run's mode on the Run item, with its status key. Nothing while idle. */
function runItemStatus(board: PipelineBoard): { status: StatusKey; label: string } | null {
  switch (board.mode) {
    case "pipeline_running":
      return { status: "running", label: "Running" };
    case "pipeline_paused":
      return { status: "paused", label: "Paused" };
    case "pipeline_waiting":
      return { status: "needs_you", label: "Needs you" };
    case "pipeline_review":
      return { status: "needs_you", label: "Review point" };
    default:
      return null;
  }
}

function wordCount(text: string | null): number {
  return text === null ? 0 : text.split(/\s+/).filter(Boolean).length;
}

type RowProps = {
  to: string;
  active: boolean;
  icon: ReactNode;
  label: string;
  aside?: ReactNode;
  detail?: string;
  detailTone?: "orange" | "red";
  off?: boolean;
  onNavigate?: () => void;
};

/** One line: an icon, the label and a count on the right; a second line when there is more. */
function RailRow({ to, active, icon, label, aside, detail, detailTone, off, onNavigate }: RowProps) {
  return (
    <Link
      to={to}
      className={classes.row}
      data-rail-row
      data-active={active || undefined}
      data-off={off || undefined}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
    >
      <span className={classes.rowIcon}>{icon}</span>
      <span className={classes.rowLabel} title={label}>
        {label}
      </span>
      <span className={classes.rowAside}>{aside}</span>
      {detail !== undefined && detail !== "" && (
        <span className={classes.rowDetail} data-tone={detailTone} title={detail}>
          {detail}
        </span>
      )}
    </Link>
  );
}

function ConceptIcon({ icon: Icon }: { icon: AppIcon }) {
  return <Icon size={ICON_SIZE.button} aria-hidden />;
}

type GroupHeaderProps = {
  label: string;
  open: boolean;
  onToggle: () => void;
  rollup?: ReactNode;
  controls: string;
};

function GroupHeader({ label, open, onToggle, rollup, controls }: GroupHeaderProps) {
  return (
    <button
      type="button"
      className={classes.groupHeader}
      aria-expanded={open}
      aria-controls={controls}
      data-rail-row
      onClick={onToggle}
    >
      <span className={classes.groupChevron}>
        <Icons.collapsed size={ICON_SIZE.inline} aria-hidden />
      </span>
      <span className={classes.groupLabel}>{label}</span>
      {rollup !== undefined && <span className={classes.groupRollup}>{rollup}</span>}
    </button>
  );
}

/** "4/6" and the icon of the group's worst status. */
function GroupRollup({ group }: { group: RailGroup }) {
  return (
    <>
      {group.total > 0 && `${group.done}/${group.total}`}
      {group.worst !== null && <StatusIcon status={group.worst} size={ICON_SIZE.inline} />}
    </>
  );
}

/** Moves the focus to the next or previous row of the list (J/K, ↓/↑). */
function moveFocus(list: HTMLElement | null, by: 1 | -1) {
  if (list === null) {
    return;
  }
  const rows = [...list.querySelectorAll<HTMLElement>("[data-rail-row]")].filter(
    (row) => row.getClientRects().length > 0,
  );
  if (rows.length === 0) {
    return;
  }
  const at = rows.findIndex((row) => row === document.activeElement);
  const current = at === -1 ? rows.findIndex((row) => row.hasAttribute("data-active")) : at;
  const next = current === -1 ? 0 : Math.min(rows.length - 1, Math.max(0, current + by));
  rows[next].focus();
  rows[next].scrollIntoView({ block: "nearest" });
}

/**
 * The project's steps on the left of the workspace (§4.7): search and filter chips at the top,
 * the Overview, the project's items, the steps grouped by stage (a group shows "done of total"
 * and its worst status, and opens by itself when it has work that matters), and Publish at the
 * end. J/K or the arrows move between rows, Enter opens one.
 */
export function StepRail(props: StepRailProps) {
  if (props.collapsed) {
    return <RailIcons {...props} />;
  }
  return <RailFull {...props} />;
}

function RailFull({ project, board, selectedKey, unsaved, onToggleCollapsed, onNavigate }: StepRailProps) {
  const projectId = project.id;
  const groups = useMemo(() => railGroups(board), [board]);
  const selectedGroup = useMemo(() => {
    if (selectedKey === null) {
      return null;
    }
    if (PUBLISH_ITEMS.some((item) => item.key === selectedKey)) {
      return PUBLISH_GROUP;
    }
    return board.steps.find((step) => step.key === selectedKey)?.group ?? null;
  }, [board.steps, selectedKey]);
  const rail = useRailState(projectId, groups, { key: selectedKey, group: selectedGroup });
  const cast = useProjectCast(projectId);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useShortcut(["j", "down"], () => moveFocus(listRef.current, 1), {
    scope: KEY_SCOPES.project,
    description: "Next row of the step rail",
    within: listRef,
  });
  useShortcut(["k", "up"], () => moveFocus(listRef.current, -1), {
    scope: KEY_SCOPES.project,
    description: "Previous row of the step rail",
    within: listRef,
  });

  const counts = filterCounts(board.steps);
  const progress = boardProgress(board);
  const search = rail.search.trim();
  const filtering = rail.filter !== "all" || search !== "";
  const labelOf = (key: string) => board.steps.find((step) => step.key === key)?.label ?? key;
  const nextKey = board.next_keys[0];

  const itemShown = (item: WorkspaceItem) => rail.filter === "all" && matchesSearch(item.label, search);
  const stepShown = (step: BoardStep) => matchesFilter(step, rail.filter) && matchesSearch(step.label, search);

  const shownGroups = groups
    .map((group) => ({ group, steps: group.steps.filter(stepShown) }))
    .filter(({ steps }) => steps.length > 0);
  const projectItems = PROJECT_ITEMS.filter(itemShown);
  const publishItems = PUBLISH_ITEMS.filter(itemShown);
  const nothingShown = shownGroups.length === 0 && projectItems.length === 0 && publishItems.length === 0;

  function itemRow(item: WorkspaceItem): ReactNode {
    const active = selectedKey === item.key;
    let icon: ReactNode = <ConceptIcon icon={item.icon} />;
    let aside: ReactNode = null;
    let detail: string | undefined;
    let detailTone: "orange" | undefined;
    switch (item.key) {
      case "story_text": {
        const words = wordCount(project.script_text);
        aside = words === 0 ? "Empty" : `${words.toLocaleString()} ${words === 1 ? "word" : "words"}`;
        break;
      }
      case "cast": {
        const members = cast.data ? cast.data.characters.length + cast.data.environments.length : null;
        aside = members === null ? null : members === 0 ? "None" : String(members);
        break;
      }
      case "run": {
        const state = runItemStatus(board);
        if (state !== null) {
          icon = <StatusIcon status={state.status} label={state.label} size={ICON_SIZE.button} />;
          aside = state.label;
        }
        break;
      }
      case "out_of_date": {
        if (progress.outOfDate > 0) {
          icon = <StatusIcon status="out_of_date" size={ICON_SIZE.button} />;
          aside = `${progress.outOfDate} ${progress.outOfDate === 1 ? "step" : "steps"}`;
        }
        break;
      }
    }
    if (active && unsaved) {
      detail = "Unsaved changes";
      detailTone = "orange";
    }
    return (
      <RailRow
        key={item.key}
        to={stepPath(projectId, item.key)}
        active={active}
        icon={icon}
        label={item.label}
        aside={aside}
        detail={detail}
        detailTone={detailTone}
        onNavigate={onNavigate}
      />
    );
  }

  function stepRow(step: BoardStep): ReactNode {
    const status = stepStatus(step);
    const active = selectedKey === step.key;
    const reason = status === "problem" || status === "needs_you" ? step.blocked_reason : null;
    let detail = reason ?? stepDetail(step, labelOf);
    let detailTone: "orange" | "red" | undefined =
      reason === null ? undefined : status === "needs_you" ? "orange" : "red";
    if (active && unsaved) {
      detail = "Unsaved changes";
      detailTone = "orange";
    }
    const count = status === "done" && step.total > 1 ? step.total.toLocaleString() : null;
    return (
      <RailRow
        key={step.key}
        to={stepPath(projectId, step.key)}
        active={active}
        off={status === "off"}
        icon={<StatusIcon status={status} size={ICON_SIZE.button} />}
        label={step.label}
        aside={
          step.key === nextKey ? (
            <span className={classes.next} title="The next step to start">
              Next
            </span>
          ) : (
            count
          )
        }
        detail={detail}
        detailTone={detailTone}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className={classes.rail}>
      <div className={classes.railHead}>
        <div className={classes.railSearchRow}>
          <TextInput
            ref={searchRef}
            flex={1}
            size="sm"
            placeholder="Search steps…"
            aria-label="Search the steps"
            leftSection={<Icons.search size={ICON_SIZE.button} aria-hidden />}
            value={rail.search}
            onChange={(event) => rail.setSearch(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                listRef.current?.querySelector<HTMLElement>("a[data-rail-row]")?.focus();
              } else if (event.key === "Enter") {
                // Enter opens the first match.
                const first = listRef.current?.querySelector<HTMLAnchorElement>("a[data-rail-row]");
                if (first) {
                  event.preventDefault();
                  void navigate(first.getAttribute("href") ?? "");
                  onNavigate?.();
                }
              } else if (event.key === "Escape" && rail.search !== "") {
                event.stopPropagation();
                rail.setSearch("");
              }
            }}
            rightSection={
              rail.search !== "" ? (
                <CloseButton
                  size="sm"
                  aria-label="Clear the search"
                  onClick={() => {
                    rail.setSearch("");
                    searchRef.current?.focus();
                  }}
                />
              ) : null
            }
          />
          {onToggleCollapsed && (
            <Tooltip label="Fold the steps to icons" position="right">
              <ActionIcon size="lg" onClick={onToggleCollapsed} aria-label="Fold the steps to icons">
                <Icons.collapseSidebar size={ICON_SIZE.nav} />
              </ActionIcon>
            </Tooltip>
          )}
        </div>
        <FilterChips
          size="xs"
          label="Show the steps that"
          value={rail.filter}
          onChange={rail.setFilter}
          options={RAIL_FILTERS.map((option) => ({ ...option, count: counts[option.value] }))}
        />
      </div>

      <ScrollArea className={classes.railScroll} type="hover" scrollbarSize={8}>
        <nav aria-label="Steps" className={classes.railList} ref={listRef}>
          {!filtering && (
            <RailRow
              to={overviewPath(projectId)}
              active={selectedKey === null}
              icon={<ConceptIcon icon={Icons.overview} />}
              label="Overview"
              aside={`${progress.done}/${progress.total}`}
              onNavigate={onNavigate}
            />
          )}
          {projectItems.length > 0 && (
            <>
              <div className={classes.sectionLabel}>Project</div>
              <div className={classes.groupBody}>{projectItems.map(itemRow)}</div>
            </>
          )}

          {shownGroups.map(({ group, steps }) => {
            // While filtering, every group with a match is open: the filter is the choice.
            const open = filtering || rail.isOpen(group.key);
            const bodyId = `rail-group-${group.key}`;
            return (
              <div key={group.key}>
                <GroupHeader
                  label={group.label}
                  open={open}
                  onToggle={() => rail.toggle(group.key)}
                  rollup={<GroupRollup group={group} />}
                  controls={bodyId}
                />
                <Collapse expanded={open} transitionDuration={180}>
                  <div id={bodyId} className={classes.groupBody}>
                    {steps.map(stepRow)}
                  </div>
                </Collapse>
              </div>
            );
          })}

          {publishItems.length > 0 && (
            <div>
              <GroupHeader
                label={PUBLISH_LABEL}
                open={filtering || rail.isOpen(PUBLISH_GROUP)}
                onToggle={() => rail.toggle(PUBLISH_GROUP)}
                controls="rail-group-publish"
              />
              <Collapse expanded={filtering || rail.isOpen(PUBLISH_GROUP)} transitionDuration={180}>
                <div id="rail-group-publish" className={classes.groupBody}>
                  {publishItems.map(itemRow)}
                </div>
              </Collapse>
            </div>
          )}

          {nothingShown && (
            <div className={classes.railEmpty}>
              {search !== ""
                ? `No step matches "${search}".`
                : `No step is ${RAIL_FILTERS.find((option) => option.value === rail.filter)?.label.toLowerCase() ?? "shown"} now.`}
            </div>
          )}
        </nav>
      </ScrollArea>
    </div>
  );
}

/** The rail folded to 56 px: the Overview, the project's items, a menu per stage, Publish. */
function RailIcons({ project, board, selectedKey, onToggleCollapsed }: StepRailProps) {
  const projectId = project.id;
  const groups = useMemo(() => railGroups(board), [board]);

  function linkIcon(key: string | null, label: string, icon: ReactNode, to: string) {
    const active = selectedKey === key;
    return (
      <Tooltip key={`item:${key ?? "overview"}`} label={label} position="right">
        <ActionIcon
          component={Link}
          to={to}
          size="xl"
          className={classes.iconButton}
          data-active={active || undefined}
          aria-label={label}
          aria-current={active ? "page" : undefined}
        >
          {icon}
        </ActionIcon>
      </Tooltip>
    );
  }

  function menuIcon(
    key: string,
    label: string,
    Icon: AppIcon,
    status: StatusKey | null,
    entries: { key: string; label: string; status?: StatusKey }[],
  ) {
    const active = entries.some((entry) => entry.key === selectedKey);
    return (
      <Menu key={key} position="right-start" offset={8} shadow="md" width={300} withinPortal>
        <Tooltip label={label} position="right">
          <Menu.Target>
            <ActionIcon
              size="xl"
              className={classes.iconButton}
              data-active={active || undefined}
              aria-label={label}
            >
              <Icon size={ICON_SIZE.nav} />
              {status !== null && status !== "done" && status !== "off" && (
                <span className={classes.iconStatus}>
                  <StatusIcon status={status} size={ICON_SIZE.badge} />
                </span>
              )}
            </ActionIcon>
          </Menu.Target>
        </Tooltip>
        <Menu.Dropdown>
          <Menu.Label>{label}</Menu.Label>
          {entries.map((entry) => (
            <Menu.Item
              key={entry.key}
              component={Link}
              to={stepPath(projectId, entry.key)}
              rightSection={entry.status ? <StatusIcon status={entry.status} /> : undefined}
              fw={entry.key === selectedKey ? 600 : undefined}
            >
              {entry.label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    );
  }

  return (
    <ScrollArea h="100%" type="hover" scrollbarSize={6}>
      <div className={classes.railIcons}>
        {onToggleCollapsed && (
          <Tooltip label="Show the steps" position="right">
            <ActionIcon size="xl" onClick={onToggleCollapsed} aria-label="Show the steps">
              <Icons.expandSidebar size={ICON_SIZE.nav} />
            </ActionIcon>
          </Tooltip>
        )}
        <span className={classes.iconRule} aria-hidden />
        {linkIcon(null, "Overview", <Icons.overview size={ICON_SIZE.nav} />, overviewPath(projectId))}
        {PROJECT_ITEMS.map((item) =>
          linkIcon(item.key, item.label, <item.icon size={ICON_SIZE.nav} />, stepPath(projectId, item.key)),
        )}
        <span className={classes.iconRule} aria-hidden />
        {groups.map((group) =>
          menuIcon(
            group.key,
            `${group.label} · ${group.done} of ${group.total}`,
            GROUP_ICONS[group.key] ?? Icons.steps,
            group.worst,
            group.steps.map((step) => ({ key: step.key, label: step.label, status: stepStatus(step) })),
          ),
        )}
        <span className={classes.iconRule} aria-hidden />
        {menuIcon(PUBLISH_GROUP, PUBLISH_LABEL, Icons.publish, null, PUBLISH_ITEMS)}
      </div>
    </ScrollArea>
  );
}
