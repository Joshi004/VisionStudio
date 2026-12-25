import { useCallback, useEffect, useRef, useState } from "react";

import type { AudioPlayerHandle } from "../../../ui/media";

export type TakePlayer = {
  /** Give to the `AudioPlayer` as `handleRef`. */
  handleRef: React.RefObject<AudioPlayerHandle | null>;
  /** Give to the `AudioPlayer` as `onPlayingChange`. */
  onPlayingChange: (playing: boolean) => void;
  playing: boolean;
  /** Where the player is, in seconds; follows the sound while it plays. */
  time: number;
  /** Plays `start` to `end`, then pauses: one unit of a take. */
  playSpan: (start: number, end: number) => void;
  /** Moves the player there, playing or not. */
  seek: (seconds: number) => void;
  pause: () => void;
  /** The span being played by `playSpan`, while it plays. */
  span: { start: number; end: number } | null;
};

/**
 * Drives one take's `AudioPlayer` from outside it: the unit rows play their part of the take
 * (`playSpan`), and the timed words light up and seek as it plays.
 */
export function useTakePlayer(): TakePlayer {
  const handleRef = useRef<AudioPlayerHandle | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [span, setSpan] = useState<{ start: number; end: number } | null>(null);
  const stopAt = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) {
      return;
    }
    let frame = 0;
    const tick = () => {
      const element = handleRef.current?.element ?? null;
      if (element !== null) {
        setTime(element.currentTime);
        if (stopAt.current !== null && element.currentTime >= stopAt.current) {
          stopAt.current = null;
          setSpan(null);
          element.pause();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const onPlayingChange = useCallback((next: boolean) => {
    setPlaying(next);
    if (!next) {
      stopAt.current = null;
      setSpan(null);
      const element = handleRef.current?.element ?? null;
      if (element !== null) {
        setTime(element.currentTime);
      }
    }
  }, []);

  const playSpan = useCallback((start: number, end: number) => {
    const player = handleRef.current;
    if (player === null) {
      return;
    }
    player.seek(start);
    setTime(start);
    player.play();
    // Set after play(): a pause event of the previous span must not clear this one.
    window.setTimeout(() => {
      stopAt.current = end;
      setSpan({ start, end });
    }, 0);
  }, []);

  const seek = useCallback((seconds: number) => {
    handleRef.current?.seek(seconds);
    setTime(seconds);
  }, []);

  const pause = useCallback(() => handleRef.current?.pause(), []);

  return { handleRef, onPlayingChange, playing, time, playSpan, seek, pause, span };
}
