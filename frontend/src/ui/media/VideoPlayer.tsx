import { Menu, UnstyledButton } from "@mantine/core";
import { useElementSize, useMergedRef } from "@mantine/hooks";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";

import { formatClock, formatClockTenths } from "../../format";
import { IconAction } from "../IconAction";
import { ICON_SIZE, Icons } from "../icons";
import { MEDIA_GROUP_ATTRIBUTE } from "./coordinator";
import classes from "./media.module.css";
import { mediaContentClass, PLAYBACK_RATES } from "./constants";
import { ContentFrame, MediaStage } from "./MediaStage";
import type { MediaRatio } from "./ratio";
import { SeekTrack, type MediaMarker, type MediaSpan } from "./SeekTrack";
import { isTypingTarget, useFullscreen } from "./useFullscreen";

/** Below this width (px) the player shows its compact controls. */
const COMPACT_BELOW_PX = 380;

export type MediaRange = { start: number; end: number };

export type VideoPlayerHandle = {
  element: HTMLVideoElement | null;
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  /** Plays from `from` and pauses at `to` (a cut, a quote). */
  playRange: (from: number, to: number) => void;
};

export type VideoPlayerProps = {
  src: string;
  /** The poster frame (`poster_url` of the payload). Without one, or if it fails to load, the
   * first frame is fetched instead (`preload="metadata"`, `#t=0.1`). */
  poster?: string | null;
  /** The stage's shape. Default: 16:9. */
  ratio?: MediaRatio;
  /** The picture's own shape, when it differs from the stage (for `overlay`). Read from the
   * video once it loads. */
  contentRatio?: MediaRatio;
  maxHeight?: number;
  maxWidth?: number;
  /** A mid-gray stage for graphics with transparency. */
  neutral?: boolean;
  /** Frames per second, for the frame step. Default 25. */
  fps?: number;
  /** The length from the payload, shown before the video has loaded. */
  duration?: number | null;
  /** Starts muted (the viewer can unmute). */
  muted?: boolean;
  /** Starts looping (the viewer can switch it off in the speed menu). */
  loop?: boolean;
  /** Only this part is played: the player starts at `start` and stops at `end`. */
  range?: MediaRange | null;
  markers?: readonly MediaMarker[];
  spans?: readonly MediaSpan[];
  /** Drawn over the picture itself, in fractions of it (safe area, caption area, boxes). */
  overlay?: ReactNode;
  /** Fewer controls: play, position, time, mute, full screen. Chosen by width when not given. */
  compact?: boolean;
  /** What the video is, for screen readers ("Take 3"). */
  label?: string;
  /** Members of a compare group play together (the coordinator does not pause them). */
  group?: string;
  handleRef?: Ref<VideoPlayerHandle>;
  videoRef?: Ref<HTMLVideoElement>;
  onLoadedMetadata?: (element: HTMLVideoElement) => void;
  onTimeUpdate?: (seconds: number) => void;
  onPlayingChange?: (playing: boolean) => void;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * The app's video player (§4.13): a poster, its own controls (play, timecode, frame step with
 * ← and →, speed, loop, mute, full screen), a marker track, overlays drawn on the picture, and
 * keys while it has the focus: Space or K plays, ← and → step a frame (with Shift a second),
 * M mutes, F is full screen. Only one thing plays at a time (the coordinator).
 */
