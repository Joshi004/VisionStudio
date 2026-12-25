import type { MouseEvent } from "react";
import { Group, Paper, Text } from "@mantine/core";
import { Link } from "react-router";

import type { ProjectSummary } from "../../../api/projects";
import { TimeAgo } from "../../../ui/TimeAgo";
import { SelectionCheckbox, selectableRowProps, type SelectionOf } from "../../../ui/selection";
import { projectKindLabel } from "../projectKinds";
import { isPlainCardClick } from "./cardClick";
import { ProjectMenu } from "./ProjectMenu";
import { ProjectPicture } from "./ProjectPicture";
import { ProjectProgress, ProjectSignals } from "./ProjectProgress";
import { shapeLabel } from "./projectsFilter";
import classes from "./projectsHome.module.css";

type ProjectCardProps = {
  project: ProjectSummary;
  selection: SelectionOf<number>;
  /** The keyboard is on this card (J/K). */
  focused: boolean;
  onOpen: (project: ProjectSummary) => void;
  onDelete: (project: ProjectSummary) => void;
};

/**
 * One project on the projects home (§4.6): its picture with the video's length, its name and ⋯
 * menu, its kind and shape, its steps done, what needs the owner, and its last activity. A
 * click opens the project; ⌘-click and Shift-click select (§4.10).
 */
export function ProjectCard({ project, selection, focused, onOpen, onDelete }: ProjectCardProps) {
  return (
    <Paper
      withBorder
      p="xs"
      radius="md"
      {...selectableRowProps(selection, project.id, { variant: "card", focused, className: classes.card })}
      onClick={(event: MouseEvent<HTMLDivElement>) => {
        if (isPlainCardClick(event)) {
          onOpen(project);
        }
      }}
    >
      <SelectionCheckbox selection={selection} itemKey={project.id} label={project.name} overlay />
      <ProjectPicture project={project} withLength />
      <div className={classes.cardBody}>
        <Group gap={4} justify="space-between" wrap="nowrap">
          <Text
            component={Link}
            to={`/projects/${project.id}`}
            className={classes.title}
            title={project.name}
            size="sm"
          >
            {project.name}
          </Text>
          <ProjectMenu project={project} onDelete={onDelete} />
        </Group>
        <Group gap={8} justify="space-between" wrap="nowrap" mt={-6}>
          <Text size="xs" c="dimmed" truncate>
            {projectKindLabel(project.kind)} · {shapeLabel(project.orientation)}
          </Text>
          <TimeAgo time={project.last_activity_at} prefix="Updated" size="xs" />
        </Group>
        <ProjectProgress project={project} />
        <ProjectSignals project={project} max={3} />
      </div>
    </Paper>
  );
}
