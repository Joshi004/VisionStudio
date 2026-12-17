import { Group, Text, useComputedColorScheme } from "@mantine/core";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { formatClockRange, formatClockTenths, formatSeconds } from "../../format";
import classes from "./media.module.css";
import { drawWaveform, loadPeaks, waveformColors, type Peaks } from "./waveform";

export type TrimRange = { start: number; end: number };

export type RangeTrimmerProps = {
  /** The length of the media, in seconds. */
  duration: number;
  /** The saved in and out points. */
  value: TrimRange;
  /** Called once when a drag ends, or shortly after the last nudge key: one save, not one per move. */
  onChange: (range: TrimRange) => void;
  /** Frames per second, for the one-frame nudge. Default 25. */
  fps?: number;
  /** The shortest range allowed, in seconds. Default 0.1. */
  minLength?: number;
  /** Pictures of the media in order, drawn side by side as the strip behind the handles. */
  frames?: readonly string[];
  /** A sound to draw as a waveform behind the handles (peaks cached per URL). */
  waveformUrl?: string;
  /** The playhead, in seconds; click on the strip seeks there. */
  position?: number | null;
  onSeek?: (seconds: number) => void;
  disabled?: boolean;
  label?: string;
};

type Handle = "start" | "end";
/** How long after the last nudge key the range is saved. */
const NUDGE_SAVE_MS = 600;

/**
 * In and out points on a frame strip or a waveform (§4.13): drag either handle, click to move
 * the playhead, and nudge the focused handle with , and . (one frame) or with Shift (half a
 * second). It saves once, when the drag ends or the nudging stops.
 */
