import type { MouseEvent } from "react";
import { Table, Text } from "@mantine/core";
import { Link } from "react-router";

import type { ProjectSummary } from "../../../api/projects";
import { formatClock } from "../../../format";
import { TimeAgo } from "../../../ui/TimeAgo";
import { SelectAllHeader, SelectionCheckbox, selectableRowProps, type SelectionOf } from "../../../ui/selection";
import { projectKindLabel } from "../projectKinds";
import { isPlainCardClick } from "./cardClick";
import { ProjectMenu } from "./ProjectMenu";
import { ProjectPicture } from "./ProjectPicture";
import { ProjectProgress, ProjectSignals } from "./ProjectProgress";
import { shapeLabel } from "./projectsFilter";
import classes from "./projectsHome.module.css";

type ProjectsTableProps = {
  projects: ProjectSummary[];
  selection: SelectionOf<number>;
  focusedKey: number | null;
  onOpen: (project: ProjectSummary) => void;
  onDelete: (project: ProjectSummary) => void;
};

/** The projects as a table (§4.6): the same facts as the cards, one row each. */
export function ProjectsTable({ projects, selection, focusedKey, onOpen, onDelete }: ProjectsTableProps) {
  return (
    // Scrolls sideways on narrow windows; a sticky header does not work inside that box.
    <Table.ScrollContainer minWidth={1080} type="native">
      <Table verticalSpacing="xs" highlightOnHover stickyHeader={false}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={40}>
              <SelectAllHeader selection={selection} noun="projects shown" compact />
            </Table.Th>
            <Table.Th w={88} />
            <Table.Th>Name</Table.Th>
            <Table.Th>Kind</Table.Th>
            <Table.Th miw={220}>Progress</Table.Th>
            <Table.Th>Status</Table.Th>
            <Table.Th>Video</Table.Th>
            <Table.Th style={{ whiteSpace: "nowrap" }}>Last activity</Table.Th>
            <Table.Th>Created</Table.Th>
            <Table.Th w={44} />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {projects.map((project) => (
            <Table.Tr
              key={project.id}
              {...selectableRowProps(selection, project.id, {
                focused: focusedKey === project.id,
                className: classes.tableRow,
              })}
              onClick={(event: MouseEvent<HTMLTableRowElement>) => {
                if (isPlainCardClick(event)) {
                  onOpen(project);
                }
              }}
            >
              <Table.Td>
                <SelectionCheckbox selection={selection} itemKey={project.id} label={project.name} />
              </Table.Td>
              <Table.Td>
                <div className={classes.tableThumb}>
                  <ProjectPicture project={project} iconSize={18} />
                </div>
              </Table.Td>
              <Table.Td>
                <Text component={Link} to={`/projects/${project.id}`} className={classes.title} size="sm" title={project.name}>
                  {project.name}
                </Text>
              </Table.Td>
              <Table.Td>
                <Text size="sm" style={{ whiteSpace: "nowrap" }}>
                  {projectKindLabel(project.kind)} · {shapeLabel(project.orientation)}
                </Text>
              </Table.Td>
              <Table.Td>
                <ProjectProgress project={project} />
              </Table.Td>
              <Table.Td>
                <ProjectSignals project={project} />
              </Table.Td>
              <Table.Td>
                <Text
                  size="sm"
                  style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
                  c={project.render_seconds === null ? "dimmed" : undefined}
                >
                  {project.render_seconds === null ? "None yet" : formatClock(project.render_seconds)}
                </Text>
              </Table.Td>
              <Table.Td>
                <TimeAgo time={project.last_activity_at} size="sm" c="inherit" />
              </Table.Td>
              <Table.Td>
                <TimeAgo time={project.created_at} size="sm" />
              </Table.Td>
              <Table.Td>
                <ProjectMenu project={project} onDelete={onDelete} />
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
