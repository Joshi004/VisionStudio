import type { ReactNode } from "react";
import { Badge, Group, HoverCard, Stack, Text } from "@mantine/core";

import type { GraphicShotBrief } from "../../api/graphicBriefs";
import { KIND_LABELS, OP_LABELS } from "../graphicsLab/graphicsLabView";
import { briefSourceText, factText } from "./briefText";
import { formatClockTenths } from "../../format";

const WRAP = { whiteSpace: "pre-wrap", wordBreak: "break-word" } as const;

type BriefHoverCardProps = {
  /** The brief to show. Undefined when it is not in the shot's `briefs`. */
  brief: GraphicShotBrief | undefined;
  /** The owner's note the attempt itself was written with (REV-005), or null. */
  note?: string | null;
  /** Why the attempt cannot be used now (REV-006), or null. */
  misfit?: string | null;
  /** True when what the pointer rests on fills its row, not just its own width. */
  block?: boolean;
  /** What the pointer rests on. */
  children: ReactNode;
};

/**
 * Hover over an attempt of a graphic, or over its brief's version, to read the brief it was drawn
 * from (REV-004): the kind, the intent, the visual brief, the numbers, the beats, who wrote it and
 * the note it was written with. With `note`, also the note the attempt itself was written with
 * (**Regenerate with a note…**, REV-005), and with `misfit` why the attempt cannot be used now
 * (REV-006). Nothing is loaded: the graphics state carries the briefs.
 */
export function BriefHoverCard({
  brief,
  note = null,
  misfit = null,
  block = false,
  children,
}: BriefHoverCardProps) {
  return (
    <HoverCard
      width={440}
      shadow="md"
      withArrow
      openDelay={250}
      closeDelay={150}
      position="bottom-start"
    >
      <HoverCard.Target>
        <span style={{ display: block ? "block" : "inline-flex" }}>{children}</span>
      </HoverCard.Target>
      <HoverCard.Dropdown>
        <Stack gap="xs">
          {brief === undefined ? (
            <Text size="sm" c="dimmed">
              This brief is no longer stored.
            </Text>
          ) : (
            <BriefSummary brief={brief} />
          )}
          {note !== null && (
            <Stack gap={2}>
              <Text size="xs" c="dimmed">
                This try was made with your note
              </Text>
              <Text size="xs" style={WRAP}>
                {note}
              </Text>
            </Stack>
          )}
          {misfit !== null && (
            <Text size="xs" c="orange" style={WRAP}>
              Cannot be used now: {misfit}
            </Text>
          )}
        </Stack>
      </HoverCard.Dropdown>
    </HoverCard>
  );
}

function BriefSummary({ brief }: { brief: GraphicShotBrief }) {
  const { content } = brief;
  return (
    <Stack gap="xs">
      <Group gap="xs">
        <Text size="sm" fw={600}>
          Brief v{brief.version}
        </Text>
        <Badge variant="light">{KIND_LABELS[content.kind]}</Badge>
        <Text size="xs" c="dimmed">
          {briefSourceText(brief.source)}
        </Text>
      </Group>

      <Stack gap={2}>
        <Text size="sm" fw={600} style={WRAP}>
          {content.intent}
        </Text>
        <Text size="xs" style={WRAP}>
          {content.visual_brief}
        </Text>
      </Stack>

      {(content.facts.length > 0 || content.derived.length > 0) && (
        <Stack gap={2}>
          <Text size="xs" c="dimmed">
            Numbers
          </Text>
          {content.facts.map((fact) => (
            <Text key={fact.id} size="xs" style={WRAP}>
              {fact.id} {fact.label}: <b>{factText(fact)}</b>, said as &ldquo;
              {fact.said_as}&rdquo;
            </Text>
          ))}
          {content.derived.map((item) => (
            <Text key={item.id} size="xs" style={WRAP}>
              {item.id} {item.label}: worked out by code, the {OP_LABELS[item.op]} of{" "}
              {item.of.join(", ")}
            </Text>
          ))}
        </Stack>
      )}

      {content.beats.length > 0 && (
        <Stack gap={2}>
          <Text size="xs" c="dimmed">
            Beats: when the shot says the words, the graphic shows
          </Text>
          {content.beats.map((beat) => (
            <Text key={beat.id} size="xs" style={WRAP}>
              {beat.at_s !== null ? `At ${formatClockTenths(beat.at_s)}, ` : ""}
              &ldquo;{beat.phrase}
              &rdquo;: {beat.shows}
              {beat.refs.length > 0 ? ` (${beat.refs.join(", ")})` : ""}
            </Text>
          ))}
        </Stack>
      )}

      {brief.feedback && (
        <Stack gap={2}>
          <Text size="xs" c="dimmed">
            Written with your note
          </Text>
          <Text size="xs" style={WRAP}>
            {brief.feedback}
          </Text>
        </Stack>
      )}
    </Stack>
  );
}
