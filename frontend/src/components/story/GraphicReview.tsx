import { Button, Group, Paper, Stack, Text, Tooltip, UnstyledButton } from "@mantine/core";

import { Highlighted } from "../common/SpokenSearch";
import { reviewCardId, scrollToCard, type ReviewFilter } from "./reviewMarks";
import { StatusBadge } from "../../ui/status";
import { Icons } from "../../ui/icons";
import { StepToolbar } from "../../ui/step";

/* The parts of the reviewed marks (REV-003) that both graphics steps show; see `reviewMarks.ts`. */

type ReviewToolbarProps = {
  reviewed: number;
  total: number;
  filter: ReviewFilter;
  onFilter: (filter: ReviewFilter) => void;
  /** The search over the spoken words; it counts the cards the filter lists. */
  query: string;
  onQuery: (query: string) => void;
  matched: number;
  listed: number;
  /** "Filter the graphics". */
  label: string;
};

/**
 * The step's toolbar (§4.9) on both graphics steps: the search over the spoken words, and the
 * filter chips All and To review with their counts.
 */
export function ReviewToolbar({
  reviewed,
  total,
  filter,
  onFilter,
  query,
  onQuery,
  matched,
  listed,
  label,
}: ReviewToolbarProps) {
  return (
    <Stack gap={4}>
      <StepToolbar
        search={{ value: query, onChange: onQuery, matched, total: listed }}
        filters={{
          label,
          value: filter,
          onChange: onFilter,
          options: [
            { value: "all", label: "All", count: total },
            { value: "to_review", label: "To review", count: total - reviewed },
          ],
        }}
      />
      {query.trim() !== "" && matched === 0 && (
        <Text size="sm" c="dimmed">
          Nothing matches &ldquo;{query.trim()}&rdquo;.
        </Text>
      )}
    </Stack>
  );
}

/**
 * **Next to review**: scrolls to the first card left to review that the search shows. With
 * nothing left it says so in its tooltip.
 */
export function NextToReviewButton({
  nextKey,
  left,
  variant = "filled",
}: {
  nextKey: string | null;
  /** How many are left to review. */
  left: number;
  variant?: "filled" | "default";
}) {
  const button = (
    <Button
      variant={variant}
      leftSection={<Icons.openReview size={16} />}
      disabled={nextKey === null}
      onClick={() => nextKey !== null && scrollToCard(nextKey)}
    >
      {left > 0 ? `Next to review · ${left}` : "Next to review"}
    </Button>
  );
  return (
    <Tooltip
      label={
        nextKey === null
          ? "Every graphic the search shows is reviewed."
          : "Scrolls to the first graphic you have not reviewed yet."
      }
    >
      {nextKey === null ? <span style={{ display: "inline-flex" }}>{button}</span> : button}
    </Tooltip>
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
          <StatusBadge status="reviewed" style={{ flexShrink: 0 }} />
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
