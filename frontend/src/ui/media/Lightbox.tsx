import { FocusTrap, Portal } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type WheelEvent } from "react";

import { IconAction } from "../IconAction";
import { Icons } from "../icons";
import classes from "./media.module.css";
import { HighlightBoxes } from "./MediaStage";
import { containRect } from "./ratio";

/** One picture of a Lightbox. */
export type LightboxItem = {
  src: string;
  alt?: string;
  /** A line at the top ("Take 3", "Evidence e12"). */
  title?: ReactNode;
  /** Text under the picture. */
  caption?: ReactNode;
  /** Highlight boxes in fractions of the picture (evidence quotes). */
  rects?: readonly (readonly number[])[];
  /** The picture's size, when known before it loads. */
  width?: number | null;
  height?: number | null;
};

export type LightboxProps = {
  items: readonly LightboxItem[];
  /** The picture shown; null while the Lightbox is closed. */
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const KEY_ZOOM = 1.25;

type View = { zoom: number; x: number; y: number };
const FIT: View = { zoom: 1, x: 0, y: 0 };

function clampZoom(value: number): number {
  return Math.min(Math.max(value, MIN_ZOOM), MAX_ZOOM);
}

/**
 * Pictures full screen, on the stage (§4.13): zoom and pan with the wheel, + and −, and
 * dragging (0 fits again); previous and next with ← and →; the evidence highlight boxes over
 * the picture; a caption; Esc closes. It replaces opening a raw file in a new tab.
 */
export function Lightbox({ items, index, onIndexChange, onClose }: LightboxProps) {
  if (index === null || items.length === 0) {
    return null;
  }
  const shown = Math.min(Math.max(index, 0), items.length - 1);
  return (
    <Portal>
      <LightboxView key={items[shown].src} items={items} index={shown} onIndexChange={onIndexChange} onClose={onClose} />
    </Portal>
  );
}

function LightboxView({ items, index, onIndexChange, onClose }: { items: readonly LightboxItem[]; index: number; onIndexChange: (index: number) => void; onClose: () => void }) {
  const item = items[index];
  const { ref: viewRef, width, height } = useElementSize<HTMLDivElement>();
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(
    item.width && item.height ? { width: item.width, height: item.height } : null,
  );
  const [view, setView] = useState<View>(FIT);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const restoreFocus = useRef<Element | null>(null);

  // Focus returns to where it was when the Lightbox closes. The wheel zooms: it never scrolls
  // the page behind (React's wheel listener is passive, so a native one stops the scroll).
  useEffect(() => {
    restoreFocus.current = document.activeElement;
    const element = root.current;
    element?.focus();
    const stopScroll = (event: globalThis.WheelEvent) => event.preventDefault();
    element?.addEventListener("wheel", stopScroll, { passive: false });
    return () => {
      element?.removeEventListener("wheel", stopScroll);
      if (restoreFocus.current instanceof HTMLElement) {
        restoreFocus.current.focus();
      }
    };
  }, []);

  const fitted = natural !== null ? containRect(width, height, natural.width / natural.height) : { left: 0, top: 0, width: 0, height: 0 };
  // Pictures smaller than the screen are not blown up when they fit.
  const scaleDown = natural !== null && natural.width < fitted.width ? natural.width / fitted.width : 1;
  const baseWidth = fitted.width * scaleDown;
  const baseHeight = fitted.height * scaleDown;

  function zoomBy(factor: number, around: { x: number; y: number } = { x: 0, y: 0 }) {
    setView((current) => {
      const zoom = clampZoom(current.zoom * factor);
      if (zoom === MIN_ZOOM) {
        return FIT;
      }
      const scale = zoom / current.zoom;
      return { zoom, x: around.x - (around.x - current.x) * scale, y: around.y - (around.y - current.y) * scale };
    });
  }

  function go(delta: number) {
    if (items.length > 1) {
      onIndexChange((index + delta + items.length) % items.length);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        onClose();
        break;
      case "ArrowLeft":
        event.preventDefault();
        event.stopPropagation();
        go(-1);
        break;
      case "ArrowRight":
        event.preventDefault();
        event.stopPropagation();
        go(1);
        break;
      case "+":
      case "=":
        event.preventDefault();
        zoomBy(KEY_ZOOM);
        break;
      case "-":
      case "_":
        event.preventDefault();
        zoomBy(1 / KEY_ZOOM);
        break;
      case "0":
        event.preventDefault();
        setView(FIT);
        break;
      default:
    }
  }

  function onWheel(event: WheelEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const around = { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
    zoomBy(Math.exp(-event.deltaY * 0.0015), around);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || view.zoom === MIN_ZOOM) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, startX: view.x, startY: view.y };
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (start === null) {
      return;
    }
    setView((current) => ({ ...current, x: start.startX + event.clientX - start.x, y: start.startY + event.clientY - start.y }));
  }

  function onPointerUp() {
    drag.current = null;
    setDragging(false);
  }

  const buttonProps = { className: classes.lightboxButton, variant: "subtle" as const, size: "lg" as const };

  return (
    <FocusTrap active>
      <div
        ref={root}
        className={classes.lightbox}
        role="dialog"
        aria-modal="true"
        aria-label={typeof item.title === "string" ? item.title : (item.alt ?? "Picture")}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className={classes.lightboxBar}>
          <div className={classes.lightboxTitle}>{item.title ?? item.alt}</div>
          {items.length > 1 && (
            <span className={classes.lightboxCount}>
              {index + 1} of {items.length}
            </span>
          )}
          <IconAction {...buttonProps} icon={Icons.zoomOut} label="Zoom out" tooltip="Zoom out (−)" disabled={view.zoom <= MIN_ZOOM} onClick={() => zoomBy(1 / KEY_ZOOM)} />
          <IconAction {...buttonProps} icon={Icons.zoomIn} label="Zoom in" tooltip="Zoom in (+)" disabled={view.zoom >= MAX_ZOOM} onClick={() => zoomBy(KEY_ZOOM)} />
          <IconAction {...buttonProps} icon={Icons.zoomReset} label="Fit to the screen" tooltip="Fit to the screen (0)" disabled={view.zoom === MIN_ZOOM} onClick={() => setView(FIT)} />
          <IconAction {...buttonProps} icon={Icons.close} label="Close" tooltip="Close (Esc)" onClick={onClose} data-autofocus />
        </div>
        <div
          ref={viewRef}
          className={classes.lightboxView}
          data-dragging={dragging || undefined}
          style={{ cursor: view.zoom === MIN_ZOOM ? "default" : undefined }}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            if (view.zoom > MIN_ZOOM) {
              setView(FIT);
            } else {
              zoomBy(2.5, { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 });
            }
          }}
        >
          <div
            className={classes.lightboxPicture}
            style={{
              width: baseWidth || undefined,
              height: baseHeight || undefined,
              visibility: natural === null ? "hidden" : undefined,
              transform: `translate(calc(-50% + ${view.x}px), calc(-50% + ${view.y}px)) scale(${view.zoom})`,
            }}
          >
            <img
              src={item.src}
              alt={item.alt ?? ""}
              draggable={false}
              onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            />
            {item.rects !== undefined && item.rects.length > 0 && <HighlightBoxes rects={item.rects} />}
          </div>
          {items.length > 1 && (
            <>
              <div className={classes.lightboxNav} style={{ left: 8 }}>
                <IconAction {...buttonProps} size="xl" icon={Icons.previous} label="Previous picture" tooltip="Previous (←)" onClick={() => go(-1)} />
              </div>
              <div className={classes.lightboxNav} style={{ right: 8 }}>
                <IconAction {...buttonProps} size="xl" icon={Icons.next} label="Next picture" tooltip="Next (→)" onClick={() => go(1)} />
              </div>
            </>
          )}
        </div>
        {item.caption !== undefined && item.caption !== null && <div className={classes.lightboxCaption}>{item.caption}</div>}
      </div>
    </FocusTrap>
  );
}
