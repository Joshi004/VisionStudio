import { Stack, Text } from "@mantine/core";

import { formatSeconds } from "../../../format";
import { Disclosure } from "../../../ui/Disclosure";
import { Measurements } from "../../musicLab/MusicRunRating";
import classes from "./listen.module.css";
import { pickedBy, useFocusedTake, type ListenTake } from "./listenItems";
import type { ListenViewProps } from "./ListenFocus";

/** The field that holds the wording itself, by model. */
const TEXT_FIELDS = ["caption", "prompt", "text"];

/** "time_signature" → "Time signature". */
function fieldName(key: string): string {
  const words = key.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function fieldValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(fieldValue).join(", ");
  return JSON.stringify(value);
}

/** What was sent to the model, readable: the wording first, then each setting by name. */
export function SentFields({ fields, extra = [] }: { fields: Record<string, unknown>; extra?: [string, string][] }) {
  const textKey = TEXT_FIELDS.find((key) => typeof fields[key] === "string");
  const others = Object.entries(fields).filter(([key, value]) => key !== textKey && value !== "" && value !== null);
  return (
    <Stack gap={6}>
      {textKey !== undefined && (
        <Text size="sm" className={classes.wrap}>
          {String(fields[textKey])}
        </Text>
      )}
      <dl className={classes.fields}>
        {others.map(([key, value]) => (
          <div key={key} className={classes.fieldRow}>
            <dt>{fieldName(key)}</dt>
            <dd>{fieldValue(value)}</dd>
          </div>
        ))}
        {extra.map(([name, value]) => (
          <div key={name} className={classes.fieldRow}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Stack>
  );
}

/** What was sent for a take, with the length asked for and the seed. */
export function WhatWasSent({ take }: { take: ListenTake }) {
  return (
    <SentFields
      fields={take.fields}
      extra={[
        ["Length asked for", formatSeconds(take.requestedS)],
        ["Seed", String(take.seed)],
      ]}
    />
  );
}

/**
 * The listening review's details (§4.14): the lines the cue plays under, the focused take's
 * check and measurements, and **What was sent**, readable, folded away.
 */
export function ListenDetails({ item, store }: ListenViewProps) {
  const take = useFocusedTake(store, item);
  const lines = item.place?.lines ?? [];

  return (
    <Stack gap={0}>
      {item.place !== null && (
        <section className={classes.section}>
          <span className={classes.label}>Plays under</span>
          {lines.length === 0 ? (
            <Text size="sm" c="dimmed">
              No spoken line under it.
            </Text>
          ) : (
            <div className={classes.lines}>
              {lines.map((group) => (
                <Stack key={group.sceneId} gap={2}>
                  <Text size="xs" c="dimmed">
                    {group.title}
                  </Text>
                  {group.lines.map((line) => (
                    <Text key={line.ref} size="sm" c={line.partial ? "dimmed" : undefined}>
                      {line.text}
                      {line.partial ? " (partly)" : ""}
                      {line.riseAfter ? (
                        <Text span size="xs" c="dimmed">
                          {" "}
                          · the music rises after it
                        </Text>
                      ) : null}
                    </Text>
                  ))}
                </Stack>
              ))}
            </div>
          )}
        </section>
      )}

      {take !== null && (
        <section className={classes.section}>
          <span className={classes.label}>{take.label}</span>
          {take.selected && (
            <Text size="sm">
              In use{take.locked ? ", locked" : ""}. {pickedBy(take)}.
            </Text>
          )}
          {take.checkPassed === true && (
            <Text size="sm" c="teal">
              Passed its check.
            </Text>
          )}
          {take.problems.length > 0 && (
            <Text size="sm" c="orange" className={classes.wrap}>
              {take.problems.join(" ")}
            </Text>
          )}
          {take.rejected && take.rejectNote !== null && (
            <Text size="sm" c="dimmed" className={classes.wrap}>
              Your note: {take.rejectNote}
            </Text>
          )}
          {take.run !== null && <Measurements run={take.run} />}
          <Disclosure label="What was sent">
            <WhatWasSent take={take} />
          </Disclosure>
        </section>
      )}

      <section className={classes.section}>
        <span className={classes.label}>About it</span>
        <Text size="sm">{item.meta}</Text>
        <Text size="xs" c="dimmed" className={classes.wrap}>
          {item.words}
        </Text>
      </section>
    </Stack>
  );
}
