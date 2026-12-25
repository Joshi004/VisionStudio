import { useState } from "react";

import type { ProjectSummary } from "../../../api/projects";
import { formatClock } from "../../../format";
import { Icons } from "../../../ui/icons";
import { MediaStage, mediaContentClass } from "../../../ui/media";
import classes from "./projectsHome.module.css";

const SOURCE_WORDS: Record<NonNullable<ProjectSummary["picture_source"]>, string> = {
  thumbnail: "chosen thumbnail",
  render: "newest render",
  presenter: "presenter",
};

type ProjectPictureProps = {
  project: ProjectSummary;
  /** Draws the newest render's length over the corner (cards). */
  withLength?: boolean;
  /** The size of the kind's icon when there is no picture. */
  iconSize?: number;
};

/**
 * What a project looks like (§4.6): its chosen thumbnail, else the poster of its newest render,
 * else its presenter, else its kind's icon, on the stage at 16:9. A picture that does not load
 * falls back to the icon.
 */
export function ProjectPicture({ project, withLength = false, iconSize = 36 }: ProjectPictureProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = project.picture_url;
  const showImage = url !== null && failed !== url;
  const KindIcon = project.kind === "explainer" ? Icons.explainerKind : Icons.storyKind;
  return (
    <MediaStage ratio="16:9">
      {showImage ? (
        <img
          src={url}
          alt={`${project.name}: ${SOURCE_WORDS[project.picture_source ?? "thumbnail"]}`}
          loading="lazy"
          draggable={false}
          className={mediaContentClass}
          onError={() => setFailed(url)}
        />
      ) : (
        <div className={classes.placeholder} aria-hidden>
          <KindIcon size={iconSize} />
        </div>
      )}
      {withLength && project.render_seconds !== null && (
        <span className={classes.length} aria-label={`Video length ${formatClock(project.render_seconds)}`}>
          {formatClock(project.render_seconds)}
        </span>
      )}
    </MediaStage>
  );
}
