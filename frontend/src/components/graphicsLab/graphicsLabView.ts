import type {
  GraphicBrief,
  GraphicOrientation,
  GraphicRender,
  GraphicResolved,
  GraphicRunCreate,
  GraphicRunState,
  GraphicVoiceStage,
} from "../../api/graphicsLab";
import { isJobActive } from "../../api/polling";
import { formatClockTenths, formatSeconds } from "../../format";
import { toStatus } from "../../ui/status";
import type { StatusKey } from "../../ui/status";

/** The longest line the lab takes. The server stays the judge; the form only says so early. */
export const LINE_MAX_CHARS = 3000;

export type GraphicsLabFormState = {
  line: string;
  orientation: GraphicOrientation;
  /** The id of a saved voice as the select holds it (a string), or null for no voice. */
  voiceId: string | null;
};

export const DEFAULT_FORM: GraphicsLabFormState = {
  line: "",
  orientation: "landscape",
  voiceId: null,
};

export const ORIENTATION_LABELS: Record<GraphicOrientation, string> = {
  landscape: "Landscape",
  portrait: "Portrait",
};

/** What a run is doing, in words: the detail next to its status badge. */
const RUN_STEP_WORDS: Record<GraphicRunState, string> = {
  new: "No brief written",
  making_voice: "Making the voice",
  voice_failed: "The voice failed",
  writing_brief: "Writing the brief",
  brief_ready: "Brief written",
  brief_failed: "The brief failed",
};

/** What a run is doing, in words. */
export function stateText(state: GraphicRunState): string {
  return RUN_STEP_WORDS[state];
}

/** A run's status key (§4.11). */
export function runStatus(state: GraphicRunState): StatusKey {
  return toStatus(state);
}

/** Why the form cannot be sent, or null when it can. */
export function formProblem(form: GraphicsLabFormState): string | null {
  const length = form.line.trim().length;
  if (length === 0) {
    return "Type the line to make a graphic for.";
  }
  if (length > LINE_MAX_CHARS) {
    return `The line must be at most ${LINE_MAX_CHARS} characters.`;
  }
  return null;
}

export function toRequest(form: GraphicsLabFormState): GraphicRunCreate {
  return {
    line_text: form.line.trim(),
    orientation: form.orientation,
    voice_id: form.voiceId === null ? null : Number(form.voiceId),
  };
}

/** Where a run's voice stands, in words: the detail next to its status. */
const VOICE_STEP_WORDS: Record<GraphicVoiceStage, string> = {
  speaking: "The line is being spoken",
  timing: "The words are being timed",
  ready: "Spoken and timed",
  failed: "The voice failed",
};

/** Where a run's voice stands, in words. */
export function voiceStageText(stage: GraphicVoiceStage): string {
  return VOICE_STEP_WORDS[stage];
}

