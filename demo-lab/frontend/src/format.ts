/** A date and time from the API, shown in the owner's own time zone. */
export function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** A plain date from the API (`2026-12-18`), never moved by a time zone. */
export function formatDay(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Today as the backend counts it for prices: the UTC date. */
export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

// The figures below follow backend/app/engine/measures.py digit for digit (Python rounds a tie
// to the even digit), so a number in a table equals the one in its calculation.
function fixed(value: number, digits: number, grouped = true): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: grouped,
    roundingMode: "halfEven",
  }).format(value);
}

export function percent(value: number): string {
  return `${fixed(value * 100, 1, false)}%`;
}

/** Dollars, with enough digits for small amounts: $12.35, $0.0123, $0.000633. */
export function money(value: number): string {
  const size = Math.abs(value);
  const digits = size >= 1 || size === 0 ? 2 : size >= 0.01 ? 4 : 6;
  return `${value < 0 ? "−" : ""}$${fixed(size, digits)}`;
}

export function count(value: number): string {
  return fixed(value, Number.isInteger(value) ? 0 : 1);
}

export function seconds(value: number): string {
  return `${fixed(value, 1, false)} s`;
}

/** A price per 1M tokens, never rounded, with at least the cents: $0.10, $0.0825. */
export function rate(value: unknown): string {
  if (typeof value !== "number") return "—";
  const cents = value.toFixed(2);
  return `$${Number(cents) === value ? cents : value}`;
}

/** Things that only come whole, such as contracts to fix. */
function whole(value: number): string {
  return fixed(value, 0);
}

export type Unit = "percent" | "money" | "count" | "whole" | "seconds";

const FORMATTERS: Record<Unit, (value: number) => string> = {
  percent,
  money,
  count,
  whole,
  seconds,
};

export function formatUnit(value: number, unit: Unit): string {
  return FORMATTERS[unit](value);
}

/** "1 call", "2 calls". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${count(n)} ${n === 1 ? one : many}`;
}
