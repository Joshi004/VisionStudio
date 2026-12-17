import { Badge, Group, Stack, Text } from "@mantine/core";

import type { GraphicShotBrief } from "../../api/graphicBriefs";
import { formatClockTenths } from "../../format";
import { KIND_LABELS, OP_LABELS } from "../graphicsLab/graphicsLabView";
import { briefSourceText, factText } from "./briefText";
import classes from "./briefDetails.module.css";

/**
 * A graphic's brief, readable (UX-017): its kind, who wrote it, the intent and the visual brief,
 * the numbers with where each is said, and the beats with the words each one waits for. One
 * column of short lines, so it reads the same in the Graphic briefs step and in the review's
 * details.
 */
export function BriefDetails({ brief, withVersion = true }: { brief: GraphicShotBrief; withVersion?: boolean }) {
  const { content } = brief;
  return (
    <Stack gap="sm">
      <Group gap="xs">
        <Badge variant="light">{KIND_LABELS[content.kind]}</Badge>
        {withVersion && (
          <Text size="xs" c="dimmed">
            Brief v{brief.version}, {briefSourceText(brief.source)}
          </Text>
        )}
      </Group>
      {brief.feedback && (
        <Text size="xs" c="dimmed" className={classes.wrap}>
          Your note: {brief.feedback}
        </Text>
      )}
      <Stack gap={4}>
        <Text size="sm" fw={600} className={classes.wrap}>
          {content.intent}
        </Text>
        <Text size="sm" className={classes.wrap}>
          {content.visual_brief}
        </Text>
      </Stack>

      <div>
        <Text className={classes.label}>Numbers</Text>
        {content.facts.length === 0 && content.derived.length === 0 ? (
          <Text size="xs" c="dimmed">
            None: the graphic shows no figures.
          </Text>
        ) : (
          <ul className={classes.list}>
            {content.facts.map((fact) => (
              <li key={fact.id}>
                <span className={classes.id}>{fact.id}</span>
                <span>
                  {fact.label} <strong>{factText(fact)}</strong>
                  <span className={classes.muted}> · said as &ldquo;{fact.said_as}&rdquo;</span>
                </span>
              </li>
            ))}
            {content.derived.map((item) => (
              <li key={item.id}>
                <span className={classes.id}>{item.id}</span>
                <span>
                  {item.label}
                  <span className={classes.muted}>
                    {" "}
                    · {OP_LABELS[item.op]} of {item.of.join(", ")}, worked out by code
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <Text className={classes.label}>Beats</Text>
        <ul className={classes.list}>
          {content.beats.map((beat) => (
            <li key={beat.id}>
              <span className={classes.id}>{beat.at_s !== null ? formatClockTenths(beat.at_s) : beat.id}</span>
              <span>
                <span className={classes.phrase}>&ldquo;{beat.phrase}&rdquo;</span> {beat.shows}
                {beat.refs.length > 0 && <span className={classes.muted}> · {beat.refs.join(", ")}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Stack>
  );
}
