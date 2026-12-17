/** The files a recording may be: the server decides by what is inside, not by the name. */
export const RECORDING_ACCEPT = ".wav,.mp3,.webm,.m4a,.mp4,audio/*";

/** The formats the microphone recorder tries, in order. Chrome and Firefox record WebM, Safari MP4. */
export const RECORDER_MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
