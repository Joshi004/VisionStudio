import { useCallback, useEffect, useId, useRef, useState } from "react";

import { MEDIA_GROUP_ATTRIBUTE } from "../../mediaCoordinator";

type UseSyncedVideosInput = {
  fps: number;
  /** The length of the graphic, in frames (from the resolved brief). */
  frames: number;
  /** The videos on the page, in the order of the cards. The first one is the leader. */
  keys: readonly string[];
  /**
   * The voice to play with the videos, when the videos have no sound of their own (a project's
   * graphic clips). It is the take's time at the first frame of the clip, in seconds: negative
   * when the clip starts inside the lead-in, so the voice starts when the clip reaches it. Leave
   * it out (or null) for no voice.
   */
  audioOffsetS?: number | null;
  /**
   * The video that makes the sound, when it is not the leader: the card switched to its "with
   * sounds" preview (SND-006). The others are muted. Null (the default): the leader.
   */
  soundKey?: string | null;
};

/** How far the voice may be from the picture while playing before it is moved, in seconds. */
const AUDIO_DRIFT_S = 0.1;

export type SyncedVideos = {
  /** A ref callback for the video of one card. The same function every time for one key. */
  register: (key: string) => (element: HTMLVideoElement | null) => void;
  /** Call when a video has loaded (or has a new source), so it joins the others' position. */
  onLoaded: (key: string) => void;
  /** A ref callback for the voice's audio element (see `audioOffsetS`). */
  registerAudio: (element: HTMLAudioElement | null) => void;
  playing: boolean;
  /** The frame every video shows, counted from 0. */
  frame: number;
  play: () => void;
  pause: () => void;
  /** Pauses every video and shows this frame (clamped to the graphic's length) in all of them. */
  seekFrame: (frame: number) => void;
  /** Pauses and moves every video by this many frames. */
  step: (delta: number) => void;
};

/**
 * One control for several videos (GFX-011). The first video is the **leader**: it is the only
 * one with sound (every video carries the same voice, so four at once would echo), unless
 * `soundKey` names the card switched to its sound preview (SND-006), and while
 * playing, any other video that is more than one frame away from it is moved to its time. A seek
 * or a step pauses all of them and sets the same time on each, in the middle of the frame, so
 * every browser shows exactly that frame.
 */
