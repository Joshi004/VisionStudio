import { Button, Text, useComputedColorScheme } from "@mantine/core";
import { useElementSize, useInViewport, useMergedRef } from "@mantine/hooks";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from "react";

import { formatClock, formatClockTenths } from "../../format";
import { IconAction } from "../IconAction";
import { ICON_SIZE, Icons } from "../icons";
import { MEDIA_GROUP_ATTRIBUTE } from "./coordinator";
import classes from "./media.module.css";
import { SeekTrack } from "./SeekTrack";
import { isTypingTarget } from "./useFullscreen";
import { drawWaveform, loadPeaks, waveformColors, type Peaks } from "./waveform";

/** Below this many pixels per word the word track draws ticks and the word being said. */
const DENSE_WORD_PX = 28;

/** A word of a sound and when it is said, for the word track. */
export type TimedWord = { start: number; end: number; text: string };

export type AudioPlayerHandle = {
  element: HTMLAudioElement | null;
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
};

export type AudioPlayerProps = {
  src: string;
  /** What the sound is, for screen readers ("Take 2"). */
  label?: string;
  /** The length from the payload, shown before the sound has loaded. */
  duration?: number | null;
  /** The word track, when the sound has word timings. */
  words?: readonly TimedWord[] | null;
  /**
   * `full` (default): play, the waveform and the time. `compact`: the same, smaller, for rows.
   * `button`: only a Play / Stop button (`buttonLabel`), for "hear the voice" next to a name.
   */
  variant?: "full" | "compact" | "button";
  /** The text of the `button` variant. Default "Play". */
  buttonLabel?: string;
  /** No waveform: a plain progress bar (very long files, or rows with many players). */
  waveform?: boolean;
  /** Members of a compare group play together (the coordinator does not pause them). */
  group?: string;
  preload?: "none" | "metadata" | "auto";
  handleRef?: Ref<AudioPlayerHandle>;
  audioRef?: Ref<HTMLAudioElement>;
  onPlayingChange?: (playing: boolean) => void;
  onEnded?: () => void;
  onError?: () => void;
};

/**
 * The app's sound player (§4.13): play and pause, a waveform drawn on a canvas (its peaks are
 * worked out once per URL, only once the player is on screen), click or drag to seek, the time,
 * and a word track when timings exist. Keys while it has the focus: Space or K plays, ← and →
 * move a second (with Shift five). Only one thing plays at a time (the coordinator).
 */
