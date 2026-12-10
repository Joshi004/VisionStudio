// The motion tracer (SND-002, `Graphic_sound_implementation_phases.md` Appendix B.2). In trace mode
// the `Generated` composition calls `traceFrame` once a frame and logs what it returns. It reads the
// page the browser drew: one record per visible element of the component, never of the stage.
// Plain TypeScript, so the rules can be read without React.

// One element at one frame. Keys are short because a trace holds up to hundreds of thousands.
export type TraceRecord = {
  // The path of tag and child index from the component's root, e.g. `/div0/svg1/g0/path2`.
  p: string;
  // The tag, lower case.
  g: string;
  // The opacity: its own times its parents', 0 when `visibility: hidden`. Three decimals.
  o: number;
  // The box relative to the composition's root, in whole pixels.
  x: number;
  y: number;
  w: number;
  h: number;
  // The element's own text nodes, trimmed, at most TEXT_MAX_CHARS. Absent when empty.
  t?: string;
  // Shapes only: the computed stroke-dasharray (absent when none) and stroke-dashoffset.
  da?: number[];
  do?: number;
  // Shapes only: the length and a 31-hash of `d` (or `points`). Absent when it has neither.
  dl?: number;
  dh?: number;
};

const TEXT_MAX_CHARS = 40;
// Below this the element is not there for the eye, and neither is anything inside it.
const OPACITY_MIN = 0.004;

// What draws nothing by itself: definitions, paint servers, filters and metadata. They and
// everything inside them are skipped.
const SKIPPED = new Set([
  "defs",
  "lineargradient",
  "radialgradient",
  "stop",
  "clippath",
  "mask",
  "pattern",
  "style",
  "script",
  "title",
  "desc",
  "symbol",
  "marker",
  "metadata",
]);

const SHAPES = new Set(["path", "line", "polyline", "polygon", "circle", "rect", "ellipse"]);

function skipped(tag: string): boolean {
  return SKIPPED.has(tag) || tag.startsWith("filter") || tag.startsWith("fe");
}

function round(value: number, places: number): number {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale;
}

// The 31-hash of a string, as a signed 32-bit integer: enough to tell one shape from the next.
export function hash31(text: string): number {
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (Math.imul(hash, 31) + text.charCodeAt(index)) | 0;
  }
  return hash;
}

function ownText(element: Element): string {
  let text = "";
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType === 3) text += node.nodeValue ?? "";
  }
  return text.replace(/\s+/g, " ").trim().slice(0, TEXT_MAX_CHARS);
}

// "10px, 20px" or "10 20" → [10, 20]; "none" or nothing → null.
function dashArray(value: string): number[] | null {
  if (value === "" || value === "none") return null;
  const numbers = value
    .split(/[\s,]+/)
    .filter((part) => part !== "")
    .map((part) => round(Number.parseFloat(part), 2));
  return numbers.length > 0 && numbers.every((number) => Number.isFinite(number)) ? numbers : null;
}

// Every visible element under `component` (not `component` itself), depth first. `frame` is the
// composition's root, whose top left corner is (0, 0) of every box.
export function traceFrame(component: Element, frame: Element): TraceRecord[] {
  const origin = frame.getBoundingClientRect();
  const records: TraceRecord[] = [];

  const walk = (element: Element, path: string, parentOpacity: number): void => {
    const tag = element.localName.toLowerCase();
    if (skipped(tag)) return;
    const style = getComputedStyle(element);
    if (style.display === "none") return;
    const own = Number.parseFloat(style.opacity);
    const opacity = parentOpacity * (Number.isFinite(own) ? own : 1);
    if (opacity < OPACITY_MIN) return;

    // `visibility` is inherited, and a child may set it back to visible, so a hidden element is
    // left out but its children are still read.
    const shown = style.visibility === "hidden" ? 0 : opacity;
    const box = element.getBoundingClientRect();
    if (shown >= OPACITY_MIN && (box.width > 0 || box.height > 0)) {
      const record: TraceRecord = {
        p: path,
        g: tag,
        o: round(shown, 3),
        x: Math.round(box.left - origin.left),
        y: Math.round(box.top - origin.top),
        w: Math.round(box.width),
        h: Math.round(box.height),
      };
      const text = ownText(element);
      if (text !== "") record.t = text;
      if (SHAPES.has(tag)) {
        const dashes = dashArray(style.strokeDasharray);
        if (dashes !== null) {
          record.da = dashes;
          const offset = Number.parseFloat(style.strokeDashoffset);
          record.do = Number.isFinite(offset) ? round(offset, 2) : 0;
        }
        const shape = element.getAttribute("d") ?? element.getAttribute("points");
        if (shape !== null) {
          record.dl = shape.length;
          record.dh = hash31(shape);
        }
      }
      records.push(record);
    }

    const children = element.children;
    for (let index = 0; index < children.length; index += 1) {
      const child = children[index];
      if (child !== undefined) walk(child, `${path}/${child.localName.toLowerCase()}${index}`, opacity);
    }
  };

  const children = component.children;
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    if (child !== undefined) walk(child, `/${child.localName.toLowerCase()}${index}`, 1);
  }
  return records;
}
