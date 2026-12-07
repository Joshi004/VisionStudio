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
| TR-5 | **A small set of moves.** About 10 frames (0.42 s at 24 fps), eased in and out:<br>• graphic → graphic: **push** (one canvas sliding on);<br>• graphic → evidence, page, PDF or photo: **slide up** (the new picture comes up over the held outgoing frame, like a document laid on top);<br>• evidence-like → graphic: **slide in** from the graphic's side (right in landscape, top in portrait);<br>• evidence-like → evidence-like: **push**.<br>At its outer edges a split stretch counts as evidence-like (owner, TRN-001 planning): graphic → split is a slide up, split → graphic a slide in. TRN-003 may replace this with the layout of the stretch's first or last phase.<br>Directions follow the orientation: a split's graphic side is right in landscape and top in portrait. |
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
 -> stage 1, pass 2: shots holding a transition trimmed again with the move            TRN-002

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
  1. **The held frame.** The frame just before the transition is taken from the pass-1 file that holds it, as a PNG (`select=eq(n,k)`). It may be the same shot (a change in the middle of a shot) or the shot before (a cut).
  2. **Trim again.** The shot is trimmed again from its sources with one `TransitionStep` for each transition. `_picture_graph` adds the step after the overlays and before `format=yuv420p`.
  3. **Swap.** The new file replaces the pass-1 file in the concat list.
- **The moves** are `overlay` filters with per-frame `x`/`y` expressions on the frame number `n` and a cubic ease, over a canvas the size of the output:
  - **push:** the held frame goes out one way while the new picture comes in after it;
  - **slide up / slide in:** the new picture moves in over the held frame, which stays still;
  - **crossfade** (spare): the held frame fades out over the new picture.
- **Sound.** The sound graph of the shot is not touched, so the audio is bit-identical (TR-3).
- Working from finished pixels means the outgoing picture can be anything: a shot, an overlay, a split, footage.

### 4.4 Split stretches with phases (`services/split_stretches.py`)

- `find` keeps joining members as today. Each `Stretch` gets:
  - **`phases`:** a list of `Phase(start_s, end_s, layout)`, with layout `split`, `graphic_alone` or `evidence_alone`;
  - **`moves`:** `Move(at_s, from_layout, to_layout)`, built with the TR-7 rules.
- **New refusal `too_short`:** the overlap is under the minimum split. No stretch is made, and the overlay stays full screen over the evidence (OVL-005).
- **The outer span is unchanged**, so callouts stay dropped in it (`graphic_spans`) and footage stays out of it (FT-12).
- **Segments.**
  - On the evidence side, each member is drawn over its own span, not stretched back.
  - On the graphic side, a member is drawn over its own span, as one segment for each phase it shows in, carrying the shape of that phase.
  - Two overlays over one evidence shot with a short gap (TR-7) keep today's rule for the gap: the first is held until the second starts.

### 4.5 One source, two shapes (TR-8)

- **Component engine (`generated_component`).**
  - When an overlay has an alone phase in a stretch, the write is told both sizes, full and panel, and lays out from `width` and `height`. One piece of code means the same elements, texts, numbers, colours and beat times at both sizes. Only the layout differs.
  - The motion checks (`POST /checks`, `motion/src/server/checks.ts`) run at both sizes. They already give the text on screen at each frame drawn. The set of texts at each beat frame must be the same at both sizes. If it is not, or a check fails, the repair loop runs (`shot_graphics.queue_repair`).
- **A component that already exists** for one shape gets a **second-shape write**. The model gets its code and is asked to add the other shape without changing what is shown. The check also compares the texts at the original size against the original drawing's.
- **Blocks engine (`remotion_blocks`).** The scene's blocks, texts and beats are kept. The model returns only a region map, `{block id: [col, row, col, row]}` on the 12 × 12 grid, for the other shape. Code checks that the ids are the same set and the regions are valid.
- **Fallback, the centred panel.** If the two-shape write fails after repairs, the graphic is drawn once at panel size. While alone it is shown centred over a full-frame plate of the theme's background, and it glides to its side at the change. The board says so.

