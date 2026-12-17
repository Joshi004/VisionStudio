/** The words of a summary line from its parts; empty parts are left out. */
export function summaryLine(parts: (string | null | undefined | false)[]): string {
  return parts.filter((part): part is string => typeof part === "string" && part !== "").join(" · ");
}