export function VideoPlayer({
  src,
  poster = null,
  ratio = "16:9",
  contentRatio,
  maxHeight,
  maxWidth,
  neutral,
  fps = 25,
  duration: durationHint = null,
  muted: startMuted = false,
  loop: startLoop = false,
  range = null,
  markers,
  spans,
  overlay,
  compact,
  label = "Video",
  group,
  handleRef,
  videoRef,
  onLoadedMetadata,
  onTimeUpdate,
  onPlayingChange,
}: VideoPlayerProps) {
  const video = useRef<HTMLVideoElement | null>(null);
  const mergedVideoRef = useMergedRef(video, videoRef);
  const { ref: sizeRef, width } = useElementSize<HTMLDivElement>();
  const { containerRef, fullscreen, toggleFullscreen } = useFullscreen();
  const playerRef = useMergedRef(sizeRef, containerRef);

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(range?.start ?? 0);
  const [loadedDuration, setLoadedDuration] = useState<number | null>(null);
  const [started, setStarted] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(startMuted);
  const [loop, setLoop] = useState(startLoop);
  const [rate, setRate] = useState(1);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const stopAt = useRef<number | null>(null);
  const latest = useRef({ range, loop, onTimeUpdate });
  useEffect(() => {
    latest.current = { range, loop, onTimeUpdate };
  });

  // A new file starts again: poster, position, length.
  const [shownSrc, setShownSrc] = useState(src);
  if (shownSrc !== src) {
    setShownSrc(src);
    setStarted(false);
    setPosterFailed(false);
    setFailed(false);
    setLoadedDuration(null);
    setNatural(null);
    setTime(range?.start ?? 0);
    setPlaying(false);
  }

  const duration = loadedDuration ?? durationHint;
  const usePoster = poster !== null && poster !== "" && !posterFailed;
  // Without a poster the first frame stands in for it; a range seeks once the metadata is in.
  const preload = usePoster && range === null ? "none" : "metadata";
  const fileSrc = !usePoster && range === null && !src.includes("#") ? `${src}#t=0.1` : src;
  const isCompact = compact ?? (width > 0 && width < COMPACT_BELOW_PX);

  useEffect(() => {
    if (video.current !== null) {
      video.current.muted = muted;
    }
  }, [muted]);

  useEffect(() => {
    if (video.current !== null) {
      video.current.playbackRate = rate;
    }
  }, [rate]);

  useEffect(() => {
    if (group !== undefined) {
      video.current?.setAttribute(MEDIA_GROUP_ATTRIBUTE, group);
    }
  }, [group]);

  // While playing, the time is read every display frame: smooth head, exact stops at a range end.
  useEffect(() => {
    if (!playing) {
      return;
    }
    let handle = 0;
    const tick = () => {
      const element = video.current;
      if (element === null) {
        return;
      }
      const now = element.currentTime;
      const { range: part, loop: looping } = latest.current;
      const end = stopAt.current ?? part?.end ?? null;
      if (end !== null && now >= end) {
        if (looping && part !== null && stopAt.current === null) {
          element.currentTime = part.start;
        } else {
          element.pause();
          stopAt.current = null;
        }
      }
      setTime(element.currentTime);
      latest.current.onTimeUpdate?.(element.currentTime);
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playing]);

  const seek = useCallback(
    (seconds: number) => {
      const element = video.current;
      if (element === null) {
        return;
      }
      const limit = Number.isFinite(element.duration) ? element.duration : (duration ?? seconds);
      const target = clamp(seconds, 0, limit);
      element.currentTime = target;
      setTime(target);
      setStarted(true);
      latest.current.onTimeUpdate?.(target);
    },
    [duration],
  );

  const play = useCallback(() => {
    const element = video.current;
    if (element === null) {
      return;
    }
    const part = latest.current.range;
    if (part !== null && (element.currentTime < part.start - 0.05 || element.currentTime >= part.end - 0.02)) {
      element.currentTime = part.start;
    } else if (element.ended) {
      element.currentTime = 0;
    }
    setStarted(true);
    void element.play().catch(() => undefined);
  }, []);

  const pause = useCallback(() => {
    stopAt.current = null;
    video.current?.pause();
  }, []);

  const playRange = useCallback((from: number, to: number) => {
    const element = video.current;
    if (element === null) {
      return;
    }
    element.currentTime = Math.max(0, from);
    stopAt.current = to;
    setStarted(true);
    void element.play().catch(() => undefined);
  }, []);

  const step = useCallback(
    (seconds: number) => {
      const element = video.current;
      if (element === null) {
        return;
      }
      element.pause();
      seek(element.currentTime + seconds);
    },
    [seek],
  );

  useImperativeHandle(handleRef, () => ({ element: video.current, play, pause, seek, playRange }), [play, pause, seek, playRange]);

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
    const onButton = event.target instanceof HTMLButtonElement;
    switch (event.key) {
      case " ":
      case "k":
      case "K":
        if (onButton && event.key === " ") {
          return;
        }
        event.preventDefault();
        toggle();
        break;
      case "ArrowLeft":
        event.preventDefault();
        step(event.shiftKey ? -1 : -1 / fps);
        break;
      case "ArrowRight":
        event.preventDefault();
        step(event.shiftKey ? 1 : 1 / fps);
        break;
      case "m":
      case "M":
        event.preventDefault();
        setMuted((value) => !value);
        break;
      case "f":
      case "F":
        event.preventDefault();
        toggleFullscreen();
        break;
      case "Home":
        event.preventDefault();
        seek(range?.start ?? 0);
        break;
      case "End":
        event.preventDefault();
        if (duration !== null) {
          seek(range?.end ?? duration);
        }
        break;
      default:
    }
  }

  const position = formatClockTenths(time);
  const length = duration !== null && Number.isFinite(duration) ? formatClock(duration) : "–:––";
  const shownSpans = spans ?? (range !== null ? [{ start: range.start, end: range.end, color: "var(--mantine-primary-color-light-color)", label: "The part that is used" }] : undefined);

  return (
    <div
      ref={playerRef}
      className={classes.player}
      tabIndex={0}
      role="group"
      aria-label={label}
      data-fullscreen={fullscreen || undefined}
      onKeyDown={onKeyDown}
      style={{ maxWidth: fullscreen ? undefined : maxWidth }}
    >
      <MediaStage ratio={ratio} maxHeight={fullscreen ? undefined : maxHeight} neutral={neutral} data-fullscreen={fullscreen}>
        <video
          ref={mergedVideoRef}
          src={fileSrc}
          preload={preload}
          playsInline
          loop={loop && range === null}
          className={mediaContentClass}
          onLoadedMetadata={(event) => {
            const element = event.currentTarget;
            element.muted = muted;
            element.playbackRate = rate;
            if (Number.isFinite(element.duration)) {
              setLoadedDuration(element.duration);
            }
            if (element.videoWidth > 0 && element.videoHeight > 0) {
              setNatural({ width: element.videoWidth, height: element.videoHeight });
            }
            if (range !== null && element.currentTime < range.start) {
              element.currentTime = range.start;
              setTime(range.start);
            }
            onLoadedMetadata?.(element);
          }}
          onPlay={() => {
            setPlaying(true);
            setStarted(true);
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
          }}
          onSeeked={(event) => setTime(event.currentTarget.currentTime)}
          onError={() => setFailed(true)}
          onLoadedData={() => setFailed(false)}
        />
        {usePoster && !started && (
          <img src={poster} alt="" loading="lazy" decoding="async" className={classes.poster} onError={() => setPosterFailed(true)} draggable={false} />
        )}
        {overlay !== undefined && <ContentFrame contentRatio={natural ?? contentRatio ?? ratio}>{overlay}</ContentFrame>}
        <div className={classes.clickLayer} onClick={toggle} aria-hidden />
        {failed && (
          <div className={classes.empty} role="alert">
            The video could not be loaded.
          </div>
        )}
        {!playing && !started && !failed && (
          <button type="button" className={classes.bigPlay} onClick={play} aria-label={`Play ${label}`} tabIndex={-1}>
            <Icons.play size={22} />
          </button>
        )}
      </MediaStage>
      <div className={classes.transport}>
        <IconAction
          icon={playing ? Icons.pause : Icons.play}
          label={playing ? "Pause" : "Play"}
          tooltip={playing ? "Pause (Space)" : "Play (Space)"}
          size="sm"
          onClick={toggle}
        />
        {!isCompact && (
          <>
            <IconAction icon={Icons.previous} label="Back one frame" tooltip="Back one frame (←)" size="sm" onClick={() => step(-1 / fps)} />
            <IconAction icon={Icons.next} label="Forward one frame" tooltip="Forward one frame (→)" size="sm" onClick={() => step(1 / fps)} />
          </>
        )}
        <SeekTrack duration={duration} position={time} onSeek={seek} markers={markers} spans={shownSpans} label={`Position in ${label}`} />
        <span className={classes.timecode}>
          {position} / {length}
        </span>
        {!isCompact && (
          <Menu position="top-end" withinPortal={!fullscreen}>
            <Menu.Target>
              <UnstyledButton className={classes.speed} aria-label={`Speed ${rate}×, loop ${loop ? "on" : "off"}`}>
                {rate}×
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Speed</Menu.Label>
              {PLAYBACK_RATES.map((value) => (
                <Menu.Item key={value} onClick={() => setRate(value)} rightSection={value === rate ? <Icons.copied size={ICON_SIZE.inline} /> : null}>
                  {value}×
                </Menu.Item>
              ))}
              <Menu.Divider />
              <Menu.Item
                leftSection={<Icons.loop size={ICON_SIZE.inline} />}
                rightSection={loop ? <Icons.copied size={ICON_SIZE.inline} /> : null}
                onClick={() => setLoop((value) => !value)}
              >
                Loop
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        )}
        <IconAction
          icon={muted ? Icons.muted : Icons.volume}
          label={muted ? "Unmute" : "Mute"}
          tooltip={muted ? "Unmute (M)" : "Mute (M)"}
          size="sm"
          onClick={() => setMuted((value) => !value)}
        />
        <IconAction
          icon={fullscreen ? Icons.exitFullscreen : Icons.fullscreen}
          label={fullscreen ? "Leave full screen" : "Full screen"}
          tooltip={fullscreen ? "Leave full screen (F)" : "Full screen (F)"}
          size="sm"
          onClick={toggleFullscreen}
        />
      </div>
    </div>
  );
}
