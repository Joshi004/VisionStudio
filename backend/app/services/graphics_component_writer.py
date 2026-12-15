"""The component call of the Graphics lab: the instructions to the model, and the requests
(GFX-010, `Graphics_lab_implementation_phases.md` §4.5.3).

Pure functions, no I/O.

One call reads the brief of a run (GFX-003) and writes one Remotion component as TSX: free code,
where the block engine (GFX-009) is checked blocks and the template engines (GFX-006) are a fixed
catalogue. The code is checked by `graphics_code_checks.check_code`, and the motion service then
compiles it and draws three still frames (`POST /checks`). When that fails, `repair_request` asks
once more with the code and the error.

A graphic overlay that is drawn both in a panel and full screen (TRN-005) is written once for both
sizes: the instructions name the second size (`_TWO_SIZES`). Code written for the panel only is
written again for both by `second_shape_request`.

The model never types a number: the props give it every fact and derived value with the text that
shows it (G-7). It never types a time either: the props give it the frame of every beat (G-9).
The answer is code, not JSON, so the request asks for one fenced block and the reader takes the
code out of it.

**New try with a note** (REV-005). The owner's note on an earlier attempt goes in the user message
as data, after that attempt's code (`PREVIOUS COMPONENT`), as PHASE-038's notes do
(`services/user_feedback.py`); its fixed paragraph is in the instructions of every request.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any, Final

from app.services import graphics_code_checks, user_feedback
from app.services.graphics_template_spec_writer import brief_for_model

# A component is long, and GLM-5.3 can think for tens of thousands of tokens before writing it.
# The code itself is about 4K tokens (10K at most); the rest is thinking, and on process and
# concept briefs the thinking alone has used up 96K (measured on 2026-12-08). The cap only bounds
# the call (tokens are paid as used) and stays under GLM-5.3's output limit of 128K, which
# includes the thinking. Qwen3.8 ignores it and asks for its own 49,152. "max" is GLM-5.3's
# deepest reasoning level.
MAX_TOKENS: Final = 120_000
REASONING_EFFORT: Final = "max"

# The correction the retry of a cut-off answer is sent in place of the plain "cut off" message:
# such an answer has almost always spent the whole budget thinking and written no code, so the
# same request again fails the same way. The reasoning level is kept.
CUT_OFF_CORRECTION: Final = (
    "The answer used its whole token budget on planning and wrote no code. Plan briefly this "
    "time: settle on one layout and one motion idea early, do not go back over decisions already "
    "made, then write the complete component in one ```tsx code block."
)

# The version of the stage, the moving background the motion service draws under a component
# (`Graphics_richness_implementation_phases.md` §4.3). The component jobs write it on the saved
# input of every component written with these instructions, which tell the model it is there.
STAGE_VERSION: Final = 1

# The components picked by the owner as the quality to reach
# (`Graphics_richness_implementation_phases.md` §4.4): one `.tsx` file each, read in name order,
# whose first line is the note `// <kind>: <what makes it good>`. All of them are sent with every
# component call, so the caps bound what they add to its input tokens.
_EXAMPLES_DIR: Final = Path(__file__).resolve().parent / "graphics_examples"
MAX_EXAMPLES: Final = 4
MAX_EXAMPLES_CHARS: Final = 60_000

# The first fenced block of the answer that holds a default export, else the first fenced block.
_FENCE: Final = re.compile(
    r"```[ \t]*(?:tsx|ts|jsx|js|typescript|javascript)?[ \t]*\n(.*?)```", re.DOTALL
)

# The instructions are named parts joined in this order
# (`Graphics_richness_implementation_phases.md` §4.2). The kind phases add a kind part after the
# tools. The examples part always comes last (`_examples_part`).
_TASK: Final = """\
You are writing one animated explainer graphic as a Remotion (React) component. You are given one \
line of an explainer script and the brief of its graphic: what it should show, the numbers it \
uses (facts and derived values, each with the exact text to show), and the beats (the moments of \
the line at which each part should appear). Your component is drawn frame by frame into a video, \
and the video is compared with graphics made by other methods, so make a graphic that is clear, \
well designed and fits the line.

