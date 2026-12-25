# Vision Studio — Evidence Continuity Phases

When two pieces of evidence that follow each other on screen come from the **same document**, the second one no longer opens on a fresh screenshot. Its clip starts on exactly the picture the first clip ends on, scrolls through the real page to the next quote and highlights it. The viewer sees one document being read in one continuous move, not two or three separate screens.

Today every evidence shot opens wide on its own screenshot, zooms in and sweeps, even when the pieces are two paragraphs of one article (§2). This document adds the **follow-on clip** for such pairs. Everything else about evidence shots stays as it is.

- The conventions of `Implementation_phases.md` (§3.3 to §3.5, §6) and `Evidence_layer_implementation_phases.md` apply unchanged. Table and column details go in `DATABASE_STRUCTURE.md`. The newest migration when this was written was `0108`.
- It builds on TRN-001 of `Shot_transitions_implementation_phases.md` (`services/visual_track.py`, completed). It does not need TRN-002 to TRN-005.
- Written 2026-12-07, from a design discussion with the owner.

---

## How to use this document

Use the Opus → Sonnet workflow of `Evidence_layer_implementation_phases.md` ("How to use this document"), with this document's name and the prefix **CNT-**. Every phase has the same fields: Objective, Current state, Scope, Out of scope, Dependencies, Expected outcome, Verification criteria, Completion checklist and Completion notes. Items marked **Planning decides** are left open on purpose and must be settled in the plan.

**Owner phases** (CNT-007) are done by the owner. The agent prepares the steps, runs nothing destructive and no paid call (no H3 clip, no model call on a real project) without the owner's explicit go-ahead, and records the results. Evidence rounds are run by the owner's research agent: capturing a round again to get strips (§4.5) is the owner's step.

### Why some phases can run in parallel

- **At most one migration.** Only CNT-005 may add one (the strips of web pieces, §4.5). Every other phase keeps its data in `evidence_clip.inputs`, the capture record or the optional timeline keys.
- **Two tracks.** The render track (CNT-001 and CNT-002, then CNT-003) works for PDF pieces on one page with the captures that already exist. The capture track (CNT-004) changes only the capture tool in `tools/evidence-capture`. They meet in CNT-005.
- **The decisions are pure.** `evidence_continuity.py` (CNT-001) needs only the shots, the items and their captures. The follow-on layout (CNT-002) needs only two captures and a frame count. Both can be checked on sample cases before any render.

---

## Table of contents

