import { Fragment, type ReactNode } from "react";
import { Menu, ScrollArea, Skeleton, UnstyledButton } from "@mantine/core";
import { Link, useMatches, type UIMatch } from "react-router";

import { ApiError } from "../../api/errors";
import { usePipelineBoard, type BoardStep } from "../../api/pipelineBoard";
import { isValidProjectId, useProject } from "../../api/projects";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { StatusIcon, toStatus } from "../../ui/status";
import { GROUP_LABELS, GROUP_ORDER, WORKSPACE_ITEMS, stepPath } from "../board/boardSteps";
import { labTabLabel } from "../lab/labTabs";
import { useRecentProjects } from "./recentProjects";
import { routeHandle, type Crumb } from "./routeHandle";
import classes from "./shell.module.css";

/** A crumb's text, cut with an ellipsis when long; the full text is in the title. */
function CrumbText({ children }: { children: string }) {
  return (
    <span className={classes.crumbText} title={children}>
      {children}
    </span>
  );
}

function CrumbLoading() {
  return <Skeleton height={14} width={96} radius="sm" aria-label="Loading" />;
}

/** A crumb that opens a menu: the text and a small chevron. */
function MenuCrumb({ label, current, children }: { label: ReactNode; current: boolean; children: ReactNode }) {
  return (
    <Menu position="bottom-start" offset={4} shadow="md" width={280} withinPortal>
      <Menu.Target>
        <UnstyledButton className={classes.crumb} aria-current={current ? "page" : undefined}>
          {label}
          <Icons.menu size={ICON_SIZE.inline} className={classes.crumbChevron} aria-hidden />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>{children}</Menu.Dropdown>
    </Menu>
  );
}

/** The project's name, with a menu of the recent projects and the way to all of them. */
function ProjectCrumb({ projectId, current }: { projectId: number; current: boolean }) {
  const project = useProject(projectId);
  const { recent } = useRecentProjects();
  const notFound =
    !isValidProjectId(projectId) || (project.error instanceof ApiError && project.error.status === 404);

  let label: ReactNode = <CrumbLoading />;
  if (notFound) {
    label = <CrumbText>Project not found</CrumbText>;
  } else if (project.data) {
    label = <CrumbText>{project.data.name}</CrumbText>;
  } else if (project.isError) {
    label = <CrumbText>{`Project ${projectId}`}</CrumbText>;
  }

  const others = recent.filter((item) => item.id !== projectId);
  return (
    <MenuCrumb label={label} current={current}>
      {project.data && (
        <Menu.Item component={Link} to={`/projects/${projectId}`} className={classes.menuItemCurrent}>
          {project.data.name}
        </Menu.Item>
      )}
      {others.length > 0 && (
        <>
          <Menu.Label>Recent</Menu.Label>
          {others.map((item) => (
            <Menu.Item key={item.id} component={Link} to={`/projects/${item.id}`}>
              {item.name}
            </Menu.Item>
          ))}
        </>
      )}
      <Menu.Divider />
      <Menu.Item component={Link} to="/projects" leftSection={<Icons.projects size={ICON_SIZE.button} />}>
        All projects
      </Menu.Item>
    </MenuCrumb>
  );
}

/** The steps grouped as on the board: groups in `GROUP_ORDER`, steps in the backend's order. */
function groupSteps(steps: BoardStep[]): { group: string; steps: BoardStep[] }[] {
  const byGroup = new Map<string, BoardStep[]>();
  for (const step of steps) {
    byGroup.set(step.group, [...(byGroup.get(step.group) ?? []), step]);
  }
  const known = GROUP_ORDER.filter((group) => byGroup.has(group));
  const unknown = [...byGroup.keys()].filter((group) => !GROUP_ORDER.includes(group));
  return [...known, ...unknown].map((group) => ({ group, steps: byGroup.get(group) ?? [] }));
}

