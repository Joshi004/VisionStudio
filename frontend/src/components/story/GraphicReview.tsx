import { Badge, Button, Group, Paper, SegmentedControl, Text, UnstyledButton } from "@mantine/core";

import { Highlighted } from "../common/SpokenSearch";
import { reviewCardId, scrollToCard, type ReviewFilter } from "./reviewMarks";
import { ICON_SIZE, Icons } from "../../ui/icons";

/* The parts of the reviewed marks (REV-003) that both graphics steps show; see `reviewMarks.ts`. */

type ReviewSummaryProps = {
  reviewed: number;
  total: number;
  filter: ReviewFilter;
  onFilter: (filter: ReviewFilter) => void;
  /** The first card left to review that the search shows, or null when there is none. */
  nextKey: string | null;
};

/** The top line of a panel: how many are reviewed, the switch, and **Next to review**. */
export function ReviewSummary({ reviewed, total, filter, onFilter, nextKey }: ReviewSummaryProps) {
  return (
    <Group gap="sm" align="center">
      <Text size="sm" fw={600}>
        {reviewed} of {total} reviewed
      </Text>
      <SegmentedControl
        size="xs"
        value={filter}
        onChange={(value) => onFilter(value as ReviewFilter)}
        data={[
          { value: "all", label: "All" },
          { value: "to_review", label: "To review" },
        ]}
      />
      <Button
        size="compact-sm"
        variant="default"
        disabled={nextKey === null}
        onClick={() => nextKey !== null && scrollToCard(nextKey)}
        title="Scrolls to the first graphic you have not reviewed yet."
      >
        Next to review
      </Button>
    </Group>
  );
}

/** The divider before the reviewed cards of a scene. */
export function ReviewedDivider({ count }: { count: number }) {
  return (
    <Text size="xs" c="dimmed" fw={600} mt={4}>
      Reviewed ({count})
    </Text>
  );
}

type ReviewedLineProps = {
  cardKey: string;
  label: string;
  text: string;
  words: string[];
  /** What the graphic uses, or the brief's version, after the words. */
  detail: string;
  onUnfold: () => void;
};

/** A reviewed card folded to one line. It loads no video; a click opens it for this visit. */
export function ReviewedLine({ cardKey, label, text, words, detail, onUnfold }: ReviewedLineProps) {
  return (
    <Paper withBorder id={reviewCardId(cardKey)}>
      <UnstyledButton
        onClick={onUnfold}
        p="xs"
        w="100%"
        title="Reviewed. Click to open it for this visit; the mark stays."
      >
        <Group gap="xs" wrap="nowrap" align="flex-start">
          <Badge
            color="green"
            variant="light"
            style={{ flexShrink: 0 }}
            leftSection={<Icons.reviewed size={ICON_SIZE.badge} />}
          >
            Reviewed
          </Badge>
          <Text size="sm" fw={600} style={{ flexShrink: 0 }}>
            {label}
          </Text>
          <Text size="sm" lineClamp={2} style={{ flex: 1, wordBreak: "break-word" }}>
            <Highlighted text={text} words={words} />
          </Text>
          <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
            {detail}
          </Text>
        </Group>
      </UnstyledButton>
    </Paper>
  );
}

/** The owner's note on a suggested graphic (REV-009), which its brief writer follows. */
export function OwnerNote({ note, words }: { note: string; words: string[] }) {
  return (
    <Text size="xs" c="dimmed" style={{ wordBreak: "break-word" }}>
      Your note: <Highlighted text={note} words={words} />
    </Text>
  );
}