/** The line on one row of a list, cut at a whole word where it is long. */
export function snippet(text: string, max = 140): string {
  const oneLine = text.split(/\s+/).join(" ");
  if (oneLine.length <= max) {
    return oneLine;
  }
  const cut = oneLine.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export const KIND_LABELS: Record<GraphicBrief["kind"], string> = {
  kpi: "One big number",
  comparison: "Comparison",
  trend: "Trend",
  process: "Process",
  list: "List",
  statement: "Statement",
  concept: "Concept",
};

/** How a derived value is worked out, in words. */
export const OP_LABELS: Record<GraphicBrief["derived"][number]["op"], string> = {
  pct_change: "percent change",
  difference: "difference",
  ratio: "ratio",
  sum: "sum",
};

/** A frame as a position in the graphic, as m:ss.s ("0:02.6"). */
export function secondsAt(frame: number, fps: number): string {
  return formatClockTenths(frame / fps);
}

export const TIMING_SOURCE_LABELS: Record<string, string> = {
  estimated: "estimated from a speaking pace",
  parakeet: "timed from the voice",
};

export const TEMPLATE_LABELS: Record<string, string> = {
  kpi_card: "KPI card",
  bar_comparison: "Bar comparison",
  line_trend: "Line trend",
  flow_diagram: "Flow diagram",
  bullet_build: "Bullet build",
};

/**
 * What the template engines hold as their input (GFX-006): a template with its variant, or the
 * reason that no template fits. Null for an input that is not one of the two (not written yet).
 */
export type TemplateInput =
  | { kind: "spec"; template: string; variant: string | null }
  | { kind: "no_fit"; reason: string };

export function readTemplateInput(input: unknown): TemplateInput | null {
  if (typeof input !== "object" || input === null) {
    return null;
  }
  const { template, variant, reason } = input as Record<string, unknown>;
  if (template === null) {
    return { kind: "no_fit", reason: typeof reason === "string" ? reason : "No reason was given." };
  }
  if (typeof template === "string") {
    return { kind: "spec", template, variant: typeof variant === "string" ? variant : null };
  }
  return null;
}

/**
 * What the generated-component engine holds as its input (GFX-010): the code the model wrote, what
 * the browser check found, and the warnings about numbers that are not traced to a fact.
 * `checked` is false when the motion service could not be reached; `passed` is null then.
 */
export type ComponentInput = {
  code: string;
  checked: boolean;
  passed: boolean | null;
  /** Why the check was not made, when it was not. */
  reason: string | null;
  errors: string[];
  warnings: string[];
  askedAgain: boolean;
};

function texts(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function readComponentInput(input: unknown): ComponentInput | null {
  if (typeof input !== "object" || input === null) {
    return null;
  }
  const { code, checks, warnings } = input as Record<string, unknown>;
  if (typeof code !== "string") {
    return null;
  }
  const { checked, passed, reason, errors, asked_again } = (
    typeof checks === "object" && checks !== null ? checks : {}
  ) as Record<string, unknown>;
  return {
    code,
    checked: checked !== false,
    passed: typeof passed === "boolean" ? passed : null,
    reason: typeof reason === "string" ? reason : null,
    errors: texts(errors),
    warnings: texts(warnings),
    askedAgain: asked_again === true,
  };
}

// --- The comparison view (GFX-011) -----------------------------------------------------------

/** The frames where a beat arrives, once each and in order (the marks of the playback bar). */
export function beatFrames(resolved: GraphicResolved | null): number[] {
  if (resolved === null) {
    return [];
  }
  const frames = Object.values(resolved.beats).map((beat) => beat.frame);
  return [...new Set(frames)].sort((a, b) => a - b);
}

/** The five checks the backend makes on every video (`metrics.checks`), in this order. */
export const CHECK_LABELS: Record<string, string> = {
  frames: "Frames",
  size: "Size",
  fps: "Frame rate",
  codec: "Codec",
  pix_fmt: "Pixel format",
};

/** What Repeat render found when it compared the frames with the render it repeated (§4.7). */
export type RepeatResult =
  | { kind: "compared"; ofAttempt: number | null; frames: number; differing: number }
  | { kind: "not_compared"; ofAttempt: number | null; reason: string };

/** `metrics` of a render, read safely: any part that is missing is null or empty. */
export type RenderMetrics = {
  /** Each check that was made, with whether the video came out as asked. */
  checks: [key: string, ok: boolean][];
  renderSeconds: number | null;
  sizeBytes: number | null;
  frames: number | null;
  timingSource: string | null;
  voice: boolean | null;
  layoutProblems: number | null;
  /** Only the generated component counts them. */
  untracedNumbers: number | null;
  repeat: RepeatResult | null;
};

function numberOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function readMetrics(metrics: unknown): RenderMetrics | null {
  if (typeof metrics !== "object" || metrics === null) {
    return null;
  }
  const record = metrics as Record<string, unknown>;
  const checks = (typeof record["checks"] === "object" && record["checks"] !== null
    ? record["checks"]
    : {}) as Record<string, unknown>;
  let repeat: RepeatResult | null = null;
  const raw = record["repeat"];
  if (typeof raw === "object" && raw !== null) {
    const found = raw as Record<string, unknown>;
    const ofAttempt = numberOf(found["of_attempt"]);
    const frames = numberOf(found["frames"]);
    const differing = numberOf(found["differing"]);
    if (frames !== null && differing !== null) {
      repeat = { kind: "compared", ofAttempt, frames, differing };
    } else {
      const reason = found["reason"];
      repeat = {
        kind: "not_compared",
        ofAttempt,
        reason: typeof reason === "string" ? reason : "no reason was given",
      };
    }
  }
  return {
    checks: Object.keys(CHECK_LABELS).flatMap((key) =>
      typeof checks[key] === "boolean" ? [[key, checks[key] as boolean] as [string, boolean]] : [],
    ),
    renderSeconds: numberOf(record["render_s"]),
    sizeBytes: numberOf(record["size_bytes"]),
    frames: numberOf(record["frames"]),
    timingSource: typeof record["timing_source"] === "string" ? record["timing_source"] : null,
    voice: typeof record["voice"] === "boolean" ? record["voice"] : null,
    layoutProblems: numberOf(record["layout_problems"]),
    untracedNumbers: numberOf(record["untraced_numbers"]),
    repeat,
  };
}

/** "Identical to attempt 1" or "2 of 255 frames differ from attempt 1", in words. */
export function repeatText(repeat: RepeatResult): string {
  const of = repeat.ofAttempt !== null ? `attempt ${repeat.ofAttempt}` : "the earlier render";
  if (repeat.kind === "not_compared") {
    return `Not compared with ${of}: ${repeat.reason}.`;
  }
  return repeat.differing === 0
    ? `Identical to ${of} (all ${repeat.frames} frames)`
    : `${repeat.differing} of ${repeat.frames} frames differ from ${of}`;
}

/** Where one render stands: its status key, what exactly on hover, and whether something runs. */
export type RenderState = {
  status: StatusKey;
  /** More exact words for the same meaning ("No template fits"). */
  label?: string;
  /** What is happening, for the tooltip ("Writing the input: attempt 2"). */
  detail?: string;
  busy: boolean;
};

export function renderState(render: GraphicRender): RenderState {
  if (isJobActive(render.input_job)) {
    const phase = render.input_job?.phase;
    return { status: "running", detail: `Writing the input${phase ? `: ${phase}` : ""}`, busy: true };
  }
  if (isJobActive(render.render_job)) {
    const phase = render.render_job?.phase;
    return { status: "running", detail: `Rendering${phase ? `: ${phase}` : ""}`, busy: true };
  }
  if (render.url !== null) {
    return { status: "done", busy: false };
  }
  if (render.last_error !== null) {
    return { status: "failed", detail: render.last_error, busy: false };
  }
  if (readTemplateInput(render.input)?.kind === "no_fit") {
    return { status: "warning", label: "No template fits", busy: false };
  }
  if (render.input_job?.status === "failed" || render.render_job?.status === "failed") {
    return { status: "failed", busy: false };
  }
  return { status: "not_started", busy: false };
}

/**
 * The model call that wrote a render's input, in words ("41.2 s, 2 attempts, tokens: 9,120 in,
 * 6,500 out, 3,000 reasoning"). A count the model did not report is left out.
 */
export function callText(call: NonNullable<GraphicRender["input_call"]>): string {
  const parts = [
    formatSeconds(call.seconds),
    `${call.attempts} ${call.attempts === 1 ? "attempt" : "attempts"}`,
  ];
  const counts: string[] = [];
  if (call.prompt_tokens !== null) {
    counts.push(`${call.prompt_tokens.toLocaleString("en-US")} in`);
  }
  if (call.completion_tokens !== null) {
    counts.push(`${call.completion_tokens.toLocaleString("en-US")} out`);
  }
  if (call.reasoning_tokens !== null) {
    counts.push(`${call.reasoning_tokens.toLocaleString("en-US")} reasoning`);
  }
  if (counts.length > 0) {
    parts.push(`tokens: ${counts.join(", ")}`);
  }
  return parts.join(", ");
}
