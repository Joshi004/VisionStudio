import { Menu } from "@mantine/core";
import { Link } from "react-router";

import type { ProjectSummary } from "../../../api/projects";
import { IconAction } from "../../../ui/IconAction";
import { ICON_SIZE, Icons } from "../../../ui/icons";

type ProjectMenuProps = {
  project: ProjectSummary;
  onDelete: (project: ProjectSummary) => void;
};

/** A project's ⋯ menu (§4.6): Open, Settings, Delete…. */
export function ProjectMenu({ project, onDelete }: ProjectMenuProps) {
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <IconAction icon={Icons.moreActions} label={`Actions for ${project.name}`} tooltip="More actions" size="sm" />
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          component={Link}
          to={`/projects/${project.id}`}
          leftSection={<Icons.open size={ICON_SIZE.button} />}
        >
          Open
        </Menu.Item>
        <Menu.Item
          component={Link}
          to={`/projects/${project.id}/settings`}
          leftSection={<Icons.settings size={ICON_SIZE.button} />}
        >
          Settings
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item
          color="red"
          leftSection={<Icons.delete size={ICON_SIZE.button} />}
          onClick={() => onDelete(project)}
        >
          Delete…
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
