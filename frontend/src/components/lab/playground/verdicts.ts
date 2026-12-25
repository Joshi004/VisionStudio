/** What the owner decided after looking or listening (§4.16): one scale for every playground. */
export type Verdict = "good" | "usable" | "bad";

export const VERDICTS: readonly { value: Verdict; label: string; color: string }[] = [
  { value: "good", label: "Good", color: "teal" },
  { value: "usable", label: "Usable", color: "yellow" },
  { value: "bad", label: "Bad", color: "red" },
];

export function verdictLabel(verdict: Verdict | null | undefined): string {
  return VERDICTS.find((entry) => entry.value === verdict)?.label ?? "No verdict";
}

/** The filter options of a gallery's Verdict chip. */
export const VERDICT_FILTER_OPTIONS = [
  ...VERDICTS.map((entry) => ({ value: entry.value as string, label: entry.label })),
  { value: "none", label: "No verdict" },
];

/** Whether an item passes the Verdict filter (`none`: no verdict yet). */
export function matchesVerdict(verdict: Verdict | null | undefined, filter: string): boolean {
  return filter === "none" ? verdict == null : verdict === filter;
}
