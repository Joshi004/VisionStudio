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
};

/** The narrowest rendered width that is at least as sharp as the screen needs. */
function renderWidth(shownWidth: number): number {
  const needed = shownWidth * (window.devicePixelRatio || 1);
  return PAGE_WIDTHS.find((width) => width >= needed) ?? PAGE_WIDTHS[PAGE_WIDTHS.length - 1];
}

/**
 * One page of a case's PDF as an image rendered by the backend, with boxes drawn over it
 * (Demo_lab_mvp_implementation_phases.md §4.12). Boxes are fractions of the page, so they fit
 * the image at any size. Generic: the case screen and the proof view (CL-006) both use it.
 */
export function PdfViewer({ caseId, pages, page, onPage, highlights }: PdfViewerProps) {
  const { ref: sizeRef, width: shownWidth } = useElementSize();
  const width = renderWidth(shownWidth || 800);
  const src = pageImageUrl(caseId, page, width);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const firstBox = useRef<HTMLDivElement | null>(null);

  const onPageBoxes = highlights.filter((highlight) => highlight.page === page);
  const loaded = loadedSrc === src;

  // Bring the first box into view once the page image is there.
  useEffect(() => {
    if (loaded) {
      firstBox.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [loaded, highlights, page]);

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
        ref={sizeRef}
        pos="relative"
        style={{ border: "1px solid var(--mantine-color-gray-4)", minHeight: 200 }}
      >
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
                        margin: -2,
                      }}
                    />
                  );
                }),
              )}
          </>
        )}
      </Box>
    </Box>
  );
}

/** Links to the pages that have boxes, when there are several. */
function PageList({
  highlights,
  page,
  onPage,
}: {
  highlights: Highlight[];
  page: number;
  onPage: (page: number) => void;
}) {
  const withBoxes = [...new Set(highlights.map((highlight) => highlight.page))].sort(
    (a, b) => a - b,
  );
  if (withBoxes.length < 2) return null;
  return (
    <Group gap={4}>
      <Text size="xs" c="dimmed">
        Boxed on
      </Text>
      {withBoxes.map((boxed) => (
        <ActionIcon
          key={boxed}
          size="sm"
          variant={boxed === page ? "filled" : "light"}
          color="green"
          aria-label={`Page ${boxed}`}
          onClick={() => onPage(boxed)}
        >
          <Text size="xs">{boxed}</Text>
        </ActionIcon>
      ))}
    </Group>
  );
}
