/**
 * Matching of the review panels' search (REV-002): a card matches when every word of the query
 * is one of its words, in any order, and the last word may be the start of one (so it matches
 * while typing). Both sides are folded the same way: lower case, accents removed, apostrophes
 * dropped ("dont" finds "don't") and any other punctuation turned into a space ("shot 4" finds
 * `shot_4`). Numbers are matched as written: "20" does not find "twenty".
 *
 * Pure and import-free, so it can be checked with Node alone.
 */

const APOSTROPHES = new Set(["'", "’", "ʼ"]);
const WORD_CHAR = /[\p{L}\p{N}]/u;
const MARKS = /\p{M}/gu;

/** The folded text, and for each of its characters the span of the original it came from. */
export type Folded = {
  folded: string;
  starts: number[];
  ends: number[];
};

type Token = { word: string; start: number; end: number };

export function foldWithMap(text: string): Folded {
  let folded = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let index = 0;
  while (index < text.length) {
    const char = String.fromCodePoint(text.codePointAt(index) ?? 0);
    const end = index + char.length;
    if (!APOSTROPHES.has(char)) {
      const plain = char.toLowerCase().normalize("NFD").replace(MARKS, "");
      if (plain === "" && ends.length > 0) {
        // A combining mark on its own: it belongs to the character before it.
        ends[ends.length - 1] = end;
      }
      for (const out of plain) {
        folded += WORD_CHAR.test(out) ? out : " ";
        starts.push(index);
        ends.push(end);
      }
    }
    index = end;
  }
  return { folded, starts, ends };
}

function tokensOf(folded: string): Token[] {
  const tokens: Token[] = [];
  for (const match of folded.matchAll(/\S+/g)) {
    const start = match.index ?? 0;
    tokens.push({ word: match[0], start, end: start + match[0].length });
  }
  return tokens;
}

/** The query's words, folded. An empty list matches every card. */
export function queryWords(query: string): string[] {
  return tokensOf(foldWithMap(query).folded).map((token) => token.word);
}

/** One searchable text from a card's parts; empty and missing parts are left out. */
export function searchText(...parts: (string | null | undefined)[]): string {
  return parts.filter((part): part is string => part != null && part !== "").join(" ");
}

/** Whether `text` has every word of the query (the last one may be the start of a word). */
export function matchesQuery(words: string[], text: string): boolean {
  if (words.length === 0) {
    return true;
  }
  const tokens = tokensOf(foldWithMap(text).folded).map((token) => token.word);
  const last = words.length - 1;
  return words.every((word, index) =>
    index === last
      ? tokens.some((token) => token.startsWith(word))
      : tokens.includes(word),
  );
}

/**
 * The spans of `text` to highlight, as `[start, end)` indices of the original string, sorted
 * and merged: a whole word equal to one of the query's words, and the typed start of a word
 * that begins with the last one.
 */
export function highlightRanges(text: string, words: string[]): [number, number][] {
  if (words.length === 0) {
    return [];
  }
  const { folded, starts, ends } = foldWithMap(text);
  const whole = new Set(words.slice(0, -1));
  const last = words[words.length - 1];
  const ranges: [number, number][] = [];
  for (const token of tokensOf(folded)) {
    let length = 0;
    if (whole.has(token.word)) {
      length = token.word.length;
    } else if (token.word.startsWith(last)) {
      length = last.length;
    }
    if (length > 0) {
      ranges.push([starts[token.start], ends[token.start + length - 1]]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const previous = merged[merged.length - 1];
    if (previous !== undefined && range[0] <= previous[1]) {
      previous[1] = Math.max(previous[1], range[1]);
    } else {
      merged.push([range[0], range[1]]);
    }
  }
  return merged;
}
