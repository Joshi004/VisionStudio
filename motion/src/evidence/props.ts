import type { Box, ImagePayload } from "../shared/camera";
import type { GraphicInput } from "../types";

// A box of the screenshot's world, `[x, y, width, height]` in the screenshot's own pixels: the image
// is `[0, 0, image_w, image_h]` (see `backend/app/services/evidence_clip_layout.py`).
export type { Box };

export type EvidenceImage = ImagePayload;

// What the backend sends as `resolved` for an evidence clip (EVD-008). The camera, the stage and
// the timeline are decided there; the composition only draws them.
export type EvidenceResolved = {
  accent: string;
  background: string;
  fonts: { display: string; text: string };
  safe_area: { left: number; top: number; right: number; bottom: number };
  caption_zone: { top: number; bottom: number };
  // Where the screenshot sits in the world, and where the context image's crop sits (or null when
  // the screenshot alone covers every frame).
  image_box: Box;
  context_box: Box | null;
  // The camera at the first frame and after the zoom.
  start: Box;
  end: Box;
  // The quote's lines in the world.
  rects: Box[];
  timeline: { zoom_start: number; zoom_end: number; sweep_start: number; sweep_end: number };
  badge_box: Box;
  badge: { publisher: string; date: string | null; page: number | null };
  // Only for an evidence card (EVD-011): the clip is a transparent canvas the size of the card, with a
  // rounded panel that fills it, and it fades in and out over `fade_frames` at each end. Without it
  // the clip is a full-frame evidence shot on `background`.
  card: { radius: number; fade_frames: number } | null;
  // Only for a split evidence shot (EVD-016): the picture, the badge and the highlight are drawn in
  // the evidence panel `[x, y, width, height]` of the frame, in the panel's own pixels, and the rest
  // of the frame (the callout panel) is the background. `edge` is the side of the evidence panel that
  // touches the callout panel, where a line is drawn.
  panel: { x: number; y: number; width: number; height: number; edge: "top" | "right" } | null;
  // Only for a split clip whose evidence is also alone (TRN-004): the layout at the first frame,
  // the cameras and the badge of the full frame, and every frame of each move between the full
  // frame and the panel. Without it the clip is in its panel on every frame.
  moving: EvidenceMoving | null;
  // Only for a follow-on clip (CNT-002): the clip starts on its lead's last picture and moves over
  // the page to its own quote. Without it the clip opens wide and zooms in.
  follow: EvidenceFollow | null;
};

// The move of a follow-on clip: one camera for each frame of the move (the timeline's zoom), the
// first being the lead's end camera; the partner's screenshot and its quote's lines in this world;
// where the lead clip's own context crop sits (or null when the lead sent none); and the frames over
// which that picture of the lead fades out. For two pieces on neighbouring pages (CNT-006) the badge
// shows the lead's page until `page_frame`; the lead's picture lies on the background over
// `lead_backdrop` (the lead's end camera), where the lead showed background and the stack has the
// other page; and the gap and the lead's page (`page_cover`) turn into the background from
// `page_frame` to the end of the move, so the clip ends as a plain clip of its piece does. All are
// null otherwise.
export type EvidenceFollow = {
  cameras: Box[];
  partner_box: Box;
  partner_rects: Box[];
  partner_context_box: Box | null;
  fade_frames: number;
  lead_page: number | null;
  page_frame: number | null;
  lead_backdrop: Box | null;
  page_cover: Box | null;
};

export type EvidenceLayout = "split" | "evidence_alone";

// One frame of a move: the panel's rectangle on the frame, the camera (in the rectangle's shape),
// the badge in the rectangle's own pixels, and the opacity of the line at the panel's edge.
export type MoveStep = { rect: Box; camera: Box; badge_box: Box; edge: number };

export type EvidenceMove = { start_frame: number; frames: number; to: EvidenceLayout; steps: MoveStep[] };

export type EvidenceMoving = {
  first_layout: EvidenceLayout;
  full: { start: Box; end: Box; badge_box: Box };
  moves: EvidenceMove[];
};

export type EvidenceInput = {
  image: EvidenceImage;
  context: EvidenceImage | null;
  partner: EvidenceImage | null;
  partner_context: EvidenceImage | null;
};

export type Evidence = { resolved: EvidenceResolved; input: EvidenceInput };

const COLOUR = /^#[0-9a-fA-F]{6}$/;

function record(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`The evidence clip's ${what} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, what: string): string {
  if (typeof value !== "string" || value === "") {
    throw new Error(`The evidence clip's ${what} must be a non-empty string.`);
  }
  return value;
}

function colour(value: unknown, what: string): string {
  if (typeof value !== "string" || !COLOUR.test(value)) {
    throw new Error(`The evidence clip's ${what} must be a #RRGGBB colour.`);
  }
  return value;
}

