import { Button } from "@mantine/core";
import { Link } from "react-router";

import { EmptyState } from "../../ui/EmptyState";
import { Icons } from "../../ui/icons";
import classes from "../shell/shell.module.css";

/** A project address whose project does not exist (deleted, or a wrong number). */
export function ProjectNotFound() {
  return (
    <div className={classes.errorPage}>
      <EmptyState
        icon={Icons.notFound}
        title="Project not found"
        description="This project does not exist. It may have been deleted."
        action={
          <Button component={Link} to="/projects">
            Go to Projects
          </Button>
        }
      />
    </div>
  );
}
