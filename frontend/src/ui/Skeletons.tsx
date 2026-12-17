import { AspectRatio, SimpleGrid, Skeleton, Stack } from "@mantine/core";

import classes from "./kit.module.css";

/*
 * First-load placeholders shaped like the content (§4.12): rows, cards and a media frame. A
 * reload in the background shows nothing; only a first load shows these.
 */

// Varied widths, so the rows read as text and not as a grid of bars.
const ROW_WIDTHS = ["62%", "48%", "71%", "55%", "40%", "66%", "52%", "60%"];

export type SkeletonRowsProps = {
  /** How many rows. */
  count?: number;
  /** A leading square (an icon or a thumbnail) on each row. */
  withLeading?: boolean;
  /** A short trailing block (a badge or a time) on each row. */
  withTrailing?: boolean;
  /** Draw the rows inside a bordered card, like a table. */
  framed?: boolean;
};

/** Rows of a list or a table. */
export function SkeletonRows({ count = 5, withLeading = false, withTrailing = true, framed = true }: SkeletonRowsProps) {
  const rows = Array.from({ length: count }, (_, index) => (
    <div key={index} className={classes.skeletonRow}>
      {withLeading && <Skeleton height={28} width={28} radius="sm" />}
      <Stack gap={6} style={{ flex: 1 }}>
        <Skeleton height={10} width={ROW_WIDTHS[index % ROW_WIDTHS.length]} radius="sm" />
        <Skeleton height={8} width="28%" radius="sm" />
      </Stack>
      {withTrailing && <Skeleton height={18} width={64} radius="sm" />}
    </div>
  ));
  return (
    <div className={framed ? classes.skeletonRows : undefined} aria-busy="true" aria-label="Loading">
      {rows}
    </div>
  );
}

export type SkeletonMediaProps = {
  /** Width over height: 16 / 9 for video, 2 / 3 for a portrait. */
  ratio?: number;
};

/** A picture or video frame. */
export function SkeletonMedia({ ratio = 16 / 9 }: SkeletonMediaProps) {
  return (
    <AspectRatio ratio={ratio}>
      <Skeleton radius="md" aria-busy="true" aria-label="Loading" />
    </AspectRatio>
  );
}

export type SkeletonCardsProps = {
  count?: number;
  /** Columns at full width; fewer on narrow windows. */
  cols?: number;
  /** A media frame at the top of each card, with this width-over-height ratio. */
  mediaRatio?: number;
  /** Text lines under the title. */
  lines?: number;
};

/** A grid of cards, with or without a media frame. */
export function SkeletonCards({ count = 6, cols = 3, mediaRatio, lines = 2 }: SkeletonCardsProps) {
  return (
    <SimpleGrid cols={{ base: Math.min(cols, 2), md: cols }} spacing="md" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={classes.skeletonCard}>
          {mediaRatio !== undefined && <SkeletonMedia ratio={mediaRatio} />}
          <Skeleton height={12} width={ROW_WIDTHS[index % ROW_WIDTHS.length]} radius="sm" />
          {Array.from({ length: lines }, (_, line) => (
            <Skeleton key={line} height={8} width={line === lines - 1 ? "45%" : "85%"} radius="sm" />
          ))}
        </div>
      ))}
    </SimpleGrid>
  );
}