function whole(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new Error(`The evidence clip's ${what} must be a whole number.`);
  }
  return value;
}

function box(value: unknown, what: string): Box {
  if (
    !Array.isArray(value) ||
    value.length !== 4 ||
    !value.every((n) => typeof n === "number" && Number.isFinite(n))
  ) {
    throw new Error(`The evidence clip's ${what} must be [x, y, width, height].`);
  }
  const [x, y, w, h] = value as number[];
  if (w! <= 0 || h! <= 0) throw new Error(`The evidence clip's ${what} has no size.`);
  return [x!, y!, w!, h!];
}

function image(value: unknown, what: string): EvidenceImage {
  const raw = record(value, what);
  const mime = raw["mime"];
  if (mime !== "image/png" && mime !== "image/jpeg") {
    throw new Error(`The evidence clip's ${what} must be a PNG or a JPEG.`);
  }
  return { mime, base64: text(raw["base64"], `${what} data`) };
}

function layout(value: unknown, what: string): EvidenceLayout {
  if (value !== "split" && value !== "evidence_alone") {
    throw new Error(`The evidence clip's ${what} must be split or evidence_alone.`);
  }
  return value;
}

// The full shape and the moves of a split clip whose evidence is also alone (TRN-004). The moves
// must be in order, change the layout each time and stay inside the clip; the zoom and the sweep
// never run through one; and every camera has the shape of its rectangle.
function readMoving(
  raw: Record<string, unknown>,
  frames: number,
  frame: { width: number; height: number },
  timeline: EvidenceResolved["timeline"],
): EvidenceMoving {
  const full = record(raw["full"], "full shape");
  if (!Array.isArray(raw["moves"]) || raw["moves"].length === 0) {
    throw new Error("The evidence clip's moves must be a list of at least one move.");
  }
  const first = layout(raw["first_layout"], "first layout");
  let current = first;
  let reach = 0;
  const moves = (raw["moves"] as unknown[]).map((entry, index) => {
    const what = `move ${index + 1}`;
    const move = record(entry, what);
    const start = whole(move["start_frame"], `${what} start_frame`);
    const length = whole(move["frames"], `${what} frames`);
    const to = layout(move["to"], `${what} layout`);
    if (to === current) throw new Error(`The evidence clip's ${what} does not change the layout.`);
    if (start < reach || length < 0 || start + length > frames) {
      throw new Error(`The evidence clip's ${what} is out of order or outside the clip.`);
    }
    const end = start + length;
    const overlaps = (low: number, high: number) => low < end && start < high;
    if (overlaps(timeline.zoom_start, timeline.zoom_end) || overlaps(timeline.sweep_start, timeline.sweep_end + 1)) {
      throw new Error(`The zoom or the sweep of the evidence clip runs through its ${what}.`);
    }
    if (!Array.isArray(move["steps"]) || move["steps"].length !== length) {
      throw new Error(`The evidence clip's ${what} must have one step for each of its frames.`);
    }
    const steps = (move["steps"] as unknown[]).map((rawStep, number) => {
      const stepWhat = `${what} step ${number + 1}`;
      const step = record(rawStep, stepWhat);
      const rect = box(step["rect"], `${stepWhat} rect`);
      const camera = box(step["camera"], `${stepWhat} camera`);
      const edge = Number(step["edge"]);
      if (rect[0] < -0.5 || rect[1] < -0.5 || rect[0] + rect[2] > frame.width + 0.5 || rect[1] + rect[3] > frame.height + 0.5) {
        throw new Error(`The evidence clip's ${stepWhat} does not fit the frame.`);
      }
      if (Math.abs(camera[2] / camera[3] - rect[2] / rect[3]) > 1e-3 * (rect[2] / rect[3])) {
        throw new Error(`The camera of the evidence clip's ${stepWhat} does not have its panel's shape.`);
      }
      if (!Number.isFinite(edge) || edge < 0 || edge > 1) {
        throw new Error(`The evidence clip's ${stepWhat} edge must be between 0 and 1.`);
      }
      return { rect, camera, badge_box: box(step["badge_box"], `${stepWhat} badge_box`), edge };
    });
    current = to;
    reach = end;
    return { start_frame: start, frames: length, to, steps };
  });
  return {
    first_layout: first,
    full: {
      start: box(full["start"], "full start camera"),
      end: box(full["end"], "full end camera"),
      badge_box: box(full["badge_box"], "full badge_box"),
    },
    moves,
  };
}

