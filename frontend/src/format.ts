/**
 * The app's one module for numbers, sizes and times shown to the owner (UI/UX revamp §4.11).
 *
 * Times:
 * - lengths and positions as `m:ss` (`formatClock`), or `m:ss.s` where tenths matter
 *   (`formatClockTenths`), and ranges as `0:12–0:17` (`formatClockRange`);
 * - measured lengths in seconds as `2.33 s` (`formatSeconds`);
 * - spans of time in words as `1 min 20 s` (`formatDuration`);
 * - dates relative, as `2 h ago` (`formatRelative`), with the exact time on hover (`TimeAgo`
 *   in `ui/`), or exact (`formatDateTime`, `formatTime`).
 */

const KB = 1024;
const MB = 1024 ** 2;
const GB = 1024 ** 3;

/** A size in bytes as "86 KB", "1.2 MB" or "2.40 GB". */
export function formatBytes(bytes: number): string {
  if (bytes < MB) {
    return `${Math.max(1, Math.round(bytes / KB))} KB`;
  }
  if (bytes < GB) {
    return `${(bytes / MB).toFixed(1)} MB`;
  }
  return `${(bytes / GB).toFixed(2)} GB`;
}

const AUDIO_FORMAT_LABELS: Record<string, string> = {
  "audio/wav": "WAV",
  "audio/mpeg": "MP3",
  "audio/mp4": "M4A",
  "audio/flac": "FLAC",
};

export function audioFormatLabel(mime: string): string {
  return AUDIO_FORMAT_LABELS[mime] ?? mime;
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "sha256:00197efee9fe…": enough to tell two versions apart. Show the full value in a title. */
export function shortFingerprint(fingerprint: string): string {
  return fingerprint.length > 20 ? `${fingerprint.slice(0, 19)}…` : fingerprint;
}

// --- Lengths and positions --------------------------------------------------------------------

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;

/** `m:ss` from whole seconds, or `h:mm:ss` from an hour up. */
function clockOf(wholeSeconds: number): string {
  const hours = Math.floor(wholeSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((wholeSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = String(wholeSeconds % SECONDS_PER_MINUTE).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

/** A length or a position as `m:ss`, rounded to the second: 75.4 gives "1:15". */
export function formatClock(seconds: number): string {
  return clockOf(Math.max(0, Math.round(seconds)));
}

/** A position where tenths matter, as `m:ss.s`: 75.44 gives "1:15.4". */
export function formatClockTenths(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  return `${clockOf(Math.floor(tenths / 10))}.${tenths % 10}`;
}

/** A range as `0:12–0:17`, or with tenths (`0:12.4–0:17.0`) where they matter. */
export function formatClockRange(start: number, end: number, tenths = false): string {
  const format = tenths ? formatClockTenths : formatClock;
  return `${format(start)}–${format(end)}`;
}

/**
 * A measured length in seconds, as "2.3 s". `digits` sets the decimals: 2 for a shot's or a
 * clip's own length ("2.33 s"), 0 for a whole number.
 */
export function formatSeconds(seconds: number, digits = 1): string {
  return `${seconds.toFixed(digits)} s`;
}

/** A span of time in words, rounded to the second: "40 s", "1 min 20 s", "3 min", "1 h 5 min". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < SECONDS_PER_MINUTE) {
    return `${seconds} s`;
  }
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  if (minutes < 60) {
    const rest = seconds % SECONDS_PER_MINUTE;
    return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
  }
  const hours = Math.floor(minutes / 60);
  const minutesRest = minutes % 60;
  return minutesRest === 0 ? `${hours} h` : `${hours} h ${minutesRest} min`;
}

// --- Dates ------------------------------------------------------------------------------------

/** A time from the API (ISO 8601) in the browser's local time. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString();
}

/** The time of day of a time from the API, in the browser's local time: "9:31:13 PM". */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString();
}

/** "12 Mar", or "12 Mar 2025" when it is not this year. */
function shortDate(date: Date, now: Date): string {
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

/**
 * A time from the API relative to now: "just now", "40 s ago", "12 min ago", "3 h ago",
 * "yesterday", "4 days ago", then the date ("12 Mar"). A time ahead reads "in 5 min". Show the
 * exact time on hover (`TimeAgo` does).
 */
export function formatRelative(time: string | Date, now: number = Date.now()): string {
  const date = typeof time === "string" ? new Date(time) : time;
  const diff = Math.round((now - date.getTime()) / 1000);
  if (Number.isNaN(diff)) {
    return "";
  }
  const ahead = diff < 0;
  const seconds = Math.abs(diff);
  const say = (amount: string) => (ahead ? `in ${amount}` : `${amount} ago`);
  // A time a few seconds ahead is clock skew, or a clock that moves on in steps: not the future.
  if (seconds < 5 || (ahead && seconds < SECONDS_PER_MINUTE)) {
    return "just now";
  }
  if (seconds < SECONDS_PER_MINUTE) {
    return say(`${seconds} s`);
  }
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  if (minutes < 60) {
    return say(`${minutes} min`);
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return say(`${hours} h`);
  }
  const days = Math.floor(hours / 24);
  if (days === 1) {
    return ahead ? "tomorrow" : "yesterday";
  }
  if (days < 7) {
    return say(`${days} days`);
  }
  return shortDate(date, new Date(now));
}
