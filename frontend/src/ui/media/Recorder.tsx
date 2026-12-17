import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { useEffect, useRef, useState } from "react";

import { formatClock } from "../../format";
import { confirmAction } from "../confirmAction";
import { useUnsavedChanges } from "../forms/useUnsavedChanges";
import { ICON_SIZE, Icons } from "../icons";
import { AudioPlayer } from "./AudioPlayer";
import classes from "./media.module.css";
import { DISCARD_RECORDING, RECORDER_MIME_TYPES, RECORD_AGAIN } from "./recorderPrompts";

/** Where a recorder is: nothing yet, asking for the microphone, counting down, recording, paused, or holding a take. */
export type RecorderPhase = "idle" | "starting" | "countdown" | "recording" | "paused" | "take";

export type RecorderProps = {
  /** True while the take is being sent: nothing can be recorded or sent then. */
  busy?: boolean;
  /** Called with the take when the owner presses Send. */
  onSend: (recording: Blob) => void;
  /** The send button's words. Default "Send". */
  sendLabel?: string;
  /** Seconds counted down before the recording starts, with the level meter already live. 0: none. Default 3. */
  countdown?: number;
  /** Why nothing can be recorded now, shown instead of the Record button's action. */
  disabledReason?: string | null;
  /** Told whenever the phase changes (a window can say "Recording" in its title). */
  onPhaseChange?: (phase: RecorderPhase) => void;
};

type Clip = { blob: Blob; url: string; seconds: number };
type Level = { rms: number; peak: number };

/**
 * The raw voice: the browser must not process it (REC-001's decision), because gain control and
 * noise suppression make a voice pump or sound processed.
 */
const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1,
};

const TICK_MS = 200;
const METER_MS = 60;
/** The meter's floor, in dBFS: anything quieter is an empty bar. */
const FLOOR_DB = -60;
/** A peak this close to full scale clips. */
const CLIP_PEAK = 0.98;
const CLIP_SHOWN_MS = 1500;
/** Quieter than this (dBFS) for `SILENT_MS` while recording: the microphone may be off. */
const SILENT_DB = -55;
const SILENT_MS = 3000;

function toPercent(value: number): number {
  if (value <= 0) {
    return 0;
  }
  const db = 20 * Math.log10(value);
  return Math.max(0, Math.min(100, ((db - FLOOR_DB) / -FLOOR_DB) * 100));
}

/**
 * Records the voice from the microphone (§4.13): a countdown with the level meter already live,
 * then the elapsed time, Pause and Resume, Stop; then the take to listen to, **Record again** or
 * **Send**. It only makes the audio; the window around it says what to read and sends the file.
 * The microphone is released as soon as the recording stops, and when the recorder goes away.
 *
 * Nothing is lost by accident (UX-001): while it records, is paused or holds a take that was not
 * sent, leaving the page or closing its window asks first (`useUnsavedChanges`), and Record again
 * asks before it throws the take away.
 */
