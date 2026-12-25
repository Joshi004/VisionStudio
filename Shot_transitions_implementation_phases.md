# Vision Studio — Split Screen and Transition Phases

When a graphic and evidence land on the same words, the screen is split **only while both are on**. Whichever of them is alone fills the screen, and the change between full screen and split is animated, so the viewer sees one picture making room for another and never a jump. Cuts between two **artificial** pictures (graphics, evidence, page, PDF and photo footage) get a short animation too: a push from graphic to graphic gives a sense of one continuous canvas, and a different move marks the step from a graphic to its proof. Any cut that touches the presenter, B-roll or a sound bite stays a plain cut.

Today a split stretch is drawn from the first member's start to the last member's end, so one half is often empty for seconds (§2). This document replaces that rule (OV-7) and adds the transitions.

- The conventions of `Implementation_phases.md` (§3.3 to §3.5, §6), `Evidence_layer_implementation_phases.md` and `Graphic_overlays_implementation_phases.md` apply unchanged. Table and column details go in `DATABASE_STRUCTURE.md`. The newest migration when this was written was `0108`.
- Written 2026-12-07, from a design discussion with the owner.

---

## How to use this document

Use the Opus → Sonnet workflow of `Evidence_layer_implementation_phases.md` ("How to use this document"), with this document's name and the prefix **TRN-**. Every phase has the same fields: Objective, Current state, Scope, Out of scope, Dependencies, Expected outcome, Verification criteria, Completion checklist and Completion notes. Items marked **Planning decides** are left open on purpose and must be settled in the plan.

**Owner phases** (TRN-006) are done by the owner. The agent prepares the steps, runs nothing destructive and no paid call (no H3 clip, no model call on a real project) without the owner's explicit go-ahead, and records the results.

### Why some phases can run in parallel

- **No migration is expected.** The drawing variant of TRN-005 lives in `shot_graphic.inputs`, and the moves of TRN-004 live in `evidence_clip.inputs`. If planning finds a column is needed, only TRN-005 adds one.
- **Two tracks.** Transitions at cuts (TRN-001 → TRN-002) touch the render plan and stage 1 only. The split rework (TRN-003 → TRN-004) touches split stretches, evidence clips and the motion service. They meet in TRN-005.
- **The decisions are pure.** `visual_track.py` (TRN-001) and the phases of `split_stretches.py` (TRN-003) need only times and kinds, so both can be built and checked on sample cases before any render.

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

1. never sees an empty half of a split screen: the screen is split only while both a graphic and evidence are on;
2. sees whichever of them is alone full screen, with nothing squashed, stretched or cut off;
3. sees each change between full screen and split as a short, smooth move;
4. sees a short animation at every cut between two artificial pictures: one kind for graphic to graphic (continuity), another for a graphic and evidence, page, PDF or photo;
5. sees a plain cut whenever the presenter, B-roll or a sound bite is on either side;
6. hears no new sound for any of this;
7. gets the same frame count, voice, music and sound effects as today: only pictures change.

A project with no artificial picture next to another renders exactly as today.

---

## 2. Current state

**What the owner saw.** When evidence starts before the graphic that meets it, the graphic half of the split is empty until the graphic's words arrive. The same happens in reverse at the end of a stretch.

**Why, in the code.**

- **One stretch over the union.** `split_stretches.find` (`services/split_stretches.py`) joins every overlay and evidence member that strictly overlap into one `Stretch`, running from the earliest start to the latest end. This is OV-7: "the layout never changes in the middle of a sentence".
- **Members stretched back.** `_segments` draws each member from its own start up to the next member's start, and draws the first member from the stretch's start. So a graphic is drawn before its words. Its beats stay on its words (`shot_graphics._prepare_overlay`, `shift_s`), so its first seconds show only the background.
- **One size per graphic.** A graphic in a stretch is resolved and written for the panel's shape: the write job gets `orientation = panel_orientation(...)`, which is portrait for a 960×1080 landscape panel. A `shot_graphic` row holds one `resolved`, one hash and one video. `_attempt`, `_engine` and `_used` pick one video per `(scene, shot, brief, engine)`.
- **Evidence has two clips.** An evidence shot in a stretch plays its own full-frame `PURPOSE_SHOT` clip as the base shot. The `split` clip is laid over it, and each clip runs its own wide → zoom → sweep timeline.
- **Nothing moves.** `render_commands.Overlay` has a fixed `x`, `y`, and `_picture_graph` lays each overlay with a constant `overlay=x:y`.
- **Hard cuts.** Stage 1 trims each shot alone, one after the other (`render_story._render`). The concat demuxer joins them (`final_encode_args`, `premaster_mix_args`). Nothing animates a cut.
- **The render cannot see what is on screen.** The timeline has no `kind` on a shot: it is implied by `graphic_id`, `evidence_clip_id`, `soundbite`, `placeholder` or only `take_id`. Footage `kind` is written (`story_render_plan.py`, footage entry) but not parsed into `FootageOverlay`. Many artificial-to-artificial changes are not shot cuts: overlays, footage and split segments start and end in the middle of shots.
- **The motion service cannot read video.** No composition uses `Video` or `OffthreadVideo`, and the container is read-only on an isolated network. Compositing drawn clips together therefore stays in FFmpeg (stage 1).

---

## 3. Decisions

| ID | Decision |
|----|----------|
| TR-1 | **Split only while both are on screen.** The member that is alone is full screen. Every change between full screen and split is animated. Replaces OV-7. |
| TR-2 | **Animate only between two artificial pictures.** Artificial: a graphic shot, a graphic overlay, an evidence shot, a split stretch, and footage of kind `page`, `pdf` or `image` (owner, 2026-12-07: photos count). Natural: a take (presenter or B-roll), a sound bite, video footage, a placeholder. A cut with a natural picture on either side is a plain cut. |
| TR-3 | **Inside the frames there are.** A transition uses frames the timeline already has. The frame count, the voice, the music and the sound effects do not change, and the pre-master audio is bit-identical. |
| TR-4 | **Nothing is scaled unevenly.** Evidence reframes with its camera, which always has the shape of its panel. A graphic is drawn at each shape it is shown at, from one source, and is only ever scaled evenly for the few frames of a move. |
| TR-5 | **A small set of moves.** About 10 frames (0.42 s at 24 fps), eased in and out:<br>• graphic → graphic: **push** (one canvas sliding on);<br>• graphic → evidence, page, PDF or photo: **slide up** (the new picture comes up over the held outgoing frame, like a document laid on top);<br>• evidence-like → graphic: **slide in** from the graphic's side (right in landscape, top in portrait);<br>• evidence-like → evidence-like: **push**.<br>At its outer edges a split stretch counts as evidence-like (owner, TRN-001 planning): graphic → split is a slide up, split → graphic a slide in. Since TRN-003, an edge where the stretch's graphic is alone counts as a graphic instead (a push from or to a graphic).<br>Directions follow the orientation: a split's graphic side is right in landscape and top in portrait. |
| TR-6 | **No transition sound** (owner, 2026-12-07). The existing graphic and evidence sounds stay as they are. |
| TR-7 | **No flicker.** Minimum alone time 1.5 s: a shorter alone part joins the split, which is today's behaviour for that end. Minimum split 2.0 s: a shorter overlap makes no stretch, so the overlay covers the evidence full screen as in OVL-005, with TR-5 moves at its edges. A gap shorter than 1.5 s between two overlaps stays split. A move is put on the nearest gap between words within ±0.3 s. **Planning decides** the exact values. |
| TR-8 | **One source, two shapes.** A graphic shown full screen and in a panel is never written twice from scratch. A component is one piece of code drawn at both sizes. A blocks scene keeps its blocks, and the model gives only a second region map. The motion checks prove that both drawings show the same texts (§4.5). If that fails after repairs, the graphic is drawn once at panel size and shown centred while alone (the **centred panel**). |

---

## 4. Design

### 4.1 How it works

