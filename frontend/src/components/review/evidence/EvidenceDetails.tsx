import { Anchor, Stack, Text } from "@mantine/core";

import type { EvidenceReviewItem } from "../../../api/evidence";
import type { ReviewItemContext } from "../../../ui/review";
import { safeHref } from "../../story/safeHref";
import classes from "../research/research.module.css";
import { TIER_LABEL, openPiece, type EvidenceItem } from "./evidenceItems";

/** Where a piece comes from: publisher, title (a link), date, page, and the archive copy. */
function SourceLine({ piece }: { piece: EvidenceReviewItem }) {
  const source = piece.source;
  if (source === null) return <Text size="sm" c="dimmed">No source given.</Text>;
  const url = safeHref(source.final_url) ?? safeHref(source.url);
  const archive = safeHref(source.archive_url);
  const name = source.title ?? source.publisher ?? "Source";
  return (
    <Stack gap={2}>
      <Text size="sm" className={classes.wrap}>
        {source.publisher !== null && source.title !== null ? `${source.publisher}: ` : ""}
        {url !== null ? (
          <Anchor href={url} target="_blank" rel="noopener noreferrer" inherit>
            {name}
          </Anchor>
        ) : (
          name
        )}
        {source.published !== null ? `, ${source.published}` : ""}
        {piece.page !== null ? `, page ${piece.page}` : ""}
      </Text>
      {(piece.source_tier !== null || archive !== null) && (
        <Text size="xs" c="dimmed">
          {piece.source_tier !== null ? (TIER_LABEL[piece.source_tier] ?? piece.source_tier) : ""}
          {piece.source_tier !== null && archive !== null ? " · " : ""}
          {archive !== null && (
            <Anchor href={archive} target="_blank" rel="noopener noreferrer" inherit>
              Archive copy
            </Anchor>
          )}
        </Text>
      )}
    </Stack>
  );
}

/**
 * The evidence review's details (§4.14): the piece open (its source, quote, what it says, the
 * agent's notes, warnings and whether its text is big enough to read), then the claim (the
 * agent's summary, problems and warnings, and what was tried when nothing was found). Everything
 * the agent wrote is plain text.
 */
export function EvidenceDetails({ item }: { item: EvidenceItem; context: ReviewItemContext<EvidenceItem> }) {
  const claim = item.claim;
  const piece = openPiece(item);
  const readability = piece?.readability ?? null;

  return (
    <Stack gap={0}>
      {piece !== undefined && (
        <section className={classes.section}>
          <span className={classes.label}>Source of {piece.evidence_id}</span>
          <SourceLine piece={piece} />
          {piece.quote !== null && (
            <Text size="sm" className={classes.wrap}>
              <Text span c="dimmed">
                Quote:{" "}
              </Text>
              &ldquo;{piece.quote}&rdquo;
            </Text>
          )}
          {piece.what_it_says !== null && (
            <Text size="sm" className={classes.wrap}>
              <Text span c="dimmed">
                What it says:{" "}
              </Text>
              {piece.what_it_says}
            </Text>
          )}
          {piece.agent_notes !== null && piece.agent_notes !== "" && (
            <Text size="sm" c="dimmed" className={classes.wrap}>
              Agent&apos;s notes: {piece.agent_notes}
            </Text>
          )}
          {readability !== null && piece.usable && (
            <Text size="xs" c={readability.ok ? "dimmed" : "orange"}>
              Text on screen about {Math.round(readability.text_height_px)} px tall
              {readability.ok ? " (readable)" : `; at least ${Math.round(readability.min_px)} px is needed`}.
            </Text>
          )}
          {piece.warnings.map((text) => (
            <span key={text} className={classes.warning}>
              {text}
            </span>
          ))}
        </section>
      )}

      <section className={classes.section}>
        <span className={classes.label}>The claim</span>
        <p className={classes.sentence}>
          {claim.sentence !== "" ? claim.sentence : claim.text}
        </p>
        {claim.summary !== "" && (
          <Text size="sm" className={classes.wrap}>
            <Text span c="dimmed">
              Research:{" "}
            </Text>
            {claim.summary}
          </Text>
        )}
        {claim.problems.map((text) => (
          <span key={`p-${text}`} className={classes.problem}>
            {text}
          </span>
        ))}
        {claim.warnings.map((text) => (
          <span key={`w-${text}`} className={classes.warning}>
            {text}
          </span>
        ))}
      </section>

      {claim.attempts.length > 0 && (claim.status === "not_found" || claim.status === "blocked" || claim.items.length === 0) && (
        <section className={classes.section}>
          <span className={classes.label}>What was tried</span>
          {claim.attempts.map((attempt, index) => (
            <Text key={index} size="xs" c="dimmed" className={classes.wrap}>
              {attempt.what}: {attempt.outcome}
            </Text>
          ))}
        </section>
      )}
    </Stack>
  );
}
