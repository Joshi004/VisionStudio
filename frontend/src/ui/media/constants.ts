import classes from "./media.module.css";

/** The class for an `img` or `video` that fills a `MediaStage` with `contain`. */
export const mediaContentClass = classes.content;

/** The speeds the video player's speed menu offers. */
export const PLAYBACK_RATES = [0.25, 0.5, 1, 1.5, 2] as const;
