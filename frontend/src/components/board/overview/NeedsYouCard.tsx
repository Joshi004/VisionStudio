import { Button } from "@mantine/core";
import { Link } from "react-router";

import type { PipelineBoard } from "../../../api/pipelineBoard";
import type { ProjectOverview } from "../../../api/projectOverview";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { SectionHeader } from "../../../ui/PageHeader";
import { SkeletonRows } from "../../../ui/Skeletons";
import { StatusIcon } from "../../../ui/StatusBadge";
import { needsYouItems, type NeedsYouItem } from "./overviewModel";
import classes from "./overview.module.css";

type NeedsYouCardProps = {
  projectId: number;
  board: PipelineBoard;
  overview: ProjectOverview | undefined;
  /** The overview answer is still on its way: the board's own items show meanwhile. */
  loading: boolean;
  /** Opens the run's dialog (where the owner allows overwrites). */
  onRun: () => void;
};

/**
 * Everything that waits for the owner, gathered in one list (§4.8): review points, scenes
 * waiting for review, the run waiting or paused, failures, the owner's own steps, the consent the
 * last run needs, and the model's suggestions to decide. Each row opens where it is answered.
 */
export function NeedsYouCard({ projectId, board, overview, loading, onRun }: NeedsYouCardProps) {
  const items = needsYouItems(projectId, board, overview);
  return (
    <section className={classes.card} aria-labelledby="overview-needs-you">
      <SectionHeader
        level="card"
        title={<span id="overview-needs-you">Needs you</span>}
        count={items.length > 0 ? items.length : undefined}
      />
      {items.length > 0 ? (
        <ul className={classes.list}>
          {items.map((item) => (
            <NeedsYouRow key={item.key} item={item} onRun={onRun} />
          ))}
        </ul>
      ) : loading ? (
        <SkeletonRows count={2} withLeading />
      ) : (
        <div className={classes.calm}>
          <span className={classes.calmIcon}>
            <Icons.done size={ICON_SIZE.button} aria-hidden />
          </span>
          <span>Nothing waits for you. Reviews, problems and decisions will show here.</span>
        </div>
      )}
    </section>
  );
}

function NeedsYouRow({ item, onRun }: { item: NeedsYouItem; onRun: () => void }) {
  const { action } = item;
  return (
    <li className={classes.needRow}>
      <span className={classes.needIcon}>
        <StatusIcon status={item.status} size={ICON_SIZE.button} />
      </span>
      <span className={classes.needText}>
        <span className={classes.needTitle}>{item.title}</span>
        {item.detail && (
          <span className={classes.needDetail} title={item.detail}>
            {item.detail}
          </span>
        )}
      </span>
      {action.kind === "link" ? (
        <Button component={Link} to={action.to} variant="default" size="xs">
          {action.label}
        </Button>
      ) : (
        <Button variant="default" size="xs" onClick={onRun}>
          {action.label}
        </Button>
      )}
    </li>
  );
}