// The move of a follow-on clip (CNT-002). It fills the timeline's zoom, one camera a frame, and every
// camera has the frame's shape.
function readFollow(
  value: unknown,
  frame: { width: number; height: number },
  timeline: EvidenceResolved["timeline"],
): EvidenceFollow {
  const raw = record(value, "follow");
  if (!Array.isArray(raw["cameras"]) || raw["cameras"].length === 0) {
    throw new Error("The evidence clip's follow cameras must be a list of at least one camera.");
  }
  if (!Array.isArray(raw["partner_rects"]) || raw["partner_rects"].length === 0) {
    throw new Error("The evidence clip's partner has no quote.");
  }
  const cameras = (raw["cameras"] as unknown[]).map((entry, index) => box(entry, `follow camera ${index + 1}`));
  if (timeline.zoom_start !== 0 || timeline.zoom_end !== cameras.length) {
    throw new Error("The move of a follow-on evidence clip must fill its timeline's zoom from the first frame.");
  }
  const aspect = frame.width / frame.height;
  cameras.forEach((camera, index) => {
    if (Math.abs(camera[2] / camera[3] - aspect) > 1e-3 * aspect) {
      throw new Error(`The evidence clip's follow camera ${index + 1} does not have the frame's shape.`);
    }
  });
  const fade = whole(raw["fade_frames"], "follow.fade_frames");
  if (fade < 1 || fade > cameras.length) throw new Error("The partner's fade must fit the move.");
  const contextBox = raw["partner_context_box"];
  const leadPageRaw = raw["lead_page"];
  const pageFrameRaw = raw["page_frame"];
  const hasLeadPage = leadPageRaw !== null && leadPageRaw !== undefined;
  const hasPageFrame = pageFrameRaw !== null && pageFrameRaw !== undefined;
  if (hasLeadPage !== hasPageFrame) {
    throw new Error("The evidence clip's follow lead_page and page_frame must come together.");
  }
  const leadPage = hasLeadPage ? whole(leadPageRaw, "follow.lead_page") : null;
  const pageFrame = hasPageFrame ? whole(pageFrameRaw, "follow.page_frame") : null;
  if (leadPage !== null && leadPage < 1) throw new Error("The evidence clip's follow lead_page must be positive.");
  if (pageFrame !== null && (pageFrame < 1 || pageFrame > cameras.length)) {
    throw new Error("The evidence clip's page change must fit the move.");
  }
  const backdropRaw = raw["lead_backdrop"];
  const coverRaw = raw["page_cover"];
  const cover = coverRaw === null || coverRaw === undefined ? null : box(coverRaw, "follow.page_cover");
  if (cover !== null && pageFrame === null) {
    throw new Error("The evidence clip's follow page_cover needs a page_frame.");
  }
  return {
    cameras,
    partner_box: box(raw["partner_box"], "follow.partner_box"),
    partner_rects: (raw["partner_rects"] as unknown[]).map((entry, index) => box(entry, `partner rect ${index + 1}`)),
    partner_context_box:
      contextBox === null || contextBox === undefined ? null : box(contextBox, "follow.partner_context_box"),
    fade_frames: fade,
    lead_page: leadPage,
    page_frame: pageFrame,
    lead_backdrop:
      backdropRaw === null || backdropRaw === undefined ? null : box(backdropRaw, "follow.lead_backdrop"),
    page_cover: cover,
  };
}

