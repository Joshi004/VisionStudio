import { useEffect, useRef, useState } from "react";
import { Text } from "@mantine/core";

import { formatClock, formatClockTenths } from "../../format";
import { AudioPlayer, type AudioPlayerHandle } from "../../ui/media";
import type { HearTarget } from "./musicHearing";
import classes from "./musicTimeline.module.css";

export type TimelineBlock = {
  key: string;
  start: number;
  end: number;
  /** A Mantine colour name ("blue", "teal"). */
  color: string;
  /** What it is, on hover. */
  title: string;
  text?: string;
  /** The share of the block (0 to 1) that fades in at its start and out at its end. */
  fadeIn?: number;
  fadeOut?: number;
  opacity?: number;
  /** A click plays this (a cue's take); null when there is nothing to hear. */
  hear?: HearTarget | null;
};

export type TimelineLane = { label: string; blocks: TimelineBlock[] };

export type MusicTimelineProps = {
  lanes: TimelineLane[];
  /** The story's length in seconds. */
  total: number;
  /** "Music plan timeline". */
  label: string;
};

/** The block's colour, with its fades drawn as a ramp from nothing to full. */
function background(block: TimelineBlock): string {
  const color = `var(--mantine-color-${block.color}-6)`;
  const fadeIn = Math.min(Math.max(block.fadeIn ?? 0, 0), 1) * 100;
  const fadeOut = Math.min(Math.max(block.fadeOut ?? 0, 0), 1) * 100;
  if (fadeIn === 0 && fadeOut === 0) return color;
  return `linear-gradient(to right, transparent 0%, ${color} ${fadeIn}%, ${color} ${100 - fadeOut}%, transparent 100%)`;
}

/**
 * The whole story as lanes (scenes, speech, the score, beds and sounds…) with a playhead
 * (UX-022). A cue that has a take is a button: a click plays its take from where the story
 * uses it, and the playhead runs along the story while it plays; a second click pauses. The
 * player under the lanes is the transport (Space, ← →, its waveform).
 */
export function MusicTimeline({ lanes, total: rawTotal, label }: MusicTimelineProps) {
  const total = Math.max(rawTotal, 1);
  const percent = (seconds: number) => `${(Math.min(Math.max(seconds, 0), total) / total) * 100}%`;
  const [target, setTarget] = useState<HearTarget | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const handle = useRef<AudioPlayerHandle | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  // A new target starts from its in point once its file is ready.
  const startWanted = useRef(false);

  useEffect(() => {
    const element = audio.current;
    if (target === null || element === null || !startWanted.current) return;
    const start = () => {
      startWanted.current = false;
      handle.current?.seek(target.sourceIn);
      handle.current?.play();
    };
    if (element.readyState >= 1) {
      start();
      return;
    }
    element.addEventListener("loadedmetadata", start, { once: true });
    element.load();
    return () => element.removeEventListener("loadedmetadata", start);
  }, [target]);

  // The playhead follows the take while it plays, and the take stops where the story's part ends.
  useEffect(() => {
    if (!playing || target === null) return;
    let frame = 0;
    const tick = () => {
      const element = audio.current;
      if (element !== null) {
        if (target.sourceOut !== null && element.currentTime >= target.sourceOut) {
          element.pause();
        }
        setNow(target.storyStart + Math.max(element.currentTime - target.sourceIn, 0));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, target]);

  const hear = (next: HearTarget) => {
    if (target?.key === next.key) {
      if (playing) handle.current?.pause();
      else handle.current?.play();
      return;
    }
    startWanted.current = true;
    setNow(next.storyStart);
    setTarget(next);
  };

  return (
    <div className={classes.timeline}>
      <div className={classes.body} role="group" aria-label={label}>
        {lanes.map((lane) => (
          <div key={lane.label} className={classes.lane}>
            <span className={classes.laneLabel}>{lane.label}</span>
            <div className={classes.track}>
              {lane.blocks.map((block) => {
                const style = {
                  left: percent(block.start),
                  width: `max(2px, calc(${percent(block.end)} - ${percent(block.start)}))`,
                  background: background(block),
                  opacity: block.opacity ?? 0.9,
                };
                const hearing = block.hear ?? null;
                return hearing !== null ? (
                  <button
                    key={block.key}
                    type="button"
                    className={classes.block}
                    style={style}
                    title={`${block.title} Click to hear it.`}
                    aria-label={`Hear ${hearing.label}`}
                    data-playing={(target?.key === hearing.key && playing) || undefined}
                    onClick={() => hear(hearing)}
                  >
                    {block.text}
                  </button>
                ) : (
                  <span key={block.key} className={classes.block} style={style} title={block.title}>
                    {block.text}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
        {now !== null && (
          <div className={classes.headLayer} aria-hidden>
            <span className={classes.head} style={{ left: percent(now) }} />
          </div>
        )}
      </div>
      <div className={classes.ruler}>
        <span>0:00</span>
        {now !== null && <span>{formatClockTenths(now)}</span>}
        <span>{formatClock(rawTotal)}</span>
      </div>
      {target !== null ? (
        <div className={classes.hearing}>
          <div className={classes.hearingText}>
            <Text size="sm" fw={500} truncate>
              {target.label}
            </Text>
            <Text size="xs" c="dimmed">
              From {formatClockTenths(target.storyStart)} of the story
            </Text>
          </div>
          <AudioPlayer
            src={target.url}
            label={target.label}
            duration={target.duration}
            variant="compact"
            preload="metadata"
            handleRef={handle}
            audioRef={audio}
            onPlayingChange={setPlaying}
          />
        </div>
      ) : (
        lanes.some((lane) => lane.blocks.some((block) => block.hear)) && (
          <Text size="xs" c="dimmed" className={classes.hint}>
            Click a cue to hear its take where the story uses it.
          </Text>
        )
      )}
    </div>
  );
}
