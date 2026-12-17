import { useState, type ReactNode } from "react";

import classes from "./media.module.css";
import { mediaContentClass } from "./constants";
import { ContentFrame, MediaStage } from "./MediaStage";
import type { MediaRatio } from "./ratio";

export type SyncedVideoProps = {
  /** The video, or null while there is none (then `emptyText` is shown in a frame of its shape). */
  url: string | null;
  poster?: string | null;
  ratio: MediaRatio;
  /** A mid-gray stage, for graphics with transparency. */
  neutral?: boolean;
  /** Drawn over the picture, in fractions of it (`SafeAreaOverlay`, `CaptionAreaOverlay`). */
  overlay?: ReactNode;
  emptyText: ReactNode;
  /** The ref callback and the loaded event of the group (`useSyncedVideos`). */
  videoRef: (element: HTMLVideoElement | null) => void;
  onLoaded: (element: HTMLVideoElement) => void;
  label?: string;
};

/**
 * One member of a compare group (`useSyncedVideos` + `CompareTransport`): the video on the stage
 * with no controls of its own, its poster until the first frame is in, and the overlays drawn on
 * the picture so they line up at any width.
 */
export function SyncedVideo({ url, poster = null, ratio, neutral, overlay, emptyText, videoRef, onLoaded, label }: SyncedVideoProps) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [brokenPoster, setBrokenPoster] = useState<string | null>(null);
  if (url === null) {
    return <MediaStage ratio={ratio} emptyText={emptyText} />;
  }
  return (
    <MediaStage ratio={ratio} neutral={neutral}>
      <video
        ref={videoRef}
        src={url}
        preload="auto"
        playsInline
        aria-label={label}
        className={mediaContentClass}
        onLoadedMetadata={(event) => onLoaded(event.currentTarget)}
        onLoadedData={() => setLoadedUrl(url)}
      />
      {poster !== null && loadedUrl !== url && brokenPoster !== poster && (
        <img src={poster} alt="" loading="lazy" decoding="async" className={classes.poster} draggable={false} onError={() => setBrokenPoster(poster)} />
      )}
      {overlay !== undefined && <ContentFrame contentRatio={ratio}>{overlay}</ContentFrame>}
    </MediaStage>
  );
}

/**
 * The voice a compare group plays with its videos, when the videos have no sound of their own
 * (a project's graphic clips): hidden, driven by `useSyncedVideos` (`registerAudio`).
 */
export function SyncedVoice({ url, register }: { url: string; register: (element: HTMLAudioElement | null) => void }) {
  return <audio ref={register} src={url} preload="auto" />;
}
