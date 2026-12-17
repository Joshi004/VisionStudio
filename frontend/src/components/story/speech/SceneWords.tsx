import { Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { useMemo, useState } from "react";

import type { SceneSpeechWords, SpeechTake, SpeechUnitAudio, SpeechWords, TakeSource } from "../../../api/speechAudio";
import type { SpeechUnitsContent } from "../../../api/speechUnits";
import { formatClockTenths } from "../../../format";
import { Disclosure } from "../../../ui/Disclosure";
import { AudioPlayer } from "../../../ui/media";
import { SkeletonRows } from "../../../ui/Skeletons";
import { TimingBadge } from "./TimingBadge";
import classes from "../speech.module.css";
import { hasAudio, timingProblem } from "./speechModel";
import { useTakePlayer } from "./useTakePlayer";

type Word = SpeechWords["words"][number];

/**
 * The script's words in their units, each lit while it is said and clickable to hear it from
 * there: what the captions and callouts follow.
 */
function Transcript({
  words,
  groups,
  time,
  playing,
  onSeek,
}: {
  words: readonly Word[];
  /** The words of each unit, in order: [label, first word, last word]. */
  groups: readonly { key: string; label: string; first: number; last: number }[];
  time: number;
  playing: boolean;
  onSeek: (seconds: number) => void;
}) {
  return (
    <div className={classes.transcript}>
      {groups.map((group) => (
        <div key={group.key} className={classes.transcriptUnit}>
          <Text size="xs" c="dimmed" ta="center" pt={4} className="tabular-nums">
            {group.label}
          </Text>
          <div className={classes.words}>
            {words.slice(group.first, group.last + 1).map((word, offset) => {
              const current = time >= word.start && time < word.end;
              return (
                <span key={group.first + offset}>
                  <span
                    className={classes.word}
                    data-current={current || undefined}
                    data-said={(playing && time >= word.end) || undefined}
                    role="button"
                    tabIndex={-1}
                    title={`${formatClockTenths(word.start)} to ${formatClockTenths(word.end)}`}
                    onClick={() => onSeek(word.start)}
                  >
                    {word.text}
                  </span>{" "}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** One timed speech: its player with the word track, and the words in their units. */
function TimedSpeech({
  label,
  url,
  seconds,
  words,
  units,
  spans,
}: {
  label: string;
  url: string;
  seconds: number;
  words: SpeechWords | null;
  units: SpeechUnitsContent | null;
  spans: ReadonlyMap<string, { start: number; end: number }> | null;
}) {
  const player = useTakePlayer();
  const groups = useMemo(() => {
    if (words === null) {
      return [];
    }
    // Each unit takes the next words of the take, as the server splits them (take_timings).
    if (units !== null && spans !== null && spans.size === units.units.length) {
      const result: { key: string; label: string; first: number; last: number }[] = [];
      let position = 0;
      units.units.forEach((unit, index) => {
        const count = unit.text.split(/\s+/).filter((part) => part !== "").length;
        result.push({ key: unit.id, label: String(index + 1), first: position, last: position + count - 1 });
        position += count;
      });
      if (position === words.words.length) {
        return result;
      }
    }
    return [{ key: "all", label: "", first: 0, last: words.words.length - 1 }];
  }, [words, units, spans]);

  return (
    <Stack gap="sm">
      <AudioPlayer
        src={url}
        duration={seconds}
        preload="metadata"
        label={label}
        words={words?.words ?? null}
        handleRef={player.handleRef}
        onPlayingChange={player.onPlayingChange}
      />
      {words === null ? (
        <Text size="xs" c="dimmed">
          The words of this speech are not timed yet.
        </Text>
      ) : (
        <>
          {words.source === "estimated" && (
            <Text size="xs" c="orange">
              Too few words were heard, so each word got its share of the length: the times are
              estimated.
            </Text>
          )}
          <Transcript
            words={words.words}
            groups={groups}
            time={player.time}
            playing={player.playing}
            onSeek={(seconds) => player.seek(seconds)}
          />
        </>
      )}
    </Stack>
  );
}

type SceneWordsProps = {
  units: SpeechUnitsContent | null;
  /** The scene's speech words, loading or loaded. */
  words: SceneSpeechWords | undefined;
  loading: boolean;
  /** The take in use and, in a recorded project, the other one. */
  takeInUse: SpeechTake | null;
  otherTake: SpeechTake | null;
  source: TakeSource;
  recordedProject: boolean;
  /** A project that speaks unit by unit: each unit's speech. */
  unitAudio: readonly SpeechUnitAudio[];
};

/**
 * "Time the words" for one scene: the take's timing (how many words matched, what was heard),
 * its player with the word track, and the script's words in their units, lit as they are said.
 * In a recorded project the other take's timing can be looked at too.
 */
export function SceneWords({
  units,
  words,
  loading,
  takeInUse,
  otherTake,
  source,
  recordedProject,
  unitAudio,
}: SceneWordsProps) {
  const [shown, setShown] = useState<"in_use" | "other">("in_use");
  const spans = useMemo(
    () => (words === undefined ? null : new Map(words.take_spans.map((span) => [span.unit_id, span]))),
    [words],
  );

  if (takeInUse === null) {
    // A project that speaks unit by unit: each unit's player with its words.
    const byUnit = new Map((words?.units ?? []).map((entry) => [entry.unit_id, entry.words]));
    return (
      <Stack gap="sm">
        {loading && <SkeletonRows count={3} />}
        {unitAudio.map((unit, index) =>
          unit.audio === null ? null : (
            <Stack key={unit.unit_id} gap={4}>
              <Group gap="xs">
                <Text size="xs" fw={600}>
                  Unit {index + 1}
                </Text>
                {unit.word_timing !== null && <TimingBadge timing={unit.word_timing} />}
              </Group>
              <AudioPlayer
                src={unit.audio.url}
                duration={unit.audio.measured_seconds}
                variant="compact"
                preload="metadata"
                label={`Unit ${index + 1}`}
                words={byUnit.get(unit.unit_id)?.words ?? null}
              />
            </Stack>
          ),
        )}
      </Stack>
    );
  }

  const showOther = shown === "other" && otherTake !== null && hasAudio(otherTake);
  const take = showOther ? otherTake : takeInUse;
  const takeWords = showOther ? (words?.other_take ?? null) : (words?.take ?? null);
  const kind = (showOther ? (source === "recorded" ? "generated" : "recorded") : source) as TakeSource;
  const timing = take.word_timing;
  const problem = timingProblem(timing);

  return (
    <Stack gap="sm">
      <Group justify="space-between" gap="xs">
        <Group gap="xs">
          {timing !== null ? <TimingBadge timing={timing} /> : <Text size="xs" c="dimmed">Not timed yet</Text>}
          {timing?.match_percent != null && (
            <Text size="xs" c="dimmed">
              {timing.match_percent}% of the words matched what was heard
              {timing.threshold !== null ? ` (${timing.threshold}% expected)` : ""}
            </Text>
          )}
        </Group>
        {recordedProject && otherTake !== null && hasAudio(otherTake) && (
          <SegmentedControl
            size="xs"
            value={shown}
            onChange={(value) => setShown(value as "in_use" | "other")}
            data={[
              { value: "in_use", label: source === "recorded" ? "Recorded (in use)" : "Generated (in use)" },
              { value: "other", label: source === "recorded" ? "Generated" : "Recorded" },
            ]}
          />
        )}
      </Group>
      {problem !== null && (
        <Text size="xs" c={timing?.status === "failed" ? "red" : "orange"}>
          {problem.charAt(0).toUpperCase() + problem.slice(1)}.{" "}
          {kind === "recorded" ? "Record the scene again if the cuts or captions are off." : "Regenerate the take if the cuts or captions are off."}
        </Text>
      )}
      {loading ? (
        <SkeletonRows count={3} />
      ) : hasAudio(take) ? (
        <TimedSpeech
          key={take.audio.url}
          label={kind === "recorded" ? "The recorded take" : "The generated take"}
          url={take.audio.url}
          seconds={take.audio.measured_seconds}
          words={takeWords}
          units={showOther ? null : units}
          spans={showOther ? null : spans}
        />
      ) : (
        <Text size="xs" c="dimmed">
          This scene has no take to time yet.
        </Text>
      )}
      {timing?.heard_text != null && timing.heard_text !== "" && (
        <Disclosure label="What was heard">
          <Text size="xs" c="dimmed">
            {timing.heard_text}
          </Text>
        </Disclosure>
      )}
    </Stack>
  );
}
