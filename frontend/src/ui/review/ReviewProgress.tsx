import { Fragment } from "react";
import { Progress, Tooltip } from "@mantine/core";

import classes from "./review.module.css";
import { progressParts, type ReviewCounts } from "./reviewModel";

export type ReviewProgressProps = {
  counts: ReviewCounts;
  /** A thin bar of how much is decided under the words. Default true. */
  withBar?: boolean;
  /** A smaller line for a step's toolbar. */
  size?: "sm" | "xs";
};

/**
 * The one progress model of every review (§4.14): "14 to review · 2 changed · 48 decided", with a
 * thin bar of the decided share. The review screen's header and the steps' compact lists show it.
 */
export function ReviewProgress({ counts, withBar = true, size = "sm" }: ReviewProgressProps) {
  const parts = progressParts(counts);
  const share = counts.all === 0 ? 0 : (counts.decided / counts.all) * 100;
  return (
    <div className={classes.progress} data-size={size}>
      <span className={classes.progressText} aria-live="polite">
        {parts.map((part, index) => (
          <Fragment key={part.key}>
            {index > 0 && <span className={classes.progressDot}>·</span>}
            <span data-tone={part.tone}>{part.text}</span>
          </Fragment>
        ))}
      </span>
      {withBar && counts.all > 0 && (
        <Tooltip label={`${counts.decided} of ${counts.all} decided`} openDelay={300}>
          <Progress value={share} size={4} radius="xl" color="teal" className={classes.progressBar} aria-label="Decided" />
        </Tooltip>
      )}
    </div>
  );
}