export function useSyncedVideos({
  fps,
  frames,
  keys,
  audioOffsetS = null,
  soundKey = null,
}: UseSyncedVideosInput): SyncedVideos {
  const elements = useRef(new Map<string, HTMLVideoElement>());
  const callbacks = useRef(new Map<string, (element: HTMLVideoElement | null) => void>());
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);

  const leaderKey = keys[0] ?? null;
  // The latest values, for the callbacks and the loop that must not be made again on every change.
  const audio = useRef<HTMLAudioElement | null>(null);
  // The video that is heard: the one switched to its sounds, else the leader.
  const heardKey = soundKey !== null && keys.includes(soundKey) ? soundKey : leaderKey;
  const latest = useRef({ playing, frame, leaderKey, heardKey, audioOffsetS });
  useEffect(() => {
    latest.current = { playing, frame, leaderKey, heardKey, audioOffsetS };
  });

  const timeOf = useCallback((at: number) => (at + 0.5) / fps, [fps]);
  const frameAt = useCallback(
    (seconds: number) => Math.min(Math.max(Math.floor(seconds * fps), 0), frames - 1),
    [fps, frames],
  );

  // Puts the voice at the picture's time: paused (and parked) while it is not to play or the
  // picture is still before the voice starts, else playing and moved when it drifts.
  const syncAudio = useCallback((videoSeconds: number, shouldPlay: boolean) => {
    const element = audio.current;
    const offset = latest.current.audioOffsetS;
    if (element === null || offset === null) {
      return;
    }
    const target = offset + videoSeconds;
    if (!shouldPlay || target < 0) {
      if (!element.paused) {
        element.pause();
      }
      const parked = Math.max(target, 0);
      if (Math.abs(element.currentTime - parked) > 0.001) {
        element.currentTime = parked;
      }
      return;
    }
    if (element.paused) {
      element.currentTime = target;
      void element.play().catch(() => undefined);
    } else if (Math.abs(element.currentTime - target) > AUDIO_DRIFT_S) {
      element.currentTime = target;
    }
  }, []);

  // The videos and the voice play together: the media coordinator must not pause one when
  // another starts.
  const group = useId();

  const registerAudio = useCallback(
    (element: HTMLAudioElement | null) => {
      element?.setAttribute(MEDIA_GROUP_ATTRIBUTE, group);
      audio.current = element;
    },
    [group],
  );

  const applySound = useCallback(() => {
    for (const [key, element] of elements.current) {
      element.muted = key !== latest.current.heardKey;
    }
  }, []);

  // Only one video makes sound. This runs again when the leader or the heard video changes.
  useEffect(applySound, [applySound, heardKey]);

  const register = useCallback(
    (key: string) => {
      let callback = callbacks.current.get(key);
      if (callback === undefined) {
        callback = (element: HTMLVideoElement | null) => {
          if (element === null) {
            elements.current.delete(key);
          } else {
            element.setAttribute(MEDIA_GROUP_ATTRIBUTE, group);
            element.muted = key !== latest.current.heardKey;
            elements.current.set(key, element);
          }
        };
        callbacks.current.set(key, callback);
      }
      return callback;
    },
    [group],
  );

  const pauseAll = useCallback(() => {
    for (const element of elements.current.values()) {
      element.pause();
    }
    audio.current?.pause();
    setPlaying(false);
  }, []);

  const seekFrame = useCallback(
    (target: number) => {
      const clamped = Math.min(Math.max(Math.round(target), 0), frames - 1);
      pauseAll();
      for (const element of elements.current.values()) {
        element.currentTime = timeOf(clamped);
      }
      syncAudio(timeOf(clamped), false);
      setFrame(clamped);
    },
    [frames, pauseAll, syncAudio, timeOf],
  );

  const play = useCallback(() => {
    if (elements.current.size === 0) {
      return;
    }
    // Pressing play at the end starts again from the beginning.
    const from = latest.current.frame >= frames - 1 ? 0 : latest.current.frame;
    for (const element of elements.current.values()) {
      element.currentTime = timeOf(from);
      // A refusal (the browser's autoplay rules) leaves the video paused; the loop below then
      // sees the leader paused and stops.
      void element.play().catch(() => undefined);
    }
    syncAudio(timeOf(from), true);
    setFrame(from);
    setPlaying(true);
  }, [frames, syncAudio, timeOf]);

  const pause = useCallback(() => {
    const leader =
      latest.current.leaderKey !== null ? elements.current.get(latest.current.leaderKey) : undefined;
    const target = leader !== undefined ? frameAt(leader.currentTime) : latest.current.frame;
    seekFrame(target);
  }, [frameAt, seekFrame]);

  const step = useCallback(
    (delta: number) => seekFrame(latest.current.frame + delta),
    [seekFrame],
  );

  const onLoaded = useCallback(
    (key: string) => {
      const element = elements.current.get(key);
      if (element === undefined) {
        return;
      }
      element.currentTime = timeOf(latest.current.frame);
      if (latest.current.playing) {
        void element.play().catch(() => undefined);
      }
    },
    [timeOf],
  );

  // While playing: read the leader's time every display frame, keep the others with it, and stop
  // at the end. With no video left, there is nothing to play.
  useEffect(() => {
    if (!playing) {
      return;
    }
    let handle = 0;
    const tick = () => {
      const leader = leaderKey !== null ? elements.current.get(leaderKey) : undefined;
      if (leader === undefined) {
        setPlaying(false);
        return;
      }
      const seconds = leader.currentTime;
      setFrame(frameAt(seconds));
      syncAudio(seconds, true);
      for (const [key, element] of elements.current) {
        if (key !== leaderKey && Math.abs(element.currentTime - seconds) > 1 / fps) {
          element.currentTime = seconds;
        }
      }
      if (leader.ended) {
        seekFrame(frames - 1);
        return;
      }
      if (leader.paused) {
        // The browser refused to play it: show the frame it is on, paused.
        seekFrame(frameAt(seconds));
        return;
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playing, leaderKey, fps, frames, frameAt, seekFrame, syncAudio]);

  // With no leader (no card has a video) nothing is playing, whatever the state says.
  return {
    register,
    onLoaded,
    registerAudio,
    playing: playing && leaderKey !== null,
    frame,
    play,
    pause,
    seekFrame,
    step,
  };
}
