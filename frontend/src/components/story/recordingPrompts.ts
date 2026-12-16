import type { ConfirmOptions } from "../common/confirm";

/** Asked before a recording window closes, or the page changes, while a take is not sent. */
export const DISCARD_RECORDING: ConfirmOptions = {
  title: "Discard this recording?",
  body: "What you recorded has not been sent. It is lost if you go on.",
  confirmLabel: "Discard",
  cancelLabel: "Keep recording",
  destructive: true,
};

/** Asked before Record again throws away the take that was not sent. */
export const RECORD_AGAIN: ConfirmOptions = {
  title: "Record again?",
  body: "The take you have not sent is thrown away.",
  confirmLabel: "Discard and record again",
  cancelLabel: "Keep this take",
  destructive: true,
};
