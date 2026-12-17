/**
 * The media kit (UI/UX revamp §4.13, UX-008). Every picture, video and sound in the app goes
 * through these parts; each is shown on /dev/ui.
 */
export { MEDIA_GROUP_ATTRIBUTE, claimPlayback, installMediaCoordinator } from "./coordinator";
export { containRect, ratioOf, ratioValue } from "./ratio";
export type { MediaRatio } from "./ratio";
export { CaptionAreaOverlay, ContentFrame, HighlightBoxes, MediaStage, SafeAreaOverlay } from "./MediaStage";
export { PLAYBACK_RATES, mediaContentClass } from "./constants";
export type { FractionRect, MediaStageProps } from "./MediaStage";
export { SeekTrack } from "./SeekTrack";
export type { MediaMarker, MediaSpan, SeekTrackProps } from "./SeekTrack";
export { VideoPlayer } from "./VideoPlayer";
export type { MediaRange, VideoPlayerHandle, VideoPlayerProps } from "./VideoPlayer";
export { AudioPlayer } from "./AudioPlayer";
export type { AudioPlayerHandle, AudioPlayerProps, TimedWord } from "./AudioPlayer";
export { MAX_WAVEFORM_BYTES, drawWaveform, loadPeaks, peaksOf, waveformColors } from "./waveform";
export type { Peaks, PeaksResult, WaveformColors } from "./waveform";
export { ImageThumb } from "./ImageThumb";
export { smallPictureUrl } from "./smallPictureUrl";
export { SmallPicture } from "./SmallPicture";
export type { ImageThumbProps } from "./ImageThumb";
export { Lightbox } from "./Lightbox";
export type { LightboxItem, LightboxProps } from "./Lightbox";
export { useSyncedVideos } from "./useSyncedVideos";
export type { SyncedVideos } from "./useSyncedVideos";
export { CompareTransport } from "./CompareTransport";
export type { CompareTransportProps } from "./CompareTransport";
export { SyncedVideo, SyncedVoice } from "./SyncedVideo";
export type { SyncedVideoProps } from "./SyncedVideo";
export { ComparePlayer } from "./ComparePlayer";
export type { CompareItem, ComparePlayerProps } from "./ComparePlayer";
export { RangeTrimmer } from "./RangeTrimmer";
export type { RangeTrimmerProps, TrimRange } from "./RangeTrimmer";
export { Filmstrip } from "./Filmstrip";
export type { FilmstripItem, FilmstripProps } from "./Filmstrip";
export { useFullscreen } from "./useFullscreen";
export { Recorder } from "./Recorder";
export type { RecorderPhase, RecorderProps } from "./Recorder";
export { RecordingWindow } from "./RecordingWindow";
export type { RecordingWindowProps } from "./RecordingWindow";
export { DISCARD_RECORDING, RECORDER_MIME_TYPES, RECORD_AGAIN } from "./recorderPrompts";