/** The open step (or Overview), with a menu of every step of the project and its status. */
function StepCrumb({ projectId, stepKey, current }: { projectId: number; stepKey: string | null; current: boolean }) {
  const board = usePipelineBoard(projectId);
  const steps = board.data?.steps ?? [];

  let label: ReactNode;
  if (stepKey === null) {
    label = <CrumbText>Overview</CrumbText>;
  } else {
    const name =
      WORKSPACE_ITEMS.find((item) => item.key === stepKey)?.label ??
      steps.find((step) => step.key === stepKey)?.label;
    label = name ? <CrumbText>{name}</CrumbText> : board.isLoading ? <CrumbLoading /> : <CrumbText>Step</CrumbText>;
  }

  const itemClass = (key: string | null) => (key === stepKey ? classes.menuItemCurrent : undefined);
  return (
    <MenuCrumb label={label} current={current}>
      <ScrollArea.Autosize mah="min(70vh, 560px)" type="auto" offsetScrollbars>
        <Menu.Item component={Link} to={`/projects/${projectId}`} className={itemClass(null)}>
          Overview
        </Menu.Item>
        <Menu.Label>Project</Menu.Label>
        {WORKSPACE_ITEMS.map((item) => (
          <Menu.Item key={item.key} component={Link} to={stepPath(projectId, item.key)} className={itemClass(item.key)}>
            {item.label}
          </Menu.Item>
        ))}
        {groupSteps(steps).map(({ group, steps: groupSteps }) => (
          <Fragment key={group}>
            <Menu.Label>{GROUP_LABELS[group] ?? group}</Menu.Label>
            {groupSteps.map((step) => (
              <Menu.Item
                key={step.key}
                component={Link}
                to={stepPath(projectId, step.key)}
                className={itemClass(step.key)}
                rightSection={<StatusIcon status={toStatus(step.status, "board")} />}
              >
                {step.label}
              </Menu.Item>
            ))}
          </Fragment>
        ))}
      </ScrollArea.Autosize>
    </MenuCrumb>
  );
}

function crumbFor(crumb: Crumb, match: UIMatch, current: boolean): ReactNode {
  const projectId = Number(match.params.projectId);
  switch (crumb.kind) {
    case "project":
      return <ProjectCrumb projectId={projectId} current={current} />;
    case "step":
      return <StepCrumb projectId={projectId} stepKey={match.params.stepKey ?? null} current={current} />;
    case "labTab": {
      const label = labTabLabel(match.params.tab);
      return label ? (
        <span className={classes.crumb} aria-current={current ? "page" : undefined}>
          <CrumbText>{label}</CrumbText>
        </span>
      ) : null;
    }
    default:
      return current ? (
        <span className={classes.crumb} aria-current="page">
          <CrumbText>{crumb.label}</CrumbText>
        </span>
      ) : (
        <Link to={match.pathname} className={classes.crumb}>
          <CrumbText>{crumb.label}</CrumbText>
        </Link>
      );
  }
}

/**
 * Where you are, from the matched routes' `handle.crumb` (`router.tsx`): "Projects › Gema4VsQwen4 ›
 * Graphics". The project crumb opens the recent projects, the step crumb the project's steps.
 */
export function Breadcrumbs() {
  const matches = useMatches();
  const withCrumbs = matches
    .map((match) => ({ match, crumb: routeHandle(match).crumb }))
    .filter((item): item is { match: UIMatch; crumb: Crumb } => item.crumb !== undefined);

  return (
    <nav aria-label="Breadcrumb" className={classes.crumbs}>
      <ol className={classes.crumbList}>
        {withCrumbs.map(({ match, crumb }, index) => (
          <li key={match.id} className={classes.crumbItem}>
            {index > 0 && <Icons.crumbSeparator size={ICON_SIZE.inline} className={classes.crumbSeparator} aria-hidden />}
            {crumbFor(crumb, match, index === withCrumbs.length - 1)}
          </li>
        ))}
      </ol>
    </nav>
  );
}