1. [Goal](#1-goal)
2. [Current state](#2-current-state)
3. [Decisions](#3-decisions)
4. [Design](#4-design)
5. [Phase overview](#5-phase-overview)
6. [Phases](#6-phases)
7. [Progress tracking](#7-progress-tracking)
8. [Open questions and risks](#8-open-questions-and-risks)
- [Appendix A — Progress log](#appendix-a--progress-log)

---

## 1. Goal

The owner:

1. sees two evidence shots from the same document that follow each other as one continuous move: the camera leaves the first quote, scrolls the real page and settles on the next quote, which is then highlighted;
2. never sees a jump at the cut between them: the first frame of the second clip is the picture the first clip ends on;
3. sees only real pixels during the scroll: nothing is invented, and when the page between the two quotes is not known, the shots are shown as today;
4. gets this for PDF pieces on the same page without capturing anything again, and for web pieces once they are captured with the new tool;
5. gets the same frame count and voice as today: no shot changes length;
6. can read every quote on its hold as today (the 38 px floor is unchanged).

A project with no such pair renders exactly as today.

---

## 2. Current state

**What the owner saw.** Two or three pieces of one claim, taken from one article, each open wide on their own screenshot, zoom in and sweep. They look like separate screens even when they are paragraphs of the same page. With TRN-002, a push will also separate them.

**Why, in the code.**

- **One clip per shot.** Each evidence shot gets its own `PURPOSE_SHOT` clip (`evidence_clips.queue_shot_clip`). Its `inputs` name one piece (`item_key`, and the lists `items` and `item_ids` with one entry each). Its look is `current_look` with the keys `_LOOK_KEYS` and `_LAYOUT_KEYS`.
- **Every clip opens wide.** `evidence_clip_layout.timeline` gives wide (0.6 s), then zoom (1.4 s), then sweep (1.2 s), then hold (at least 1.0 s). `start_camera` frames the whole screenshot, and `end_camera` frames the quote inside the stage. The motion side has only two camera boxes: `cameraAt(frame, start, end, zoomStart, zoomEnd)` in `motion/src/shared/camera.tsx`.
- **Each piece has its own world.** World coordinates are the pixels of the piece's own screenshot (`geometry_of`). The context image is placed with `capture.context_box`. Nothing places two pieces in one world.
- **Web pieces do not share a page.**
  - Each web piece is a separate page load (`web.py`, `capture_web`). The quote is scrolled to 40% of the viewport height (`QUOTE_HEIGHT_FRACTION`).
  - The context image is three viewport heights (`CONTEXT_HEIGHTS`), stitched from viewport screenshots (`_context_screenshot`) after `_JS_TIDY` hides fixed elements and unsticks sticky ones.
  - The tool reads `scrollY` and `docHeight` (`_JS_PAGE_INFO`) but stores neither. The stored capture keeps only `tool`, `tool_version`, `image_px`, `context_box`, `page`, `viewport`, `render_scale` and `rects` (`evidence_checks._tidy_capture`). So nothing tells where one piece sits on the page relative to another, and two loads of a page may not even look the same (ads, banners).
- **PDF pieces on one page nearly do.**
  - A PDF piece is a crop rendered at up to 8× (`MAX_RENDER_SCALE`), with the whole page at 150 DPI as its context (`CONTEXT_DPI`). Its `context_box` is the crop's place on the page, as fractions of the page.
  - The PDF itself is kept (`evidence_item.pdf_path`, `pdf_sha256`).
  - So two pieces of one PDF and one page can be mapped into one world from what is stored. The exception is a crop wider or taller than its page: `pdf.py` then clamps `context_box` to the page, and the box no longer matches the crop exactly.
- **Pieces of a claim are already next to each other.** The cut planner is told to plan "one for each piece, one right after the other" (`cut_planning_writer._EVIDENCE_RULES`), numbering them with `piece` (`cut_planning_writer.py`, around line 892).
- **The visual track sees two pictures.** `visual_track.runs` keys every shot by `scene/shot`, so two evidence shots in a row are two runs, and `kind_between` gives them a `push`.
- **Each evidence shot has its sound.** `story_render_plan._sound_moments` puts the evidence sound (a paper-like swish) on the first frame of every evidence shot.
- **The context is sized for one screen.**
  - `render_evidence_clip._prepare_pictures` crops the context to what the camera sees, then shrinks it to fit 1.5 times the output size (`CONTEXT_MAX_SCALE`, `thumbnail`). A crop several screens tall would be shrunk until the page is too blurry to read.
  - The request carries `{image, context}` only. On the backend side the pictures are limited to 30 MB of base64 (`MAX_PICTURES_BASE64_BYTES`). The motion service allows 28 MB per image (`EVIDENCE_IMAGE_BASE64_MAX`) and 32 MB per body (`EVIDENCE_BODY_LIMIT_BYTES`, `motion/src/server/schema.ts`).

---

## 3. Decisions

| ID | Decision |
|----|----------|
| CN-1 | **Join only what is next to each other.** A shot continues the shot before it when both are evidence shots of one scene, the second starts where the first ends, both are full screen (not EVD-016 split, not in an OVL-007 stretch), both pieces come from the same document, and the page between their quotes is known (§4.2). Claims do not matter: two pieces of one PDF page join even when they prove two claims. |
| CN-2 | **The first clip does not change.** Only the second shot gets a new clip, the **follow-on clip**. Its first frame is the picture the first clip ends on: the first piece's own image, its full highlight and the same camera. |
| CN-3 | **Only real pixels.** Everything shown during the scroll comes from stored pictures of the document: the PDF page, or a strip of the web page taken in one page load (§4.5). Nothing is invented or blurred over. When the pixels are not known, the shots are not joined. |
| CN-4 | **One kind of move.** The camera eases out toward the page's width, travels, and eases in on the next quote's end camera. It takes 0.8 s plus 0.15 s for every screen it travels, at most 1.8 s. The first highlight fades during the move. The new quote is then swept and held as today. **Planning decides** the curve; the owner tunes the values in CNT-007. |
| CN-5 | **Same frames and voice.** No shot changes length. By default the evidence sound does not play on a follow-on shot, because the document is already on screen (Q-C2). That is the only change to the sound. |
| CN-6 | **Web pieces need a strip.** The capture tool takes it in the same page load as the later piece. It checks that the earlier piece looks the same in that load, and if not, it makes no strip and keeps the piece. A strip works in both directions, so the owner's order of the pieces does not matter. Pieces captured before this tool version never join until they are captured again. |
| CN-7 | **A distance limit.** A strip covers at most `STRIP_MAX_SCREENS` viewport heights (6 by default). PDF pieces join only on one page (CNT-002) or on neighbouring pages (CNT-006). Pieces further apart are shown as today. |
| CN-8 | **The plain fallback.** Whenever a pair does not join, both shots render exactly as they would without this document, and the reason is kept as a quiet note for the board. |

---

## 4. Design

### 4.1 How it works

```
shot plan + evidence items (+ strips, CNT-005)
 -> evidence_continuity: for each evidence shot, the lead it continues, or the reason not     CNT-001
 -> one world for the pair: next piece's image, context, lead's image and rects              CNT-002 (PDF page)
                                                                                             CNT-005 (web strip)
                                                                                             CNT-006 (PDF pages)
 -> follow-on clip: start on the lead's end camera, move, sweep, hold                        CNT-002
 -> shot clips state and look carry `follows`; the render job draws it                       CNT-003
 -> timeline: the follow-on shot joins the lead's run (no transition), no evidence sound     CNT-003

capture tool: a later web piece of the same page gets a strip that holds both quotes        CNT-004
import: strips checked and stored                                                           CNT-005
```

### 4.2 When a shot continues (`services/evidence_continuity.py`, pure)

- **Words.** A shot that continues is a **follow-on shot**. The evidence shot right before it is its **lead**, and the lead's piece is the **partner**.
- **Input.** One scene's shots in plan order, with their spans in frames and their split state (`SceneEntry.splits`, and the stretches of `shot_plans._split_stretches`), and the usable items of the newest import by `item_key` (kind, capture, `pdf_sha256`, source). From CNT-005 on, it also takes the strips.
- **Rules**, checked in order. The first that fails is the reason:
  1. `not_adjacent`: the shot before is not an evidence shot, or it does not end where this one starts;
  2. `split`: either shot is drawn split (EVD-016 callouts or an OVL-007 stretch);
  3. `other_source`: the kinds differ; or two PDFs differ in `pdf_sha256`; or two web pieces differ in `source.final_url` or `viewport`;
  4. `no_world`: the pair cannot be placed in one world. Either a capture has no usable geometry, or two PDF pieces are on different pages (until CNT-006, then `pages_apart` past its limit), or there is no strip for two web pieces (`no_strip`: captures before tool version 3, or a strip the import dropped);
  5. `too_short`: the follow-on shot is shorter than `MIN_FOLLOW_S` (2.5 s by default: the shortest move, a shortened sweep and the 1.0 s hold);
  6. `no_room`: the camera path would leave the known pixels (§4.4).
- **Chains.** In A → B → C, C follows B. A follow-on clip ends on its own quote's end camera, which is the same end camera a plain clip of that piece has. So a chain needs nothing special.
- **Output.** `Join(shot_id, lead_shot_id, partner_item_key, source)`, with `source` one of `pdf_page`, `web_strip` or `pdf_pages` (and the strip's id for `web_strip`), or `NoJoin(shot_id, reason)`. A `NoJoin` is only reported when the shot before is an evidence shot, so a lone evidence shot gets no note.

### 4.3 One world for two pieces

The follow-on clip keeps today's world: the pixels of the **next** piece's own screenshot (call it B; the partner is A). Four things are placed in it:

1. B's image at `[0, 0, image_w, image_h]`, as today;
2. the **context**: the PDF page, the web strip or the PDF page stack;
3. A's own image, at A's box;
4. A's quote rectangles.

**PDF, same page (CNT-002).** Both `context_box` values are fractions of the same page, and the context is the same page image.

- A point at page fraction `(px, py)` is at `((px - cb.x) / cb.w * bw, (py - cb.y) / cb.h * bh)` in B's world, where `cb` is B's `context_box` and `(bw, bh)` is B's `image_px`.
- A's box is A's `context_box` mapped this way.
- A's rects are A's rect fractions taken onto the page through A's box, then mapped the same way.
- The page context is placed as today (`geometry_of(B).context`).
- **Clamped boxes.** When either crop is wider or taller than its page, `context_box` is clamped. **Planning decides** between rebuilding the true crop box (from `render_scale`, `image_px` and the page size read from the stored PDF) and refusing such a pair (`no_world`).

**Web strip (CNT-005).** The strip holds B's own viewport at `box` and A's viewport at `partner_box`, both as fractions of the strip and both from one page load (§4.5). The strip is placed in B's world the way the context is placed from `context_box` today. A's image is placed at `partner_box` mapped into B's world, and A's rects are taken through A's image. Settled in CNT-005: with B's `box` `(x, y, w, h)` and B's `image_px` `(iw, ih)`, the strip's box in B's world is `(-x·iw/w, -y·ih/h, iw/w, ih/h)`. A is placed with the same scale and origin arithmetic as a PDF page (`_shared_placement`).

**PDF, neighbouring pages (CNT-006).** The render job draws pages A and B one under the other with a gap of the clip's background. Each crop is placed through its own page's box in the stack. Settled in CNT-006 (owner):
- **Pixels:** the two pieces' stored context images, each its whole page at 150 DPI (`CONTEXT_DPI`). No PDF is read, and the pages are the very pixels the lead clip drew.
- **Gap:** `PAGE_GAP_SHARE`, 2% of the page's width, of the background.
- **Placement** (`pdf_pages_placement`, pure, from the captures alone). B's page is `geometry.context`. The pages have one width, so the scale from A's world is `B.ctx.w / A.ctx.w`. It must agree with `render_scale_B / render_scale_A` within `PLACEMENT_SCALE_TOLERANCE`, or the pair gives `no_world` (pages of different widths). A's page goes right above B's page (an earlier page) or below it (a later one), past the gap. The stack is the context, and the room is as for one page.
- **The stack image** (`render_evidence_clip._page_stack`) keeps B's page exactly where and as large as its plain clip draws it. A's page goes at its rows, rounded to whole pixels, so it lands within half a context pixel of its placement.

### 4.4 The follow-on clip (`evidence_clip_layout.follow_plan`, pure)

- **Timeline**, in the clip's frames:
  1. the **move**, from frame 0: `MOVE_MIN_S` 0.8 s plus `MOVE_PER_SCREEN_S` 0.15 s for every screen travelled, at most `MOVE_MAX_S` 1.8 s. A "screen" is the height of the travel camera. The lead clip ends still, so the move eases in from rest and the cut does not show;
  2. the **sweep** of B's quote (`SWEEP_S`);
  3. the **hold**, at least `MIN_HOLD_S`.

  When the shot is short, the move and the sweep shrink together, as `timeline` does today, down to the floor that `MIN_FOLLOW_S` guards.
- **Camera path** (settled in CNT-002).
  - It starts at A's end camera, worked out with today's `end_camera` and mapped into B's world, so it equals the lead clip's last camera.
  - It ends at B's end camera.
  - The middle moves eased in a straight line: frame `n` of a move of `M` frames is at `t = ease(n / M)`, with the cubic ease of `camera.tsx`.
  - The width moves evenly in log space from A's width to B's. When the distance needs it, the width is pulled toward the **travel width** by the weight `4t(1-t)`, which is 1 at the middle of the move. The travel width is the larger of the horizontal distance and the vertical distance times the frame's aspect ratio. It is capped at the widest camera of the frame's shape that fits in the context, `min(context width, context height * aspect)`. So portrait travels at the widest camera that fits the page, not at the page's width. Two quotes a line apart barely zoom out.
  - The move takes `MOVE_MIN_S` plus `MOVE_PER_SCREEN_S` for every screen, where a screen is the size of the widest camera of the move.
  - Every camera of the move stays inside the context's box, grown to hold both end cameras, within 0.5 px (`no_room` otherwise). An end camera that the plain clip already shows past the page is therefore allowed.
  - **A web strip (CNT-005, owner):** the box is the strip's alone (`Placement.exact_room`). Both end cameras must be inside it too, because the strip has no margins where the plain clip shows page.
  - **Middle cameras are shifted (CNT-005, owner):** a camera in the middle of the move that would leave the box is moved the shortest way back into it (`_shift_inside`). The end cameras are never moved, and a camera already inside is untouched. So `no_room` now means that an end camera leaves the box, or that a middle camera is larger than it.
  - The backend sends one camera for every frame of the move (as TRN-004 panel moves do), so the motion service draws exactly the cameras that `no_room` tested.
- **Layers**, bottom first:
  1. the background (`BACKGROUND`);
  2. the context (page, strip or page stack);
  3. B's image;
  4. B's highlight, swept;
  5. the **lead's picture**, in one layer that fades out linearly over the first `PARTNER_FADE_SHARE` (half) of the move. It holds the lead clip's own context crop, A's image at A's box, and A's highlight at full length (Q-C1);
  6. the badge, the same as the lead's for the same source, fully opaque from frame 0. For PDF pages, its page number changes halfway through the move.

  **Page stacks (CNT-006).** Two more pieces, both found by the renders:
  - The lead's picture lies on a box of the background as large as the lead's end camera (`lead_backdrop`). Wherever the lead clip's camera went past its page it showed background, but the stack has the other page there.
  - Over the context, the gap and A's page (`page_cover`, from B's page's edge to a gap past A's page) turn into the background from the page change to the end of the move. So the clip ends on the picture a plain clip of B ends on, and the chain rule of §4.2 still holds.

  The lead's picture on top is what makes frame 0 equal the lead clip's last frame. It has to include the lead's own context crop, drawn in the lead's own box. The browser rounds each picture's size to whole pixels, so two different crops of one page drawn in the same place differ by up to half a pixel near the frame's edge, which shows on dense text (CNT-002, completion notes). B's image is drawn over the context because both come from one page load or one PDF, so no seam shows.
- **Context size.** The context is cropped to the union of every camera of the move (every frame) and B's end camera. It is shrunk to at most `CONTEXT_MAX_SCALE` context pixels per output pixel of the **widest** camera, not to the whole crop's size. It is a PNG unless the request would be too large, and then a JPEG of quality 90. The lead's context crop is cut and shrunk exactly as the lead clip cuts it.
- **Request.** `input` becomes `{image, context, partner, partner_context}`, where `partner` (A's image) and `partner_context` (the lead's context crop, or null) are present only for a follow-on clip. The motion schema and `readEvidence` (`motion/src/evidence/props.ts`) accept them, and a footage clip refuses them. `resolved` gains `follow`: `cameras` (one per frame of the move, which fills the timeline's zoom from frame 0), `partner_box`, `partner_rects`, `partner_context_box` and `fade_frames`. Every pixel still depends only on the frame number.
- **Readability.** It is worked out for B as today (`small_text`). A was judged in its own clip.

### 4.5 The strip (capture tool, CNT-004)

- **When.** While capturing a `web` piece, after its own screenshot and context, the tool looks at the other web pieces already in the same claim's `result.json`. A piece with the same final URL and viewport is a **partner**. With the default of 3 pieces per claim, a piece has at most two partners.
- **What.** In the same page load:
  1. the partner's quote is found again with the same rules (`find_quote`, first occurrence);
  2. both quotes' places on the page are measured, in CSS pixels from the top of the document;
  3. if they are at most `STRIP_MAX_SCREENS` apart, the tool stitches the page from the upper viewport to the lower one, each with its quote at 40% as it was captured (`_context_screenshot`). This is the **strip**.
- **The junction check.** The partner's own stored image is compared with the strip at `partner_box`. The partner's file is read from the claim folder, and its SHA-256 is checked against its record. If the mean difference is over `JOIN_MAX_DIFF` (4 of 255, the mean of the absolute difference of grey copies), there is no strip, and the tool prints a note.
- **Settled in CNT-004.**
  - **Margins:** none. The strip runs from the top of the upper screen to the bottom of the lower one, cut at whole CSS pixels (so up to 2 of them taller). The limit counts both screens, so quotes up to 5 screens apart fit (owner).
  - **Scale:** the viewport's device scale (2 in landscape, 4 in portrait). A strip PNG over `MAX_IMAGE_BYTES` is left out with a note (owner).
  - **Alignment:** a quote is placed only to within 1 CSS pixel, so the partner's screen in this load is worked out from its first quote line (where it is now, against where it was on the partner's own image). Then rows within `JOIN_SEARCH_PX` (4 device pixels) are searched for the lowest difference. The piece's own screen is matched the same way, and a difference over `JOIN_MAX_DIFF` there means the page moved while the strip was stitched.
  - **No text comparison** beyond finding the partner's quote again. The pixel check covers what the viewer sees.
  - **Hashes:** the strip's SHA-256 is in `capture.sha256` under its name.
  - **Tidy rule:** storing or removing a piece removes the other pieces' strips that name it, so a pair has at most one strip. `strips` is written only when there is at least one.
  - A strip is not started when less than `STRIP_MIN_TIME_LEFT_S` (20 s) is left of the capture's time limit.
- **Never fatal.** A strip that fails (too far, page moved, partner changed, too large) is left out with a note. The piece itself is captured as before.
- **Record.** Each strip is an entry of the piece's `capture`:

```json
"strips": [
  {
    "partner": "e1",
    "partner_image_sha256": "…",
    "image": "e2-strip-e1.png",
    "image_px": [2560, 8640],
    "box": [0.0, 0.62, 1.0, 0.17],
    "partner_box": [0.0, 0.08, 1.0, 0.17],
    "partner_diff": 1.3
  }
]
```

- **Files.** `rounds.strip_name` makes the strip names. `store_evidence` and `remove` keep them tidy: removing a piece removes the strips of others that name it. `validate` checks the shape, the files, the hashes, the sizes and both boxes. A strip whose partner is missing or changed is a warning, not a failure. `TOOL_VERSION` becomes 3.
- **The agent does nothing new.** The skill (`tools/evidence-skill/vision-evidence/SKILL.md` and `reference.md`) only learns what the new notes mean.

### 4.6 The timeline, the visual track and the sound (CNT-003)

- The evidence entry of a follow-on shot gets the optional key `follows` (the lead's shot id) in `story_render_plan`. It is written only when the clip used was made as a follow-on of that lead, so `TIMELINE_VERSION` stays 6.
- `visual_track.runs` gives a follow-on shot the `layer_id` of the first shot of its chain, so the pair is one run and gets no transition (TR-5 does not apply inside it).
- `_sound_moments` leaves out the evidence sound of a follow-on shot (Q-C2).
- `_shift_timeline` keeps `follows` as it is. The lead is always in the same scene.

### 4.7 What runs again

| Change | What runs again |
|--------|-----------------|
| CNT-001, CNT-002 land | Nothing: no clip, no render. |
| CNT-003 lands | The follow-on clips of PDF pairs on one page (a new look key `follows`): motion renders only. Story and scene renders of those projects. No model call. |
| CNT-004 lands | Nothing in the app. New captures of later web pieces carry strips. |
| CNT-005 lands | A re-import of rounds that have strips, then the follow-on clips of web pairs and their renders. Older rounds only after the owner captures again. The camera shift also joins some PDF pairs on one page that gave `no_room` before; their shots get follow-on clips (motion renders only). |
| CNT-006 lands | The follow-on clips of PDF pairs on neighbouring pages. |
| A lead piece changes | The follow-on clip (its `follows` key names the partner's item key). A change of the lead's length changes nothing: its end camera does not depend on it. |

---

## 5. Phase overview

| Id | Title | Kind | Hard dependencies | Status |
|----|-------|------|-------------------|--------|
| CNT-001 | Which evidence shots continue | Code | — | Completed |
| CNT-002 | The follow-on clip | Code | — | Completed |
| CNT-003 | Follow-on clips in the pipeline | Code | CNT-001, CNT-002 | Completed |
| CNT-004 | Strips in the capture tool | Code | — | Completed |
| CNT-005 | Web pieces join | Code | CNT-003, CNT-004 | Completed |
| CNT-006 | PDF pieces on neighbouring pages | Code | CNT-003 | Completed |
| CNT-007 | Owner review on real projects | Owner | CNT-003, CNT-005 | Not Started |

**Tracks that can run at the same time:**

- **Render:** CNT-001 and CNT-002 side by side, then CNT-003.
- **Capture:** CNT-004.
- Both tracks meet in CNT-005. CNT-006 is independent of CNT-005 and may wait until after the owner's review.

**Progress snapshot:** 6 of 7 completed (CNT-001, CNT-002, CNT-003, CNT-004, CNT-005, CNT-006).

---

## 6. Phases

### CNT-001 — Which evidence shots continue

**Status:** Completed

**Objective.** For every evidence shot, a pure decision says which shot it continues and from which source, or why it does not (CN-1, CN-7, §4.2).

**Current state.**
- Nothing relates two evidence shots. `evidence_clips.shot_state` builds one `ShotClipEntry` per shot on its own.
- The cut planner already puts the pieces of a claim next to each other.

**Scope.**
- New pure `services/evidence_continuity.py`: `Join`, `NoJoin`, the reasons of §4.2 and `decide(...)` for one scene.
- The `pdf_page` rule: same `pdf_sha256` and the same `capture.page`, with the clamped-box rule settled here.
- The `web_strip` and `pdf_pages` rules answer `no_strip` and `pages_apart` until CNT-005 and CNT-006.
- The values `MIN_FOLLOW_S` and the `no_room` test, which uses the camera path of CNT-002 through a small pure interface. If CNT-002 is not done yet, `no_room` stays a stub that always passes, and CNT-003 wires the real test.
- **Planning decides:** the inputs' exact types (plan dicts or `SceneEntry`); how a stretch member is recognised (from `shot_plans._split_stretches` or the split evidence entries); whether two pieces with the same `item_key` can ever be adjacent (the review refuses showing a piece twice, so this is expected never).

**Out of scope.** Any clip, look, timeline or board change (CNT-003).

**Dependencies.** None.

**Expected outcome.** For a scene with two PDF pieces of one page back to back, the second shot gets `Join(..., source="pdf_page")`. A presenter shot between them, a split, another PDF or a short second shot each gives the matching reason.

**Verification criteria.**
- Sample cases on `decide`:
  - a PDF pair on one page;
  - two pages;
  - two PDFs;
  - a web pair (`no_strip`);
  - a take between the pieces;
  - a split lead and a split follow-on;
  - a short follow-on shot;
  - a chain of three;
  - pieces of two claims on one page;
  - a clamped crop box.
- Standard checks.

**Completion checklist.**
- [x] `evidence_continuity.py`
- [x] Checks above

**Completion notes.** Done 2026-12-07. No migration, no API, look, timeline or board change: nothing renders differently until CNT-003 wires it.

- **Module.** `backend/app/services/evidence_continuity.py`, pure (it imports only `evidence_clip_layout.geometry_of`).
  - Inputs (Planning decided: own small frozen dataclasses, not plan dicts or `SceneEntry`):
    - `Shot(shot_id, start_s, end_s, frames, item_key=None, split=False)`: every shot of one scene in plan order, of any type. `item_key` is set only for an evidence shot. `frames` is the clip length (`evidence_clips._span_frames`), or None.
    - `Piece(item_key, kind, capture, pdf_sha256, final_url)`: one per usable item of the newest import, by `item_key`. `final_url` is `source.final_url`.
  - `decide(shots, pieces, fps, room=None) -> list[Join | NoJoin]`. `room` is `Callable[[lead, shot, partner, piece], bool]`, and leaving it out means always passing. CNT-003 passes CNT-002's `follow_plan` test.
  - Outputs:
    - `Join(shot_id, lead_shot_id, partner_item_key, source, strip_id=None)`. Only `source="pdf_page"` is produced so far.
    - `NoJoin(shot_id, reason)`, given only when the shot before is an evidence shot.
  - Constants:
    - `MIN_FOLLOW_S` 2.5;
    - `ADJACENT_S` 0.001: a lead "ends where the shot starts" within 1 ms;
    - `CLAMP_EPS` 1e-4;
    - the sources `PDF_PAGE`, `WEB_STRIP`, `PDF_PAGES` (in `SOURCES`);
    - the reasons in `REASONS`.
- **Reasons, in order.**
  1. `not_adjacent`.
  2. `split`.
  3. `other_source`: the kinds differ; or for PDF, `pdf_sha256` is missing or differs; or for web, `final_url` is missing or differs, or the viewport dicts differ.
  4. Rule 4 is split into three codes, so the later board notes can name their fix:
     - `no_world`: a piece is missing, a capture has no geometry or no `context_box`, the kind is neither PDF nor web, or a clamped PDF box;
     - `pages_apart`: PDF pieces on different pages, until CNT-006;
     - `no_strip`: every web pair, until CNT-005.
  5. `too_short`: the frames are unknown, or fewer than `round(MIN_FOLLOW_S * fps)`.
  6. `no_room`.

  A missing piece always gives `no_world`, never `other_source`.
- **Stretch members (Planning decided).** The caller sets `Shot.split` when the shot id is in `SceneEntry.splits` (EVD-016) or in the `shot_ids` of any `SceneEntry.stretches` entry (OVL-007). `Stretch.shot_ids` lists every evidence member of a stretch, drawn split or not.
- **Clamped boxes (owner: refuse).** A PDF pair joins only when neither `context_box` reaches both edges of the page on one axis (within `CLAMP_EPS`). Otherwise it gives `no_world`. A crop exactly as wide as its page is refused too, which is rare and safe.
  - This is common in portrait. A crop with a 9:16 shape is taller than a US Letter page once the quote is about 73% of the page wide, or an A4 page at about 80%.
  - Plain clips of such crops already place their context with the clamped box. This phase does not change that.
  - CNT-007 shows how often clamped boxes block a join. Rebuilding the true box from the page size can be added later.
- **The same `item_key` twice in a row.** There is no special rule. The review never shows a piece twice, and if it did happen the pair would join with a zero-length move, which does no harm.
- **Not covered here.** A full-screen graphic overlay that is refused a stretch and drawn over the cut hides it. The join does no harm there, so it is not a reason.
- **Checks run.**
  - A throwaway script (not kept) ran 25 sample cases on `decide`, all passing:
    - a PDF pair on one page;
    - two pages; two PDFs; PDF against web;
    - a web pair (`no_strip`), another URL, another viewport;
    - a take between the pieces, and a take before a lone piece (no result);
    - a gap;
    - a split lead, a split follow-on, and a split checked before the source;
    - a short follow-on, one of exactly 2.5 s, and unknown frames;
    - a chain of three;
    - pieces of two claims on one page;
    - clamped boxes on x and on y (lead), and a box touching one edge only (joins);
    - a missing piece, no rects, no context box;
    - a `room` that refuses.
  - `ruff check` and `ruff format --check` pass on the module, and the format check passes repo-wide. The repo-wide `ruff check` reports one error that predates this phase: E501 in `app/services/lab_deletion.py`, line 796. That file is not touched here.

### CNT-002 — The follow-on clip

**Status:** Completed

**Objective.** A follow-on clip for a PDF pair on one page starts on the lead's last picture, scrolls the page, and sweeps and holds on its own quote (CN-2 to CN-4, §4.3, §4.4).

**Current state.**
- A clip has two camera boxes and one timeline that opens wide.
- The context is shrunk to fit 1.5 times the output size.
- The request carries two pictures.

**Scope.**
- `evidence_clip_layout`:
  - the pair placement of §4.3 for `pdf_page` (`Placement`: the context box, A's box and A's rects in B's world);
  - `follow_plan`: the timeline, the camera path, the `no_room` test and the context crop along the path;
  - `MOVE_MIN_S`, `MOVE_PER_SCREEN_S`, `MOVE_MAX_S`.
- `evidence_clips.resolved_for`: the `follow` part.
- `render_evidence_clip._prepare_pictures`:
  - the context shrunk by the widest camera's zoom (§4.4);
  - the partner's image added as `partner`;
  - the size limit kept.
- Motion:
  - `schema.ts`: the optional `partner` image, within `EVIDENCE_BODY_LIMIT_BYTES`;
  - `props.ts`: `follow` read, with `partner` present exactly when `follow` is;
  - `shared/camera.tsx`: the path's camera at a frame;
  - `Evidence.tsx`: the layers of §4.4.

  A clip without `follow` draws exactly as today.
- **Planning decides:**
  - the path's curve and travel width;
  - the partner's fade frames;
  - the context's format (PNG or JPEG) and the sampling of the path;
  - whether a portrait clip travels at the page's width or at the camera's widest allowed zoom.

**Out of scope.** The pipeline wiring, looks, timeline and sound (CNT-003). Web strips (CNT-005). Page stacks (CNT-006).

**Dependencies.** None. CNT-001's `no_room` uses `follow_plan` once both are done.

**Expected outcome.** A throwaway render of a lead clip and its follow-on clip, from two PDF pieces of one page in landscape and in portrait, plays back to back as one move. There is no jump at the cut, and no dark band shows during the scroll.

**Verification criteria.**
- A throwaway script (not kept) renders both clips through the motion service from a copy of real items or from a sample PDF captured with the tool.
  - The lead's last frame and the follow-on's first frame are extracted. Their mean difference is under 2 of 255.
  - Frames across the move are extracted and looked at.
- The camera path stays inside the context box on every frame (checked from the plan).
- A clip without `follow` renders as before. Its resolved props are unchanged on a sample.
- The largest allowed context goes through the motion service within its limits.
- Standard checks, and `npm run typecheck` in `motion/`.

**Completion checklist.**
- [x] Placement and `follow_plan`
- [x] Render job pictures
- [x] Motion drawing
- [x] Checks above

**Completion notes.** Done 2026-12-07. No migration, no API, look, timeline or board change. Nothing calls the follow-on path yet (CNT-003 wires `_plan` and `_render`), so no clip renders differently.

- **Layout** (`backend/app/services/evidence_clip_layout.py`, pure).
  - Constants:
    - `MOVE_MIN_S` 0.8, `MOVE_PER_SCREEN_S` 0.15, `MOVE_MAX_S` 1.8;
    - `PARTNER_FADE_SHARE` 0.5;
    - `PLACEMENT_SCALE_TOLERANCE` 0.01;
    - `ROOM_TOLERANCE_PX` 0.5.
  - `pdf_page_placement(partner_capture, capture) -> Placement | None` uses the mapping of §4.3.
    - Rounding of `image_px` makes the x and y scales differ slightly, so one similarity is used for both axes: `origin` plus `scale`, the geometric mean of the two scales. A's image, rects and camera then keep their shapes, and frame 0 matches exactly.
    - It returns None when a capture has no geometry or page box, or when the two scales differ by more than 1% (not true crops of one page).
  - `placed(box, origin, scale)` maps a box of A's world into B's world.
  - `follow_plan(geometry, partner, placement, width, height, fps, frames) -> ClipPlan | None` builds a full-screen plan:
    - `ClipPlan.follow` is a `Follow`, and `start` is A's mapped end camera;
    - the timeline is `Timeline(0, M, M, sweep_end)`, so the move takes the zoom's slot;
    - B's readability is worked out as today;
    - it returns None for `no_room`, and raises ValueError for a clip too short to sweep (CNT-001 refuses those first).
    - CNT-003 passes `follow_plan(...) is not None` as CNT-001's `room`.
  - `Follow` holds:
    - the per-frame `cameras` (the first is exactly A's mapped end camera);
    - `partner_box` and `partner_rects`;
    - `fade_frames` and `widest`;
    - `partner_context` and `partner_context_crop`, the lead's own crop from `start_camera` and `end_camera` in A's world, as `plan` gives it;
    - `origin` and `scale`.
  - The crop of the context is now the shared `_context_crop`, which `plan` also uses. Its result is unchanged.
- **Planning decisions** (in §4.4):
  - per-frame cameras (owner);
  - the curve and the travel width;
  - the move length per screen;
  - the room box;
  - the fade (the first half of the move, linear);
  - a badge with no fade-in;
  - sampling every frame;
  - PNG with a JPEG fallback.
- **Two departures from the plan, both found by the renders.**
  - **The width curve.** The planned `exp(lerp + bump * 4t(1-t))` overshoots the travel width when the two end cameras differ in width. For example, `wA = 100` and `wB = 400` peak at about 476 near `t = 0.75`. It is now a blend in log space toward the travel width, `line * (1 - 4t(1-t)) + log(top) * 4t(1-t)`. This has the same ends and peaks exactly at the middle, and it never passes the widest of the three widths.
  - **The lead's picture includes its context crop.**
    - With A's image alone over B's context, the downward scroll in portrait differed from the lead by 5.4 of 255 at the cut.
    - Measured: the two context boxes lie exactly on top of each other (1885.83 and 1912.48 px tall on screen), and the two frames are equally sharp. But Chrome rounds each picture's size to whole pixels, so the two crops are stretched differently. The result is up to about 0.4 px of shift near the bottom of the frame, which shows on dense text.
    - Fading B's image in as well did not help (4.8).
    - So the follow-on clip also sends the lead clip's own context crop (`partner_context`, cut and shrunk exactly as the lead's, PNG). It is drawn in the lead's own box inside the fading layer, and the cut difference fell to 0.9.
  - `_prepare_pictures(storage, plan, layout, partner=None)` takes a `_Partner(image_path, context_path)`. CNT-003 passes the partner item's paths.
- **Render job** (`backend/app/jobs/render_evidence_clip.py`).
  - `_cut_context` is shared by the clip's context and the lead's.
  - `_context_limit` sizes the context by the widest camera for a follow-on clip, and as before for any other clip.
  - `CONTEXT_JPEG_QUALITY` is 90, used only for a follow-on clip whose PNG would pass `MAX_PICTURES_BASE64_BYTES`.
  - All pictures count against that limit.
  - `_request_input` adds `partner` and `partner_context` only for a follow-on clip.
  - `resolved_for` (`evidence_clips.py`) takes the optional `partner_context_box` and writes the `follow` block. A plain clip's `resolved` is unchanged.
- **Motion.**
  - `schema.ts`: `partner` and `partner_context` are optional images, and `requestProblem` refuses them on `footage_clip`.
  - `props.ts`: `readFollow` checks, with readable errors:
    - one camera per frame of the timeline's zoom, starting at frame 0;
    - every camera has the frame's shape;
    - `1 <= fade_frames <= cameras.length`;
    - a partner quote is present;
    - `follow` comes with neither `panel` nor `card`;
    - `partner` comes exactly with `follow`, and `partner_context` exactly with `partner_context_box`.
  - `camera.tsx`: `cameraAlong(frame, cameras, end)`.
  - `Evidence.tsx`: the layers of §4.4. A clip without `follow` takes the same drawing path as before.
- **Checks run.** Throwaway scripts (not kept) ran in a one-off container from the backend image, with the new `backend/app` mounted read-only and the data read-only. The motion service was a separate container (`cnt002-motion`) on the internal network, locked down like the compose service, and was removed afterwards. Nothing in the running app was touched.
  - **Real pair.** Items 176 and 269 (project 91, one PDF page). They are the same quote captured twice, so the move is short.
    - Lead and follow-on, 4 s at 30 fps, rendered in landscape and in portrait.
    - Cut difference 0.46 and 0.25 of 255; 120 frames each.
  - **Synthetic pair.**
    - A second crop of the same stored PDF page at render scale 4, around a sentence near the top found with pdfium's text search, against item 269 near the bottom (scale 6.16).
    - Rendered down and up, in landscape and in portrait.
    - Cut differences: 0.83, 0.90, 0.52 and 0.49. Every frame count is exact.
    - In every case the first camera equals the lead's mapped end camera, and every move camera is inside the room box.
    - Frames across the move were looked at. The page scrolls and zooms out, with no dark band, and the end frames match the plain clip.
    - A crop at the bottom of a page, such as item 269, already ends its plain clip with background below the page: 204 rows in landscape, 993 in portrait. The follow-on reaches the same frame smoothly, so that band grows during the second half of the move. This is plain-clip behaviour, not this phase's.
  - **Plain clips are unchanged.** For every usable `pdf` and `web` item, in landscape, portrait and card (1,047 cases), the hash of `resolved`, the image and the context is identical between the image's old code and the new code.
  - **Largest context.**
    - Synthetic six-screen strips, 2560 x 8640 (PNG 26 MB) for landscape and 1440 x 15360 (PNG 20.5 MB) for portrait, with dense text-like rows and noise blocks.
    - The context fell back to JPEG, the requests were 24.1 MB and 20.0 MB of base64, and the motion service rendered them in 11.9 s and 7.7 s with exact frame counts.
    - The cut difference was 2.2 and 2.4 of 255 (1.6 and 1.9 grey). A shift test shows its minimum exactly at zero offset, symmetric on every side, so it is H.264 noise on this incompressible content, not misalignment.
    - This answers the §8.2 risk for decoding and moving such an image in Remotion.
  - `npm run typecheck` in `motion/` passes, and the frontend `lint` and `typecheck` pass.
  - `ruff format --check` passes repo-wide. `ruff check` reports only the older E501 in `app/services/lab_deletion.py`, line 796.

### CNT-003 — Follow-on clips in the pipeline

**Status:** Completed

**Objective.** PDF pairs on one page are drawn as follow-on clips in real renders, with no transition and no evidence sound between them (CN-5, CN-8, §4.6).

**Current state.**
- Shot clips are worked out one by one.
- The visual track gives a pair a `push`.
- Every evidence shot has its sound.

**Scope.**
- `evidence_clips`:
  - `shot_state` calls `evidence_continuity.decide` per scene;
  - `ShotClipEntry` gains `follows` (the `Join`) and `join_note` (the reason);
  - `current_look` gains `follows` (`{lead_shot_id, partner_item_key, source}`), compared like `_LAYOUT_KEYS`, so a clip made without it equals a look without;
  - `queue_shot_clip` writes `follows`, and `items` and `item_ids` with the partner second.
- `render_evidence_clip._plan`: the partner item read when `inputs.follows` is set, and CNT-002's plan used.
- `story_render_plan`: the evidence entry's `follows` (§4.6), and `_sound_moments` skipping a follow-on shot.
- `visual_track.runs`: a follow-on shot takes its chain's `layer_id`.
- The board: a quiet note on a follow-on shot ("continues from piece 1, same page") and on a pair that did not join (its reason). **Planning decides** the words and where they show.
- `DATABASE_STRUCTURE.md`: the new `evidence_clip.inputs` keys and the timeline key.

**Out of scope.** Web and multi-page sources (CNT-005, CNT-006). Any change to split shots, cards, sound bites or footage.

**Dependencies.** CNT-001, CNT-002.

**Expected outcome.** A project with two PDF pieces of one page back to back renders them as one move. The timeline has `follows` on the second shot, no transition between them, and no evidence sound at the second shot.

**Verification criteria.**
- Identity check on a copy of the database: `evidence_clips.shot_state` looks, `story_renders.state` and `scene_renders.state` of every project, before and after.
  - Projects without a joining pair are unchanged.
  - The others differ only in the expected `follows` keys, the dropped transition and the dropped evidence sound.
- A throwaway render of such a project copy:
  - the frame count (ffprobe) is the same as before;
  - frames around the cut are extracted and looked at;
  - the pre-master audio differs only at the dropped sound.
- Visual track sample cases: a pair is one run; a chain of three is one run; an unjoined pair keeps its `push`.
- Standard checks.

**Completion checklist.**
- [x] Shot clips state, look and inputs
- [x] Render job reads the partner
- [x] Timeline key, visual track and sound
- [x] Board notes
- [x] Checks above (the whole-story render of a joining project could not be made: see the notes)

**Completion notes.** Done 2026-12-07. No migration, no new table, column, job type, setting or API field, and `TIMELINE_VERSION` stays 6.

- **Shot clips** (`backend/app/services/evidence_clips.py`).
  - `shot_state` calls `evidence_continuity.decide` once per scene that has a timeline (`_scene_joins`).
    - Every plan shot becomes a `Shot` with its timeline span and `clip_frames`.
    - `split` is set from `SceneEntry.splits` and every `Stretch.shot_ids`.
    - The pieces are the usable items of the newest import that have a picture (`_continuity_piece`), so a lead with no picture gives `no_world`.
    - `room` is `_room_test(out_width, out_height)`: `pdf_page_placement` and then `follow_plan` on the shot's `clip_frames`. A `ValueError` counts as no room.
  - `ShotClipEntry` gains `follows` (the `Join`), `partner` (the lead's item) and `join_note` (the `NoJoin` reason).
  - `current_look(..., follows=)` adds `follows: {lead_shot_id, partner_item_key, source}`. `follows` is one of `_LAYOUT_KEYS`, so every clip without it (previews, cards, splits, sound bites and plain shots) keeps its look.
  - `queue_shot_clip` writes `follows`, and `items` and `item_ids` with the partner second.
- **Render job** (`backend/app/jobs/render_evidence_clip.py`).
  - `_follow_partner` reads the partner from `item_ids[1]` and checks:
    - that its `item_key` is the one `follows` names;
    - that both pieces are usable PDF pieces with pictures;
    - that the clip is full screen (`follows` with a panel or a card is refused).
  - `_follow_layout` builds CNT-002's plan, and `_render` passes the partner to `_prepare_pictures`. A pair that no longer fits one page fails with "Plan the shots again".
  - `metrics.follow` says whether the clip was a follow-on clip.
- **Timeline** (`story_render_plan`, `story_renders`).
  - `EvidenceSource.follows` is the lead's shot id from the ready clip's `inputs.follows`. A clip is only `done` when its look matches the current join, so the key means the clip played was made as a follow-on of that lead.
  - The evidence entry gets `follows`, and `_sound_moments` leaves out its evidence sound.
  - `_shift_timeline` needs nothing.
- **Visual track.** `runs` gives a follow-on shot its lead's picture key (`_shot_keys`, which follows chains), so a pair or a chain of three is one run with no transition. A lead drawn as a placeholder (scene render) has another layer, so that cut stays plain.
  - Not handled specially: in a scene render whose lead is a placeholder, the follow-on shot still has no evidence sound. Its clip opens on the document, so this is harmless.
- **Board notes (owner: only the step's notes, only pairs of one document).** `_continuity_notes` adds lines to the `evidence_clips` step's `warnings` after `_evidence_notes`. No frontend change.
  - A join: "Scene 2: Title: shot s5 continues from shot s4 on the same PDF page."
  - Not joined: "Scene 2: Title: shot s5 does not continue shot s4 (same document): <reason>." The reasons are:
    - `split`: "one of them is drawn split";
    - `pages_apart`: "the quotes are on different pages";
    - `no_strip`: "web pieces of one page do not join yet";
    - `no_world`: "their places on the page are not known exactly";
    - `too_short`: "the shot is shorter than 2.5 s";
    - `no_room`: "the move would leave the page".
  - `other_source` and `not_adjacent` are never noted.
- **`DATABASE_STRUCTURE.md`**: a CNT-003 update paragraph, and a line in the `evidence_clip` section.
- **Checks run.** Throwaway scripts (not kept), on a SQLite backup of the live database taken with the backup API, in one-off containers from the backend image with no network. The running app was not touched. The copy, the scratch files and the containers were removed afterwards.
  - **Identity check** of all 3 projects (91, 92, 94). The "before" code was the working tree with the six CNT-003 files restored from `HEAD`.
    - Compared before and after: the shot clip states with each shot's look, `story_renders.state`, `scene_renders.state`, and every timeline `build_plan` and `build_scene_plan` produced.
    - Everything is identical except the new `join_note` field.
    - **No project has a joining pair.** Every evidence pair in a row gives `other_source` (8), `split` (13) or `no_strip` (2). So nothing renders differently today.
    - `story_renders.state` built no story plan in any of the 3 projects; 24 scene timelines were compared.
  - **Render through the real handler.** A lead clip (item 176) and its follow-on clip (item 269), rows in `queue_shot_clip`'s format, were rendered on project 91's copy at 1920 x 1080. `RenderEvidenceClipHandler.start` ran against a throwaway motion container with the same lockdown, on its own internal network.
    - `decide` with the real `_room_test` gave `Join(source="pdf_page")`.
    - Both clips came out at exactly 97 frames.
    - The follow-on clip has `follows`, `item_ids` `[269, 176]` and `metrics.follow` true.
    - The cut difference was 0.45 of 255 (CNT-002 measured 0.46).
    - Frames across the move were looked at.
    - `_evidence_source` gave `follows="lead"` for the follow-on row and None for the plain one.
  - **Visual track sample cases**, all passing:
    - a pair is one run with no transition;
    - a chain of three is one run;
    - an unjoined pair keeps its `push`;
    - a graphic before a joined pair keeps its `slide_up`;
    - a pair and then an unjoined third shot gives one `push`;
    - a placeholder lead stays a plain cut.
  - `_sound_moments` leaves out only the follow-on shot. `_continuity_notes` writes the join and the same-document reasons, and skips `other_source`.
  - `ruff check` reports only the older E501 in `app/services/lab_deletion.py`; `ruff format --check` passes repo-wide. The changed modules import cleanly. No frontend or motion file changed.
- **Not checked.**
  - A whole-story or scene render with a joined pair, and its frame count and pre-master audio against before. No real project has such a pair, and making one means planning the shots again (a paid model call) or capturing new pieces. The timeline parts were checked one by one above. This waits for a real project in CNT-007.

### CNT-004 — Strips in the capture tool

**Status:** Completed

**Objective.** A web piece captured from a page that already has a piece in the same claim carries a strip that holds both quotes, from one page load, checked against the partner's own image (CN-3, CN-6, §4.5).

**Current state.** Each capture is its own page load and stores no place on the page. A context is three screens around its own quote.

**Scope.**
- `web.py`: finding partners in the claim's result, finding their quote again, measuring both places on the document, the distance limit, stitching the strip, the junction check and the notes. The page-moved check covers the strip too.
- `rounds.py`: strip file names, and keeping them tidy in `store_evidence` and `remove`.
- `validate.py`: the strip checks and warnings of §4.5.
- `draw.py`: a debug picture of a strip with both quotes' rectangles.
- `__init__.py`: `TOOL_VERSION` 3, `STRIP_MAX_SCREENS`, `JOIN_MAX_DIFF`.
- The skill's `SKILL.md` and `reference.md`: what the new notes mean.
- `Evidence_layer_implementation_phases.md` §4.5: the `strips` entry added to the result contract.
- **Planning decides:**
  - the strip's margins;
  - its scale (the viewport's device scale, or less, since the middle of a strip is only seen while moving);
  - its size limit against `MAX_IMAGE_BYTES`;
  - the exact difference measure;
  - whether the tool also compares the partner's text around its quote.

**Out of scope.** The PDF command (PDF pairs need no strip). The backend import (CNT-005). Partners in other claims (Q-C5).

**Dependencies.** None.

**Expected outcome.** Capturing two quotes of one stable long article into one claim gives the second piece a strip with both quotes, and `draw` shows them in the right places. A quote more than the limit away gives a piece with no strip and a note.

**Verification criteria.**
- Sample captures in a throwaway round, landscape and portrait:
  - two quotes a screen apart;
  - two quotes five screens apart;
  - a quote past the limit;
  - a page that changes between loads (no strip, note);
  - the second piece captured first and the first after it (the strip is made the other way round);
  - a partner removed (its strips removed).
- `validate` passes on the round, and warns on a strip whose partner was changed by hand.
- Captures of single pieces are unchanged apart from `tool_version`.
- Standard checks for the tool.

**Completion checklist.**
- [x] Strips in `web.py`
- [x] Files and tidy-up in `rounds.py`
- [x] `validate` and `draw`
- [x] Skill and contract text
- [x] Checks above

**Completion notes.** Done 2026-12-07. Only `tools/evidence-capture`, the skill text and the two documents changed. There is no migration, and nothing in the backend, motion or frontend changed. The import ignores strips (they are no slot, `_tidy_capture` drops the key, and hashes are looked up by name), so nothing in the app changes until CNT-005.

- **Planning decisions:** see "Settled in CNT-004" in §4.5 (margins and scale by the owner).
- **Tool** (`tools/evidence-capture/src/vision_evidence_capture/`).
  - `__init__.py`: `TOOL_VERSION` 3, `STRIP_MAX_SCREENS` 6, `JOIN_MAX_DIFF` 4.0. The footage tool keeps its own version 2.
  - `web.py`:
    - `_partners`, `_strips` (never fatal: every reason is a note), `_make_strip`, `_best_match` and `_grey_diff`;
    - `JOIN_SEARCH_PX` 4 and `STRIP_MIN_TIME_LEFT_S` 20;
    - the strips are made after the piece's own image, context and moved check, and before the final `network.verify`, so responses loaded while stitching are checked too;
    - the helpers that `footage/page.py` imports are unchanged.
  - `rounds.py`:
    - `strip_name` and `STRIP_FILE`;
    - `store_evidence` accepts the piece's strip files and removes its old ones;
    - `store_evidence` and `remove_evidence` call `_drop_strips_naming`.
    - `capture_file` and `PLAIN_NAME` moved here from `validate.py`, which imports them back (so `footage/validate.py` is unchanged). The reason: `video.py` imports `web.py`, so `web.py` cannot import `validate.py`.
  - `validate.py`: `_check_strips` and `_strip_box_ok`. A strip may be up to 2 CSS pixels taller than its screens, because it is cut at whole CSS pixels (the plan said 1).
  - `draw.py`: `...-strip-<partner>.png` draws this piece's screen and quote in red, and the partner's in blue.
- **Skill:** `SKILL.md` step 4 has one line, and `reference.md` has "Notes about strips". The installed copy in `~/.claude/skills` changes only when the owner runs `install.sh` again.
- **Checks run.** Throwaway rounds under `/tmp` (deleted afterwards), on `docs.python.org/3/tutorial/controlflow.html`. Nothing in the app was touched.
  - **Landscape.**
    - A screen apart: 2.0 screens, difference 0.0. `draw` shows both quotes in place.
    - Five screens apart: 6.0 screens, 2560 x 8618, difference 0.0.
    - Past the limit: "the two screens span 24.2 screen heights", no strip.
    - A third piece with two partners: no strip with the far one, a strip with the near one.
    - The lower quote captured first: the strip is made the other way, with `box` at the top.
  - **Portrait.** 1.1, 2.3, 4.5 and 4.9 screens, all with difference 0.0. Past the limit: 7.4 screens, no strip. `draw` shows a seamless stitch.
  - **Tidy-up.**
    - Re-capturing a partner removed the other piece's strip (file, hash and `strips` key), and the new capture made one the other way.
    - Removing a partner removed its strips.
  - **`validate`** passes on both rounds.
    - A partner image changed by hand gives the planned warning on the strip, plus the partner's own hash problem.
    - Hand edits of a strip (`image_px`, a box, `partner_diff`, a repeated partner) are each reported as problems.
  - **A page that changes between loads** could not be captured: on this network the live-counter sites tried resolve to a private address (198.18.x), and the tool refuses them. A throwaway call of `_best_match` on a five-screen strip gave:
    - 0.0 unchanged;
    - 13.5 for the partner's place 12 device pixels off (refused);
    - 0.0 for 3 pixels off (found by the search);
    - **1.4 for a light 800 x 300 device-pixel box painted over the partner (accepted).**
  - **Single piece.** The code of `HEAD` (from `git archive`) and the new code give the same capture apart from `tool_version`: the same keys, `rects`, `context_box` and file hashes, and no `strips` key.
  - `ruff check` and `ruff format --check` pass. `vision-footage-capture --help` works, and every module imports.
- **For CNT-007 (open).** A mean over the whole screen catches a page that moved, but not a change in one region the size of a banner (1.4 against the limit of 4). Such a region would show the partner's version during the fade and the strip's after it. If it matters on real pages, a stricter measure is the worst tile (for example 64 x 64 pixels) instead of the whole-screen mean. Strips from tool version 3 would then need capturing again.

### CNT-005 — Web pieces join

**Status:** Completed

**Objective.** Imported strips are checked and stored, and web pairs with a strip get follow-on clips (§4.3, §4.5).

**Current state.**
- The import keeps only the capture keys of `_tidy_capture`.
- It copies only the files of its fixed slots (`evidence_checks.SLOTS`: image, context, text copy, PDF).
- `SLOT_ORDER` also feeds `_item_key`, so strips must not become a slot there.

**Scope.**
- `evidence_checks`:
  - the strip checks again: shape, files, hashes, sizes, boxes, and a partner in the same claim with the same `final_url`, `viewport` and image SHA-256;
  - the junction difference measured again from the stored files;
  - the strips copied into `media/<project_id>/`.

  A strip that fails is dropped with a warning on its piece, and the piece stays usable. Strips stay out of `item_key`, so a re-import keeps the owner's decisions.
- Storage. **Planning decides** between a table `evidence_strip` (piece, partner, path, SHA-256, `image_px`, `box`, `partner_box`, `partner_diff`; the next free migration number, `0109` when this was written) and an entry in `evidence_item.capture` with its path and hash. The default is the table, so stored files keep their paths in columns.
- `evidence_continuity`: the `web_strip` rule, with the strip found on either piece of the pair.
- `evidence_clip_layout`: the web placement of §4.3. `render_evidence_clip`: the strip as the context.
- The board note `no_strip` names the fix: capture the later piece again.
- `DATABASE_STRUCTURE.md`.

**Out of scope.** Joining web pieces without a strip (by aligning two loads).

**Dependencies.** CNT-003, CNT-004.

**Expected outcome.** A round captured with tool version 3, imported into a project copy, renders two web pieces of one article as one move.

**Verification criteria.**
- An import of a sample round on a copy of the database:
  - strips are stored with their files;
  - a strip with a changed partner is dropped with a warning;
  - the item keys equal those of the same round imported with its strips removed.
- A throwaway render of the pair:
  - the lead's last frame and the follow-on's first frame differ by less than 2 of 255;
  - frames across the move show the page, with no dark band.
- A round from tool version 2 imports as before and gives `no_strip`.
- Standard checks.

**Completion checklist.**
- [x] Import checks and storage
- [x] Web rule and placement
- [x] Checks above

**Completion notes.** Done 2026-12-07. Migration `0109` adds one table. Nothing in the motion service, the frontend or the capture tool changed.

- **Planning decisions (owner).**
  - **Storage:** the table `evidence_strip`, migration `0109`, copied by project copy.
  - **Strict room:** every camera of a web follow-on, the two end cameras included, stays inside the strip. Otherwise the pair gives `no_room` (§4.4).
- **Backend** (`backend/app/`).
  - `db/models.py` and `db/migrations/versions/0109_evidence_strips.py`: `EvidenceStrip` has project, import, piece and partner (all cascade), plus `path`, `sha256`, `image_px`, `box`, `partner_box`, `partner_diff` and `created_at`. It is unique on (piece, partner) and indexed by import.
  - `services/evidence_checks.py`: `StripCheck`, `PieceCheck.strips` and `_check_strips`. The checks mirror the tool's `validate`: name, file, hash, PNG size, width, height within `STRIP_MAX_SCREENS`, boxes, `partner_diff`, and a usable web partner in the claim with the same `final_url`, viewport and image SHA-256. The junction is then measured again on both pieces' own images, at their recorded rows, as the mean grey difference within `JOIN_MAX_DIFF`. A failing strip gives the warning `strip_dropped` and the piece stays usable.
  - `services/evidence_import.py`: strip files are read with the piece's files (within `MAX_IMAGE_BYTES` each, counted in the budget) and stored like slots, reusing earlier copies by (png, SHA-256). The rows are written after the items. Strips stay out of `item_key` and out of `capture`.
  - `services/project_copy.py`: a `TableSpec` for `evidence_strip`, whose path is copied.
  - `services/evidence_continuity.py`: `Strip`, `Piece.strips` and `strip_between`, which finds the strip on either piece (with its boxes swapped when it is on the partner). A web pair with a strip gives `Join(..., "web_strip", strip_sha256)`.
  - `services/evidence_clip_layout.py`: `_shared_placement` (the arithmetic `pdf_page_placement` had), `web_strip_placement` and `Placement.exact_room`. `follow_plan` tests the strip alone for a web pair. The plan's context is the placement's, which for PDF is the same box as before. `_shift_inside` moves a middle camera of the move back into the room (owner, after the first checks below).
  - `services/evidence_clips.py`: `shot_state` loads the strips of the drawn pieces, and `follow_placement` places the partner for the room test (through the strip or the page). The look's `follows` gains `strip` only for a web pair, so PDF looks are unchanged.
  - `jobs/render_evidence_clip.py`: `_follow_strip` reads the strip by its SHA-256 and the pair, in either direction, and it becomes the clip's context. A missing strip says: import the round again, then plan the shots again.
  - `services/story_pipeline_targets.py`: the `no_strip` note now names the fix (capture the later piece again), and a web `no_room` says the move would leave the strip.
  - `DATABASE_STRUCTURE.md`: section 4.107 and the update note.
- **Checks run.** All of them ran on copies of the database and of the round folders under `/tmp` (deleted afterwards), in one-off containers. Nothing in the running app was touched, and no paid call was made.
  - **Migration:** upgrade, downgrade and upgrade on a copy. `alembic check` shows only the FLOAT and REAL drift that every float column already has.
  - **Version 2 rounds:** the real rounds of projects 91, 92 and 94 (186 items) imported again give items identical to their newest stored imports, no strips, and `no_strip` for web pairs. The one difference is the `tool` name, which `visio-` imports now store as `vision-evidence-capture`. That comes from the rename commit, not from CNT-005.
  - **Version 3 rounds** (`docs.python.org/3/tutorial/controlflow.html`, three quotes in one claim):
    - landscape: strips of 1.7, 2.0 and 2.7 screens;
    - portrait: strips of 1.9, 2.2 and 3.2 screens;
    - every strip had difference 0.0 and was stored with its file.
    - **A partner's image changed by hand** (with its hash fixed) drops both strips that name it: "e1's image changed after the strip was made."
    - **A strip's pixels inverted** (with its hash fixed) is dropped by the second measure (246.1 against the limit of 4).
    - **Item keys and captures are the same** whether the strips are kept, dropped or removed from the round.
  - **Joins before the camera shift:**
    - landscape e1 to e2 joins as `web_strip` in both orders (the strip is stored on e2), and gives `no_strip` without strips;
    - landscape e2 to e3 and e1 to e3 give `no_room`;
    - no portrait pair joins (see the camera shift below).
  - **Render** (the real handler and the current motion code, on an internal network): a landscape lead and follow-on web pair.
    - Exact frames: 96 and 120.
    - Cut difference: 0.49 of 255.
    - The frames across the move show the page, with no dark band.
    - The request was 1.4 MB, sent as PNG.
  - **PDF unchanged:** a one-page PDF pair (page 1 of arXiv 1706.03762) gives the same decisions, placements and follow-on plans as `HEAD` at 72, 120 and 240 frames, apart from the new field `exact_room: false`. Its render has exact frames, a cut difference of 0.61 and no `strip` in its look.
  - **Identity:** a fresh copy of all projects gives the same shot clips state, looks and plans with `HEAD` and the new code. The only differences are two board notes that use the new `no_strip` text. No real pair joins.
  - **Project copy:** a copy of project 94 with 6 strips gives 6 strips with the same pairs, values and hashes, their files in the new project's folder, and the piece, partner and import ids remapped together. Project copy still refuses projects with `evidence_clip`, speech audio or voice recording rows, as before CNT-005, so those rows were removed on the throwaway copy first.
  - **Ruff:** `ruff check` (only the known E501 in `lab_deletion.py`) and `ruff format --check` pass.
- **The camera shift (owner, after the first checks).**
  - **Why.** `follow_plan` (CNT-002) centred each camera of the move on the straight line between the two end cameras and never moved it back into its room. A strip is exactly one screen wide, so a wide camera in the middle of the move poked out of it sideways:
    - landscape pairs more than about one screen apart overhung by 35 to 63 px of 2560;
    - in portrait, even two one-line quotes overhung by 74 px of 1440.
  - **Change.** `_shift_inside` moves each such middle camera the shortest way back into the room. The end cameras are never moved, so the cut and the hold are unchanged.
  - **Checks run** (again on copies under `/tmp`, deleted afterwards):
    - **Random one-page PDF pairs against `HEAD`** (4,000, both orientations, 60 to 240 frames): all 3,654 plans that `HEAD` makes are identical, none is lost, and 346 pairs that `HEAD` refused now join.
    - **Random web strips** (3,000, 1.05 to 6 screens): 1,568 join, and every camera of each is inside its strip.
    - **The real round, landscape:** all six pairs of e1, e2 and e3 now join, in both orders.
      - e1 to e3 renders with exact frames and a cut difference of 0.50; its widest camera fills the strip exactly.
      - e2 to e3 renders with exact frames and a cut difference of 0.65.
    - **Portrait:** two one-line quotes 1.9 screens apart join in both orders, and render with exact frames and a cut difference of 0.56. The frames across the move show only page.
  - **Still refused (owner's strict room):** in portrait, a quote of two or more lines has an end camera wider than its own screen, so its pairs give `no_room`. Such a quote is shown as today, without a join.

### CNT-006 — PDF pieces on neighbouring pages

**Status:** Completed

**Objective.** Two PDF pieces on neighbouring pages join, with the camera scrolling from one page to the next (§4.3).

**Current state.** After CNT-003, PDF pieces join only on one page. Each piece's context is its own page.

**Scope.**
- `evidence_continuity`: the `pdf_pages` rule, with at most `PDF_MAX_PAGES_APART` (1 by default: the next page).
- `render_evidence_clip`: the page stack drawn from the stored PDF with `pypdfium2`, at the context's DPI, with a gap between pages.
- `evidence_clip_layout`: the stack placement, and the badge's page number changing at the middle of the move.
- **Planning decides:** the gap; the DPI against the request limits; the page limit.

**Out of scope.** Pages further apart. Rotated pages (the tool refuses them already).

**Dependencies.** CNT-003.

**Expected outcome.** A quote at the bottom of page 4 and one at the top of page 5 play as one scroll across the page break.

**Verification criteria.**
- Sample cases on the rule.
- A throwaway render in both orientations, with frames at the cut and across the page break looked at.
- Standard checks.

**Completion checklist.**
- [x] Rule and page stack
- [x] Checks above

**Completion notes.** Done 2026-12-07. No migration (head revision stays `0109`), and no new table, column, job type, setting or timeline key. No real project has a PDF pair on neighbouring pages, so nothing renders differently today.

- **Planning decisions (owner):**
  - the stack is made from the two pieces' stored page images, not drawn from the PDF with `pypdfium2` as the scope said, so no PDF is read;
  - the gap is 2% of the page width.
  - Defaults: `PDF_MAX_PAGES_APART` 1; both orders join; pages of different widths give `no_world`; clamped boxes stay refused. See §4.3.
- **Backend** (`backend/app/`).
  - `services/evidence_continuity.py`:
    - `PDF_MAX_PAGES_APART`;
    - `_page` now takes only a positive whole number;
    - rule 4 lets pages up to the limit apart through the clamp check and then `pdf_pages_placement` (`no_world` when it gives None);
    - `pdf_source` says `pdf_page` or `pdf_pages`, and `decide` uses it.
  - `services/evidence_clip_layout.py`:
    - `PAGE_GAP_SHARE`, `Placement.partner_page`, `pdf_pages_placement` and `_page_cover`;
    - `Follow` gains `page_frame` (half the move), `backdrop` (the lead's end camera) and `cover`, all None for the other sources.
  - `services/evidence_clips.py`:
    - `follow_placement` places a pair on two pages through the stack (the `no_room` test);
    - `resolved_for(..., lead_page=)` writes `follow.lead_page`, `page_frame`, `lead_backdrop` and `page_cover` only for a stack.
  - `jobs/render_evidence_clip.py`:
    - `_follow_partner` accepts `pdf_pages` and needs both page images;
    - `_follow_layout` also gives back the partner's page;
    - `_cut_context` is split around `_cut_picture`;
    - `_page_stack` builds the stack, and `_prepare_pictures` cuts the clip's context from it.
    - The lead's own context crop is cut from its stored page as before.
  - `services/story_pipeline_targets.py`:
    - a join note "continues from shot s4 on a neighbouring page of the same PDF". The plan said "the next page", but the lead may be on the page after.
    - `pages_apart` now reads "the quotes are more than 1 page apart".
- **Motion.**
  - `props.ts`: `follow.lead_page` with `page_frame` (both or neither), `lead_backdrop` and `page_cover` (only with `page_frame`).
  - `Evidence.tsx`:
    - the badge shows the lead's page until `page_frame`;
    - the lead's layer lies on a background box at `lead_backdrop`;
    - a background box over `page_cover` fades in from `page_frame` to the end of the move.
  - A clip without these keys draws as before.
- **Two additions to the plan, both found by the renders** (§4.4, "Page stacks"):
  - **The lead's backdrop.** Without it the cut differed by 28 to 116 of 255: the lead clips' cameras went past their page into background, and the stack showed the other page there.
  - **The page cover.** Without it the hold showed the other page where a plain clip of the piece shows background. The chain rule of §4.2 (a follow-on clip ends like a plain clip) would then break for a third shot.
- **Checks run.** Throwaway scripts (not kept). The pair came from a stored Letter PDF (an ICLR paper), captured with the capture tool: a quote at the bottom of page 3 and a one-line quote at the top of page 4. Rendering used a one-off backend container (the new `app` mounted read-only) and a throwaway motion image built from the current code, on its own internal network with the compose lockdown. The identity check ran on a SQLite backup copy of the live database (migrated to `0109` on the copy). Everything was removed afterwards, and the running app was not touched.
  - **Rule:** next page and page before join as `pdf_pages`. Two pages apart and a missing page give `pages_apart`. Pages of different widths (render scales that disagree with the crops) and a clamped box give `no_world`. One page still gives `pdf_page`, and a too short follow-on gives `too_short`. Both orientations.
  - **Placement against the stack:** B's page sits exactly at `B.ctx`. A's page lands 0.08 to 0.52 context pixels from its placement, within the one pixel the plan allowed.
    - A shift search of the pieces' own images against the stack puts the rest of the difference down to the capture tool's rounding of the crop origin, which plain clips already have.
  - **Renders** (1920 x 1080 and 1080 x 1920, both orders, a 96-frame lead and a 120-frame follow-on):
    - exact frame counts;
    - cut differences of 0.30, 0.37, 0.26 and 0.54 of 255;
    - the follow-on's last frame against a plain clip of the same piece: 0.34, 0.20, 0.47 and 0.19;
    - the badge changes page between the frames around `page_frame`;
    - requests of 0.9 to 2.3 MB, as PNG.
    - Frames across the move show both pages and the gap, with no seam inside a page.
  - **Identity:** projects 91, 92 and 94, with `PDF_MAX_PAGES_APART` 0 (the rule before) and 1, give identical shot states, looks and board notes. Their 3 PDF items all have whole-number pages. The reasons are unchanged: `other_source` 8, `split` 13, `no_strip` 2.
  - `ruff check` reports only the older E501 in `app/services/lab_deletion.py`; `ruff format --check` passes; `npm run typecheck` in `motion/` passes.
- **Not checked.** A real project with such a pair, and a chain of three shots across two pages rendered end to end. The end-against-plain measure above covers the chain rule. This waits for CNT-007.

### CNT-007 — Owner review on real projects

**Status:** Not Started

**Objective.** The owner judges the result on real material and tunes it.

**Scope.**
- With the real app rebuilt, render copies of:
  - a project with PDF pieces on one page;
  - a project whose round the owner has captured again with tool version 3, with two or three pieces of one article.
- The owner notes the feel and tunes the move's length, the highlight fade (Q-C1), the evidence sound (Q-C2) and the distance limit (Q-C3). The agent records the results and updates §3.

**Dependencies.** CNT-003, CNT-005.

**Completion notes.**

---

## 7. Progress tracking

Follow §7 of `Evidence_layer_implementation_phases.md`: when a phase changes status, update its **Status** line in §6, its row in the §5 table and the **Progress snapshot**, and add a row to Appendix A. Write the **Completion notes** before marking a phase Completed. If a decision or the design changes, update §3 or §4 too.

---

## 8. Open questions and risks

### 8.1 Open questions

| ID | Question | Default until answered |
|----|----------|------------------------|
| Q-C1 | Does the first highlight stay on while the camera leaves it? | No: it fades out during the move. |
| Q-C2 | Does the evidence sound play on a follow-on shot? | No: the document is already on screen. |
| Q-C3 | How far apart may two web quotes be? | 6 viewport heights (`STRIP_MAX_SCREENS`). |
| Q-C4 | How long is the move? | 0.8 s plus 0.15 s per screen, at most 1.8 s. |
| Q-C5 | Do web pieces of one page join across two claims? | Not in this document: strips are made within one claim. PDF pieces on one page join across claims already (CN-1). |
| Q-C6 | Does a shot that comes back to a page after a presenter shot start where the page was left? | No: only directly adjacent shots join. |
| Q-C7 | Past the distance limit, a fast scroll that skips the middle? | No: such pairs are shown as today. |
| Q-C8 | A switch to turn joining off for a project or a pair? | No switch. |

### 8.2 Risks

- **Pages that change.** Ads, rotating banners and A/B tests can make the partner look different in the later load. The junction check then refuses the strip and the pair is shown as today. On busy sites this may happen often. CNT-007 shows how often.
- **Pages that load as they scroll.** A strip several screens long gives more chances for the page to move while it is stitched. The strip is then left out; the piece is kept.
- **Large pictures.** A six-screen strip is about 22 million pixels (2560 × 8640 in landscape, 1440 × 15360 in portrait at the device scale). This is close to the tool's `MAX_IMAGE_BYTES` and the motion service's request limits. Shrinking by the widest camera and sending JPEG should keep it under them. **Checked in CNT-002** on synthetic strips: as JPEG, the requests were 24.1 MB (landscape) and 20.0 MB (portrait) of base64, and the motion service rendered the move in 12 s and 8 s. A real strip with photos may compress worse; CNT-005 sees real sizes. **CNT-005:** a real 1.7-screen strip of a text page went as PNG in a 1.4 MB request.
- **Clamped PDF boxes.** A crop wider or taller than its page has a clamped `context_box`, so the plain mapping is off for it. CNT-001 settles whether such a pair is refused, or its true box is rebuilt (the mapping then lives in CNT-002).
- **Capture time.** A later piece of the same page takes a few seconds more: about 0.2 s per stitched screen, plus finding the partner's quote again.
- **Too much motion.** Three pieces of one article become two scrolls in a row. The move is short, it eases, and the hold stays at least 1.0 s. The owner tunes this in CNT-007.
- **Older rounds.** Web pieces captured before tool version 3 never join until the owner captures the later piece again. PDF pairs on one page work without that.

---

## Appendix A — Progress log

| Date | Phase | Change |
|------|-------|--------|
| 2026-12-07 | — | Document written. |
| 2026-12-07 | CNT-001 | Completed: pure `evidence_continuity.py` (`Shot`, `Piece`, `Join`, `NoJoin`, `decide`). Rule 4 has three reasons: `no_world`, `pages_apart` and `no_strip`. Clamped PDF boxes are refused (owner). `no_room` is a caller-given test that passes by default until CNT-003 wires CNT-002's. No migration and nothing rendered differently. Verified with 25 throwaway sample cases and ruff. |
| 2026-12-07 | CNT-002 | Completed: `pdf_page_placement`, `follow_plan` (per-frame cameras, owner), the follow-on pictures in the render job and the motion drawing. The lead's own context crop is sent too, because the browser rounds picture sizes. The width curve is a log-space blend, so it never overshoots. Cut differences 0.25 to 0.90 of 255 on real and same-page synthetic pairs. Plain clips are byte-identical in 1,047 cases. A six-screen strip goes through as JPEG. §4.4 updated. Nothing wired yet (CNT-003). |
| 2026-12-07 | CNT-003 | Completed: `shot_state` decides joins per scene (real `no_room` from `follow_plan`), the look and inputs carry `follows`, the render job reads the partner, the timeline's evidence entry has `follows`, a follow-on shot shares its lead's run (no transition) and has no evidence sound, and the evidence step's board notes name joins and same-document reasons (owner: step notes only, no `other_source`). No migration, timeline version 6. Identity check on a copy of all 3 projects: identical apart from `join_note`, and no real pair joins yet. A real-handler render of a one-page PDF pair: exact frames, cut difference 0.45. A whole-story render with a joined pair waits for a real project (CNT-007). |
| 2026-12-07 | CNT-004 | Completed: the capture tool (version 3) makes a strip for a later web piece of the same page in a claim. Settled: no margins and device scale (owner), PNG over 20 MB left out, mean grey difference within 4, alignment from the first quote line plus a 4-pixel search, no text comparison. Never fatal. Strip files are tidied on store and remove. `validate` and `draw` know strips. The skill learns the notes, and §4.5 of the evidence contract has the `strips` entry. Checked on throwaway rounds in landscape and portrait (1.0 to 6.0 screens, difference 0.0). A single capture is identical to `HEAD` apart from the version. A live changing page could not be reached on this network. Open for CNT-007: the mean misses a changed banner-sized region. |
| 2026-12-07 | CNT-005 | Completed: migration `0109` adds `evidence_strip` (owner), copied by project copy. The import checks strips as the tool does, measures the junction again, and stores them (a failure is the warning `strip_dropped`; item keys do not change). Web pairs with a strip join as `web_strip` in either order, and their clip moves over the strip, every camera inside it (owner: strict room). Checked on copies: version 2 rounds import as before; a version 3 round stores its strips and drops tampered ones; a landscape web pair renders with exact frames and a cut difference of 0.49; PDF and all real projects are identical to `HEAD` apart from the new `no_strip` note. Then (owner) a middle camera of the move that would leave its room is shifted back into it. Every plan `HEAD` makes is unchanged (3,654 random PDF pairs), some PDF pairs refused before now join, and all landscape pairs of the sample round join. Portrait pairs join when both quotes are one line long; longer portrait quotes still give `no_room` under the strict room. |
| 2026-12-07 | CNT-006 | Completed: PDF pieces at most `PDF_MAX_PAGES_APART` (1) pages apart join as `pdf_pages`, in either order. The clip moves over a stack of the two pieces' stored page images with a 2% gap (owner: stored pictures, small gap). Pages of different widths give `no_world`. The badge changes page halfway through the move. Added after the renders: a background backdrop under the lead's picture, and a cover that fades the other page out so the clip ends like a plain clip (chains keep working). No migration. Checked on copies: rule cases; renders in both orientations and orders with exact frames, cut differences 0.26 to 0.54 and ends 0.19 to 0.47 from a plain clip; real projects identical to the rule before. §4.3 and §4.4 updated. |