```
built timeline (shots, overlays, footage, split evidence)
 -> visual track: the top full-frame picture over time, artificial or natural          TRN-001
 -> transitions at each change between two artificial pictures (TR-5)                  TRN-001
 -> stage 1, pass 2: shots holding a transition written again with the move            TRN-002

overlays + evidence shots + cards
 -> split stretches with phases: graphic alone | split | evidence alone (TR-7)         TRN-003
 -> evidence clip: one clip for the member, its panel easing between full and half    TRN-004
 -> graphic: a full variant and a panel variant from one source (TR-8)                 TRN-005
 -> render: the variants and the evidence clip moved together at each change           TRN-005
```

### 4.2 The visual track (`services/visual_track.py`, pure)

- **Input:** the entries the render plan has built, in story frames:
  - the shots, with a kind worked out from their keys (`graphic`, `evidence`, `soundbite`, `placeholder`, `take`);
  - `graphic_overlays` (full screen unless split);
  - `split_evidence`;
  - footage overlays with their `kind`.

  Evidence cards are not full frame, so a card over a take counts as the take (natural).
- **The top picture at a frame**, top first:
  1. a full-screen graphic overlay;
  2. a split stretch;
  3. footage;
  4. the shot.

  This is the stacking order of stage 1 (`render_story._render`: footage under callouts, cards, split evidence, then graphic overlays).
- **`runs(...)`** gives `Run(start_frame, end_frame, layer, layer_id, artificial)`. Two neighbouring pieces of the same layer join into one run: montage pieces of one footage part are kept apart, because each is its own picture.
- **`transitions(runs, fps)`** gives `Transition(frame, kind, frames, from_layer, to_layer)` at each boundary between two artificial runs, using the TR-5 table.
  - A boundary inside a split stretch (TRN-003) is not a transition here; TRN-004 and TRN-005 move it.
  - `frames` is at most a third of the incoming run.
  - No transition when the incoming run is shorter than 12 frames.
  - A transition never crosses the end of the shot it starts in, so it is shortened to fit.

### 4.3 Transitions in the render (stage 1, two passes)

