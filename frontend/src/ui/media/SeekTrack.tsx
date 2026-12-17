import { Tooltip } from "@mantine/core";
import { useRef } from "react";

import { formatClockTenths } from "../../format";
import classes from "./media.module.css";

/** A moment on the track: a beat, a cut, a scene's start. */
export type MediaMarker = { at: number; label?: string };

/** A stretch on the track, in a meaning colour: where the quote is, the part that is used. */
export type MediaSpan = { start: number; end: number; color: string; label?: string };

export type SeekTrackProps = {
  /** Seconds; null or 0 while unknown (the track then cannot seek). */
  duration: number | null;
  position: number;
  onSeek: (seconds: number) => void;
  /** Called when a drag starts and ends, so the player can pause updates. */
  onScrub?: (scrubbing: boolean) => void;
  markers?: readonly MediaMarker[];
  spans?: readonly MediaSpan[];
  disabled?: boolean;
  label?: string;
};

const percent = (value: number, total: number) => `${Math.min(100, Math.max(0, (value / total) * 100))}%`;

/**
 * The seek bar of the media kit: the played part, a head, the marker track (beats, cuts, scenes)
 * and coloured spans. Click or drag to seek. Keys are the player's (it has the focus), so the
 * track itself is not a tab stop.
 */
export function SeekTrack({ duration, position, onSeek, onScrub, markers = [], spans = [], disabled, label = "Position" }: SeekTrackProps) {
  const track = useRef<HTMLDivElement | null>(null);
  const total = duration !== null && duration > 0 ? duration : null;
  const off = disabled || total === null;

  function seekTo(clientX: number) {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width === 0 || total === null) {
      return;
    }
    onSeek(Math.min(Math.max(((clientX - box.left) / box.width) * total, 0), total));
  }

  return (
    <div
      ref={track}
      className={classes.track}
      data-disabled={off || undefined}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total ?? 0}
      aria-valuenow={Math.round(position * 10) / 10}
      aria-valuetext={formatClockTenths(position)}
      aria-disabled={off || undefined}
      onPointerDown={(event) => {
        if (off || event.button !== 0) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        onScrub?.(true);
        seekTo(event.clientX);
      }}
      onPointerMove={(event) => {
        if (!off && event.currentTarget.hasPointerCapture(event.pointerId)) {
          seekTo(event.clientX);
        }
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
          onScrub?.(false);
        }
      }}
    >
      <div className={classes.trackLine}>
        {total !== null &&
          spans.map((span, index) => (
            <div
              key={index}
              className={classes.trackSpan}
              title={span.label}
              style={{ left: percent(span.start, total), width: percent(Math.max(span.end - span.start, 0), total), background: span.color }}
            />
          ))}
        {total !== null && spans.length === 0 && <div className={classes.trackPlayed} style={{ width: percent(position, total) }} />}
      </div>
      {total !== null &&
        markers.map((marker, index) =>
          marker.label ? (
            <Tooltip key={index} label={`${marker.label} · ${formatClockTenths(marker.at)}`}>
              <div className={classes.trackMarker} style={{ left: percent(marker.at, total), pointerEvents: "auto" }} />
            </Tooltip>
          ) : (
            <div key={index} className={classes.trackMarker} style={{ left: percent(marker.at, total) }} />
          ),
        )}
      {total !== null && <div className={classes.trackHead} style={{ left: percent(position, total) }} />}
    </div>
  );
}
