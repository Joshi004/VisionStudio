import { Fragment, type ReactNode } from "react";
import { Badge, Code, Group, List, Paper, Stack, Switch, Text } from "@mantine/core";

import type { StoryBibleOut } from "../../api/storyBible";
import { Disclosure } from "../../ui/Disclosure";
import { TimeAgo } from "../../ui/TimeAgo";
import classes from "../entities/entities.module.css";
import { SectionHeader } from "../../ui/PageHeader";

type Content = StoryBibleOut["content"];

type Field = {
  label: string;
  /** One text, or a list of short texts. */
  read: (content: Content) => string | readonly string[];
};

/** The Story Bible's parts, in reading order, with the owner's words for them. */
const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "The story",
    fields: [
      { label: "Title", read: (content) => content.title },
      { label: "Language", read: (content) => content.language },
      { label: "Genre", read: (content) => content.genre },
      { label: "Tone", read: (content) => content.tone },
    ],
  },
  {
    title: "Look and time",
    fields: [
      { label: "Visual style", read: (content) => content.visual_style },
      { label: "Time period", read: (content) => content.time_period },
    ],
  },
  {
    title: "Telling",
    fields: [{ label: "Narration", read: (content) => content.storytelling_style.narration }],
  },
  {
    title: "Rules of the world",
    fields: [{ label: "World rules", read: (content) => content.world_rules }],
  },
];

function isList(value: string | readonly string[]): value is readonly string[] {
  return Array.isArray(value);
}

function same(a: string | readonly string[], b: string | readonly string[]): boolean {
  if (isList(a) && isList(b)) {
    return a.length === b.length && a.every((item, index) => item === b[index]);
  }
  return a === b;
}

/** The value, and with a previous version what changed: list items added and removed, a text before and after. */
function FieldValue({ value, before }: { value: string | readonly string[]; before?: string | readonly string[] }) {
  const changed = before !== undefined && !same(value, before);
  if (isList(value)) {
    const old = before !== undefined && isList(before) ? before : [];
    const removed = changed ? old.filter((item) => !value.includes(item)) : [];
    if (value.length === 0 && removed.length === 0) {
      return <Text size="sm" c="dimmed">None</Text>;
    }
    const short = value.every((item) => item.length <= 40) && removed.every((item) => item.length <= 40);
    const items: ReactNode[] = [
      ...value.map((item) => (
        <span key={`now-${item}`} className={changed && !old.includes(item) ? classes.added : undefined}>
          {item}
        </span>
      )),
      ...removed.map((item) => (
        <span key={`was-${item}`} className={classes.removed}>
          {item}
        </span>
      )),
    ];
    if (short) {
      return (
        <Group gap={6}>
          {items.map((item, index) => (
            <Badge key={index} variant="light" color="gray" style={{ textTransform: "none" }} fw={400}>
              {item}
            </Badge>
          ))}
        </Group>
      );
    }
    return (
      <List size="sm" spacing={4}>
        {items.map((item, index) => (
          <List.Item key={index}>{item}</List.Item>
        ))}
      </List>
    );
  }
  if (!changed) {
    return <>{value === "" ? <Text span size="sm" c="dimmed">Empty</Text> : value}</>;
  }
  return (
    <Stack gap={4}>
      {typeof before === "string" && before !== "" && <span className={classes.removed}>{before}</span>}
      <span className={classes.added}>{value}</span>
    </Stack>
  );
}

type StoryBibleViewProps = {
  bible: StoryBibleOut;
  /** The version before it, to show what changed; null when there is none or it is loading. */
  previous: StoryBibleOut | null;
  compare: boolean;
  onCompare: (compare: boolean) => void;
  /** True while the earlier version loads for the comparison. */
  comparing?: boolean;
  /** There is a version before this one. */
  canCompare: boolean;
};

/**
 * The Story Bible to read (UX-025): its parts as sections with their labels, the version and who
 * wrote it, and, against the version before it, what changed: new words in green, removed ones
 * struck through. The stored JSON is only under **Technical**.
 */
export function StoryBibleView({ bible, previous, compare, onCompare, comparing = false, canCompare }: StoryBibleViewProps) {
  const before = compare && previous ? previous.content : null;
  const changes = previous
    ? SECTIONS.flatMap((section) => section.fields).filter((field) => !same(field.read(bible.content), field.read(previous.content))).length
    : 0;
  return (
    <Paper withBorder p="md">
      <Stack gap="md">
        <Group justify="space-between" align="flex-start" gap="sm">
          <SectionHeader
            title={`Version ${bible.version}`}
            badge={
              <Badge variant="light" color={bible.source === "ai" ? "violet" : "teal"} style={{ textTransform: "none" }}>
                {bible.source === "ai" ? "Written by the model" : "Edited by you"}
              </Badge>
            }
            description={<TimeAgo time={bible.created_at} size="xs" prefix="Made" />}
          />
          {canCompare && (
            <Switch
              size="sm"
              checked={compare}
              disabled={comparing}
              onChange={(event) => onCompare(event.currentTarget.checked)}
              label={
                previous && compare
                  ? `Changes since version ${previous.version}: ${changes === 0 ? "none" : changes}`
                  : "Show the changes since the version before"
              }
            />
          )}
        </Group>

        {SECTIONS.map((section) => (
          <Stack key={section.title} gap="xs">
            <Text size="xs" fw={600} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.04em" }}>
              {section.title}
            </Text>
            <div className={classes.bibleGrid}>
              {section.fields.map((field) => {
                const value = field.read(bible.content);
                const was = before ? field.read(before) : undefined;
                const changed = was !== undefined && !same(value, was);
                return (
                  <Fragment key={field.label}>
                    <div className={classes.bibleLabel}>{field.label}</div>
                    <div className={`${classes.bibleValue} ${changed ? classes.changedMark : ""}`}>
                      <FieldValue value={value} before={was} />
                    </div>
                  </Fragment>
                );
              })}
            </div>
          </Stack>
        ))}

        <Disclosure label="Technical">
          <Stack gap="xs">
            <Text size="xs" c="dimmed">
              Version {bible.version} as stored{bible.job_id !== null ? `, made by job ${bible.job_id}` : ""}.
            </Text>
            <Code block style={{ maxHeight: 360, overflow: "auto" }}>
              {JSON.stringify(bible.content, null, 2)}
            </Code>
          </Stack>
        </Disclosure>
      </Stack>
    </Paper>
  );
}