- **Pass 1** trims every shot as today.
- **Pass 2**, for each shot that holds one or more transitions:
  1. **The held frame.** The frame just before the transition is taken from the pass-1 file that holds it, as a PNG (`ffmpeg.extract_frame`, the render's own `trim=start_frame=k:end_frame=k+1`). It may be the same shot (a change in the middle of a shot) or the shot before (a cut). Every held frame comes from a pass-1 file, never from one already written again.
  2. **Write again from the pass-1 file** (owner, TRN-002 planning). `render_commands.transition_args` reads the trimmed shot, lays one `TransitionStep` for each transition over its picture, and writes it with the parameters of every trimmed clip. `trim_args` and `placeholder_args` are not changed, and a hidden placeholder works like any shot.
  3. **Swap.** The new file replaces the pass-1 file in the concat list.
- **The moves** are `overlay` filters with per-frame `x`/`y` expressions and a cubic ease (`eased_progress`), over a black canvas the size of the output. The frame number is worked out from the frame's time, `round(t*fps)`, because `overlay`'s own `n` counts from 1 in `x`/`y` and from 0 in `enable` (FFmpeg 8.0):
  - **push:** the held frame goes out to the left while the new picture comes in from the right after it. Both places come from one whole-pixel offset, so the canvas never shows;
  - **slide up / slide in:** the new picture moves in over the held frame, which stays still;
  - **crossfade** (spare): not built, as no kind uses it.
- **Sound.** The sound of the pass-1 file is copied (`-c:a copy`), so the audio is bit-identical by construction (TR-3).
- Working from finished pixels means the outgoing picture can be anything: a shot, an overlay, a split, footage.

### 4.4 Split stretches with phases (`services/split_stretches.py`)

- `find` keeps joining members as today. Each `Stretch` gets:
  - **`phases`:** a list of `Phase(start_s, end_s, layout)`, with layout `split`, `graphic_alone` or `evidence_alone`;
  - **`moves`:** `Move(at_s, from_layout, to_layout)`, built with the TR-7 rules.
- **New refusal `too_short`:** the overlap is under the minimum split. No stretch is made, and the overlay stays full screen over the evidence (OVL-005).
- **The outer span is unchanged**, so callouts stay dropped in it (`graphic_spans`) and footage stays out of it (FT-12).
- **Segments** (as built in TRN-003).
  - On the graphic side, each overlay is one segment, drawn over the window of graphic phases it is in (a run of `split` and `graphic_alone`): the first from the window's start, each held until the next starts, the last to the window's end. `Segment.pieces` cuts it by layout. So an overlay is drawn from its own words, except when a short evidence lead (under the minimum alone time) joins the split.
  - On the evidence side, a card is drawn over each `split` phase only, by the same rule. A card in two split phases has two segments (`part` 2 gives the id `{stretch}:{source}#2`).
  - An evidence shot is one segment over its whole span (TRN-004): its own span, plus the split time it is held for, kept inside its run of evidence phases and out of every card's span. `Segment.pieces` cuts it into `split` and `evidence_alone`, and its split clip eases its panel between full screen and its half at each change. A card that is alone stays a card over its shot, and its change to the split is a plain cut (Q-T3).
  - A card is drawn only in the stretch (`absorbed_card_ids`) when its whole span is inside split phases. Otherwise it stays a card, and the opaque split clip covers it during the split (Q-T3).
  - Two overlays over one evidence shot with a short gap (TR-7) keep today's rule for the gap: the first is held until the second starts.
- **In the timeline**, the optional key `split_stretches` holds each stretch's span, phases and moves in story frames, and an overlay with an alone part has `pieces` (layout, place and plate). The visual track sees a stretch's whole span as one `split` run, so no transition is drawn inside it.

### 4.5 One source, two shapes (TR-8)

- **Component engine (`generated_component`).**
  - When an overlay has an alone phase in a stretch, the write is told both sizes, full and panel, and lays out from `width` and `height`. One piece of code means the same elements, texts, numbers, colours and beat times at both sizes. Only the layout differs.
  - The motion checks (`POST /checks`, `motion/src/server/checks.ts`) run at both sizes. They already give the text on screen at each frame drawn. At every check frame the words on screen (lower case, line breaks ignored) must be the same at both sizes. If they are not, or a check fails, the write job's repair loop runs, with the `graphics_component_repairs` budget.
- **A component that already exists** for one shape gets a **second-shape write**. The model gets its code and is asked to add the other shape without changing what is shown. The check also compares the texts at the original size against the original drawing's.
- **Blocks engine (`remotion_blocks`).** The scene's blocks, texts and beats are kept. The model returns only a region map, `{block id: [col, row, col, row]}` on the 12 × 12 grid, for the other shape. Code checks that the ids are the same set and the regions are valid.
- **Fallback, the centred panel.** If the two-shape write fails after repairs, the graphic is drawn once at panel size. While alone it is shown centred over a full-frame plate of the background colour it was drawn with, and at the change the plate fades while the panel glides to its side (TRN-005; TRN-003 cut). The board says so on the graphic's card and in the graphics step's warnings.
- **The move** (TRN-005) happens inside the split phase. Into it, the full drawing shrinks evenly toward the panel and fades out over the panel drawing, in its first `MOVE_S`; out of it, the same backwards in its last. The render lays the moving drawing one frame at a time, each frame with a fixed size, opacity and place from the eased progress.

### 4.6 What runs again

| Change | What runs again |
|--------|-----------------|
| TRN-001, TRN-002 land | Renders only (the timeline gains `transitions`). No clip, no graphic, no model call. |
| TRN-003, TRN-004 land | The split evidence clips of every stretch (new spans in TRN-003, new look key `moves` in TRN-004): motion renders only. In TRN-003 also the overlays in stretches (new spans, made again from their input with no model call) and the card clips of cards that are no longer drawn only in a stretch. |
| TRN-005 lands | A graphic with an alone phase in a stretch: one second-shape write or region map (a model call) and its full-screen drawing, when Make the graphics or a run asks for it. A new component is written for both sizes in its one write; a new blocks scene takes one more small call in its job. Every other graphic is unchanged. |
| A word timing changes | Moves inside a stretch shift: evidence split clips and graphic variants are drawn again, with no model call. |

---

## 5. Phase overview

| Id | Title | Kind | Hard dependencies | Status |
|----|-------|------|-------------------|--------|
| TRN-001 | The visual track and the transition plan | Code | — | Completed |
| TRN-002 | Transitions in stage 1 | Code | TRN-001 | Completed |
| TRN-003 | Split only while both are on screen | Code | — | Completed |
| TRN-004 | Evidence panel moves | Code | TRN-003 | Completed |
| TRN-005 | The graphic in two shapes from one source | Code | TRN-002, TRN-003 | Completed |
| TRN-006 | Owner review on real projects | Owner | TRN-002, TRN-004, TRN-005 | Not Started |

**Tracks that can run at the same time:**

- **Cuts:** TRN-001 → TRN-002.
- **Split:** TRN-003 → TRN-004.
- Both tracks meet in TRN-005.

Between TRN-003 and TRN-005 a graphic alone in a stretch uses the centred panel (§4.5), so the split rework can ship before the second-shape writes.

**Progress snapshot:** 5 of 6 completed (TRN-001, TRN-002, TRN-003, TRN-004, TRN-005).

---

## 6. Phases

### TRN-001 — The visual track and the transition plan

**Status:** Completed

**Objective.** The render plan says where each transition goes and which kind it is (TR-2, TR-5, §4.2).

**Current state.**
- The timeline has no shot kind and drops footage `kind`.
- Nothing in the plan marks a change between two pictures.

**Scope.**
- New pure `services/visual_track.py`: `runs` and `transitions` (§4.2).
- `story_render_plan._build` calls it after the overlay, split and footage entries are built, and writes the optional key `transitions` (`frame`, `kind`, `frames`, `from_layer`, `to_layer`). It is written only when there is one, so `TIMELINE_VERSION` stays 6.
- `_shift_timeline` shifts it for scene renders and drops transitions outside the scene's window.
- `render_story.py`:
  - `Transition` dataclass and `_parse_transitions`;
  - `FootageOverlay.kind` parsed.
- **Planning decides:** the exact length (8 to 12 frames) and the cut-off for a short run; whether two montage pieces of one footage part get a transition (default: yes, when both are artificial).

**Out of scope.** Drawing the moves (TRN-002). Changes inside a split stretch (TRN-003 to TRN-005).

**Dependencies.** None.

**Expected outcome.** A plan for a scene with a graphic shot followed by an evidence shot carries one `slide_up` transition at the cut. A plan where a take sits between them carries none.

**Verification criteria.**
- Sample cases on `transitions`: each pair of the TR-5 table; a take, a sound bite or video footage on either side gives no transition; a short incoming run; a change in the middle of a shot (an overlay starting over an evidence shot); a transition shortened at a shot's end.
- Identity check on a copy of the database: `story_renders.state` and `scene_renders.state` of every project, before and after. The only difference is the new key.
- Standard checks.

**Completion checklist.**
- [x] `visual_track.py`
- [x] Plan key, shift and parse
- [x] Checks above (the identity check on a database copy is left to the owner, see below)

**Completion notes.**

- **Module.** `backend/app/services/visual_track.py`, pure:
  - `runs(shots, overlays, splits, footage) -> list[Run]` takes the timeline entry dicts `_build` made;
  - `Run(start_frame, end_frame, layer, layer_id, artificial)`, with `end_frame` exclusive;
  - `transitions(track, shot_spans, fps) -> list[Transition]`, `kind_between(from_layer, to_layer)`, `entries(...)` (the plan dicts) and `shot_layer(shot)` (a shot entry's layer from its keys).
- **Layers** (constants of the module):
  - shots: `graphic_shot`, `evidence_shot` (EVD-016 split evidence shots included), `take`, `soundbite`, `placeholder`. A placeholder is checked first, because its entry may carry `soundbite`.
  - `graphic_overlay`: only overlays without `split`.
  - `split`: a whole stretch is one run, keyed `"{scene_id}/{stretch_id}"` from the `segment_id` of its `split_evidence` entries. Its `split` overlays join it. A split overlay whose evidence was left out (a scene render) is its own run.
  - footage: `footage_video`, `footage_image`, `footage_page`, `footage_pdf` (`FOOTAGE_LAYERS`, by kind). An unknown kind counts as video, so the cut stays plain.
  - `ARTIFICIAL` and `GRAPHIC_LIKE` are the sets the TR-5 table uses. Every other artificial layer is evidence-like.
- **Top picture.** Full-screen overlay, then split, then footage, then the shot. Inside a layer, the last entry in its list wins, as it is drawn last.
- **Kinds.** `push`, `slide_up`, `slide_in` (`visual_track.KINDS`).
- **Values** (the Planning decides items):
  - `TRANSITION_S = 10 / 24` (10 frames at 24 fps, 12 at 30);
  - `MIN_INCOMING_S = 12 / 24`;
  - `frames = min(default, incoming // 3, shot_end - frame)`, dropped under `MIN_TRANSITION_FRAMES = 4`;
  - two footage pieces of one montage are two runs, and get a `push` when both are artificial;
  - a split stretch is evidence-like at its edges (owner; noted in TR-5).
- **Plan.**
  - `story_render_plan._build` writes the optional `transitions` key (`frame`, `kind`, `frames`, `from_layer`, `to_layer`) after the overlay, split and footage entries.
  - `TIMELINE_VERSION` stays 6.
  - `_shift_timeline` moves `frame` and keeps only the transitions inside the scene, dropping the key when none is left. A scene render never has one at its first frame: it is built from its own scene only.
- **Render job.**
  - `render_story.Transition(frame, kind, frames, from_layer, to_layer)`, `_parse_transitions` and `Timeline.transitions` (empty without the key). A bad kind, a frame out of range or `frames < 1` raises `RenderFailed`.
  - `FootageOverlay.kind` is parsed (optional; one of the footage kinds when present).
  - Nothing reads the transitions yet: TRN-002 draws them.
- **Checks run.**
  - A throwaway script (not kept) ran 34 sample cases, all passing:
    - every TR-5 pair, including graphic → split and split → graphic;
    - a take, a sound bite, a placeholder or video footage on either side gives none;
    - a take between a graphic shot and an evidence shot gives none;
    - incoming runs of 11 frames (none) and 12 frames (4 frames);
    - an overlay starting in the middle of an evidence shot: `slide_in`, then `slide_up` back, shortened to 8 frames, a third of the 24-frame evidence run after it;
    - shortened at a shot's end (6 frames kept, 3 dropped);
    - two montage image pieces (`push`);
    - a stretch over two evidence shots as one run with nothing inside it;
    - overlapping overlays;
    - `build_plan` with a graphic shot then an evidence shot (one `slide_up` at frame 48), and with a take between them (no key);
    - `build_scene_plan` of a scene starting at 10 s (frame 48 after the shift);
    - `parse_timeline` with the key, without it, and with a bad kind, an out-of-range frame or zero frames (each refused).
  - `ruff format --check .` passes. `ruff check .` reports only one E501 in `app/services/lab_deletion.py`, which this phase did not touch.
  - `npm run lint` and `npm run typecheck` in `frontend/` pass. There is no API change, so no `gen:api`.
- **Not checked.**
  - The identity check on a copy of the real database was not run by the agent: it needs a snapshot of the owner's volume. Steps:
    1. Take a `sqlite3 .backup` of the running backend's database.
    2. In a throwaway container from the backend image, with the snapshot as `DATA_DIR` and the files folder read-only, dump as sorted JSON for every project: `story_renders.state`, `scene_renders.state`, and the built timeline (`build_plan`, and `build_scene_plan` for each scene). Do this once at the previous commit and once with this code.
    3. Expect the states to be identical, and the only timeline difference to be the new `transitions` key in projects with neighbouring drawn pictures. By construction, `state` does not read the timeline's keys, and the music placement hash reads only shots, narration and units.
  - Existing renders are not marked out of date. They gain transitions only when rendered again.

### TRN-002 — Transitions in stage 1

**Status:** Completed

**Objective.** The render draws the transitions of the plan (§4.3) without changing any timing or sound (TR-3).

**Current state.** Stage 1 trims each shot once. `_picture_graph` lays overlays at fixed positions.

**Scope.**
- `render_commands.TransitionStep` (held frame PNG, kind, local start frame, frames). `transition_args` draws the move steps over the pass-1 file (owner, planning: in place of `_picture_graph` trimming again), with an eased expression helper reused by TRN-005.
- `render_story._render`:
  - pass 2 (held frame from the pass-1 file, write again from the pass-1 file, swap in the concat list);
  - an assert that a transition stays inside its shot;
  - the temporary files added to `temp_paths`.
- Scene renders use the same code (`RenderSceneHandler`).
- **Planning decides:** the held frame when the outgoing clip has its own fade at its end (take the frame before the fade); the canvas colour behind a push (the theme background, or black).

**Out of scope.** Moves inside a split stretch.

**Dependencies.** TRN-001.

**Expected outcome.** A throwaway render shows a push between two graphic shots and a slide up from a graphic to an evidence shot, each about 0.4 s, with plain cuts next to takes.

**Verification criteria.**
- A render of a project copy before and after: the same frame count (ffprobe), and the same hash for the pre-master audio.
- Frames around every transition extracted as PNGs and looked at: no jump, no squashed picture, the outgoing picture held still.
- `transition_args` with each move on a test clip.
- Standard checks.

**Completion checklist.**
- [x] Move steps (`transition_args`, on the pass-1 file)
- [x] Pass 2
- [x] Checks above (the before and after render of a project copy is left to the owner, see below)

**Completion notes.**

- **Decisions** (the Planning decides items, and one owner choice):
  - **Pass 2 works on the pass-1 file** (owner). It does not trim again from the sources. The picture is encoded a second time for those shots only (`crf 12`, as pass 1), and the sound is copied, so it is bit-identical by construction.
  - **Held frame:** always the story frame just before the move. No full-frame drawn clip fades at its end today: only evidence cards fade (`CARD_FADE_S`), and a card is never the top picture. A model-written component that fades itself out stays a risk for TRN-006.
  - **Canvas behind a push:** black. The render has no theme, and the canvas never shows (see the push below).
  - **Directions:** push from the right in both orientations; slide up from the bottom; slide in from the right in landscape and from the top in portrait (`height > width`).
  - **Crossfade** (spare) not built: no kind uses it.
- **`render_commands`** (pure):
  - `TransitionStep(held, kind, at_frame, frames)`;
  - `frame_number(fps)` is `round(t*fps)`. `overlay`'s own `n` was measured on FFmpeg 8.0: it counts from 1 in `x`/`y` and from 0 in `enable`, which drew the frame before a move as the empty canvas. So `n` is not used;
  - `eased_progress(at_frame, frames, fps)`, cubic in and out, with `p = (frame + 1 - at_frame) / (frames + 1)`: the first move frame is already a step in, so the held frame is never shown twice, and the frame after the move is the finished picture;
  - `transition_args(src, dest, *, steps, frames, fps, width, height)`. For each step it builds: a black canvas (`split` and `drawbox ... t=fill`), then the held PNG (`-loop 1`, `enable` on the move's frames, `shortest=1`), then the shot's own picture, moved during the move and at 0, 0 everywhere else. The blend is in `yuv444`. Push places both pictures from one `floor(W*E)`, so they meet with no gap. Unknown kinds, steps outside the shot and overlapping steps raise `ValueError`;
  - `_trimmed_output_args(..., copy_audio=False)`: `-c:a copy` for pass 2, every other parameter as for a trimmed clip.
- **`render_story`:**
  - `shot_transitions(transitions, shot_frames)` places each transition in its shot, with its held frame `(shot, frame)`: the same shot for a change inside it, the last frame of the shot before at a cut. It raises `RenderFailed` for a transition crossing its shot's end, one at story frame 0, or one past the story (the "assert").
  - `_render`, after the trims: phase `drawing the transitions` (`phases.DRAWING_TRANSITIONS`), held frames with the existing `ffmpeg.extract_frame` (the same `trim` filter, so the plan's `held_frame_args` was not needed), `transition_args`, swap in `trimmed`. Every file goes in `temp_paths`. The time counts in `seconds.trim`.
  - Scene renders use the same code (`RenderSceneHandler` inherits `_render`).
- **Checks run** (throwaway scripts, not kept, on the local FFmpeg 8.0):
  - Synthetic 60-frame shots trimmed by `trim_args` in 1920×1080 and 1080×1920; `transition_args` with each kind at frames 10 to 19, and push with a second move (slide up, frames 40 to 47) in the same shot:
    - frame count identical (60), sound `pcm_s16le` 48 kHz stereo with the same MD5 as pass 1 in all six files;
    - PSNR against pass 1 per frame: only the move frames differ, every other frame is at 45 dB or more (the second encode);
    - contact sheets of frames 9 to 20 looked at: frame 9 untouched, eased moves, held picture still in the slides, frame 20 finished, the right direction in both orientations;
    - push seam measured by pixel: the held picture ends at column 1198 and the new picture starts at 1199 (`W - floor(W*E)`), with only 4:2:0 chroma bleed at the edge.
  - Across a cut: two trimmed shots, the held frame cut from the first with `ffmpeg.extract_frame`, a slide up at frame 0 of the second, joined with the concat demuxer: 96 frames, the first shot's last frame held still while the second comes up.
  - `shot_transitions`: a cut, a change inside a shot, unsorted input, and refusals for crossing a shot end, story frame 0 and past the story.
  - `ruff format --check .` passes. `ruff check .` reports only the E501 in `app/services/lab_deletion.py`, which this phase did not touch.
- **Not checked.**
  - The production image's FFmpeg is 7.1.5, and the checks ran on 8.0. The filters used (`split`, `drawbox`, `overlay` with `enable` and `t`) are old, and `t` is the frame's own time in both. Still, the first real render should be looked at.
  - The before and after render of a project copy was not run by the agent: it needs a snapshot of the owner's volume. Steps:
    1. Take a `sqlite3 .backup` of the running backend's database, and use it in a throwaway container from the backend image with the files folder read-only.
    2. Render the same project once at the previous commit and once with this code (a story render, no paid call).
    3. Compare: the frame count (`ffprobe -count_frames`) must be equal, and the pre-master audio must have the same hash. Hashing the final file's audio stream (`-map 0:a -f md5 -`) is enough, because only the picture of the shots changes.
    4. Extract the frames around every `transitions` entry of the timeline (`frame - 1` to `frame + frames`) and look at them.

### TRN-003 — Split only while both are on screen

**Status:** Completed

**Objective.** A split stretch splits the screen only while both members are on, and says where the layout changes (TR-1, TR-7, §4.4).

**Current state.** One stretch over the union; members are stretched back to the stretch start (§2).

**Scope.**
- `split_stretches.py`:
  - `Phase`, `Move`, `Stretch.phases` and `moves`;
  - the TR-7 rules, with moves on gaps between words (the scene take's word times, as `shot_plans._split_stretches` already has);
  - refusal `too_short` with its board text;
  - segments as in §4.4.
- Users:
  - `shot_plans._split_stretches` and `SceneEntry`;
  - `story_renders._overlay_source` and `_split_sources`;
  - `story_render_plan._overlay_entries` and `_split_entries` (entries carry `moves` and phases);
  - `shot_graphics._stretch_of` and segment spans;
  - `evidence_clips.split_state` frames;
  - pipeline board refusal notes (`story_pipeline_targets.py`);
  - the help text in `frontend/src/components/story/GraphicsPanel.tsx`.
- An evidence shot in a stretch is covered over its whole span by its split clip, which replaces the `PURPOSE_SHOT` base there, so the camera never jumps.
- Until TRN-005, a graphic alone in a stretch uses the centred panel (§4.5).
- Note in `Graphic_overlays_implementation_phases.md`: OV-7 replaced by TR-1.
- **Planning decides:** the TR-7 values; a card in a stretch (default: while alone it is shown as a card over its shot, and the change to split is a plain cut, because a take is on screen (TR-2)).

**Out of scope.** The drawn moves (TRN-004, TRN-005). EVD-016 callout splits, which stay as they are.

**Dependencies.** None.

**Expected outcome.** Project 94's `g2` stretch reports `evidence_alone → split → ...` with moves on word gaps, and no graphic segment starts before its words.

**Verification criteria.**
- Sample cases on `find`:
  - evidence first;
  - graphic first;
  - graphic ends first;
  - evidence ends first;
  - a short alone part;
  - a short overlap (`too_short`);
  - a short gap between two overlays;
  - two overlays over one shot;
  - a sound bite in the way.
- Identity check on a copy of the database, as OVL-007 did: `shot_plans.state`, `shot_graphics.state`, `scene_renders.state` and `story_renders.state` of all projects. Differences only in projects with a stretch, and only the expected ones.
- Standard checks.

**Completion checklist.**
- [x] Phases and moves
- [x] Users updated
- [x] Centred panel stand-in
- [x] Checks above (project 94 has no shot plan in the snapshot that was read, and the identity check on a database copy is left to the owner, see below)

**Completion notes.**

- **Decisions** (the Planning decides items, and one owner choice):
  - **Evidence alone until TRN-004** (owner): the evidence shot's own full-screen clip (or the card over its shot) shows, and the split clip covers only the split phases. Each change is a plain cut. A split clip over the whole shot would show an empty half until TRN-004 eases its panel.
  - **TR-7 values:** the Q-T1 defaults, `split_stretches.MIN_ALONE_S = 1.5`, `MIN_SPLIT_S = 2.0` and `SNAP_S = 0.3`. A gap between two splits is an alone phase, so it uses the same 1.5 s.
  - **Cards** (Q-T3 default): a card stays a card while it is alone. It is taken out of `SceneEntry.cards` only when its whole span is inside split phases.
  - **Stretch edges** (TR-5): an edge where the graphic is alone counts as a graphic in the visual track.
  - **The plate colour** is the background the graphic was drawn with (`inputs.resolved.theme.background` of its attempt), so it always matches the video. The dark palette's background is used when none can be read. The plan said the current theme; the recorded colour is safer, as the video may be from an older theme.
- **`split_stretches.find`** (pure):
  - `too_short` first: an overlay that shares under `MIN_SPLIT_S` with the union of the evidence it meets makes no stretch (board text "…on screen with the evidence for under two seconds…").
  - Raw phases from who is on; then smoothing, one change at a time on the shortest phase that is too short (an alone phase becomes `split`, a short `split` takes in its shorter alone neighbour), until none is; then each inner edge is snapped to the nearest word gap within ±0.3 s, as long as the edges stay in order.
  - `Phase`, `Move`, `Stretch.phases`, `moves`, `shot_ids`, `card_ids` (all members) and `absorbed_card_ids`; `Segment.pieces` and `Segment.part`. Segments follow §4.4. An evidence member that only grazes a split phase (by `SNAP_S` or less, the slack of a snapped edge) gets no segment there, unless nothing else is on.
  - `find(..., pauses)`: `shot_plans._pauses` gives the scene times of the take's word gaps, the same loop `_footage` used.
- **Users:**
  - `shot_plans`: `_split_stretches` takes the clock, and only `absorbed_card_ids` are removed from `cards`.
  - `shot_graphics` and `evidence_clips` read the new segment spans with no logic change. Overlays and split clips whose span changed go out of date and are made again with no model call.
  - `story_renders._overlay_source` builds `OverlayPiece`s: `split` at the panel, `graphic_alone` centred (whole even pixels) with the plate. `_stretch_sources` passes the phases.
  - `story_render_plan`: the overlay's optional `pieces` (only when it has an alone part, and covering its frames exactly), the optional key `split_stretches` (span, phases, moves), both shifted by `_shift_timeline`. `TIMELINE_VERSION` stays 6.
  - `visual_track.runs(..., stretches)` lays each stretch's whole span on the `split` layer. `transitions(..., edges)` takes `stretch_edges(...)`.
  - `render_story`: `OverlayPiece` and `_parse_overlay_pieces`. The pieces must follow one another and cover the overlay, and a plate must be `#RRGGBB` (`render_commands.is_plate_colour`), or the render raises `RenderFailed`. `graphic_overlay_pieces` turns them into `LaidPiece`s with a clip offset, and `card_overlays` lays them. The render job does not read `split_stretches`: only the plan's visual track does.
  - `render_commands.Overlay.plate`: `_picture_graph` pads a plated clip to the frame with the colour (`pad=W:H:x:y:color=0xRRGGBB`) and lays it at 0, 0. Without a plate the graph is as before.
  - The help text in `GraphicsPanel.tsx`. `story_pipeline_targets._overlay_notes` shows the new refusal text with no change.
- **Checks run** (throwaway scripts, not kept):
  - 25 sample cases on `find`, all passing: evidence first, graphic first, graphic ends first, evidence ends first, a short alone part, a short overlap (`too_short`), a short gap between two overlays (first held), two overlays over one shot with a long gap (`#2`), an overlay over two shots, a sound bite in the way, snapping within and beyond 0.3 s, a card inside the split (absorbed) and a card with an alone part (kept), and two short splits joined.
  - `build_plan` with a graphic shot, a take and an evidence shot, and an overlay that starts over the take: `pieces` (alone at x 480 with the plate, then split at x 960), `split_stretches` with moves at frames 144 and 240, one `push` at the stretch's start and none inside it. Without the stretch key the same timeline gives a `slide_up` and a `push` inside the stretch. `build_scene_plan` of the scene at 10 s shifts both keys. `parse_timeline` reads the pieces and refuses a bad plate colour and pieces that do not cover the overlay.
  - `_picture_graph` with a plated piece then a split piece of one clip, on FFmpeg 8.0, in 1920×1080 and 1080×1920: 60 frames each, and frames 29 and 30 looked at (the panel centred over the plate, then at its panel, nothing scaled).
  - `shot_plans.state` of every project on a copy of the snapshot `app-2026-12-07_0903Z.db`: eight stretches in projects 91 and 92, no error or refusal. Every graphic is drawn from its words except where a short evidence lead joined the split (91 `shipped_models`: words at 25.0 s, drawn from 23.75 s); the evidence is drawn only in split phases; cards inside a split are absorbed.
  - `ruff format --check .` passes. `ruff check .` reports only the E501 in `app/services/lab_deletion.py`, which this phase did not touch. `npm run lint` and `npm run typecheck` in `frontend/` pass. No API change, so no `gen:api`.
- **Not checked.**
  - Project 94's `g2` stretch: the snapshot read has no shot plan for project 94 (its scenes have no recorded voice), so the expected outcome was checked on projects 91 and 92 instead.
  - The identity check on a copy of the real database is left to the owner. Steps:
    1. Take a `sqlite3 .backup` of the running backend's database.
    2. In a throwaway container from the backend image, with the snapshot as `DATA_DIR` and the files folder read-only, dump as sorted JSON for every project: `shot_plans.state` (stretches, refused stretches, cards), `shot_graphics.state`, `scene_renders.state` and `story_renders.state`. Do this once at the previous commit and once with this code.
    3. Expect differences only in projects with a stretch: phases, moves and segment spans; graphics and split clips out of date; renders out of date through them; and cards with an alone part back in `cards`.
  - A real render: the plated piece was checked on synthetic clips with FFmpeg 8.0, and the image has 7.1.5 (`pad` and `overlay` are old filters).

### TRN-004 — Evidence panel moves

**Status:** Completed

**Objective.** The evidence clip of a stretch member eases between full screen and its panel at each move, with its camera always in the shape of what is shown (TR-4).

**Current state.** A split clip has one fixed panel and one camera timeline. The base shot has another.

**Scope.**
- `evidence_clip_layout.plan`:
  - a panel schedule in clip frames;
  - an end camera for each shape;
  - the zoom and the sweep placed so that they do not run through a move;
  - the 38 px floor checked at panel size (`split_small_text` unchanged).
- `evidence_clips`:
  - `moves` added to `_LAYOUT_KEYS`;
  - `queue_split_clip` and `resolved_for` carry them;
  - `render_evidence_clip` passes them on.
- `motion/src/evidence/Evidence.tsx` and `props.ts`:
  - the panel rectangle eased each frame between the full frame and the panel;
  - the camera's aspect taken from the current rectangle (`shared/camera.tsx`);
  - the accent edge line faded in with the split.

  Every pixel still depends only on the frame number.
- **Planning decides:** whether the camera keeps the quote centred through a move or eases between the two end cameras.

**Out of scope.** The graphic side (TRN-005).

**Dependencies.** TRN-003.

**Expected outcome.** A throwaway motion render of a split clip with two moves, in landscape and portrait: the picture is never squashed, and the quote stays in view through each move.

**Verification criteria.**
- Throwaway motion service renders in both orientations. Frames at each move extracted and looked at.
- The panel and the camera have the same aspect on every frame (checked from the resolved props).
- Standard checks, `npm run typecheck` in `motion/`.

**Completion checklist.**
- [x] Layout with moves
- [x] Look key and job inputs
- [x] Motion drawing
- [x] Checks above (the identity check on a database copy is left to the owner, see below)

**Completion notes.**

- **Decisions** (the Planning decides item, and the other choices of the plan):
  - **The camera keeps the quote centred** (owner). Each frame of a move has its own panel rectangle, and its camera is worked out for exactly that size: `end_camera` with the stage blended between the two shapes once the zoom is done, `start_camera` before it. The motion service only looks the boxes up.
  - **A move is drawn in the alone phase** (owner): into the split it ends at the change, out of it it starts at the change. A split phase is always fully split, so the graphic (which cuts in until TRN-005) never lands on a moving panel.
  - **Length:** `split_stretches.MOVE_S = 10 / 24` (shared with TRN-005). An alone part between two changes shares its frames between both moves; a move under `evidence_clip_layout.MIN_MOVE_FRAMES = 4` is a plain cut (`frames` 0).
  - **Only evidence shots move.** A card keeps the TRN-003 rule (Q-T3). At a graphic-alone edge the evidence clip starts or ends at its panel: the graphic side of those edges is TRN-005.
  - **Zoom and sweep:** in the first part between moves that fits wide + zoom + sweep at full speed (the last part also needs the hold), else in the longest part, shrunk as `timeline()` shrinks them.
  - **Readability** is judged at panel size, so `split_small_text` is unchanged. **`CLIP_VERSION` is not raised**: a clip without moves is drawn exactly as before.
  - The shot's own `PURPOSE_SHOT` clip is still made and trimmed as the base shot; it is now fully covered.
- **`split_stretches`:** `_evidence_segments` gives an evidence shot one segment over its own span, plus the split time it is held for. That segment stays inside its run of evidence phases (a snapped edge never puts it in a graphic-alone phase) and out of every card's span and drawing, so a card that overlaps an evidence shot shows as before (as in project 91 `space_vs_time_trade`). A shot is never left out of a phase as grazing. Its `pieces` cut it by layout, and `part` is always 1.
- **`evidence_clip_layout`** (pure): `PanelMove`, `panel_moves(edges, frames, fps)`, `placed_timeline`, `Shape`, `MoveStep`, `PlannedMove`. `plan(..., moves=...)` adds `full`, `first_layout` and `moves` with a step for each frame. A camera whose aspect differs from its rectangle's, or a zoom inside a move, raises `AssertionError`; moves out of order, overlapping or outside the clip raise `ValueError`. `timeline(..., hold=False)` is for a part that more frames follow. `end_camera` and `start_camera` take float sizes.
- **`evidence_clips`:** `split_moves(segment, frames)` puts the changes on the clip's frames by the `card_frames` rule. `_LAYOUT_KEYS` has `moves`; `split_look` writes it only when there is a move, so a wholly split clip keeps its look. `SplitClipEntry.moves`, and `queue_split_clip` stores the moves in `inputs`. `resolved_for` adds `first_layout`, `full` and `moves` (with `steps`: `rect`, `camera`, `badge_box`, `edge`).
- **`render_evidence_clip`:** `_moves` reads `inputs.moves` (only with `layout: split`; a bad entry is `RenderFailed`), passes them to the plan (a `ValueError` becomes `RenderFailed`) and records `metrics.moves`.
- **Motion:** `props.ts` reads `moving` (`first_layout`, `full`, `moves`) and refuses moves without a panel, out of order, outside the clip, through the zoom or the sweep, with a step count that is not the move's length, a rectangle outside the frame, or a camera that does not have its rectangle's shape (1e-3). `Evidence.tsx` `viewAt` gives each frame its rectangle, camera, badge and edge opacity: a move's step, the panel in a split, or the full frame with the `full` cameras while alone. `shared/camera.tsx` has `cameraOf`.
- **Checks run** (throwaway scripts, not kept):
  - 66 sample cases, all passing:
    - on `find`: evidence first; evidence ends last; two overlays over one shot with a long gap (one segment: split, alone, split, alone); an overlay over two shots; snapped edges before the shot's start, inside its end (kept out of graphic alone) and after it; a shot that grazes a split phase; a card (unchanged, not absorbed); a card over a shot's tail (the shot yields);
    - on `panel_moves`: moves on the alone side, shortened to 6 frames, dropped to cuts;
    - on `plan`, in 1920×1080 and 1080×1920: the zoom and the sweep never in a move; the camera's aspect equal to the rectangle's on every move frame; the padded quote inside every zoomed move camera; the zoom in the first part that fits; no moves gives the plan of before; overlapping moves refused.
  - The stretches of every project on a copy of the snapshot `app-2026-12-07_0903Z.db`, compared with the previous commit's rule: 15 of 18 evidence segments are unchanged, so their clips stay current. The three that changed are the evidence shots with an alone lead (91 `recipe_2026` shot_5, 91 `user_reports` shot_3, 92 `scene_upgrade_calls` shot_1), now over the whole shot with one move each, and `plan` accepts each one.
  - Motion renders on a local motion service (this checkout's bundle, Chrome 158): clips with two moves and with a move on the wide camera, in both orientations. Each was H.264 `yuv420p` with the exact frame count (260 and 193). Frames around each move were looked at: nothing squashed, the quote centred in the stage, the edge line fading in at the panel's moving edge (right in landscape, top in portrait).
  - A split clip without moves, drawn with the previous bundle and with this one, in both orientations: identical decoded frames (`framemd5`).
  - `ruff format --check .` passes. `ruff check .` reports only the E501 in `app/services/lab_deletion.py`, which this phase did not touch. `npm run typecheck` in `motion/` passes. No API change, so no `gen:api`.
- **Not checked.**
  - The identity check on a copy of the real database is left to the owner. Steps:
    1. Take a `sqlite3 .backup` of the running backend's database.
    2. In a throwaway container from the backend image, with the snapshot as `DATA_DIR` and the files folder read-only, dump `shot_plans.state` stretches (evidence segments, spans and pieces) and `evidence_clips.split_state` (status and moves of each entry) for every project, once at the previous commit and once with this code.
    3. Expect differences only in evidence shots that are also alone in a stretch: their segment over the whole shot, their `moves`, and their split clip out of date. Card segments, and the clips of wholly split shots, stay as they were.
  - A real render through the image: the motion service of the image was not rebuilt. The moves were drawn by the same composition on a local service.
  - A local motion service started with `PORT` set does not load its bundle: Remotion's own file server also reads `PORT`. Start it without `PORT` (the default 8090).
- **For TRN-005.** The clip's move frames come from scene seconds (`split_moves`), and the timeline's `split_stretches.moves` come from story frames, so they can differ by one frame. The graphic's moves should be lined up with the clip's `inputs.moves`.

### TRN-005 — The graphic in two shapes from one source

**Status:** Completed

**Objective.** A graphic that is alone in a stretch is truly full screen, and changes size without reflow jumps (TR-4, TR-8, §4.5).

**Current state.** One video per graphic, written for one shape.

**Scope.**
- `graphics_component_writer.py`: the size line names both sizes; the second-shape write with the existing code.
- `graphics_block_scene_writer.py`: a region-map-only call, with code checking the ids.
- `shot_graphics`:
  - `inputs.variant` (`full` or `panel`) in the grouping (`_attempt`, `_engine`, `_used`);
  - each variant drawn over its phase segments with `shift_s`;
  - checks at both sizes with the text comparison;
  - the fallback to the centred panel, with a board note.
- Render: at a move, the full variant shrinks evenly toward the panel box while it fades out (`scale` with `eval=frame` and the TRN-002 expression helper), and the panel variant fades in at its box. The evidence clip moves in step (TRN-004).
- **Planning decides:** variant in `inputs` or a column; how many repairs before the fallback.

**Out of scope.** Layout morphs that move each block on its own (a later polish for the blocks engine).

**Dependencies.** TRN-002, TRN-003.

**Expected outcome.** A graphic that starts alone fills the screen, then makes room as its evidence slides in, with the same texts on both sides of the move.

**Verification criteria.**
- The text comparison run on a sample component at both sizes, passing and failing.
- The blocks region map refused when ids differ.
- A throwaway render of a stretch with the graphic first, frames at the move looked at.
- Standard checks.

**Completion checklist.**
- [x] Two-shape writes and region maps
- [x] Variants stored and drawn
- [x] Render at moves
- [x] Fallback
- [x] Checks above (no real second-shape write was made: those are model calls, left to TRN-006 with the owner's go-ahead)

**Completion notes.**

- **Decisions** (the Planning decides items, and the other choices of the plan):
  - **The move happens inside the split phase** (owner). Into the split, the full drawing shrinks over the first `round(MOVE_S * fps)` frames of the split piece; out of it, it grows over the last ones. The evidence clip is already at its panel there (TRN-004 draws its own moves in the evidence-alone phase, and at a graphic-alone edge it starts or ends at its panel), so nothing else moves with it.
  - **Both drawings cover the whole graphic segment** (owner): the same span, `shift_s`, frames and beats, so `check_frames` gives the same frames at both sizes. The render picks the file per piece.
  - **The variant lives in `inputs`**, with no migration. Only the full-screen drawing has `inputs.variant = "full"`, plus `shape_of` (the panel attempt) and `source_sha256` (a hash of the panel's code, or of its blocks without `region`). Existing rows have no `variant` key and their hashes do not change.
  - **Repairs:** the two-size checks run inside the write job's repair loop, with the `graphics_component_repairs` budget (0 to 3). When it is spent, the fallback applies.
  - **Text comparison:** at every check frame both checks drew, the multiset of lower-cased, whitespace-split words of the motion check's `texts`. Line breaks do not count.
  - **Scope:** only changes between `graphic_alone` and `split` move. At `evidence_alone` edges the graphic still cuts in at its panel.
- **`shot_graphics`:**
  - `_prepare_overlay` also resolves the brief at the output size when the segment has an alone part (`has_alone_part`), with the same span and shift.
  - Rows are grouped by variant too. `ShotEntry` has `full_resolved`, `full` (the full-screen attempts of the version in use whose `source_sha256` matches its input), `full_video` and `panel_only`. An overlay is done when its panel is ready and its full drawing is ready or failed for good.
  - `_start_full`, after the engines, once the version in use is ready:
    - an out-of-date full drawing is made again from its input;
    - one with no video is rendered again;
    - a component whose input was checked at the full size (`input.shapes`) is copied with no model call;
    - otherwise a **second-shape write** (component) or a **region map** (blocks) is queued.
  - A full drawing whose render fails is failed outright, with no repair. `panel_only_note` gives the board's sentence.
- **Component engine:**
  - A write for an overlay with an alone part is told both sizes (`_TWO_SIZES`, each with its own safe area, caption band and smallest text) and is checked at both (`shot_graphic_common.check_shapes`, `same_texts`).
  - Passing at both sizes, the job saves the panel attempt with `input.shapes` and makes the full-screen attempt from the same input in the same transaction.
  - If the full size still fails, the panel is saved and the full attempt is made failed outright, with why.
  - The job's `second_shape` mode first checks the existing code again at panel size, with no model call. Its texts are the baseline the new panel drawing must still show. On success it makes a new panel attempt with the new code and moves the full attempt onto it.
- **Blocks engine:**
  - `graphics_block_scene_writer.region_map_request` (and `region_retry_request`) asks only for `{"regions": {id: region}}` on the full size's grid.
  - `graphics_blocks.check_region_map` requires exactly the placed ids (arrows and highlights follow their elements), checks each region with the scene rules, and swaps them in.
  - The placed scene is measured at the full size and asked once more when it has problems.
  - A new scene for an overlay with an alone part always takes this second, small call in the same job. The job's `region_map` mode places an existing scene with no scene call.
- **Render:**
  - `story_renders._overlay_source` points `graphic_alone` pieces at the full drawing (0, 0, no plate, `variant` `full`) when there is one, else the centred panel on its plate. `overlay_reasons` also notices a full drawing that was added, lost or changed.
  - The plan has the optional overlay keys `full` (attempt, path, frames) and `moves` (`frame`, `frames`, `to`: `panel` or `full`), plus the piece key `variant`.
    - A move lasts `MOVE_S`, or half the split piece when it moves at both ends. One under `visual_track.MIN_TRANSITION_FRAMES` is a cut.
    - `_shift_timeline` shifts the moves. `TIMELINE_VERSION` stays 6.
  - `render_story` parses and checks them: a move must sit at the right end of a split piece beside an alone piece. It probes the full file and the panel's size.
    - With the full drawing, a move lays it over the static panel, scaling evenly from the full frame to the largest size that fits the panel. Its centre eases to the panel's and it fades out (the reverse when going out).
    - Without it, the **fallback glide**: the plate fades while the panel glides between the centre and its box, and the static panel is left out of those frames.
  - `render_commands`:
    - **Deviation from the plan:** a moving overlay is laid one frame at a time. Its frames are split into one branch per frame, each with a fixed `scale`, a fixed opacity (`lutyuv` on its alpha) and a fixed place, all from `eased_value`, the same curve as `eased_progress`.
    - Why: a per-frame `scale` (`eval=frame`) changes the frame size inside the graph. The filters after it keep their first size, which crashed FFmpeg 8.0 (a segfault) in portrait and misplaced the picture in landscape. The per-frame approach also needs no `t` in `scale` and no `geq`.
- **Board:**
  - The graphics step warns about every overlay shown at its panel's size. The overlay's API output has `full_screen_note` (`ShotGraphicOverlayOut`), shown on its card.
  - The split help text in `GraphicsPanel.tsx` describes both shapes.
  - **Deviation from the plan:** the plan put the sentence in `reasons`, but `reasons` only show when an entry is out of date.
  - `frontend/src/api/schema.d.ts` was edited by hand for the new field, because the running backend had not reloaded the new code. Run `npm run gen:api` after a restart to confirm it.
- **Checks run** (throwaway scripts, not kept; no model call):
  - `same_texts`: a pair that differs only in line breaks and case passes; a pair with other words gives one sentence per frame.
  - `check_region_map` refuses a missing id, an extra id (an arrow), a column past 12, a row in the caption area, an unknown key and a non-object; a valid map swaps the regions and keeps the arrow.
  - `resolve_for_shot` at panel and full size (1920×1080 and 1080×1920, a synthetic brief): the same frames, fps, beats and check frames.
  - Plan entries: `full` and two 10-frame moves for an alone, split, alone overlay. A split piece of 7 frames between two alone pieces is a cut, an evidence-alone edge has no move, and a full piece without its drawing counts as missing.
  - The move filter on synthetic clips, through `_parse_graphic_overlays`, `graphic_overlay_pieces`, `card_overlays` and `_picture_graph`, in 1920×1080 and 1080×1920, with and without the full drawing:
    - frame counts exact, both as one shot and as two shots with a cut inside a move;
    - audio MD5 unchanged;
    - contact sheets of the moves looked at: the full drawing shrinks evenly into the panel and fades out, and grows back; in the fallback the plate fades while the panel glides, its frames continuous.
  - `ruff format --check .` passes. `ruff check .` reports only the E501 in `app/services/lab_deletion.py`, which this phase did not touch. `npm run lint` and `npm run typecheck` pass in `frontend/`, and `npm run typecheck` in `motion/`.
- **Not checked.**
  - No real second-shape write or region map was made: they are model calls. Pressing Make the graphics (or a pipeline run) on a project with a graphic alone in a stretch queues them, one per such graphic. That is TRN-006, with the owner's go-ahead.
  - The filters were run on FFmpeg 8.0 here, not on the image's 7.1.5. They are all long-standing (`split`, `trim`, `scale`, `format`, `lutyuv`, `pad`, `drawbox`, `overlay`), with no per-frame expression.
  - The identity check on a database copy is left to the owner. Expect only overlays that are also alone in a stretch to change: not done until their full drawing exists or has failed, and renders out of date once it does. Every other graphic and timeline entry stays as it was.
- **For TRN-006.** Judge the feel of the shrink against the evidence appearing at the change, and the fallback glide. A component that drifts while adding a shape is caught only for its words (§8.2).

### TRN-006 — Owner review on real projects

**Status:** Not Started

**Objective.** The owner judges the result on real material and tunes it.

**Scope.**
- With the real app rebuilt, render copies of:
  - project 94 (a split stretch);
  - a project with graphic → graphic and graphic → evidence runs.

  The owner gives the go-ahead for the second-shape writes, which are model calls.
- The owner notes the feel, durations, moves and the TR-7 values. The agent records them and updates §3.

**Dependencies.** TRN-002, TRN-004, TRN-005.

**Completion notes.**

---

## 7. Progress tracking

Follow §7 of `Evidence_layer_implementation_phases.md`: when a phase changes status, update its **Status** line in §6, its row in the §5 table and the **Progress snapshot**, and add a row to Appendix A. Write the **Completion notes** before marking a phase Completed. If a decision or the design changes, update §3 or §4 too.

---

## 8. Open questions and risks

### 8.1 Open questions

| ID | Question | Default until answered |
|----|----------|------------------------|
| Q-T1 | Exact TR-7 values (alone, split, gap, word snap)? | 1.5 s, 2.0 s, 1.5 s, ±0.3 s; tuned in TRN-006. |
| Q-T2 | Transition length? | 10 frames at 24 fps. |
| Q-T3 | A card meeting a graphic: does it become a full evidence panel while alone? | No: it stays a card over its shot; the change to split is a plain cut (TR-2). |
| Q-T4 | Should presenter or B-roll cuts ever animate? | No (owner, 2026-12-07). |
| Q-T5 | A transition sound? | No (owner, 2026-12-07). |
| Q-T6 | Do photo footage pieces count as artificial? | Yes (owner, 2026-12-07). |

### 8.2 Risks

- **Second-shape writes drift.** The model may change content while adding a shape. The text comparison catches changed words and numbers, but not changed colours or icons. The repair loop and the centred-panel fallback cap the damage, and the owner judges real cases in TRN-006.
- **Model calls.** Every graphic that is alone in a stretch costs one extra write. It is only those graphics, not every overlay.
- **Render time.** Pass 2 trims shots with a transition twice, and stretch members are drawn again when word times move. No paid call.
- **Readability.** Evidence at half width is still often under the 38 px floor. Moves do not fix that: `split_small_text` stays.
- **Too much motion.** A scene of graphics and evidence back to back moves every few seconds. TR-7's minimums and a short, consistent set of moves keep it calm. The owner tunes this in TRN-006.
- **Held frames.** A drawn clip that fades out at its end would give a faded held frame. TRN-002 found no full-frame drawn clip that fades at its end (only cards fade, and a card is never the top picture), so it always holds the frame just before the move. A model-written component that fades itself out would show a faded still: the owner judges it in TRN-006.

---

## Appendix A — Progress log

| Date | Phase | Change |
|------|-------|--------|
| 2026-12-07 | — | Document written. |
| 2026-12-07 | TRN-001 | Completed: pure `visual_track.py` (runs and transitions), the optional timeline key `transitions` (shifted for scene renders), parsed by the render job with footage `kind`. A split stretch counts as evidence-like at its edges (TR-5). No migration; `TIMELINE_VERSION` stays 6. Verified with throwaway sample cases; the identity check on a database copy is left to the owner. |
| 2026-12-07 | TRN-002 | Completed: pass 2 of stage 1 writes each shot that holds a transition again from its pass-1 file (owner's choice), with the frame before the move held as a still, the eased move laid in `yuv444`, and the sound copied (`render_commands.transition_args`, `render_story.shot_transitions`, phase *drawing the transitions*). The frame number in the move expressions comes from `t`, as `overlay`'s `n` is off by one in `x`/`y`. Push is horizontal over a black canvas that never shows. No migration, no timeline change. Verified on synthetic clips (frame count, audio MD5, per-frame PSNR, contact sheets, push seam, a cut); the render of a project copy is left to the owner. |
| 2026-12-07 | TRN-003 | Completed: split stretches have phases (`graphic_alone`, `split`, `evidence_alone`) and moves with the TR-7 rules (1.5 s, 2.0 s, word gaps within 0.3 s) and the new refusal `too_short`. The split is drawn only in split phases: until TRN-004 evidence that is alone shows its own clip or card (owner), and a graphic that is alone is shown centred over a plate of its background colour. New optional timeline key `split_stretches` and overlay `pieces`; the visual track sees a whole stretch as one run and counts a graphic-alone edge as a graphic. No migration; `TIMELINE_VERSION` stays 6. Verified with throwaway sample cases, plan and filter checks, and the stretches of a snapshot copy; the identity check on a database copy is left to the owner. |
| 2026-12-07 | TRN-004 | Completed: an evidence shot in a stretch is one split segment over its whole span, and its clip eases its panel between full screen and its half at each change (`split_stretches.MOVE_S`, 10 frames, drawn in the alone phase). The backend works out every move frame's rectangle and camera, so the quote stays centred and the camera always has the panel's shape (owner's choices). The zoom and the sweep never run through a move. New `evidence_clip.inputs.moves` (part of the look); cards are unchanged; no `#2` parts for shots. No migration; `CLIP_VERSION` unchanged. Verified with throwaway sample cases, a snapshot copy compared with the previous rule (only shots with an alone lead change), local motion renders in both orientations, and identical frames for a clip without moves; the identity check on a database copy is left to the owner. |
| 2026-12-07 | TRN-005 | Completed: a graphic that is also alone in its stretch gets a full-screen drawing from the same source (`inputs.variant` `full`, tied to the panel's input by `source_sha256`). A component is written and checked at both sizes in one write, with the words compared at every check frame; an existing one gets a second-shape write. A blocks scene gets a region map only. The full drawing shrinks into the panel and fades out in the first frames of the split piece, and grows back in its last (owner's choices); the fallback, when the full size fails after repairs, glides the centred panel to its side as the plate fades. The render lays a moving drawing one frame at a time (a per-frame `scale` crashed FFmpeg). New optional timeline keys `full`, `moves` and piece `variant`; new API field `full_screen_note`; a warning on the graphics step. No migration; `TIMELINE_VERSION` stays 6. Verified with throwaway checks and synthetic renders in both orientations; no model call was made, and the real second-shape writes are left to TRN-006. |
