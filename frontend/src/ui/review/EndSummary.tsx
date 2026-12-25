import { useState } from "react";
import { Button, Group, Stack, Text, Title, Tooltip } from "@mantine/core";

import { describeError } from "../../api/errors";
import { ICON_SIZE, Icons } from "../icons";
import { notify } from "../notify";
import type { BulkNoun } from "../selection";
import classes from "./review.module.css";
import { tallyText, type ReviewCounts, type ReviewFilter } from "./reviewModel";
import type { ReviewFinish, ReviewRunContext } from "./types";

export type EndSummaryProps = {
  title: string;
  noun: BulkNoun;
  counts: ReviewCounts;
  /** What this visit did, by the done form of each verb. */
  tally: ReadonlyMap<string, number>;
  failed: number;
  finish: ReviewFinish | null;
  runContext: ReviewRunContext;
  filter: ReviewFilter;
  onShowAll: () => void;
  onReviewAgain: () => void;
  onExit: () => void;
};

/**
 * The end of the queue (§4.14): what this visit did ("14 reviewed, 2 regenerated, 1 failed"),
 * what is left, and the step's finishing action (**Review done** for evidence and footage), on
 * the same screen.
 */
export function EndSummary({
  title,
  noun,
  counts,
  tally,
  failed,
  finish,
  runContext,
  filter,
  onShowAll,
  onReviewAgain,
  onExit,
}: EndSummaryProps) {
  const [finishing, setFinishing] = useState(false);
  const did = tallyText(tally, failed);
  const left = counts.open;
  const heading =
    left === 0
      ? `Every ${noun[0]} is decided`
      : filter === "to_review"
        ? "The end of the queue"
        : "Nothing more in this filter";

  return (
    <div className={classes.endSummary}>
      <Stack gap="md" align="center" maw={460}>
        <span className={classes.endIcon} data-done={left === 0 || undefined}>
          {left === 0 ? <Icons.done size={28} /> : <Icons.openReview size={28} />}
        </span>
        <Title order={2} className={classes.endTitle}>
          {heading}
        </Title>
        <Text c="dimmed" ta="center">
          {did ? `This visit: ${did}.` : `${title}: ${counts.decided} of ${counts.all} decided.`}
          {left > 0 ? ` ${left} still ${left === 1 ? "waits" : "wait"} for you.` : ""}
        </Text>
        {finish && (
          <Tooltip label={finish.unavailable} disabled={finish.unavailable === null} multiline maw={320}>
            <span>
              <Button
                size="md"
                leftSection={<Icons.done size={ICON_SIZE.button} />}
                disabled={finish.unavailable !== null}
                loading={finishing}
                onClick={async () => {
                  setFinishing(true);
                  try {
                    await finish.run(runContext);
                    notify.success(`${finish.label}: saved`);
                  } catch (cause) {
                    notify.error({ title: `Could not save ${finish.label.toLowerCase()}`, message: describeError(cause) });
                  } finally {
                    setFinishing(false);
                  }
                }}
              >
                {finish.label}
              </Button>
            </span>
          </Tooltip>
        )}
        <Group gap="xs" justify="center">
          {left > 0 && (
            <Button variant={finish ? "default" : "filled"} onClick={onReviewAgain}>
              Go to the first that waits
            </Button>
          )}
          {filter !== "all" && counts.all > 0 && (
            <Button variant="default" onClick={onShowAll}>
              Show all {counts.all}
            </Button>
          )}
          <Button variant={left === 0 && !finish ? "filled" : "default"} onClick={onExit}>
            Back to the step
          </Button>
        </Group>
      </Stack>
    </div>
  );
}
