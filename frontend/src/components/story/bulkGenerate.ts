/**
 * The words of a step's bulk button (UI/UX revamp Appendix C.2): **Generate all** while nothing
 * of the step exists yet, then **Generate missing (n)** for what is missing or out of date.
 */
export function bulkGenerateLabel(anyMade: boolean, count: number): string {
  return anyMade ? `Generate missing (${count})` : "Generate all";
}

/** The question of the bulk button, in the same words: "Generate the missing scene definitions?". */
export function bulkGenerateTitle(anyMade: boolean, what: string): string {
  return anyMade ? `Generate the missing ${what}?` : `Generate all the ${what}?`;
}
