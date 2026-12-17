import { useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from "react";

import { Icons } from "../icons";
import classes from "./media.module.css";
import { mediaContentClass } from "./constants";
import { ContentFrame, HighlightBoxes, MediaStage } from "./MediaStage";
import { Lightbox, type LightboxItem } from "./Lightbox";
import type { MediaRatio } from "./ratio";
import { smallPictureUrl } from "./smallPictureUrl";

export type ImageThumbProps = {
  src: string;
  alt: string;
  /**
   * The frame's shape (the picture is shown whole inside it, on the stage). Leave it out for
   * the picture's own shape, up to `maxHeight`, with no frame around it.
   */
  ratio?: MediaRatio;
  maxHeight?: number;
  /** A mid-gray stage for pictures with transparency. */
  neutral?: boolean;
  /** Highlight boxes in fractions of the picture (evidence quotes), here and in the Lightbox. */
  rects?: readonly (readonly number[])[];
  /** The Lightbox's title and caption for this picture. */
  title?: ReactNode;
  caption?: ReactNode;
  /**
   * The pictures the Lightbox steps through with ← and →, and this one's place in them. Without
   * it the Lightbox shows this picture alone.
   */
  gallery?: readonly LightboxItem[];
  galleryIndex?: number;
  /** False: no zoom (the picture is only shown). */
  zoom?: boolean;
  /**
   * Show the full picture, not its small copy (B-6). By default a thumb in a frame or under a
   * `maxHeight` shows the small copy (720 px wide); the Lightbox always shows the full picture.
   */
  full?: boolean;
  /** Things drawn over the picture (a selection box, a badge). */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
};

/**
 * A picture in a list or a card (§4.13): lazy, in the right shape, shown whole (`contain`) on
 * the stage, with a zoom mark on hover that opens the `Lightbox`. Highlight boxes are drawn over
 * it when the capture has them.
 */
export function ImageThumb({
  src,
  alt,
  ratio,
  maxHeight,
  neutral,
  rects,
  title,
  caption,
  gallery,
  galleryIndex,
  zoom = true,
  full = false,
  children,
  className,
  style,
  ref,
}: ImageThumbProps) {
  const [open, setOpen] = useState<number | null>(null);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const items: readonly LightboxItem[] = gallery ?? [{ src, alt, title: title ?? alt, caption, rects }];
  const start = gallery !== undefined ? (galleryIndex ?? Math.max(0, gallery.findIndex((item) => item.src === src))) : 0;
  const boxes = rects !== undefined && rects.length > 0 ? rects : null;
  // The small copy, unless it is asked not to be, or the picture may be shown larger than it. A
  // copy that cannot be made falls back to the full picture.
  const [smallFailed, setSmallFailed] = useState<string | null>(null);
  const small = !full && (ratio !== undefined || maxHeight !== undefined) ? smallPictureUrl(src) : src;
  const shown = smallFailed === small ? src : small;
  const onError = shown !== src ? () => setSmallFailed(small) : undefined;

  const picture =
    ratio !== undefined ? (
      <MediaStage ratio={ratio} maxHeight={maxHeight} neutral={neutral}>
        <img
          src={shown}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={mediaContentClass}
          onError={onError}
          onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
        />
        {boxes !== null && natural !== null && (
          <ContentFrame contentRatio={natural}>
            <HighlightBoxes rects={boxes} />
          </ContentFrame>
        )}
      </MediaStage>
    ) : (
      <span style={{ position: "relative", display: "inline-block", lineHeight: 0, maxWidth: "100%" }}>
        <img src={shown} alt={alt} loading="lazy" decoding="async" draggable={false} onError={onError} style={{ display: "block", maxWidth: "100%", maxHeight, borderRadius: "var(--mantine-radius-sm)" }} />
        {boxes !== null && <HighlightBoxes rects={boxes} />}
      </span>
    );

  return (
    <div ref={ref} className={className} style={{ position: "relative", ...style }}>
      {zoom ? (
        <button
          type="button"
          className={classes.thumb}
          style={ratio === undefined ? { width: "auto", display: "inline-block", maxWidth: "100%" } : undefined}
          aria-label={`Open ${alt} full screen`}
          onClick={(event: MouseEvent<HTMLButtonElement>) => {
            event.stopPropagation();
            setOpen(start);
          }}
        >
          {picture}
          <span className={classes.thumbZoom} aria-hidden>
            <Icons.zoomIn size={16} />
          </span>
        </button>
      ) : (
        <div className={classes.thumb} data-static>
          {picture}
        </div>
      )}
      {children}
      {zoom && <Lightbox items={items} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}
