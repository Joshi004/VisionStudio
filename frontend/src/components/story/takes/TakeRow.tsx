import { Badge, Button, Group, Stack, Text, Tooltip } from "@mantine/core";

import type { ShotTake } from "../../../api/shotTakes";
import { StatusBadge, toStatus } from "../../../ui/status";
import { JobStatusBadge } from "../../jobs/JobStatusBadge";
import { PromptHoverCard } from "../PromptHoverCard";
import { HeardWords } from "./HeardWords";
import { CheckBadge, DialogueBadge } from "./TakeBadges";
import { TakePlayer } from "./TakePlayer";
import { canSelect, clipText, failedACheck } from "./takeRules";
import classes from "./takes.module.css";
import { USE_ANYWAY_HINT, USE_TAKE_HINT } from "./useShotTakesActions";

type TakeRowProps = {
  take: ShotTake;
  /** "Shot 4": what the player says it plays. */
  shotName: string;
  /** A request runs on the shot: the take cannot be used meanwhile. */
  busy: boolean;
  onUse: () => void;
  /** The clip above the details instead of beside them (a narrow place: the shot inspector). */
  stacked?: boolean;
};

/**
 * One take of a shot (UX-019): its clip, which plays without being selected, its number, state
 * and checks, the words heard against the line, what went wrong, and **Use this take** (or
 * **Use anyway** for a take that failed a check).
 */
export function TakeRow({ take, shotName, busy, onUse, stacked = false }: TakeRowProps) {
  const anyway = failedACheck(take);
  return (
    <div className={classes.takeRow} data-stacked={stacked || undefined}>
      <div className={classes.takeMedia}>
        <TakePlayer take={take} label={`${shotName}, take ${take.take_number}`} />
      </div>
      <Stack gap={4} className={classes.takeInfo}>
        <Group gap="xs" wrap="wrap">
          <PromptHoverCard jobId={take.job?.id ?? null} codeNote="No prompt is stored for this take: its job is gone.">
            <Badge variant="outline" color="gray" style={{ cursor: "help" }}>
              Take {take.take_number}
            </Badge>
          </PromptHoverCard>
          {take.selected ? (
            <StatusBadge status="in_use" />
          ) : take.state === "checking_dialogue" ? (
            <StatusBadge status="running" label="Checking the dialogue" />
          ) : take.state !== "ready" ? (
            <StatusBadge status={toStatus(take.state)} />
          ) : null}
          <CheckBadge take={take} />
          <DialogueBadge take={take} />
          {take.job !== null && take.job.status !== "succeeded" && <JobStatusBadge job={take.job} />}
          {take.dialogue_job !== null && take.dialogue_job.status !== "succeeded" && (
            <JobStatusBadge job={take.dialogue_job} />
          )}
          {canSelect(take) && (
            <Tooltip label={anyway ? USE_ANYWAY_HINT : USE_TAKE_HINT} multiline maw={300} withArrow>
              <Button
                size="compact-xs"
                variant={anyway ? "default" : "light"}
                disabled={busy}
                onClick={onUse}
                ml="auto"
              >
                {anyway ? "Use anyway" : "Use this take"}
              </Button>
            </Tooltip>
          )}
        </Group>
        <Text size="xs" c="dimmed">
          Seed {take.seed}
          {take.retry_attempt > 0 ? ` · automatic retry ${take.retry_attempt}` : ""}
          {take.state === "ready" || take.state === "checking_dialogue" ? ` · ${clipText(take)}` : ""}
        </Text>
        <HeardWords take={take} compact />
        <TakeProblems take={take} />
      </Stack>
    </div>
  );
}

/** What is wrong with a take, and where it starts from, in words. */
export function TakeProblems({ take }: { take: ShotTake }) {
  return (
    <>
      {take.anchor != null && (
        <Text size="xs" c="dimmed">
          Continues {take.anchor.from_shot_id.replace("shot_", "shot ")}: starts from{" "}
          {take.anchor.frame_index !== null ? `frame ${take.anchor.frame_index}` : "the last frame"} of its take{" "}
          {take.anchor.take_number}
          {take.anchor.use === "reference" ? " (as a reference picture)" : ""}.
        </Text>
      )}
      {take.reasons.map((text, index) => (
        <Text key={`${index}:${text}`} size="xs" c="orange">
          {text}
        </Text>
      ))}
      {take.validation?.passed === false &&
        take.validation.problems.map((problem) => (
          <Text key={problem.code} size="xs" c="red">
            {problem.message}
          </Text>
        ))}
      {take.validation?.passed &&
        (take.validation.warnings ?? []).map((problem) => (
          <Text key={problem.code} size="xs" c="orange">
            {problem.message} Used with a warning.
          </Text>
        ))}
      {take.state === "failed" && take.job?.error && (
        <Text size="xs" c="red" className={classes.wrap}>
          {take.job.error}
        </Text>
      )}
    </>
  );
}
