import {
  Anchor,
  Badge,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Text,
  UnstyledButton,
} from "@mantine/core";

import { Highlighted } from "../common/SpokenSearch";
import { reviewCardId, scrollToCard, type ReviewFilter } from "./reviewMarks";
import { ICON_SIZE, Icons } from "../../ui/icons";

/* The folds of the evidence and footage reviews (REV-010); see `decisionGroups.ts`. */

type DecisionSummaryProps = {
  /** The claims or marks still to decide. */
  toDecide: number;
  total: number;
  filter: ReviewFilter;
  onFilter: (filter: ReviewFilter) => void;
  /** The first card still to decide that the search shows, or null when there is none. */
  nextKey: string | null;
  /** "claim" or "mark", for the button's hover text. */
  noun: string;
};

/** The top line of a review: how many are still to decide, the switch, and **Next to decide**. */
export function DecisionSummary({
  toDecide,
  total,
  filter,
  onFilter,
  nextKey,
  noun,
}: DecisionSummaryProps) {
  return (
    <Group gap="sm" align="center">
      <Text size="sm" fw={600} c={toDecide > 0 ? undefined : "dimmed"}>
        {toDecide > 0 ? `Still to decide: ${toDecide} of ${total}` : "Everything is decided"}
      </Text>
      <SegmentedControl
        size="xs"
        value={filter}
        onChange={(value) => onFilter(value as ReviewFilter)}
        data={[
          { value: "all", label: "All" },
          { value: "to_review", label: "To decide" },
        ]}
      />
      <Button
        size="compact-sm"
        variant="default"
        disabled={nextKey === null}
        onClick={() => nextKey !== null && scrollToCard(nextKey)}
        title={`Scrolls to the first ${noun} you have not decided on yet.`}
      >
        Next to decide
      </Button>
    </Group>
  );
}

/** The divider before the decided cards. */
export function DecidedDivider({ count }: { count: number }) {
  return (
    <Text size="xs" c="dimmed" fw={600} mt={4}>
      Decided ({count})
    </Text>
  );
}

type DecidedLineProps = {
  cardKey: string;
  label: string;
  text: string;
  words: string[];
  /** The verdicts and what is shown, after the words. */
  detail: string;
  /** The badge: "Decided" with a check, or what a card that cannot be decided says. */
  badge?: string;
  onUnfold: () => void;
};

/** A decided card folded to one line. It loads no picture or video; a click opens it. */
export function DecidedLine({
  cardKey,
  label,
  text,
  words,
  detail,
  badge,
  onUnfold,
}: DecidedLineProps) {
  return (
    <Paper withBorder id={reviewCardId(cardKey)}>
      <UnstyledButton
        onClick={onUnfold}
        p="xs"
        w="100%"
        title="Click to open it for this visit. Your decisions stay as they are."
      >
        <Group gap="xs" wrap="nowrap" align="flex-start">
          <Badge
            color={badge === undefined ? "green" : "gray"}
            variant="light"
            style={{ flexShrink: 0 }}
            leftSection={badge === undefined ? <Icons.accepted size={ICON_SIZE.badge} /> : undefined}
          >
            {badge ?? "Decided"}
          </Badge>
          <Text size="sm" fw={600} style={{ flexShrink: 0 }}>
            {label}
          </Text>
          <Text size="sm" lineClamp={2} style={{ flex: 1, wordBreak: "break-word" }}>
            <Highlighted text={text} words={words} />
          </Text>
          <Text size="xs" c="dimmed" style={{ flexShrink: 0, maxWidth: "40%" }}>
            {detail}
          </Text>
        </Group>
      </UnstyledButton>
    </Paper>
  );
}

/** Where a card the owner just decided was, for a few seconds: "… moved to Decided · Show". */
export function MovedNote({
  label,
  text,
  onShow,
}: {
  label: string;
  text: string;
  onShow: () => void;
}) {
  return (
    <Group gap={4} wrap="nowrap" px="xs" data-moved-note>
      <Text size="xs" c="dimmed" truncate style={{ minWidth: 0 }}>
        {label} &ldquo;{text}&rdquo;
      </Text>
      <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
        moved to Decided ·
      </Text>
      <Anchor component="button" type="button" size="xs" onClick={onShow} style={{ flexShrink: 0 }}>
        Show
      </Anchor>
    </Group>
  );
}
