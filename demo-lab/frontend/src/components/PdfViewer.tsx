import { useEffect, useRef, useState } from "react";
import { ActionIcon, Alert, Box, Center, Group, Loader, Text } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";

import { PAGE_WIDTHS, pageImageUrl, type Box as PageBox } from "../api/suites";

/** Boxes to draw on one page, in one colour (green: expected clause; blue: a model's quote). */
export type Highlight = {
  page: number;
  boxes: PageBox[];
  color: string;
};

type PdfViewerProps = {
  caseId: number;
  /** How many pages the PDF has. */
  pages: number;
  /** The page shown, from 1. */
  page: number;
  onPage: (page: number) => void;
  highlights: Highlight[];
  /** With a height, the page scrolls in a box of its own and the screen around it stays still. */
  height?: string;
};

/** The narrowest rendered width that is at least as sharp as the screen needs. */
function renderWidth(shownWidth: number): number {
  const needed = shownWidth * (window.devicePixelRatio || 1);
  return PAGE_WIDTHS.find((width) => width >= needed) ?? PAGE_WIDTHS[PAGE_WIDTHS.length - 1];
}

/**
 * One page of a case's PDF as an image rendered by the backend, with boxes drawn over it
 * (Demo_lab_mvp_implementation_phases.md §4.12). Boxes are fractions of the page, so they fit
 * the image at any size. Generic: the case screen, the proof view and the compare view use it
 * (through `CaseViewer`).
 */
export function PdfViewer({
  caseId,
  pages,
  page,
  onPage,
  highlights,
  height,
}: PdfViewerProps) {
  const { ref: sizeRef, width: shownWidth } = useElementSize();
  const width = renderWidth(shownWidth || 800);
  const src = pageImageUrl(caseId, page, width);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const firstBox = useRef<HTMLDivElement | null>(null);
  const scrollBox = useRef<HTMLDivElement | null>(null);

  const onPageBoxes = highlights.filter((highlight) => highlight.page === page);
  const loaded = loadedSrc === src;
  // A quote often covers exactly the expected clause: each further colour is drawn a little
  // outside the one before, so both boxes can be seen.
  const colors = [...new Set(onPageBoxes.map((highlight) => highlight.color))];

  // Bring the first box into view once the page image is there.
  useEffect(() => {
    if (!loaded) return;
    const mark = firstBox.current;
    const box = scrollBox.current;
    if (!height) {
      mark?.scrollIntoView({ block: "center", behavior: "smooth" });
    } else if (box) {
      const offset = mark
        ? mark.getBoundingClientRect().top - box.getBoundingClientRect().top
        : -box.scrollTop;
      const middle = mark ? box.clientHeight / 2 : 0;
      box.scrollTo({ top: box.scrollTop + offset - middle, behavior: "smooth" });
    }
  }, [loaded, highlights, page, height]);

  let first = true;
  return (
    <Box>
      <Group justify="space-between" mb="xs">
        <Group gap={4}>
          <ActionIcon
            variant="default"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            ◀
          </ActionIcon>
          <ActionIcon
            variant="default"
            aria-label="Next page"
            disabled={page >= pages}
            onClick={() => onPage(page + 1)}
          >
            ▶
          </ActionIcon>
          <Text size="sm" ml="xs">
            Page {page} of {pages}
          </Text>
        </Group>
        <PageList highlights={highlights} page={page} onPage={onPage} />
      </Group>
      <Box
        ref={scrollBox}
        mah={height}
        style={{
          border: "1px solid var(--mantine-color-gray-4)",
          overflowY: height ? "auto" : undefined,
        }}
      >
        <Box ref={sizeRef} pos="relative" mih={200}>
          {failedSrc === src ? (
            <Alert color="orange" m="md" title="This page could not be shown">
              The page image did not load. Switch to Text to read the contract.
            </Alert>
          ) : (
            <>
              <img
                key={src}
                src={src}
                alt={`Page ${page}`}
                style={{ display: "block", width: "100%", height: "auto" }}
                onLoad={() => setLoadedSrc(src)}
                onError={() => setFailedSrc(src)}
              />
              {!loaded && (
                <Center pos="absolute" inset={0}>
                  <Loader size="sm" />
                </Center>
              )}
              {loaded &&
                onPageBoxes.flatMap((highlight, h) =>
                  highlight.boxes.map(([x0, y0, x1, y1], b) => {
                    const isFirst = first;
                    first = false;
                    return (
                      <div
                        key={`${h}-${b}`}
                        ref={isFirst ? firstBox : undefined}
                        style={{
                          position: "absolute",
                          left: `${x0 * 100}%`,
                          top: `${y0 * 100}%`,
                          width: `${(x1 - x0) * 100}%`,
                          height: `${(y1 - y0) * 100}%`,
                          border: `2px solid var(--mantine-color-${highlight.color}-6)`,
                          background: `color-mix(in srgb, var(--mantine-color-${highlight.color}-4) 25%, transparent)`,
                          borderRadius: 2,
                          pointerEvents: "none",
                          boxSizing: "content-box",
                          margin: -2 - 4 * colors.indexOf(highlight.color),
                          padding: 4 * colors.indexOf(highlight.color),
                        }}
                      />
                    );
                  }),
                )}
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}

/**
 * Links to the pages that have boxes, when there are several, in the colour of the boxes. A page
 * with a second colour has a ring in it.
 */
function PageList({
  highlights,
  page,
  onPage,
}: {
  highlights: Highlight[];
  page: number;
  onPage: (page: number) => void;
}) {
  const colors = new Map<number, string[]>();
  for (const { page: boxed, color } of highlights) {
    const seen = colors.get(boxed) ?? [];
    if (!seen.includes(color)) colors.set(boxed, [...seen, color]);
  }
  if (colors.size < 2) return null;
  return (
    <Group gap={6}>
      <Text size="xs" c="dimmed">
        Boxed on
      </Text>
      {[...colors.entries()]
        .sort(([a], [b]) => a - b)
        .map(([boxed, [color, second]]) => (
          <ActionIcon
            key={boxed}
            size="sm"
            variant={boxed === page ? "filled" : "light"}
            color={color}
            aria-label={`Page ${boxed}`}
            style={
              second ? { boxShadow: `0 0 0 2px var(--mantine-color-${second}-6)` } : undefined
            }
            onClick={() => onPage(boxed)}
          >
            <Text size="xs">{boxed}</Text>
          </ActionIcon>
        ))}
    </Group>
  );
}