export function Recorder({
  busy = false,
  onSend,
  sendLabel = "Send",
  countdown = 3,
  disabledReason = null,
  onPhaseChange,
}: RecorderProps) {
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [left, setLeft] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState<Level>({ rms: 0, peak: 0 });
  const [clipping, setClipping] = useState(false);
  const [silent, setSilent] = useState(false);
  const [clip, setClip] = useState<Clip | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const frame = useRef<number | null>(null);
  const ticker = useRef<number | null>(null);
  const counter = useRef<number | null>(null);
  const clipUrl = useRef<string | null>(null);
  // Milliseconds recorded before the current stretch, and when the current stretch started.
  const recorded = useRef(0);
  const stretchStart = useRef<number | null>(null);
  const phaseRef = useRef<RecorderPhase>("idle");

  useUnsavedChanges(phase === "recording" || phase === "paused" || phase === "take", DISCARD_RECORDING);

  function changePhase(next: RecorderPhase) {
    phaseRef.current = next;
    setPhase(next);
    onPhaseChange?.(next);
  }

  function elapsedMs(): number {
    return recorded.current + (stretchStart.current !== null ? Date.now() - stretchStart.current : 0);
  }

  function stopMeter() {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    void audioContext.current?.close().catch(() => undefined);
    audioContext.current = null;
    setLevel({ rms: 0, peak: 0 });
    setSilent(false);
    setClipping(false);
  }

  function stopTimers() {
    if (ticker.current !== null) {
      window.clearInterval(ticker.current);
      ticker.current = null;
    }
    if (counter.current !== null) {
      window.clearInterval(counter.current);
      counter.current = null;
    }
  }

  function releaseMicrophone() {
    stopTimers();
    stopMeter();
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }

  function forgetClip() {
    if (clipUrl.current !== null) {
      URL.revokeObjectURL(clipUrl.current);
      clipUrl.current = null;
    }
    setClip(null);
  }

  // When the recorder goes away: stop without keeping anything, free the microphone and the URL.
  useEffect(
    () => () => {
      const active = recorder.current;
      if (active !== null) {
        active.onstop = null;
        if (active.state !== "inactive") {
          active.stop();
        }
      }
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
      }
      void audioContext.current?.close().catch(() => undefined);
      stream.current?.getTracks().forEach((track) => track.stop());
      if (ticker.current !== null) {
        window.clearInterval(ticker.current);
      }
      if (counter.current !== null) {
        window.clearInterval(counter.current);
      }
      if (clipUrl.current !== null) {
        URL.revokeObjectURL(clipUrl.current);
      }
    },
    [],
  );

  function startMeter(media: MediaStream) {
    const Context = window.AudioContext;
    if (Context === undefined) {
      return;
    }
    const context = new Context();
    audioContext.current = context;
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaStreamSource(media).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let lastShown = 0;
    let quietSince: number | null = null;
    let clippedAt: number | null = null;
    const tick = (now: number) => {
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      let sum = 0;
      for (const sample of samples) {
        const size = Math.abs(sample);
        peak = Math.max(peak, size);
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / samples.length);
      if (peak >= CLIP_PEAK) {
        clippedAt = now;
      }
      const quiet = rms === 0 || 20 * Math.log10(rms) < SILENT_DB;
      if (phaseRef.current === "recording" && quiet) {
        quietSince ??= now;
      } else {
        quietSince = null;
      }
      if (now - lastShown >= METER_MS) {
        lastShown = now;
        setLevel({ rms, peak });
        setSilent(quietSince !== null && now - quietSince >= SILENT_MS);
        setClipping(clippedAt !== null && now - clippedAt < CLIP_SHOWN_MS);
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  function beginRecording(media: MediaStream) {
    const mimeType = RECORDER_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    let active: MediaRecorder;
    try {
      active = new MediaRecorder(media, mimeType ? { mimeType } : undefined);
    } catch {
      releaseMicrophone();
      changePhase("idle");
      setProblem("This browser cannot record audio. Upload a file instead.");
      return;
    }
    const parts: Blob[] = [];
    active.ondataavailable = (event) => {
      if (event.data.size > 0) {
        parts.push(event.data);
      }
    };
    active.onstop = () => {
      const seconds = elapsedMs() / 1000;
      recorded.current = 0;
      stretchStart.current = null;
      releaseMicrophone();
      const blob = new Blob(parts, { type: active.mimeType });
      if (blob.size === 0) {
        changePhase("idle");
        setProblem("Nothing was recorded. Check the microphone and try again.");
        return;
      }
      const url = URL.createObjectURL(blob);
      clipUrl.current = url;
      setClip({ blob, url, seconds });
      changePhase("take");
    };
    recorder.current = active;
    recorded.current = 0;
    stretchStart.current = Date.now();
    setElapsed(0);
    setClipping(false);
    ticker.current = window.setInterval(() => setElapsed(elapsedMs()), TICK_MS);
    active.start(1000);
    changePhase("recording");
  }

  async function start() {
    setProblem(null);
    if (typeof MediaRecorder === "undefined" || navigator.mediaDevices?.getUserMedia === undefined) {
      setProblem("The browser allows the microphone only on https or localhost. Upload a file instead.");
      return;
    }
    changePhase("starting");
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS });
    } catch {
      changePhase("idle");
      setProblem("The microphone could not be used. Allow it in the browser and try again.");
      return;
    }
    forgetClip();
    stream.current = media;
    startMeter(media);
    if (countdown <= 0) {
      beginRecording(media);
      return;
    }
    setLeft(countdown);
    changePhase("countdown");
    let remaining = countdown;
    counter.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setLeft(remaining);
        return;
      }
      if (counter.current !== null) {
        window.clearInterval(counter.current);
        counter.current = null;
      }
      beginRecording(media);
    }, 1000);
  }

  function cancelCountdown() {
    releaseMicrophone();
    changePhase("idle");
  }

  function pause() {
    const active = recorder.current;
    if (active?.state !== "recording") {
      return;
    }
    active.pause();
    if (stretchStart.current !== null) {
      recorded.current += Date.now() - stretchStart.current;
      stretchStart.current = null;
    }
    setElapsed(recorded.current);
    changePhase("paused");
  }

  function resume() {
    const active = recorder.current;
    if (active?.state !== "paused") {
      return;
    }
    active.resume();
    stretchStart.current = Date.now();
    changePhase("recording");
  }

  function stop() {
    const active = recorder.current;
    if (active !== null && active.state !== "inactive") {
      active.stop();
    }
  }

  async function recordAgain() {
    if (clip !== null && !(await confirmAction(RECORD_AGAIN))) {
      return;
    }
    await start();
  }

  const live = phase === "countdown" || phase === "recording" || phase === "paused";

  return (
    <Stack gap="xs" className={classes.recorder} data-phase={phase}>
      {problem !== null && (
        <Alert color="red" title="Could not record">
          {problem}
        </Alert>
      )}

      {live && (
        <div className={classes.recorderLive}>
          <Group justify="space-between" wrap="nowrap" gap="sm">
            {phase === "countdown" ? (
              <Text size="sm" fw={600} aria-live="assertive">
                Recording starts in <span className={classes.recorderCount}>{left}</span>
              </Text>
            ) : (
              <Group gap={8} wrap="nowrap">
                <span className={classes.recorderDot} data-paused={phase === "paused" || undefined} aria-hidden />
                <Text size="sm" fw={600}>
                  {phase === "paused" ? "Paused" : "Recording"}
                </Text>
                <Text size="sm" className="tabular-nums" aria-label="Recorded so far">
                  {formatClock(Math.floor(elapsed / 1000))}
                </Text>
              </Group>
            )}
            <Group gap="xs" wrap="nowrap">
              {phase === "countdown" && (
                <Button variant="default" size="xs" onClick={cancelCountdown}>
                  Cancel
                </Button>
              )}
              {phase === "recording" && (
                <Button
                  variant="default"
                  size="xs"
                  leftSection={<Icons.pause size={ICON_SIZE.button} />}
                  onClick={pause}
                >
                  Pause
                </Button>
              )}
              {phase === "paused" && (
                <Button
                  variant="default"
                  size="xs"
                  leftSection={<Icons.record size={ICON_SIZE.button} />}
                  onClick={resume}
                >
                  Resume
                </Button>
              )}
              {phase !== "countdown" && (
                <Button
                  size="xs"
                  leftSection={<Icons.stop size={ICON_SIZE.button} />}
                  onClick={stop}
                >
                  Stop
                </Button>
              )}
            </Group>
          </Group>
          <div
            className={classes.meter}
            role="meter"
            aria-label="Microphone level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(toPercent(level.rms))}
          >
            <div
              className={classes.meterFill}
              data-hot={clipping || undefined}
              style={{ width: `${toPercent(level.rms)}%` }}
            />
            <div className={classes.meterPeak} style={{ left: `${toPercent(level.peak)}%` }} />
          </div>
          <Text size="xs" c={clipping ? "red" : silent ? "orange" : "dimmed"} aria-live="polite">
            {clipping
              ? "Too loud: move back from the microphone or turn its gain down."
              : silent
                ? "No sound is coming in. Check the microphone."
                : phase === "countdown"
                  ? "Say a few words to check the level."
                  : "Speak at a steady distance from the microphone."}
          </Text>
        </div>
      )}

      {phase === "take" && clip !== null && (
        <Stack gap="xs">
          <AudioPlayer src={clip.url} preload="metadata" duration={clip.seconds} label="Your take" />
          <Group gap="sm">
            <Button
              variant="default"
              disabled={busy}
              leftSection={<Icons.record size={ICON_SIZE.button} />}
              onClick={() => void recordAgain()}
            >
              Record again
            </Button>
            <Button loading={busy} onClick={() => onSend(clip.blob)}>
              {sendLabel}
            </Button>
          </Group>
        </Stack>
      )}

      {(phase === "idle" || phase === "starting") && (
        <Group gap="sm">
          <Button
            leftSection={<Icons.record size={ICON_SIZE.button} />}
            loading={phase === "starting"}
            disabled={busy || disabledReason !== null}
            onClick={() => void start()}
          >
            Record
          </Button>
          <Text size="xs" c="dimmed">
            {disabledReason ??
              (countdown > 0 ? `Starts after a ${countdown} s countdown. You can pause at any time.` : "You can pause at any time.")}
          </Text>
        </Group>
      )}
    </Stack>
  );
}
