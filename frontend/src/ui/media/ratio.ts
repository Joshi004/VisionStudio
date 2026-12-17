/**
 * The shape of a picture or video (§4.13): a name for the common ones, a number (width / height),
 * or the item's own size.
 */
export type MediaRatio = "16:9" | "9:16" | "1:1" | "4:3" | "3:4" | "2:3" | number | { width: number; height: number };

const NAMED: Record<string, number> = {
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "1:1": 1,
  "4:3": 4 / 3,
  "3:4": 3 / 4,
  "2:3": 2 / 3,
};

/** Width divided by height. A size of zero or an unknown name is 16:9. */
export function ratioValue(ratio: MediaRatio | null | undefined): number {
  if (ratio === null || ratio === undefined) {
    return 16 / 9;
  }
  if (typeof ratio === "number") {
    return Number.isFinite(ratio) && ratio > 0 ? ratio : 16 / 9;
  }
  if (typeof ratio === "string") {
    return NAMED[ratio] ?? 16 / 9;
  }
  return ratio.width > 0 && ratio.height > 0 ? ratio.width / ratio.height : 16 / 9;
}

/** The ratio of a width and a height that may be missing, or the fallback. */
export function ratioOf(width: number | null | undefined, height: number | null | undefined, fallback: MediaRatio = "16:9"): MediaRatio {
  return width && height && width > 0 && height > 0 ? { width, height } : fallback;
}

/**
 * Where content of `contentRatio` lands inside a box of `width` × `height` when it is shown with
 * `contain`: the rectangle in pixels, so overlays can be drawn on the picture itself.
 */
export function containRect(
  width: number,
  height: number,
  contentRatio: number,
): { left: number; top: number; width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }
  const boxRatio = width / height;
  if (contentRatio >= boxRatio) {
    const shown = width / contentRatio;
    return { left: 0, top: (height - shown) / 2, width, height: shown };
  }
  const shown = height * contentRatio;
  return { left: (width - shown) / 2, top: 0, width: shown, height };
}
