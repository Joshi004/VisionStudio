import { Button } from "@mantine/core";
import { Link } from "react-router";

import type { OverviewActivity } from "../../../api/projectOverview";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { SectionHeader } from "../../../ui/PageHeader";
import { SkeletonRows } from "../../../ui/Skeletons";
import { StatusIcon } from "../../../ui/StatusBadge";
import { TimeAgo } from "../../../ui/TimeAgo";
import { jobTypeLabel } from "../../jobs/jobFormat";
import { jobItem, useInspector } from "../useInspector";
import classes from "./overview.module.css";

type RecentActivityProps = {
  projectId: number;
  /** Undefined while the overview answer is first loading. */
  activity: readonly OverviewActivity[] | undefined;
};

/** "12 finished · 2 failed", or the one job's outcome. */
function countsText(item: OverviewActivity): { text: string; failed: boolean } {
  const total = item.succeeded + item.failed;
  if (total === 1) {
    return { text: item.failed > 0 ? "Failed" : "Finished", failed: item.failed > 0 };
  }
  const parts: string[] = [];
  if (item.succeeded > 0) {
    parts.push(`${item.succeeded} finished`);
  }
  if (item.failed > 0) {
    parts.push(`${item.failed} failed`);
  }
  return { text: parts.join(" · "), failed: item.failed > 0 };
}

/**
 * The project's newest finished or failed jobs (§4.8), jobs of the same kind that ended one after
 * another on one row. A row opens its newest job in the inspector; Activity has the rest.
 */
export function RecentActivity({ projectId, activity }: RecentActivityProps) {
  const inspector = useInspector();
  return (
    <section className={classes.card} aria-labelledby="overview-activity">
      <SectionHeader
        level="card"
        title={<span id="overview-activity">Recent activity</span>}
        actions={
          <Button
            component={Link}
            to={`/activity?project=${projectId}`}
            variant="subtle"
            size="xs"
            rightSection={<Icons.arrowRight size={ICON_SIZE.inline} />}
          >
            All of this project's jobs
          </Button>
        }
      />
      {activity === undefined ? (
        <SkeletonRows count={4} withLeading />
      ) : activity.length === 0 ? (
        <div className={classes.calm}>No job has finished in this project yet.</div>
      ) : (
        <ul className={classes.list}>
          {activity.map((item) => {
            const counts = countsText(item);
            const label = jobTypeLabel(item.type) ?? item.type;
            return (
              <li key={`${item.job_id}`}>
                <button
                  type="button"
                  className={classes.activityRow}
                  onClick={() => inspector.open(jobItem(item.job_id))}
                  aria-label={`${label}: ${counts.text}. Open the newest job.`}
                >
                  <span className={classes.activityTime}>
                    <TimeAgo time={item.finished_at} c="inherit" size="sm" />
                  </span>
                  <span className={classes.activityIcon}>
                    <StatusIcon status={counts.failed ? "failed" : "done"} size={ICON_SIZE.button} />
                  </span>
                  <span className={classes.activityWhat}>{label}</span>
                  <span className={`${classes.activityCounts} ${counts.failed ? classes.activityFailed : ""}`}>
                    {counts.text}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
