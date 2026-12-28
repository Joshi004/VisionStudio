import { Fragment, useEffect, useRef } from "react";
import { Alert, Box, Center, Loader, ScrollArea } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

/** A passage to mark: from `start` to `end`, in a colour. */
export type TextMark = { start: number; end: number; color: string };

type TextFallbackProps = {
  /** The text file's address under /files/. */
  url: string;
  marks: TextMark[];
  height?: string;
};

type Part = { text: string; colors: string[] };

/**
 * Cuts the text where any mark starts or ends. Marks may overlap: a model's quote is often
 * inside the expected clause, and that part then carries both colours.
 */
function partsOf(text: string, marks: TextMark[]): Part[] {
  const cuts = new Set([0, text.length]);
  for (const mark of marks) {
    cuts.add(Math.min(mark.start, text.length));
    cuts.add(Math.min(mark.end, text.length));
  }
  const at = [...cuts].sort((a, b) => a - b);
  return at.slice(0, -1).map((start, index) => {
    const end = at[index + 1];
    const covering = marks.filter((mark) => mark.start <= start && mark.end >= end);
    return {
      text: text.slice(start, end),
      colors: [...new Set(covering.map((mark) => mark.color))],
    };
  });
}

/** The first colour fills the background; every further one is a line under the words. */
function markStyle(colors: string[]) {
  return {
    color: "inherit",
    background: `var(--mantine-color-${colors[0]}-2)`,
    boxShadow: colors
      .slice(1)
      .map((color, index) => `inset 0 -${2 * (index + 1)}px var(--mantine-color-${color}-6)`)
      .join(", "),
  };
}

/**
 * The contract's text with passages marked: shown when the PDF has no match for a passage,
 * or on request (Demo_lab_mvp_implementation_phases.md §4.12).
 */
export function TextFallback({ url, marks, height = "75vh" }: TextFallbackProps) {
  const text = useQuery({
    queryKey: ["file-text", url],
    queryFn: async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`The text file answered ${response.status}.`);
      return response.text();
    },
    staleTime: Infinity,
  });
  const firstMark = useRef<HTMLElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);

  // Scroll only the text box, so the first marked passage sits in its middle.
  useEffect(() => {
    const mark = firstMark.current;
    const box = viewport.current;
    if (!mark || !box) return;
    const offset = mark.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTo({ top: box.scrollTop + offset - box.clientHeight / 3 });
  }, [text.data, marks]);

  if (text.isPending) {
    return (
      <Center h={200}>
        <Loader size="sm" />
      </Center>
    );
  }
  if (text.isError) {
    return <Alert color="red">{text.error.message}</Alert>;
  }

  const parts = partsOf(text.data, marks);
  const firstAt = parts.findIndex((part) => part.colors.length > 0);
  return (
    <ScrollArea
      h={height}
      viewportRef={viewport}
      style={{ border: "1px solid var(--mantine-color-gray-4)" }}
    >
      <Box
        component="pre"
        p="md"
        m={0}
        style={{ whiteSpace: "pre-wrap", fontFamily: "var(--mantine-font-family-monospace)" }}
        fz="xs"
      >
        {parts.map((part, index) =>
          part.colors.length === 0 ? (
            <Fragment key={index}>{part.text}</Fragment>
          ) : (
            <mark
              key={index}
              ref={index === firstAt ? firstMark : undefined}
              style={markStyle(part.colors)}
            >
              {part.text}
            </mark>
          ),
        )}
      </Box>
    </ScrollArea>
  );
}