// Reads and checks a render's `resolved` and `input`. Every problem is a readable error, which
// fails the render before any frame is drawn.
export function readEvidence(props: GraphicInput): Evidence {
  const raw = record(props.resolved, "resolved brief");

  const fontsRaw = record(raw["fonts"], "fonts");
  const safe = record(raw["safe_area"], "safe_area");
  const caption = record(raw["caption_zone"], "caption_zone");
  const line = record(raw["timeline"], "timeline");
  const badge = record(raw["badge"], "badge");

  if (!Array.isArray(raw["rects"]) || raw["rects"].length === 0) {
    throw new Error("The evidence clip has no quote to highlight.");
  }

  const timeline = {
    zoom_start: whole(line["zoom_start"], "timeline.zoom_start"),
    zoom_end: whole(line["zoom_end"], "timeline.zoom_end"),
    sweep_start: whole(line["sweep_start"], "timeline.sweep_start"),
    sweep_end: whole(line["sweep_end"], "timeline.sweep_end"),
  };
  if (
    timeline.zoom_start < 0 ||
    timeline.zoom_end <= timeline.zoom_start ||
    timeline.sweep_start < timeline.zoom_end ||
    timeline.sweep_end <= timeline.sweep_start ||
    timeline.sweep_end >= props.frames
  ) {
    throw new Error("The evidence clip's timeline does not fit its length.");
  }

  const pageRaw = badge["page"];
  const dateRaw = badge["date"];
  const input = record(props.input, "input");

  let card: EvidenceResolved["card"] = null;
  if (raw["card"] !== undefined && raw["card"] !== null) {
    const cardRaw = record(raw["card"], "card");
    const radius = Number(cardRaw["radius"]);
    const fade = whole(cardRaw["fade_frames"], "card.fade_frames");
    if (!Number.isFinite(radius) || radius < 0) throw new Error("The evidence card's radius must be 0 or more.");
    if (fade < 0 || fade * 2 >= props.frames) throw new Error("The evidence card's fades do not fit its length.");
    card = { radius, fade_frames: fade };
  }

  let panel: EvidenceResolved["panel"] = null;
  if (raw["panel"] !== undefined && raw["panel"] !== null) {
    const panelRaw = record(raw["panel"], "panel");
    const x = whole(panelRaw["x"], "panel.x");
    const y = whole(panelRaw["y"], "panel.y");
    const panelWidth = whole(panelRaw["width"], "panel.width");
    const panelHeight = whole(panelRaw["height"], "panel.height");
    const edge = panelRaw["edge"];
    if (edge !== "top" && edge !== "right") throw new Error("The evidence panel's edge must be top or right.");
    if (
      x < 0 ||
      y < 0 ||
      panelWidth < 2 ||
      panelHeight < 2 ||
      x + panelWidth > props.width ||
      y + panelHeight > props.height
    ) {
      throw new Error("The evidence panel does not fit the frame.");
    }
    if (card !== null) throw new Error("An evidence card cannot be split.");
    panel = { x, y, width: panelWidth, height: panelHeight, edge };
  }

  let moving: EvidenceMoving | null = null;
  if (raw["moves"] !== undefined && raw["moves"] !== null) {
    if (panel === null) throw new Error("Only a split evidence clip can move its panel.");
    moving = readMoving(raw, props.frames, { width: props.width, height: props.height }, timeline);
  }

  let follow: EvidenceFollow | null = null;
  if (raw["follow"] !== undefined && raw["follow"] !== null) {
    if (panel !== null || card !== null) throw new Error("Only a full-screen evidence clip can follow another.");
    follow = readFollow(raw["follow"], { width: props.width, height: props.height }, timeline);
  }

  const resolved: EvidenceResolved = {
    accent: colour(raw["accent"], "accent"),
    background: colour(raw["background"], "background"),
    fonts: { display: text(fontsRaw["display"], "fonts.display"), text: text(fontsRaw["text"], "fonts.text") },
    safe_area: {
      left: Number(safe["left"]),
      top: Number(safe["top"]),
      right: Number(safe["right"]),
      bottom: Number(safe["bottom"]),
    },
    caption_zone: { top: Number(caption["top"]), bottom: Number(caption["bottom"]) },
    image_box: box(raw["image_box"], "image_box"),
    context_box: raw["context_box"] === null || raw["context_box"] === undefined ? null : box(raw["context_box"], "context_box"),
    start: box(raw["start"], "start camera"),
    end: box(raw["end"], "end camera"),
    rects: (raw["rects"] as unknown[]).map((entry, index) => box(entry, `rect ${index + 1}`)),
    timeline,
    badge_box: box(raw["badge_box"], "badge_box"),
    badge: {
      publisher: text(badge["publisher"], "badge.publisher"),
      date: typeof dateRaw === "string" && dateRaw !== "" ? dateRaw : null,
      page: typeof pageRaw === "number" && Number.isInteger(pageRaw) ? pageRaw : null,
    },
    card,
    panel,
    moving,
    follow,
  };

  const contextRaw = input["context"];
  const partnerRaw = input["partner"];
  const partnerContextRaw = input["partner_context"];
  const evidenceInput: EvidenceInput = {
    image: image(input["image"], "image"),
    context: contextRaw === null || contextRaw === undefined ? null : image(contextRaw, "context image"),
    partner: partnerRaw === null || partnerRaw === undefined ? null : image(partnerRaw, "partner image"),
    partner_context:
      partnerContextRaw === null || partnerContextRaw === undefined
        ? null
        : image(partnerContextRaw, "partner context image"),
  };
  if ((resolved.context_box === null) !== (evidenceInput.context === null)) {
    throw new Error("The context image and its box must come together.");
  }
  if ((resolved.follow === null) !== (evidenceInput.partner === null)) {
    throw new Error("A follow-on evidence clip and its partner image must come together.");
  }
  const partnerContextBox = resolved.follow === null ? null : resolved.follow.partner_context_box;
  if ((partnerContextBox === null) !== (evidenceInput.partner_context === null)) {
    throw new Error("The partner's context image and its box must come together.");
  }
  return { resolved, input: evidenceInput };
}
