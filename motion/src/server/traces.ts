import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { renderFrames } from "@remotion/renderer";
import type { CancelSignal } from "@remotion/renderer";
import { TRACE_MARKER } from "../generated/marker.ts";

// The motion trace (SND-002): the `Generated` composition plays the graphic once more in trace mode,
// writes every element of every frame to the console, and this collects the lines into one gzipped
// JSON document. No frame is captured (`imageFormat: "none"`) and no video is encoded.

// The version of the trace document. SND-003 reads it; a change of shape raises it.
export const TRACE_FORMAT = 1;
// The most raw JSON one trace may collect before it is stopped. #391 of the spike, the busiest
// graphic, had up to 860 elements a frame over 545 frames, about 50 MB.
export const MAX_TRACE_BYTES = Number(process.env["MOTION_MAX_TRACE_BYTES"] ?? 256 * 1024 * 1024);

export type TraceResult = { elementsMax: number; bytes: number };

type TraceOptions = {
  composition: Parameters<typeof renderFrames>[0]["composition"];
  serveUrl: string;
  inputProps: Record<string, unknown>;
  file: string;
  concurrency: number;
  timeoutInMilliseconds: number;
  cancelSignal: CancelSignal;
  // Stops the trace (the same cancel as the time limit's), for one that grows past the limit.
  stop: () => void;
  onProgress: (progress: number) => void;
};

// A trace that is the graphic's own doing (too large, frames missing). The message says why.
export class TraceProblem extends Error {}

export async function drawTrace(options: TraceOptions): Promise<TraceResult> {
  const { composition } = options;
  const frames = new Map<number, string>();
  let bytes = 0;
  let elementsMax = 0;
  let tooLarge = false;

  try {
    await renderFrames({
      composition,
      serveUrl: options.serveUrl,
      inputProps: options.inputProps,
      outputDir: null,
      imageFormat: "none",
      muted: true,
      concurrency: options.concurrency,
      timeoutInMilliseconds: options.timeoutInMilliseconds,
      cancelSignal: options.cancelSignal,
      logLevel: "warn",
      onStart: () => undefined,
      onFrameUpdate: (rendered) => {
        options.onProgress(Math.round((rendered / composition.durationInFrames) * 1000) / 1000);
      },
      // Frames are drawn in parallel tabs, so lines arrive in any order. Each carries its frame; a
      // frame written twice keeps its last line.
      onBrowserLog: (log) => {
        if (tooLarge || !log.text.startsWith(TRACE_MARKER)) return;
        let seen: { frame?: unknown; els?: unknown };
        try {
          seen = JSON.parse(log.text.slice(TRACE_MARKER.length)) as typeof seen;
        } catch {
          return;
        }
        const { frame, els } = seen;
        if (typeof frame !== "number" || !Number.isInteger(frame) || !Array.isArray(els)) return;
        const text = JSON.stringify(els);
        bytes += text.length - (frames.get(frame)?.length ?? 0);
        frames.set(frame, text);
        elementsMax = Math.max(elementsMax, els.length);
        if (bytes > MAX_TRACE_BYTES) {
          tooLarge = true;
          options.stop();
        }
      },
    });
  } catch (error) {
    if (tooLarge) throw tooLargeProblem(elementsMax);
    throw error;
  }
  if (tooLarge) throw tooLargeProblem(elementsMax);

  const missing: number[] = [];
  for (let frame = 0; frame < composition.durationInFrames; frame += 1) {
    if (!frames.has(frame)) missing.push(frame);
  }
  if (missing.length > 0) {
    const shown = missing.slice(0, 10).join(", ") + (missing.length > 10 ? ", …" : "");
    throw new TraceProblem(
      `The trace is missing ${missing.length} of ${composition.durationInFrames} frames (${shown}).`,
    );
  }

  // Written in parts: the frames are already JSON, so they are not parsed and written again.
  const head = JSON.stringify({
    v: TRACE_FORMAT,
    width: composition.width,
    height: composition.height,
    fps: composition.fps,
    frames: composition.durationInFrames,
    elements_max: elementsMax,
  });
  const parts: string[] = [head.slice(0, -1), ',"frames_data":['];
  for (let frame = 0; frame < composition.durationInFrames; frame += 1) {
    if (frame > 0) parts.push(",");
    parts.push(frames.get(frame) ?? "[]");
  }
  parts.push("]}");
  writeFileSync(options.file, gzipSync(Buffer.from(parts.join(""), "utf8"), { level: 6 }));
  return { elementsMax, bytes };
}

function tooLargeProblem(elementsMax: number): TraceProblem {
  const limit = Math.round(MAX_TRACE_BYTES / (1024 * 1024));
  return new TraceProblem(
    `The trace is too large: up to ${elementsMax} elements a frame, over the limit of ${limit} MB.`,
  );
}
