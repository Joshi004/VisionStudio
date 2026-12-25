// The start of the console line in which the `Generated` composition reports the text on screen at
// one frame, in check mode. Plain TypeScript, so the server (which cannot load JSX) can import it.
export const TEXT_MARKER = "[generated-text] ";

// The start of the console line in which the `Generated` composition reports, in trace mode
// (SND-002), every element of the component at one frame: `{frame, els}`.
export const TRACE_MARKER = "[sound-trace] ";
