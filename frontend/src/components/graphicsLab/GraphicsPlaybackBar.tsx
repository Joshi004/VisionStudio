import { Switch } from "@mantine/core";

import type { GraphicResolved } from "../../api/graphicsLab";
import { CompareTransport, type SyncedVideos } from "../../ui/media";
import { beatFrames } from "./graphicsLabView";

type GraphicsPlaybackBarProps = {
  sync: SyncedVideos;
  resolved: GraphicResolved | null;
  frames: number;
  fps: number;
  /** False while no card has a video. */
  hasVideos: boolean;
  showSafeArea: boolean;
  onShowSafeArea: (show: boolean) => void;
  showCaptionArea: boolean;
  onShowCaptionArea: (show: boolean) => void;
};

/**
 * The one control of a graphics comparison: the media kit's `CompareTransport` (UX-008) with the
 * graphic's beats and the switches of the two overlays. It stays at the top of the screen while
 * the cards below are read.
 */
export function GraphicsPlaybackBar({
  sync,
  resolved,
  frames,
  fps,
  hasVideos,
  showSafeArea,
  onShowSafeArea,
  showCaptionArea,
  onShowCaptionArea,
}: GraphicsPlaybackBarProps) {
  return (
    <CompareTransport sync={sync} frames={frames} fps={fps} hasVideos={hasVideos} beats={beatFrames(resolved)}>
      <Switch size="xs" label="Safe area" checked={showSafeArea} onChange={(event) => onShowSafeArea(event.currentTarget.checked)} />
      <Switch
        size="xs"
        label="Caption area"
        checked={showCaptionArea}
        onChange={(event) => onShowCaptionArea(event.currentTarget.checked)}
      />
    </CompareTransport>
  );
}
