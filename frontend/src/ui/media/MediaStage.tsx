import { useElementSize } from "@mantine/hooks";
import type { CSSProperties, ReactNode, Ref } from "react";

import classes from "./media.module.css";
import { containRect, ratioValue, type MediaRatio } from "./ratio";

export type MediaStageProps = {
  /** The item's shape; the stage keeps it at any width. Default 16:9. */
  ratio?: MediaRatio;
  /** The stage never grows taller than this (px); it narrows instead, keeping its shape. */
  maxHeight?: number;
  /** The stage never grows wider than this (px). */
  maxWidth?: number;
  /** A mid-gray stage, for graphics with transparency (light and dark marks both show). */
  neutral?: boolean;
  /** No item yet: a dashed outline instead of the stage, with this text in it. */
  emptyText?: ReactNode;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
  "data-fullscreen"?: boolean;
};

/**
 * The dark, neutral frame every picture and video sits on (§4.13, D-4), with the item's aspect
 * ratio. Content uses `contain`, never `cover`, so nothing being judged is cropped: give an
 * `img` or `video` the `mediaContentClass`, or use `ContentFrame` to draw on the picture itself.
 */
export function MediaStage({
  ratio = "16:9",
  maxHeight,
  maxWidth,
  neutral = false,
  emptyText,
  children,
  className,
  style,
  ref,
  "data-fullscreen": fullscreen,
}: MediaStageProps) {
  const value = ratioValue(ratio);
  const widthLimits = [maxWidth !== undefined ? `${maxWidth}px` : null, maxHeight !== undefined ? `${Math.round(maxHeight * value)}px` : null].filter(
    (limit): limit is string => limit !== null,
  );
  return (
    <div
      ref={ref}
      className={[classes.stage, className].filter(Boolean).join(" ")}
      data-neutral={neutral || undefined}
      data-dashed={emptyText !== undefined || undefined}
      data-fullscreen={fullscreen || undefined}
      style={{
        aspectRatio: `${value}`,
        maxWidth: widthLimits.length > 0 ? `min(100%, ${widthLimits.join(", ")})` : undefined,
        ...style,
      }}
    >
      {emptyText !== undefined ? <div className={classes.empty}>{emptyText}</div> : children}
    </div>
  );
}

/**
 * A box over exactly the part of the stage the picture covers (the stage may be wider or taller
 * than the picture), so overlays given in fractions of the picture line up at any size.
 */
export function ContentFrame({ contentRatio, children }: { contentRatio: MediaRatio; children: ReactNode }) {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const rect = containRect(width, height, ratioValue(contentRatio));
  return (
    <div ref={ref} className={classes.layer} style={{ pointerEvents: "none" }}>
      <div className={classes.frame} style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}>
        {children}
      </div>
    </div>
  );
}

const percent = (value: number) => `${value * 100}%`;

/** A rectangle in fractions of the picture: left, top, width, height, each 0 to 1. */
export type FractionRect = [number, number, number, number];

/**
 * Highlight boxes over a picture (evidence quotes, footage focus), in fractions of the picture.
 * Put it inside a `ContentFrame` (or a box with the picture's exact size).
 */
export function HighlightBoxes({ rects }: { rects: readonly (readonly number[])[] }) {
  return (
    <>
      {rects
        .filter((rect) => rect.length >= 4)
        .map((rect, index) => (
          <div
            key={index}
            className={classes.highlight}
            style={{ left: percent(rect[0]), top: percent(rect[1]), width: percent(rect[2]), height: percent(rect[3]) }}
          />
        ))}
    </>
  );
}

/** The safe area of a video (a dashed line), in fractions of the picture. */
export function SafeAreaOverlay({ left, top, right, bottom }: { left: number; top: number; right: number; bottom: number }) {
  return (
    <div
      data-overlay="safe"
      className={classes.safeArea}
      style={{ left: percent(left), top: percent(top), width: percent(right - left), height: percent(bottom - top) }}
    />
  );
}

/** The band the captions use, in fractions of the picture's height. */
export function CaptionAreaOverlay({ top, bottom }: { top: number; bottom: number }) {
  return <div data-overlay="caption" className={classes.captionArea} style={{ top: percent(top), height: percent(bottom - top) }} />;
}
