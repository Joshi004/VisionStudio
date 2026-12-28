import createClient from "openapi-fetch";

import type { paths } from "./schema";

export const api = createClient<paths>({ baseUrl: window.location.origin });

/** The readable sentence the backend puts in `detail`, or a fallback. */
export function errorText(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "detail" in error) {
    const detail = (error as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
  }
  return fallback;
}

/** Turns an unsuccessful answer into an Error with the backend's sentence. */
export function fail(error: unknown, status: number): never {
  throw new Error(errorText(error, `The lab answered ${status}.`));
}