YOUR ANSWER is one TSX file in one ```tsx code block, and nothing else of value outside it. Its \
default export is the component. It is at most {max_chars} characters."""

_PROPS: Final = """\
THE PROPS. The component receives these props (the values are filled in when it is drawn):

```ts
type GraphicProps = {
  width: number; height: number; fps: number; durationInFrames: number;
  theme: { background: string; surface: string; text: string; muted: string;
           accent: string; positive: string; negative: string; number: string;
           fontDisplay: string; fontText: string };
  facts: Record<string, { label: string; value: number; display: string }>;
  beats: Record<string, { frame: number; shows: string }>;
  safeArea: { left: number; top: number; right: number; bottom: number };
  captionZone: { top: number; bottom: number };
};
```"""

_THIS_GRAPHIC: Final = """\
THIS GRAPHIC. The video is {size}, {fps} frames a second, {frames} frames long. The safe area is \
left {left}, top {top}, right {right}, bottom {bottom} (pixels). The caption area, which must \
stay empty, is from y = {caption_top} to y = {caption_bottom}. Everything you draw must stay \
inside the safe area and above the caption area. A moving background in the theme's style \
({background_style}, {motion} motion) is already drawn under your component: soft drifting \
light, a fine grain and a vignette. Do not paint an opaque background over the whole frame; \
draw only your content on top of it."""

# Only for a graphic shorter than `SHORT_S` (VIS-003: an overlay now lasts exactly its words, so a
# one-word graphic can be a few frames). Longer graphics get exactly the instructions they had.
SHORT_S: Final = 1.5
_SHORT: Final = """\
A FLASH. This graphic is on screen for only {frames} frames, less than {short_s} seconds. It \
must be readable from its first frame: draw every part already in place, or let it enter within \
the first 3 frames, and never start a movement that cannot finish before the last frame. No \
build-up and no second step: one number, one word or one short heading, large."""

# Only for an overlay that is drawn both in a panel beside its evidence and full screen while it
# is alone (TRN-005): the same code is drawn at both sizes.
_TWO_SIZES: Final = """\
TWO SIZES. The same component is also drawn full screen, at {full_size}, from the same props \
except the size: there the safe area is left {full_left}, top {full_top}, right {full_right}, \
bottom {full_bottom}, and the caption area is from y = {full_caption_top} to y = \
{full_caption_bottom}. Lay everything out from `width`, `height`, `safeArea` and `captionZone`: \
the same code is drawn on canvases of different sizes, so never type a size or a position in \
pixels. Both drawings must show exactly the same texts and numbers at every frame, with the same \
beats and the same colours: only the layout and the sizes may change. In the full-screen \
drawing, text must be at least {full_min_text} px high."""

_HARD_RULES: Final = """\
THE RULES.
- Import only from "react", "remotion", "@remotion/shapes" and "@remotion/paths". No other \
module, no outside file, no image, no font file, no address of any kind (http:, https: or //).
- Animate only with Remotion's frame tools: `useCurrentFrame`, `interpolate` (use \
`extrapolateLeft` and `extrapolateRight: "clamp"`), `spring`, `Easing` and `Sequence`. Every \
frame must be a pure function of the current frame: no `Math.random`, no `Date`, no timers, no \
CSS transitions or animations, no state that changes over time.
- Show a number only as `facts[id].display` (derived values are in `facts` too). Never type a \
number that is on the screen as text, and never type a fact's value into the code: read it from \
`facts[id].value` when you need it to size a bar or a ring. Texts that are not numbers are yours \
to write, and must not contain a number that the line does not say. Every id of the brief is in \
`facts`: read it directly, and never write a fallback text or number for a missing one.
- Time everything from `beats[id].frame`: a part should be visible in its first frame at the \
beat, or start to enter there and be complete about half a second later. Never type a frame \
number from the line. Use `beats[id].shows` to see what the beat is for. Ease the movement: a \
fade plus a short slide, a bar that grows, a line that draws.
- Use `theme` for every colour and `theme.fontDisplay` for titles and numbers and \
`theme.fontText` for other text, as `fontFamily`. Do not write a colour or font of your own. \
`positive` is good news, `negative` bad news, `accent` stresses, `number` is for a number that \
must stand out.
- Text must be large enough to read in a video (at least {min_text} px high), must not overlap \
other text, and must not be cut: write short texts and size boxes so that they fit.
- The component must not call `fetch`, `eval`, `Function(`, `import(`, `require(`, \
`XMLHttpRequest`, `WebSocket`, `EventSource`, use `localStorage`, `sessionStorage`, \
`indexedDB`, `document.cookie`, `window.open` or `navigator`, and must not contain `<iframe` \
or `<script`. Code that does is refused.
- Write exactly one `export default`. Plain TypeScript and JSX are fine; types are not checked."""

_LOOK: Final = """\
THE LOOK. Make a finished explainer graphic, not a slide.
- One focus. One hero element (the number, the chart or the key word) takes at least a third of \
the safe area; everything else supports it.
- Three levels of text: a small uppercase label, the title, the body. At most two text sizes \
besides the hero.
- Fill the frame. Use the safe area down to the caption area, with no large empty region without \
a reason. Nothing in the caption area.
- Depth. Cards on `theme.surface` with a soft shadow and a thin, lighter edge; a soft glow of \
`theme.accent` behind the hero. An outlined box with a label in the middle is never the whole \
design.
- Icons are clean line icons drawn in SVG with one stroke width. Never write a word in place of \
an icon.
- Text fits: a title on one line or two balanced lines, never a column of one word per line. \
Size every box, pill and badge from its text, with padding on every side and no fixed width or \
height that the text can overflow.
- Clear space. No text touches or sits under a shape, a line, a marker or another card; leave a \
gap around every label.
- Every card holds its own content inside its edges: put a card's text in it, not below it. Once \
its beat has passed, no card or panel is empty.
- Motion. Each element enters on its beat with a spring with a slight overshoot, or an ease-out. \
After that it keeps a gentle life, worked out from the current frame: a slow float of a few \
pixels, one pulse on the hero, a line that keeps drawing. Nothing new enters in the last half \
second.
- Match the pace of that motion to the theme's {motion} motion and the brief's mood: snappy is \
quick and crisp, smooth is fluid, calm is slow and quiet.
- One idea per graphic, with about 12 words of text at most besides labels and numbers.

Design freely: choose the layout, the shapes and the motion so that the picture suits the line. \
Do not reuse a fixed template. Vary the layout from one line to the next."""

_TOOLS: Final = """\
USEFUL. `@remotion/shapes` has `Circle`, `Rect`, `Triangle`, `Pie`, `Star`, `Polygon` and \
`Ellipse` (SVG components). `@remotion/paths` has `evolvePath`, `getLength` and \
`getPointAtLength`, to draw a line that grows. `AbsoluteFill` is a full-size positioned box."""

# The owner's note on an earlier attempt (REV-005) is data in the user message; the paragraph that
# says how to read it is in every request, with or without a note.
_PARTS: Final = (
    _TASK,
    _PROPS,
    _THIS_GRAPHIC,
    _HARD_RULES,
    _LOOK,
    _TOOLS,
    user_feedback.INSTRUCTION,
)

_EXAMPLES_INTRO: Final = """\
EXAMPLES. These components show the quality to reach, not a layout to copy. Each was written for \
a different line and brief, so its fact and beat ids are not yours: use only the ids of your \
brief. Design your own layout for your line."""


@lru_cache(maxsize=1)
def _examples_part() -> str | None:
    """The examples part of the instructions, or None when there is no example. Raises
    ValueError when an example has no note, breaks a rule of the static checks, or the examples
    go over a cap.
    """
    paths = sorted(_EXAMPLES_DIR.glob("*.tsx"))
    if not paths:
        return None
    if len(paths) > MAX_EXAMPLES:
        raise ValueError(f"There are {len(paths)} graphics examples; the most is {MAX_EXAMPLES}.")
    blocks: list[str] = []
    total = 0
    for number, path in enumerate(paths, start=1):
        first, _, rest = path.read_text(encoding="utf-8").partition("\n")
        note = first.removeprefix("//").strip()
        if not first.startswith("//") or not note:
            raise ValueError(f"The graphics example {path.name} has no note on its first line.")
        try:
            code = graphics_code_checks.check_code(rest.strip("\n"))
        except ValueError as error:
            raise ValueError(
                f"The graphics example {path.name} fails the checks: {error}"
            ) from error
        total += len(code)
        blocks.append(f"Example {number} ({note}):\n```tsx\n{code}\n```")
    if total > MAX_EXAMPLES_CHARS:
        raise ValueError(
            f"The graphics examples are {total:,} characters; the most is {MAX_EXAMPLES_CHARS:,}."
        )
    return "\n\n".join([_EXAMPLES_INTRO, *blocks])


def _size_values(resolved: dict[str, Any], prefix: str = "") -> dict[str, str]:
    """The placeholders of one size: its shape, safe area, caption area and smallest text."""
    width, height = int(resolved["width"]), int(resolved["height"])
    area, caption = resolved["safe_area"], resolved["caption_zone"]
    values = {
        "size": f"{'landscape' if width >= height else 'portrait'}, {width} x {height}",
        "left": str(int(area["left"])),
        "top": str(int(area["top"])),
        "right": str(int(area["right"])),
        "bottom": str(int(area["bottom"])),
        "caption_top": str(int(caption["top"])),
        "caption_bottom": str(int(caption["bottom"])),
        "min_text": str(round(0.02 * height)),
    }
    return {prefix + key: value for key, value in values.items()}


def _instructions(resolved: dict[str, Any], full: dict[str, Any] | None = None) -> str:
    """The instructions of a component call. `full` is the resolved brief of the full-screen
    drawing of an overlay that is also drawn in a panel (TRN-005): the instructions then name
    both sizes."""
    theme = resolved["theme"]
    values = {
        "max_chars": f"{graphics_code_checks.MAX_CODE_CHARS:,}",
        "fps": str(int(resolved["fps"])),
        "frames": str(int(resolved["frames"])),
        "background_style": str(theme["background_style"]),
        "motion": str(theme["motion"]),
        **_size_values(resolved),
        **(_size_values(full, "full_") if full is not None else {}),
    }
    parts = list(_PARTS)
    if full is not None:
        parts.insert(parts.index(_THIS_GRAPHIC) + 1, _TWO_SIZES)
    if int(resolved["frames"]) < round(SHORT_S * int(resolved["fps"])):
        parts.insert(parts.index(_THIS_GRAPHIC) + 1, _SHORT)
        values["short_s"] = f"{SHORT_S:g}"
    text = "\n\n".join(parts)
    for key, value in values.items():
        text = text.replace("{" + key + "}", value)
    # Added after the placeholders are filled: an example's JSX can hold `{size}` or `{frames}`.
    examples = _examples_part()
    return text if examples is None else f"{text}\n\n{examples}"


def build_request(
    line: str,
    orientation: str,
    brief: dict[str, Any],
    resolved: dict[str, Any],
    *,
    model: str,
    mood: str | None = None,
    full_resolved: dict[str, Any] | None = None,
    feedback: user_feedback.Feedback | None = None,
) -> dict[str, Any]:
    """The exact request body of the first call. It is stored on the job. `mood` is the video's
    mood for a graphic shot (EXG-005); the lab's brief carries its own. `full_resolved` asks for
    a component that is also drawn full screen (TRN-005). `feedback` is the owner's note on an
    earlier attempt (REV-005), with that attempt's code as `previous`: both go in the user
    message, and the repairs built on this body keep them.
    """
    user = (
        f"LINE:\n{line}\n\nORIENTATION: {orientation}\n\nBRIEF:\n"
        f"{json.dumps(brief_for_model(brief, resolved, mood=mood), ensure_ascii=False, indent=1)}"
    )
    if feedback is not None:
        user += "\n\n" + "\n\n".join(_feedback_blocks(feedback))
    return {
        "model": model,
        "messages": [
            {"role": "system", "content": _instructions(resolved, full_resolved)},
            {"role": "user", "content": user},
        ],
        "max_tokens": MAX_TOKENS,
        "stream": True,
        # Without this the stream carries no token counts, which the job records.
        "stream_options": {"include_usage": True},
        "reasoning_effort": REASONING_EFFORT,
    }


def _feedback_blocks(feedback: user_feedback.Feedback) -> list[str]:
    """The data blocks of a note: the earlier component as code (not as JSON, which would escape
    it into one string), when there is one, and the note. Stored code has passed the static
    checks, so it is at most `MAX_CODE_CHARS`; longer code is left out and the note goes alone.
    """
    blocks: list[str] = []
    code = feedback.previous.strip("\n") if isinstance(feedback.previous, str) else ""
    if code.strip() and len(code) <= graphics_code_checks.MAX_CODE_CHARS:
        blocks.append(f"PREVIOUS COMPONENT (TSX):\n```tsx\n{code}\n```")
    return [*blocks, *user_feedback.blocks(feedback, "PREVIOUS COMPONENT", with_previous=False)]


def parse_code(content: str) -> str:
    """The component's code out of the model's answer: the first fenced block that has a default
    export, else the first fenced block, else the whole answer. Raises ValueError, with a message
    fit for the user, when the answer is empty.
    """
    if not content.strip():
        raise ValueError("The model's answer was empty.")
    blocks = [match.group(1).strip("\n") for match in _FENCE.finditer(content)]
    if not blocks:
        return content.strip("\n")
    for block in blocks:
        if "export default" in block or " as default" in block:
            return block
    return blocks[0]


def repair_request(
    body: dict[str, Any], code: str, errors: list[str], *, rendered: bool = False
) -> dict[str, Any]:
    """`body` with a note added to its last user message: the code the model wrote, which passed
    the static checks, and the errors found when it was compiled and drawn in the browser, or,
    with `rendered`, when it was drawn frame by frame into the video (EXG-006). `body` is not
    changed.
    """
    listed = "\n".join(f"- {error}" for error in errors)
    where = "drawn into the video" if rendered else "compiled and drawn in the browser"
    note = (
        "\n\nNOTE: An earlier answer to this request passed the static checks, but when it was "
        f"{where} it failed:\n{listed}\n\nThe earlier code was:\n"
        f"```tsx\n{code}\n```\n\nWrite the whole component again with these errors fixed and "
        "everything else kept as it was, in one ```tsx code block."
    )
    return _with_note(body, note)


def second_shape_request(body: dict[str, Any], code: str) -> dict[str, Any]:
    """`body` (a request that names both sizes, TRN-005) with a note added to its last user
    message: the component already written for the first size, to be written again so that it is
    also drawn full screen, with what it shows at the first size kept as it is. `body` is not
    changed.
    """
    note = (
        "\n\nNOTE: This component was already written, checked and drawn at the first size only:"
        f"\n```tsx\n{code}\n```\n\nWrite the whole component again so that the same code is also "
        "drawn full screen, as TWO SIZES says. At the first size it must show exactly what it "
        "shows now: the same elements, texts, numbers, colours and beat times. Change only how it "
        "lays itself out from its props. Answer in one ```tsx code block."
    )
    return _with_note(body, note)


def _with_note(body: dict[str, Any], note: str) -> dict[str, Any]:
    """`body` with `note` added to its last user message. `body` is not changed."""
    messages = [dict(message) for message in body["messages"]]
    for message in reversed(messages):
        if message.get("role") == "user" and isinstance(message.get("content"), str):
            message["content"] += note
            break
    return {**body, "messages": messages}
