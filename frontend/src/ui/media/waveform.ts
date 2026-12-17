/**
 * Waveform peaks for `AudioPlayer` (§4.13): worked out once per URL in the browser and cached
 * for the tab, so a sound heard twice, or shown in two places, is fetched and decoded once.
 *
 * Measured in UX-008 (Chromium, the production build): a 21.8-minute recording (63 MB WAV,
 * 24 kHz mono) took 348 ms to fetch, 167 ms to decode and 110 ms for the peaks; a 15-minute
 * 48 kHz stereo WAV (172 MB) 358 ms to decode and 158 ms for the peaks. No task over 50 ms and
 * no frame gap over 30 ms in either: the page does not freeze. The cost is kept low by:
 * - decoding at 8 kHz (`OfflineAudioContext` resamples): 57 MB for 15 minutes of stereo instead
 *   of 345 MB at 48 kHz;
 * - the peaks are summed in slices, giving the page back between them, so no single task is
 *   long and the page never freezes;
 * - at most two files are worked on at a time, and only once their player is on screen;
 * - a file over `MAX_WAVEFORM_BYTES` gets no waveform: its player shows a plain progress bar.
 */

/** Files larger than this show a plain progress bar instead of a waveform. */
export const MAX_WAVEFORM_BYTES = 200 * 1024 * 1024;
/** Peaks per file; drawing picks from these for the canvas's width. */
export const PEAK_COUNT = 1000;
const DECODE_RATE = 8000;
const SLICE_SAMPLES = 400_000;
const CONCURRENCY = 2;

export type Peaks = {
  /** The loudest sample of each slice of the file, 0 to 1. */
  values: Float32Array;
  duration: number;
};

/** What `loadPeaks` gives: the peaks, or why there are none. */
export type PeaksResult = { kind: "peaks"; peaks: Peaks } | { kind: "too_large" } | { kind: "failed" };

const cache = new Map<string, Promise<PeaksResult>>();
const queue: (() => void)[] = [];
let running = 0;

function nextTask() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

async function withSlot<T>(work: () => Promise<T>): Promise<T> {
  if (running >= CONCURRENCY) {
    await new Promise<void>((resolve) => queue.push(resolve));
  }
  running += 1;
  try {
    return await work();
  } finally {
    running -= 1;
    queue.shift()?.();
  }
}

/** The peaks of a decoded sound, summed in slices so the page stays responsive. */
export async function peaksOf(buffer: AudioBuffer, count = PEAK_COUNT): Promise<Peaks> {
  const values = new Float32Array(count);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  const length = buffer.length;
  let since = 0;
  for (let bucket = 0; bucket < count; bucket += 1) {
    const from = Math.floor((bucket / count) * length);
    const to = Math.max(from + 1, Math.floor(((bucket + 1) / count) * length));
    let peak = 0;
    for (const data of channels) {
      for (let index = from; index < to && index < length; index += 1) {
        const value = Math.abs(data[index]);
        if (value > peak) {
          peak = value;
        }
      }
    }
    values[bucket] = Math.min(1, peak);
    since += (to - from) * channels.length;
    if (since > SLICE_SAMPLES) {
      since = 0;
      await nextTask();
    }
  }
  return { values, duration: buffer.duration };
}

async function compute(url: string): Promise<PeaksResult> {
  return withSlot(async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        return { kind: "failed" };
      }
      const size = Number(response.headers.get("content-length") ?? "0");
      if (size > MAX_WAVEFORM_BYTES) {
        await response.body?.cancel();
        return { kind: "too_large" };
      }
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > MAX_WAVEFORM_BYTES) {
        return { kind: "too_large" };
      }
      // Decoding resamples to the context's rate: one channel at 8 kHz is plenty for a picture.
      const context = new OfflineAudioContext(1, 1, DECODE_RATE);
      const decoded = await context.decodeAudioData(bytes);
      return { kind: "peaks", peaks: await peaksOf(decoded) };
    } catch {
      return { kind: "failed" };
    }
  });
}

/** The peaks of the sound at `url`, from the cache after the first time. Never rejects. */
export function loadPeaks(url: string): Promise<PeaksResult> {
  let result = cache.get(url);
  if (result === undefined) {
    result = compute(url);
    cache.set(url, result);
    // A failure is not kept: the next player that shows the file tries again.
    void result.then((value) => {
      if (value.kind === "failed") {
        cache.delete(url);
      }
    });
  }
  return result;
}

/** The peaks already worked out for `url`, without starting anything. */
export function cachedPeaks(url: string): Promise<PeaksResult> | undefined {
  return cache.get(url);
}

export type WaveformColors = { wave: string; played: string; shade?: string };

/** Reads the theme's colours for a canvas from its CSS variables. */
export function waveformColors(element: Element): WaveformColors {
  const css = getComputedStyle(element);
  return {
    wave: css.getPropertyValue("--app-faint").trim() || "#888",
    played: css.getPropertyValue("--mantine-primary-color-filled").trim() || "#5b5bd6",
    shade: css.getPropertyValue("--mantine-primary-color-light").trim(),
  };
}

/**
 * Draws peaks as mirrored bars on a canvas sized to its box (sharp on Retina screens). The part
 * before `progress` (0 to 1) is in the played colour; `shade` fills a stretch behind the wave.
 */
export function drawWaveform(
  canvas: HTMLCanvasElement,
  values: ArrayLike<number>,
  {
    progress = 0,
    colors,
    shade,
    bar = 2,
    gap = 1,
  }: { progress?: number; colors: WaveformColors; shade?: { from: number; to: number } | null; bar?: number; gap?: number },
) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const drawing = canvas.getContext("2d");
  if (drawing === null) {
    return;
  }
  drawing.clearRect(0, 0, width, height);
  if (shade && colors.shade) {
    drawing.fillStyle = colors.shade;
    drawing.fillRect(shade.from * width, 0, Math.max(ratio, (shade.to - shade.from) * width), height);
  }
  const step = (bar + gap) * ratio;
  const columns = Math.max(1, Math.floor(width / step));
  const middle = height / 2;
  const playedTo = progress * width;
  for (let column = 0; column < columns; column += 1) {
    const from = Math.floor((column / columns) * values.length);
    const to = Math.max(from + 1, Math.floor(((column + 1) / columns) * values.length));
    let peak = 0;
    for (let index = from; index < to && index < values.length; index += 1) {
      peak = Math.max(peak, values[index]);
    }
    const x = column * step;
    const half = Math.max(ratio / 2, peak * middle * 0.95);
    drawing.fillStyle = x < playedTo ? colors.played : colors.wave;
    drawing.fillRect(x, middle - half, bar * ratio, half * 2);
  }
}