### 4.6 What runs again

| Change | What runs again |
|--------|-----------------|
| TRN-001, TRN-002 land | Renders only (the timeline gains `transitions`). No clip, no graphic, no model call. |
| TRN-003, TRN-004 land | The split evidence clips of every stretch (new look key `moves`): motion renders only. |
| TRN-005 lands | A graphic with an alone phase in a stretch: one second-shape write (a model call) and two drawings. Every other graphic is unchanged. |
| A word timing changes | Moves inside a stretch shift: evidence split clips and graphic variants are drawn again, with no model call. |

---

## 5. Phase overview

| Id | Title | Kind | Hard dependencies | Status |
|----|-------|------|-------------------|--------|
| TRN-001 | The visual track and the transition plan | Code | — | Completed |
| TRN-002 | Transitions in stage 1 | Code | TRN-001 | Not Started |
| TRN-003 | Split only while both are on screen | Code | — | Not Started |
| TRN-004 | Evidence panel moves | Code | TRN-003 | Not Started |
| TRN-005 | The graphic in two shapes from one source | Code | TRN-002, TRN-003 | Not Started |
| TRN-006 | Owner review on real projects | Owner | TRN-002, TRN-004, TRN-005 | Not Started |

**Tracks that can run at the same time:**

- **Cuts:** TRN-001 → TRN-002.
- **Split:** TRN-003 → TRN-004.
- Both tracks meet in TRN-005.

Between TRN-003 and TRN-005 a graphic alone in a stretch uses the centred panel (§4.5), so the split rework can ship before the second-shape writes.

**Progress snapshot:** 1 of 6 completed (TRN-001).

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

**Status:** Not Started

**Objective.** The render draws the transitions of the plan (§4.3) without changing any timing or sound (TR-3).

**Current state.** Stage 1 trims each shot once. `_picture_graph` lays overlays at fixed positions.

**Scope.**
- `render_commands.TransitionStep` (held frame PNG, kind, local start frame, frames). `_picture_graph` adds the move steps, with an eased expression helper reused by TRN-005.
- `render_story._render`:
  - pass 2 (held frame from the pass-1 file, trim again, swap in the concat list);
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
- `trim_args` with each move on a test clip.
- Standard checks.

**Completion checklist.**
- [ ] Move steps in `_picture_graph`
- [ ] Pass 2
- [ ] Checks above

**Completion notes.**

### TRN-003 — Split only while both are on screen

**Status:** Not Started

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
- [ ] Phases and moves
- [ ] Users updated
- [ ] Centred panel stand-in
- [ ] Checks above

**Completion notes.**

### TRN-004 — Evidence panel moves

**Status:** Not Started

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
- [ ] Layout with moves
- [ ] Look key and job inputs
- [ ] Motion drawing
- [ ] Checks above

**Completion notes.**

### TRN-005 — The graphic in two shapes from one source

**Status:** Not Started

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
- [ ] Two-shape writes and region maps
- [ ] Variants stored and drawn
- [ ] Render at moves
- [ ] Fallback
- [ ] Checks above

**Completion notes.**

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
- **Held frames.** A drawn clip that fades out at its end would give a faded held frame; TRN-002 takes the frame before the fade.

---

## Appendix A — Progress log

| Date | Phase | Change |
|------|-------|--------|
| 2026-12-07 | — | Document written. |
| 2026-12-07 | TRN-001 | Completed: pure `visual_track.py` (runs and transitions), the optional timeline key `transitions` (shifted for scene renders), parsed by the render job with footage `kind`. A split stretch counts as evidence-like at its edges (TR-5). No migration; `TIMELINE_VERSION` stays 6. Verified with throwaway sample cases; the identity check on a database copy is left to the owner. |
