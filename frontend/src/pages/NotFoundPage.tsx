import { Button, Group } from "@mantine/core";
import { Link, useLocation, useNavigate } from "react-router";

import { usePageTitle } from "../hooks/usePageTitle";
import { EmptyState } from "../ui/EmptyState";
import { ICON_SIZE, Icons } from "../ui/icons";
import classes from "../components/shell/shell.module.css";

/** An address the app does not know: what was asked for, and the ways back. */
export function NotFoundPage() {
  usePageTitle("Not found");
  const location = useLocation();
  const navigate = useNavigate();
  // The first page of the tab has nothing to go back to (React Router numbers the entries).
  const canGoBack = (window.history.state as { idx?: number } | null)?.idx ? true : false;

  return (
    <div className={classes.errorPage}>
      <EmptyState
        icon={Icons.notFound}
        title="This page does not exist"
        description={
          <>
            Nothing is at <span className={classes.errorMessage}>{location.pathname}</span>. The link
            may be old, or the item was deleted.
          </>
        }
        action={
          <Group gap="xs" justify="center">
            {canGoBack && (
              <Button variant="default" leftSection={<Icons.back size={ICON_SIZE.button} />} onClick={() => void navigate(-1)}>
                Go back
              </Button>
            )}
            <Button component={Link} to="/projects">
              Go to Projects
            </Button>
          </Group>
        }
      />
    </div>
  );
}