export function AudioPlayer({
  src,
  label = "Sound",
  duration: durationHint = null,
  words = null,
  variant = "full",
  buttonLabel = "Play",
  waveform = true,
  group,
  preload = "none",
  handleRef,
  audioRef,
  onPlayingChange,
  onEnded,
  onError,
}: AudioPlayerProps) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const mergedAudioRef = useMergedRef(audio, audioRef);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const { ref: viewRef, inViewport } = useInViewport<HTMLDivElement>();
  const scheme = useComputedColorScheme("light");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [loadedDuration, setLoadedDuration] = useState<number | null>(null);
  const [peaks, setPeaks] = useState<{ url: string; peaks: Peaks | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const { ref: wordsRef, width: wordsWidth } = useElementSize<HTMLDivElement>();

  const [shownSrc, setShownSrc] = useState(src);
  if (shownSrc !== src) {
    setShownSrc(src);
    setTime(0);
    setLoadedDuration(null);
    setPlaying(false);
    setFailed(false);
  }

  const wantsWave = waveform && variant !== "button";
  const wave = peaks !== null && peaks.url === src ? peaks.peaks : undefined;
  const duration = loadedDuration ?? wave?.duration ?? durationHint;

  // The peaks are worked out once the player is on screen (and then kept for the URL).
  useEffect(() => {
    if (!wantsWave || !inViewport || (peaks !== null && peaks.url === src)) {
      return;
    }
    let live = true;
    void loadPeaks(src).then((result) => {
      if (live) {
        setPeaks({ url: src, peaks: result.kind === "peaks" ? result.peaks : null });
      }
    });
    return () => {
      live = false;
    };
  }, [wantsWave, inViewport, src, peaks]);

  // Draws the wave, with the played part in the brand colour; again when the theme changes.
  useEffect(() => {
    const element = canvas.current;
    if (element === null || wave === undefined || wave === null) {
      return;
    }
    const total = duration ?? wave.duration;
    drawWaveform(element, wave.values, { progress: total > 0 ? time / total : 0, colors: waveformColors(element) });
  }, [wave, time, duration, scheme]);

  useEffect(() => {
    if (group !== undefined) {
      audio.current?.setAttribute(MEDIA_GROUP_ATTRIBUTE, group);
    }
  }, [group]);

  useEffect(() => {
    if (!playing) {
      return;
    }
    let handle = 0;
    const tick = () => {
      if (audio.current !== null) {
        setTime(audio.current.currentTime);
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playing]);

  const play = useCallback(() => {
    const element = audio.current;
    if (element === null) {
      return;
    }
    setFailed(false);
    if (element.ended) {
      element.currentTime = 0;
    }
    element.play().catch((error: unknown) => {
      // Pausing while it is still loading is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setFailed(true);
      }
    });
  }, []);

  const pause = useCallback(() => audio.current?.pause(), []);

  const seek = useCallback(
    (seconds: number) => {
      const element = audio.current;
      if (element === null) {
        return;
      }
      const limit = Number.isFinite(element.duration) ? element.duration : (duration ?? seconds);
      const target = Math.min(Math.max(seconds, 0), limit);
      element.currentTime = target;
      setTime(target);
    },
    [duration],
  );

  useImperativeHandle(handleRef, () => ({ element: audio.current, play, pause, seek }), [play, pause, seek]);

  function toggle() {
    if (playing) {
      pause();
    } else {
      play();
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if ((event.key === " " && !(event.target instanceof HTMLButtonElement)) || event.key === "k" || event.key === "K") {
      event.preventDefault();
      toggle();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const amount = event.shiftKey ? 5 : 1;
      seek((audio.current?.currentTime ?? 0) + (event.key === "ArrowLeft" ? -amount : amount));
    }
  }

  const element = (
    <audio
      ref={mergedAudioRef}
      src={src}
      preload={preload}
      onLoadedMetadata={(event) => {
        if (Number.isFinite(event.currentTarget.duration)) {
          setLoadedDuration(event.currentTarget.duration);
        }
      }}
      onPlay={() => {
        setPlaying(true);
        onPlayingChange?.(true);
      }}
      onPause={(event) => {
        setPlaying(false);
        setTime(event.currentTarget.currentTime);
        onPlayingChange?.(false);
      }}
      onEnded={() => {
        setPlaying(false);
        onPlayingChange?.(false);
        onEnded?.();
      }}
      onError={() => {
        setFailed(true);
        onError?.();
      }}
      onSeeked={(event) => setTime(event.currentTarget.currentTime)}
    />
  );

  if (variant === "button") {
    return (
      <>
        {element}
        <Button
          size="compact-xs"
          variant="light"
          color={failed ? "red" : undefined}
          leftSection={playing ? <Icons.stop size={ICON_SIZE.inline} /> : <Icons.play size={ICON_SIZE.inline} />}
          onClick={() => {
            if (playing) {
              pause();
              if (audio.current !== null) {
                audio.current.currentTime = 0;
              }
            } else {
              play();
            }
          }}
          aria-label={playing ? `Stop ${label}` : `${buttonLabel}: ${label}`}
          title={failed ? "The sound could not be played." : undefined}
        >
          {playing ? "Stop" : buttonLabel}
        </Button>
      </>
    );
  }

  const total = duration !== null && duration > 0 ? duration : null;
  const progress = total !== null ? Math.min(time / total, 1) : 0;
  // Until the peaks are in, the wave's place shows a flat line (no jump when they arrive);
  // without peaks (too large, or unreadable) a plain progress bar.
  const showWave = wantsWave && wave !== null;

  function seekToPointer(clientX: number, box: DOMRect) {
    if (total !== null && box.width > 0) {
      seek(((clientX - box.left) / box.width) * total);
    }
  }

  return (
    <div
      ref={viewRef}
      className={classes.audio}
      data-compact={variant === "compact" || undefined}
      role="group"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      {element}
      <IconAction
        icon={playing ? Icons.pause : Icons.play}
        label={playing ? "Pause" : "Play"}
        tooltip={failed ? "The sound could not be played. Try again." : playing ? "Pause (Space)" : "Play (Space)"}
        color={failed ? "red" : "gray"}
        size={variant === "compact" ? "sm" : "md"}
        onClick={toggle}
      />
      <div style={{ flex: 1, minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 2 }}>
        {showWave ? (
          <div
            className={classes.wave}
            role="slider"
            aria-label={`Position in ${label}`}
            aria-valuemin={0}
            aria-valuemax={total ?? 0}
            aria-valuenow={Math.round(time * 10) / 10}
            aria-valuetext={formatClockTenths(time)}
            onPointerDown={(event) => {
              if (event.button !== 0) {
                return;
              }
              event.currentTarget.setPointerCapture(event.pointerId);
              seekToPointer(event.clientX, event.currentTarget.getBoundingClientRect());
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                seekToPointer(event.clientX, event.currentTarget.getBoundingClientRect());
              }
            }}
          >
            {wave === undefined && <div className={classes.waveIdle} />}
            <canvas ref={canvas} className={classes.waveCanvas} />
            {total !== null && <div className={classes.waveHead} style={{ left: `${progress * 100}%` }} />}
          </div>
        ) : (
          <SeekTrack duration={total} position={time} onSeek={seek} label={`Position in ${label}`} />
        )}
        {words !== null && words.length > 0 && total !== null && (
          <div ref={wordsRef} className={classes.words} aria-hidden>
            {wordsWidth > 0 && wordsWidth / words.length < DENSE_WORD_PX ? (
              // Too many words to write them all: a tick per word, and the word being said.
              <>
                {words.map((word, index) => (
                  <span
                    key={index}
                    className={classes.wordTick}
                    data-current={(time >= word.start && time < word.end) || undefined}
                    style={{ left: `${(word.start / total) * 100}%` }}
                    title={`${word.text} · ${formatClockTenths(word.start)}`}
                    onClick={() => seek(word.start)}
                  />
                ))}
                {(() => {
                  const current = words.find((word) => time >= word.start && time < word.end);
                  if (current === undefined) {
                    return null;
                  }
                  const at = Math.min(Math.max((current.start / total) * 100, 0), 100);
                  return (
                    <span
                      className={classes.wordNow}
                      style={at > 50 ? { right: `${100 - at}%` } : { left: `${at}%` }}
                    >
                      {current.text}
                    </span>
                  );
                })()}
              </>
            ) : (
              words.map((word, index) => (
                <span
                  key={index}
                  className={classes.word}
                  data-current={(time >= word.start && time < word.end) || undefined}
                  style={{ left: `${(word.start / total) * 100}%`, width: `${(Math.max(word.end - word.start, 0.05) / total) * 100}%` }}
                  title={`${word.text} · ${formatClockTenths(word.start)}`}
                  onClick={() => seek(word.start)}
                >
                  {word.text}
                </span>
              ))
            )}
          </div>
        )}
      </div>
      {failed ? (
        <Text span size="xs" c="red" style={{ whiteSpace: "nowrap" }}>
          Could not be played
        </Text>
      ) : (
        <span className={classes.timecode}>
          {formatClock(time)} / {total !== null ? formatClock(total) : "–:––"}
        </span>
      )}
    </div>
  );
}
