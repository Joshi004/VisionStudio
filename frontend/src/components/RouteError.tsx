import { Button, Group } from "@mantine/core";
import { Link, isRouteErrorResponse, useRouteError } from "react-router";

import { usePageTitle } from "../hooks/usePageTitle";
import { EmptyState } from "../ui/EmptyState";
import { ICON_SIZE, Icons } from "../ui/icons";
import { NotFoundPage } from "../pages/NotFoundPage";
import classes from "./shell/shell.module.css";

/**
 * What a page shows when it fails while drawing (UI/UX revamp §4.4): an empty state with what
 * went wrong and a way back. It sits inside the shell, so the sidebar and the top bar still work;
 * `standalone` is the fallback for when the shell itself fails.
 */
export function RouteError({ standalone = false }: { standalone?: boolean }) {
  const error = useRouteError();
  usePageTitle("Unexpected error");

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }

  let message = "Something went wrong.";
  if (isRouteErrorResponse(error)) {
    message = `${error.status} ${error.statusText}`;
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <div className={`${classes.errorPage} ${standalone ? classes.errorPageStandalone : ""}`}>
      <EmptyState
        icon={Icons.problem}
        title="This page stopped working"
        description={
          <>
            Reloading it usually helps. What went wrong:
            <span className={`${classes.errorMessage} ${classes.errorDetail}`}>{message}</span>
          </>
        }
        action={
          <Group gap="xs" justify="center">
            <Button
              variant="default"
              leftSection={<Icons.reload size={ICON_SIZE.button} />}
              onClick={() => window.location.reload()}
            >
              Reload the page
            </Button>
            {standalone ? (
              <Button component="a" href="/projects">
                Go to Projects
              </Button>
            ) : (
              <Button component={Link} to="/projects">
                Go to Projects
              </Button>
            )}
          </Group>
        }
      />
    </div>
  );
}
