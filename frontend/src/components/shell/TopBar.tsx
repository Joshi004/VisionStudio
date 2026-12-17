import { Breadcrumbs } from "./Breadcrumbs";
import { HelpMenu } from "./HelpMenu";
import { JobsIndicator } from "./JobsIndicator";
import { SystemStatusButton } from "./SystemStatusButton";
import { ThemeMenu } from "./ThemeMenu";
import type { SystemStatus } from "./useSystemStatus";
import classes from "./shell.module.css";

export type TopBarProps = {
  status: SystemStatus;
  statusOpened: boolean;
  onStatusOpenedChange: (opened: boolean) => void;
};

/**
 * The top bar (§4.4): where you are on the left; the jobs, the system status, the theme and help
 * on the right. The command palette's search joins them in UX-010.
 */
export function TopBar({ status, statusOpened, onStatusOpenedChange }: TopBarProps) {
  return (
    <div className={classes.topBar}>
      <Breadcrumbs />
      <div className={classes.actions}>
        <JobsIndicator />
        <SystemStatusButton status={status} opened={statusOpened} onOpenedChange={onStatusOpenedChange} />
        <span className={classes.actionDivider} aria-hidden />
        <ThemeMenu />
        <HelpMenu />
      </div>
    </div>
  );
}
