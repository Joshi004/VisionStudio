import type { ConfirmActionOptions } from "../confirmAction";

/** Asked before a recording window closes, or the page changes, while a take is not sent. */
export const DISCARD_RECORDING: ConfirmActionOptions = {
  title: "Discard this recording?",
  body: "What you recorded has not been sent. It is lost if you go on.",
  confirmLabel: "Discard",
  cancelLabel: "Keep recording",
  destructive: true,
};

/** Asked before Record again throws away the take that was not sent. */
export const RECORD_AGAIN: ConfirmActionOptions = {
  title: "Record again?",
  body: "The take you have not sent is thrown away.",
  confirmLabel: "Discard and record again",
  cancelLabel: "Keep this take",
  destructive: true,
};

/** The formats the microphone recorder tries, in order. Chrome and Firefox record WebM, Safari MP4. */
export const RECORDER_MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
