import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type ReactNode, type RefObject } from "react";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";

/** Lists longer than this draw only the rows near the screen (UX-031, D-1). */
export const VIRTUAL_THRESHOLD = 100;

export type VirtualRowsProps = {
  /** How many rows (group headings count as rows). */
  count: number;
  /** A row's stable key. */
  getKey: (index: number) => string | number;
  /** The row itself, as it is drawn in a short list. */
  renderRow: (index: number) => ReactNode;
  /** The element that scrolls (the list's own pane, or the page). */
  scrollRef: RefObject<HTMLElement | null>;
  /** A row's height before it is measured, in px. Rows are measured once drawn. */
  estimateSize: (index: number) => number;
  /** Group headings that stay at the top while their rows scroll by. */
  isSticky?: (index: number) => boolean;
  /** The row the keyboard is on: kept in view when it changes (J/K). */
  activeIndex?: number;
  /** The space between rows in px, which the rows' own margins give in a short list. */
  gap?: number;
  /** Draw every row up to this many (default `VIRTUAL_THRESHOLD`). */
  threshold?: number;
  /** Rows drawn above and below the screen (default 8). */
  overscan?: number;
};

/**
 * A long list that stays smooth (UX-031): up to `threshold` rows it draws every row exactly as a
 * plain list would; beyond that only the rows near the screen are in the page, each measured as it
 * is drawn, with sticky group headings kept at the top. Searching a virtual list goes through the
 * list's own search box (the spoken words), not the browser's find: rows off screen are not in
 * the page.
 */
export function VirtualRows(props: VirtualRowsProps) {
  const { count, getKey, renderRow, threshold = VIRTUAL_THRESHOLD } = props;
  if (count <= threshold) {
    return (
      <>
        {Array.from({ length: count }, (_, index) => (
          <Fragment key={getKey(index)}>{renderRow(index)}</Fragment>
        ))}
      </>
    );
  }
  return <Virtualised {...props} />;
}

function Virtualised({
  count,
  getKey,
  renderRow,
  scrollRef,
  estimateSize,
  isSticky,
  activeIndex,
  gap = 0,
  overscan = 8,
}: VirtualRowsProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  // Where the list starts inside the element that scrolls (a heading above it, padding).
  const [scrollMargin, setScrollMargin] = useState(0);
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  const stickyIndexes = useMemo(() => {
    if (!isSticky) return [];
    const found: number[] = [];
    for (let index = 0; index < count; index += 1) {
      if (isSticky(index)) found.push(index);
    }
    return found;
  }, [count, isSticky]);
  // The heading of the group at the top of the screen.
  const headingAt = useCallback(
    (startIndex: number): number | null => {
      let heading: number | null = null;
      for (const index of stickyIndexes) {
        if (index > startIndex) break;
        heading = index;
      }
      return heading;
    },
    [stickyIndexes],
  );

  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range);
      // The heading of the group at the top is always drawn, first.
      const heading = headingAt(range.startIndex);
      if (heading === null) return indexes;
      return [heading, ...indexes.filter((index) => index !== heading)];
    },
    [headingAt],
  );

  // TanStack Virtual's functions change with every scroll; this component is not memoised by the
  // React Compiler, which is what the rule warns about.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => scrollRef.current,
    estimateSize,
    getItemKey: getKey,
    overscan,
    gap,
    scrollMargin,
    rangeExtractor,
  });

  // After every render: what sits above the list may change height at any time, and a list drawn
  // in the same pass as the element that scrolls finds that element's ref still empty during its
  // own layout pass, so the virtualizer is given it again once the refs are set.
  const sync = () => {
    const inner = innerRef.current;
    const scroller = scrollRef.current;
    if (!inner || !scroller) return;
    const margin = inner.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    setScrollMargin((old) => (Math.abs(old - margin) < 1 ? old : margin));
    if (virtualizer.scrollElement !== scroller) refresh();
  };
  useLayoutEffect(sync);
  useEffect(sync);

  useEffect(() => {
    if (activeIndex === undefined || activeIndex < 0 || activeIndex >= count) return;
    virtualizer.scrollToIndex(activeIndex, { align: "auto" });
  }, [activeIndex, count, virtualizer]);

  const items = virtualizer.getVirtualItems();
  const pinnedIndex = headingAt(virtualizer.range?.startIndex ?? 0);
  return (
    <div ref={innerRef} data-virtual-rows style={{ position: "relative", width: "100%", height: virtualizer.getTotalSize() }}>
      {items.map((item) => {
        const sticky = stickyIndexes.length > 0 && isSticky?.(item.index) === true;
        const pinned = sticky && item.index === pinnedIndex;
        return (
          <div
            key={item.key}
            data-index={item.index}
            ref={virtualizer.measureElement}
            style={
              pinned
                ? { position: "sticky", top: 0, zIndex: 3 }
                : {
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    transform: `translateY(${item.start - scrollMargin}px)`,
                    zIndex: sticky ? 2 : undefined,
                  }
            }
          >
            {renderRow(item.index)}
          </div>
        );
      })}
    </div>
  );
}
