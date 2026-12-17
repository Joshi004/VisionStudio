import { Anchor, Stack, Text } from "@mantine/core";

import type { FootageReviewPiece } from "../../../api/footageReview";
import type { ReviewItemContext } from "../../../ui/review";
import { safeHref } from "../../story/safeHref";
import classes from "../research/research.module.css";
import { TIER_LABEL, openFootagePiece, pieceName, type FootageItem } from "./footageItems";

const ON_SCREEN_TEXT: Record<string, string> = {
  none: "No text on the picture",
  small: "Small text on the picture",
  large: "Large text on the picture",
};

function SourceLine({ piece }: { piece: FootageReviewPiece }) {
  const source = piece.source;
  if (source === null) return <Text size="sm" c="dimmed">{piece.origin === "owner" ? "Your own file." : "No source given."}</Text>;
  const href = safeHref(source.final_url) ?? safeHref(source.url);
  const name = source.title ?? source.publisher ?? "Source";
  return (
    <Text size="sm" className={classes.wrap}>
      {source.publisher !== null && source.title !== null ? `${source.publisher}: ` : ""}
      {href !== null ? (
        <Anchor href={href} target="_blank" rel="noopener noreferrer" inherit>
          {name}
        </Anchor>
      ) : (
        name
      )}
      {source.published !== null ? `, ${source.published}` : ""}
    </Text>
  );
}

/**
 * The footage review's details (§4.14): the piece open (its source and licence, the event it
 * shows and when, the text on it, the credit, the warnings) and the mark (the agent's summary, and
 * what was tried when nothing was found). Everything the agent wrote is plain text.
 */
export function FootageDetails({ item }: { item: FootageItem; context: ReviewItemContext<FootageItem> }) {
  const mark = item.mark;
  const piece = openFootagePiece(item);
  return (
    <Stack gap={0}>
      {piece !== undefined && (
        <section className={classes.section}>
          <span className={classes.label}>Source of {pieceName(piece)}</span>
          <SourceLine piece={piece} />
          {piece.tier !== null && (
            <Text size="xs" c="dimmed">
              {TIER_LABEL[piece.tier] ?? piece.tier}
              {piece.source?.licence ? ` · Licence: ${piece.source.licence}` : ""}
            </Text>
          )}
          {(piece.same_event !== null || piece.event_date !== null) && (
            <Text size="sm" className={classes.wrap}>
              {piece.same_event === "yes" && "The event the words describe"}
              {piece.same_event === "no" && "Another occasion (file footage)"}
              {piece.same_event === "unknown" && "Not checked whether it is the same event"}
              {piece.event_date !== null ? `${piece.same_event !== null ? ". " : ""}Event date: ${piece.event_date}` : ""}
            </Text>
          )}
          {piece.on_screen_text !== null && (
            <Text size="xs" c="dimmed">
              {ON_SCREEN_TEXT[piece.on_screen_text] ?? piece.on_screen_text}
              {piece.focus_text ? `: “${piece.focus_text}”` : ""}
            </Text>
          )}
          {piece.credit !== null && (
            <Text size="xs" c="dimmed" className={classes.wrap}>
              Credit: {piece.credit}
            </Text>
          )}
          {piece.warnings.map((warning) => (
            <span key={warning.code} className={classes.warning}>
              {warning.message}
            </span>
          ))}
        </section>
      )}

      <section className={classes.section}>
        <span className={classes.label}>The mark</span>
        <p className={classes.sentence}>{mark.sentence !== "" ? mark.sentence : mark.text}</p>
        {mark.summary !== "" && (
          <Text size="sm" className={classes.wrap}>
            <Text span c="dimmed">
              Research:{" "}
            </Text>
            {mark.summary}
          </Text>
        )}
      </section>

      {mark.attempts.length > 0 && mark.pieces.length === 0 && (
        <section className={classes.section}>
          <span className={classes.label}>What the agent tried</span>
          {mark.attempts.map((attempt, index) => (
            <Text key={index} size="xs" c="dimmed" className={classes.wrap}>
              {attempt.what}: {attempt.outcome}
            </Text>
          ))}
        </section>
      )}
    </Stack>
  );
}
