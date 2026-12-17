/*
 * A word-level difference between two prompts (UX-020): the words the newer prompt keeps, adds
 * and drops, in reading order. Each word carries the spaces or line break after it, so the result
 * reads like the prompt itself; words are compared without them. A run of changes shows what was
 * dropped, then what came in its place.
 */

export type DiffPart = { text: string; kind: "same" | "added" | "removed" };

/** Above this many table cells, the prompts are compared line by line instead (fast enough). */
const MAX_CELLS = 4_000_000;

/** The words of a text, each with the spaces after it (and any spaces before the first word). */
function tokens(text: string): string[] {
  return text.match(/^\s+|\S+\s*/g) ?? [];
}

/** The longest common run of two token lists (compared without their spaces), read back as parts. */
function lcsParts(aText: readonly string[], bText: readonly string[]): DiffPart[] {
  const a = aText.map((token) => token.trim());
  const b = bText.map((token) => token.trim());
  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        a[i] === b[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const parts: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      parts.push({ text: bText[j], kind: "same" });
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      parts.push({ text: aText[i], kind: "removed" });
      i += 1;
    } else {
      parts.push({ text: bText[j], kind: "added" });
      j += 1;
    }
  }
  for (; i < a.length; i += 1) parts.push({ text: aText[i], kind: "removed" });
  for (; j < b.length; j += 1) parts.push({ text: bText[j], kind: "added" });
  return parts;
}

/** Joins neighbours of the same kind, and puts each run of changes as dropped, then added. */
function merge(parts: readonly DiffPart[]): DiffPart[] {
  const merged: DiffPart[] = [];
  let removed = "";
  let added = "";
  const flush = () => {
    if (removed !== "") merged.push({ text: removed, kind: "removed" });
    if (added !== "") merged.push({ text: added, kind: "added" });
    removed = "";
    added = "";
  };
  for (const part of parts) {
    if (part.kind === "removed") {
      removed += part.text;
    } else if (part.kind === "added") {
      added += part.text;
    } else {
      flush();
      const last = merged[merged.length - 1];
      if (last && last.kind === "same") last.text += part.text;
      else merged.push({ ...part });
    }
  }
  flush();
  return merged;
}

/** How `after` differs from `before`, word by word. */
export function diffWords(before: string, after: string): DiffPart[] {
  const a = tokens(before);
  const b = tokens(after);
  if ((a.length + 1) * (b.length + 1) > MAX_CELLS) {
    const lines = (text: string) => text.split(/(\n)/).filter((part) => part !== "");
    return merge(lcsParts(lines(before), lines(after)));
  }
  return merge(lcsParts(a, b));
}

/** How many words a difference adds and drops. */
export function diffCounts(parts: readonly DiffPart[]): { added: number; removed: number } {
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  return parts.reduce(
    (sum, part) =>
      part.kind === "added"
        ? { ...sum, added: sum.added + words(part.text) }
        : part.kind === "removed"
          ? { ...sum, removed: sum.removed + words(part.text) }
          : sum,
    { added: 0, removed: 0 },
  );
}