export function RangeTrimmer({
  duration,
  value,
  onChange,
  fps = 25,
  minLength = 0.1,
  frames,
  waveformUrl,
  position = null,
  onSeek,
  disabled = false,
  label = "Part used",
}: RangeTrimmerProps) {
  const track = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [draft, setDraft] = useState<TrimRange | null>(null);
  const [active, setActive] = useState<Handle | null>(null);
  const [peaks, setPeaks] = useState<{ url: string; peaks: Peaks | null } | null>(null);
  const nudgeTimer = useRef<number | null>(null);
  const scheme = useComputedColorScheme("light");
  const shown = draft ?? value;
  const total = Math.max(duration, 0.001);

  useEffect(() => {
    if (waveformUrl === undefined) {
      return;
    }
    let live = true;
    void loadPeaks(waveformUrl).then((result) => {
      if (live) {
        setPeaks({ url: waveformUrl, peaks: result.kind === "peaks" ? result.peaks : null });
      }
    });
    return () => {
      live = false;
    };
  }, [waveformUrl]);

  const wave = peaks !== null && peaks.url === waveformUrl ? peaks.peaks : null;
  useEffect(() => {
    if (canvas.current !== null && wave !== null) {
      // On the stage the wave is drawn in the on-stage colour, softened by the canvas's opacity.
      const colors = waveformColors(canvas.current);
      const onStage = getComputedStyle(canvas.current).getPropertyValue("--app-on-stage").trim() || colors.wave;
      drawWaveform(canvas.current, wave.values, { colors: { ...colors, wave: onStage } });
    }
  }, [wave, scheme]);

  useEffect(
    () => () => {
      if (nudgeTimer.current !== null) {
        window.clearTimeout(nudgeTimer.current);
      }
    },
    [],
  );

  function clampRange(range: TrimRange, moved: Handle): TrimRange {
    let { start, end } = range;
    start = Math.min(Math.max(start, 0), total);
    end = Math.min(Math.max(end, 0), total);
    if (end - start < minLength) {
      if (moved === "start") {
        start = Math.max(0, end - minLength);
      } else {
        end = Math.min(total, start + minLength);
      }
    }
    return { start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000 };
  }

  function timeAt(clientX: number): number {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width === 0) {
      return 0;
    }
    return Math.min(Math.max(((clientX - box.left) / box.width) * total, 0), total);
  }

  function commit(range: TrimRange) {
    setDraft(null);
    if (range.start !== value.start || range.end !== value.end) {
      onChange(range);
    }
  }

  function onHandleDown(handle: Handle, event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0) {
      return;
    }
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setActive(handle);
    setDraft(shown);
  }

  function onHandleMove(handle: Handle, event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }
    const at = timeAt(event.clientX);
    setDraft(clampRange(handle === "start" ? { start: at, end: shown.end } : { start: shown.start, end: at }, handle));
  }

  function onHandleUp(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
      commit(shown);
    }
  }

  function nudge(handle: Handle, event: KeyboardEvent<HTMLDivElement>) {
    const keys: Record<string, number> = { ",": -1, ".": 1, "<": -1, ">": 1, ArrowLeft: -1, ArrowRight: 1 };
    const direction = keys[event.key];
    if (direction === undefined || disabled) {
      return;
    }
    event.preventDefault();
    const amount = direction * (event.shiftKey ? 0.5 : 1 / fps);
    const next = clampRange(
      handle === "start" ? { start: shown.start + amount, end: shown.end } : { start: shown.start, end: shown.end + amount },
      handle,
    );
    setDraft(next);
    if (nudgeTimer.current !== null) {
      window.clearTimeout(nudgeTimer.current);
    }
    nudgeTimer.current = window.setTimeout(() => {
      nudgeTimer.current = null;
      commit(next);
    }, NUDGE_SAVE_MS);
  }

  const percent = (seconds: number) => `${(seconds / total) * 100}%`;

  return (
    <div className={classes.trimmer} aria-disabled={disabled || undefined}>
      <div
        ref={track}
        className={classes.trimTrack}
        style={{ cursor: onSeek ? "pointer" : "default", opacity: disabled ? 0.6 : undefined }}
        onPointerDown={(event) => {
          if (onSeek && !disabled && event.button === 0) {
            onSeek(timeAt(event.clientX));
          }
        }}
      >
        {frames !== undefined && frames.length > 0 && (
          <div className={classes.trimStrip} aria-hidden>
            {frames.map((frame, index) => (
              <img key={index} src={frame} alt="" loading="lazy" draggable={false} />
            ))}
          </div>
        )}
        {waveformUrl !== undefined && <canvas ref={canvas} className={classes.waveCanvas} style={{ opacity: 0.55 }} aria-hidden />}
        <div className={classes.trimShade} style={{ left: 0, width: percent(shown.start) }} />
        <div className={classes.trimShade} style={{ left: percent(shown.end), right: 0 }} />
        <div className={classes.trimSelection} style={{ left: percent(shown.start), width: percent(shown.end - shown.start) }} />
        {position !== null && <div className={classes.trimHead} style={{ left: percent(Math.min(position, total)) }} />}
        {(["start", "end"] as const).map((handle) => (
          <div
            key={handle}
            className={classes.trimHandle}
            data-active={active === handle || undefined}
            style={{ left: percent(shown[handle]) }}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={handle === "start" ? `${label}: in point` : `${label}: out point`}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={shown[handle]}
            aria-valuetext={formatClockTenths(shown[handle])}
            onFocus={() => setActive(handle)}
            onBlur={() => setActive((current) => (current === handle ? null : current))}
            onPointerDown={(event) => onHandleDown(handle, event)}
            onPointerMove={(event) => onHandleMove(handle, event)}
            onPointerUp={onHandleUp}
            onKeyDown={(event) => nudge(handle, event)}
          />
        ))}
      </div>
      <Group justify="space-between" gap="xs">
        <Text size="xs" className="tabular-nums">
          {formatClockRange(shown.start, shown.end)} · {formatSeconds(shown.end - shown.start, 1)}
          {draft !== null && (
            <Text span size="xs" c="dimmed">
              {" "}
              (not saved yet)
            </Text>
          )}
        </Text>
        <Text size="xs" c="dimmed">
          Drag the handles. With a handle chosen: , and . move it a frame, with Shift half a second.
        </Text>
      </Group>
    </div>
  );
}
