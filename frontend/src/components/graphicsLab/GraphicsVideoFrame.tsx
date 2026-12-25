import type { GraphicResolved } from "../../api/graphicsLab";
import { CaptionAreaOverlay, SafeAreaOverlay, SyncedVideo } from "../../ui/media";

type GraphicsVideoFrameProps = {
  /** The finished video, or null while there is none (then `emptyText` is shown). */
  url: string | null;
  /** Its poster frame (UX-008). */
  poster?: string | null;
  /** The size of every video of the run. */
  width: number;
  height: number;
  /** The safe area and the caption area are drawn from it. */
  resolved: GraphicResolved | null;
  showSafeArea: boolean;
  showCaptionArea: boolean;
  emptyText: string;
  /** The ref callback and the loaded event of the synced player (`useSyncedVideos`). */
  videoRef: (element: HTMLVideoElement | null) => void;
  onLoaded: () => void;
};

/**
 * One video of a graphics comparison, or an empty frame of the same shape: the media kit's
 * `SyncedVideo` (no controls of its own; the playback bar plays all of them together) with the
 * graphic's overlays, given in pixels by the brief and drawn in fractions of the picture: the
 * safe area (a dashed line) and the caption area (the band the explainer's captions will use).
 */
export function GraphicsVideoFrame({
  url,
  poster = null,
  width,
  height,
  resolved,
  showSafeArea,
  showCaptionArea,
  emptyText,
  videoRef,
  onLoaded,
}: GraphicsVideoFrameProps) {
  const safe = resolved?.safe_area;
  const caption = resolved?.caption_zone;
  const overlay =
    (showSafeArea && safe !== undefined) || (showCaptionArea && caption !== undefined) ? (
      <>
        {showCaptionArea && caption !== undefined && <CaptionAreaOverlay top={caption.top / height} bottom={caption.bottom / height} />}
        {showSafeArea && safe !== undefined && (
          <SafeAreaOverlay left={safe.left / width} top={safe.top / height} right={safe.right / width} bottom={safe.bottom / height} />
        )}
      </>
    ) : undefined;
  return (
    <SyncedVideo
      url={url}
      poster={poster}
      ratio={{ width, height }}
      overlay={overlay}
      emptyText={emptyText}
      videoRef={videoRef}
      onLoaded={onLoaded}
    />
  );
}
