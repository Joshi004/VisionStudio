import { Fragment, useEffect, useRef } from "react";
import { Alert, Box, Center, Loader, ScrollArea } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

type TextFallbackProps = {
  /** The text file's address under /files/. */
  url: string;
  /** Spans (start, end) of the text to mark. */
  spans: [number, number][];
  color?: string;
};

/**
 * The contract's text with passages marked: shown when the PDF has no match for a passage,
 * or on request (Demo_lab_mvp_implementation_phases.md §4.12).
 */
export function TextFallback({ url, spans, color = "green" }: TextFallbackProps) {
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
  }, [text.data, spans]);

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

  const parts: { text: string; marked: boolean }[] = [];
  let at = 0;
  for (const [start, end] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (start < at) continue;
    if (start > at) parts.push({ text: text.data.slice(at, start), marked: false });
    parts.push({ text: text.data.slice(start, end), marked: true });
    at = end;
  }
  parts.push({ text: text.data.slice(at), marked: false });

  let first = true;
  return (
    <ScrollArea
      h="75vh"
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
        {parts.map((part, index) => {
          if (!part.marked) return <Fragment key={index}>{part.text}</Fragment>;
          const isFirst = first;
          first = false;
          return (
            <mark
              key={index}
              ref={isFirst ? firstMark : undefined}
              style={{ background: `var(--mantine-color-${color}-2)` }}
            >
              {part.text}
            </mark>
          );
        })}
      </Box>
    </ScrollArea>
  );
}
