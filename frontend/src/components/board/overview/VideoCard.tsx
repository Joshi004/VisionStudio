import { Anchor, Button, Skeleton } from "@mantine/core";
import { Link } from "react-router";

import type { PipelineBoard } from "../../../api/pipelineBoard";
import type { ProjectOverview } from "../../../api/projectOverview";
import type { ProjectDetail } from "../../../api/projects";
import { formatClock } from "../../../format";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { VideoPlayer } from "../../../ui/media";
import { SectionHeader } from "../../../ui/PageHeader";
import { StatusBadge } from "../../../ui/StatusBadge";
import { TimeAgo } from "../../../ui/TimeAgo";
import { stepPath } from "../boardSteps";
import classes from "./overview.module.css";

/** How many reasons the card lists before it points to the render step for the rest. */
const REASONS_SHOWN = 2;
/** The tallest the player gets, so a portrait video does not push the page down. */
const PLAYER_MAX_HEIGHT = 360;

type VideoCardProps = {
  project: ProjectDetail;
  board: PipelineBoard;
  overview: ProjectOverview | undefined;
  loading: boolean;
};

/**
 * The newest video (§4.8): its poster (it plays in place), its length and age, why it is out of
 * date, and the way to the render and to publishing.
 */
export function VideoCard({ project, board, overview, loading }: VideoCardProps) {
  const render = overview?.render ?? null;
  const renderPath = stepPath(project.id, "render");
  const ratio = { width: project.out_width, height: project.out_height };
  const renderStep = board.steps.find((step) => step.key === "render");

  if (loading && overview === undefined) {
    return (
      <section className={classes.card} aria-label="Video">
        <SectionHeader level="card" title="Video" />
        <Skeleton style={{ aspectRatio: `${ratio.width} / ${ratio.height}`, maxHeight: PLAYER_MAX_HEIGHT }} radius="md" />
        <Skeleton height={14} width="60%" radius="sm" />
      </section>
    );
  }

  if (render === null) {
    const canRender = renderStep !== undefined && (renderStep.status === "ready" || renderStep.status === "out_of_date");
    return (
      <section className={classes.card} aria-labelledby="overview-video">
        <SectionHeader level="card" title={<span id="overview-video">Video</span>} />
        <div className={classes.noVideo}>
          <span className={classes.noVideoIcon}>
            <Icons.render size={24} aria-hidden />
          </span>
          <span>No video yet</span>
        </div>
        <div className={classes.videoMeta}>
          {canRender
            ? "Everything the video needs is ready."
            : "The video is made at the end, by the Render step."}
        </div>
        <div className={classes.actions}>
          <Button component={Link} to={renderPath} variant="default" leftSection={<Icons.render size={ICON_SIZE.button} />}>
            Open render
          </Button>
        </div>
      </section>
    );
  }

  const reasons = render.reasons;
  const more = reasons.length - REASONS_SHOWN;
  return (
    <section className={classes.card} aria-labelledby="overview-video">
      <SectionHeader
        level="card"
        title={<span id="overview-video">Video</span>}
        badge={render.out_of_date ? <StatusBadge status="out_of_date" /> : undefined}
      />
      <VideoPlayer
        src={render.url}
        poster={render.poster_url}
        ratio={ratio}
        duration={render.duration_s}
        maxHeight={PLAYER_MAX_HEIGHT}
        label={`Video ${render.render_number}`}
        compact
      />
      <div className={classes.videoMeta}>
        {render.duration_s !== null && <span className={classes.videoLength}>{formatClock(render.duration_s)}</span>}
        {render.duration_s !== null && (
          <span className={classes.separator} aria-hidden>
            ·
          </span>
        )}
        <span>
          Video {render.render_number}, <TimeAgo time={render.created_at} prefix="made" c="inherit" size="sm" />
        </span>
      </div>
      {render.out_of_date && reasons.length > 0 && (
        <div>
          <div className={classes.videoMeta}>Out of date because:</div>
          <ul className={classes.reasons}>
            {reasons.slice(0, REASONS_SHOWN).map((reason, index) => (
              <li key={index}>{reason}</li>
            ))}
          </ul>
          {more > 0 && (
            <Anchor component={Link} to={renderPath} size="sm" ml={16}>
              {more === 1 ? "and 1 more reason" : `and ${more} more reasons`}
            </Anchor>
          )}
        </div>
      )}
      <div className={classes.actions}>
        <Button component={Link} to={renderPath} variant="default" leftSection={<Icons.render size={ICON_SIZE.button} />}>
          Open render
        </Button>
        <Button
          component={Link}
          to={stepPath(project.id, "youtube")}
          variant="default"
          leftSection={<Icons.publish size={ICON_SIZE.button} />}
        >
          Publish
        </Button>
      </div>
    </section>
  );
}
