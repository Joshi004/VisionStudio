import { Button, Group, Stack, Text } from "@mantine/core";

import { Disclosure } from "../Disclosure";
import { ICON_SIZE, Icons } from "../icons";
import type { BulkNoun, BulkOutcome, BulkVerb } from "./runQueue";
import { countOf, outcomeSummary } from "./runQueue";
import classes from "./selection.module.css";

function OutcomeRows({ outcomes }: { outcomes: BulkOutcome[] }) {
  return (
    <div className={classes.resultList}>
      {outcomes.map((outcome) => {
        const Icon =
          outcome.status === "done" ? Icons.done : outcome.status === "failed" ? Icons.failed : Icons.off;
        return (
          <div key={outcome.key} className={classes.resultRow}>
            <Icon size={ICON_SIZE.inline} className={classes.resultIcon}
              data-status={outcome.status}
              aria-hidden
            />
            <span>{outcome.label}</span>
            {outcome.message && <span className={classes.resultMessage}>{outcome.message}</span>}
          </div>
        );
      })}
    </div>
  );
}

export type BulkResultListProps = {
  outcomes: BulkOutcome[];
  verb: Pick<BulkVerb, "done">;
  noun: BulkNoun;
};

/**
 * What a bulk action did, item by item (§4.10; it generalises the old `BulkResultList`): the
 * failures first with their reasons, then what was not done, then what was done, folded.
 */
export function BulkResultList({ outcomes, verb, noun }: BulkResultListProps) {
  const done = outcomes.filter((outcome) => outcome.status === "done");
  const failed = outcomes.filter((outcome) => outcome.status === "failed");
  const skipped = outcomes.filter((outcome) => outcome.status === "skipped");
  return (
    <Stack gap="sm">
      <Text size="sm" fw={600}>
        {outcomeSummary(outcomes, verb)}
      </Text>
      {failed.length > 0 && (
        <Stack gap={4}>
          <Text size="xs" fw={600} c="red">
            {countOf(failed.length, noun)} failed
          </Text>
          <OutcomeRows outcomes={failed} />
        </Stack>
      )}
      {skipped.length > 0 && (
        <Stack gap={4}>
          <Text size="xs" fw={600} c="dimmed">
            {countOf(skipped.length, noun)} not done
          </Text>
          <OutcomeRows outcomes={skipped} />
        </Stack>
      )}
      {done.length > 0 &&
        (failed.length + skipped.length === 0 ? (
          <OutcomeRows outcomes={done} />
        ) : (
          <Disclosure label={`${countOf(done.length, noun)} ${verb.done}`} count={done.length}>
            <OutcomeRows outcomes={done} />
          </Disclosure>
        ))}
    </Stack>
  );
}

export type BulkResultDialogProps = BulkResultListProps & {
  /** Runs the failed items again (and the ones not done), shown as **Retry failed**. */
  onRetryFailed?: (outcomes: BulkOutcome[]) => void;
  onClose: () => void;
};

/**
 * The inside of the result dialog of a bulk action that did not go through for every item: each
 * failure with its reason, **Retry failed** and **Close**. `openBulkResultDialog` opens it.
 */
export function BulkResultDialog({ outcomes, verb, noun, onRetryFailed, onClose }: BulkResultDialogProps) {
  const again = outcomes.filter((outcome) => outcome.status !== "done");
  return (
    <Stack gap="md">
      <BulkResultList outcomes={outcomes} verb={verb} noun={noun} />
      <Group justify="flex-end" gap="sm">
        {onRetryFailed && again.length > 0 && (
          <Button
            variant="default"
            leftSection={<Icons.retry size={ICON_SIZE.button} />}
            onClick={() => {
              onClose();
              onRetryFailed(again);
            }}
          >
            Retry failed ({again.length})
          </Button>
        )}
        <Button onClick={onClose} data-autofocus>
          Close
        </Button>
      </Group>
    </Stack>
  );
}
