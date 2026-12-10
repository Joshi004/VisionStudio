# Vision AI STD — Graphic Sound Phases

Today every graphic gets **one AI-made sound on its first frame** (and, with `graphic_beat_sounds` on, the same file again on every beat). It sounds monotonous because it is one file, at one weight, at moments that are often not when anything moves.

This document makes graphic sound feel hand-designed:

- the app **finds every motion** in a drawn graphic, to the frame, by reading the page the browser draws;
- **rules in code** decide which motions get a sound, which sound and how loud, and leave the rest silent on purpose;
- the sounds come from a **fixed sound kit** that the owner curates once;
- the effects are **mixed like the background music**, under the narration.

Sources:

- The decision report `reports/technical/Production sound for graphics.md` (9 December 2026).
- The sound-cue spike of 9 December 2026. It ran on ten real graphics and the owner reviewed it. Its code has been deleted; its findings, rules and numbers are kept in Appendix B.

The conventions of `Implementation_phases.md` (§3.3 to §3.5, §6) apply unchanged. Table and column details go in `DATABASE_STRUCTURE.md`. The newest migration when this was written was `0113`. Written 2026-12-10.

---

## Part 1 — The flow in plain words (read this first)

### What happens to a graphic, end to end

```text
 1. A graphic is drawn, as today ................................ (no change)
 2. TRACE: the browser plays the graphic once more, frame by frame,
    and writes down what each element on the page does (where it is,
    how big, how visible, how much of a line is drawn) ............ SND-002
 3. EVENTS: code reads that record and finds the motions:
    "the card pops in at frame 47", "the line draws from 60 to 95",
    "the dots keep floating (a loop: stay silent)" ................ SND-003
 4. PLAN: rules pick which motions get a sound, which sound from the
    kit, exactly when, how loud, and how long ..................... SND-006
 5. MIX: the sounds become one effects track, turned down under the
    narration like the music, and mixed into the video ............ SND-001, SND-007
```

The **sound kit** (SND-004, SND-005) feeds step 4. It holds a few kinds of sound (pop, tick, swish, draw texture and so on), with several versions of each.

### The phases at a glance

| # | Phase | What it does | What you see or hear afterwards | Size | Needs your decision? |
|---|---|---|---|---|---|
| SND-001 | **Mix the effects like the music** | Today's effects get turned down under the narration, lose some harsh mid frequencies, and the beat repeats turn off | Today's sounds, less irritating, in every render | Small | No |
| SND-002 | **Record the motion trace** | After a graphic is drawn, the browser plays it once more and records every element on every frame | Nothing audible yet. A "traced" mark on each graphic | Medium | No |
| SND-003 | **Find the motion events** | Code turns the trace into a list of motions, each with its frame, kind and size | A table of events per graphic (like the spike's), in the Graphics lab | Medium | No |
| SND-004 | **The sound kit** | A shared library of sound takes by role: import files or generate them, automatic checks, a screen to listen and keep or drop | A "Sound kit" screen | Large | Which source (OD-1). Can be decided later |
| SND-005 | **Fill the starter kit** (your phase) | You fill and curate the kit | A kit with 4 to 6 takes per frequent role | Your time | Yes: source and taste |
| SND-006 | **Plan the sounds, preview in the lab** | The rules from the spike, built properly. The Graphics lab plays each graphic with its sounds and shows why each motion sounds or stays silent | Lab videos with designed sound, to judge and tune | Medium | No |
| SND-007 | **Sounds in the real render** | Scene and full renders use the planned sounds instead of one sound per graphic. The old graphic sound and beat sounds retire | Your real videos with designed graphic sound | Medium | Density default (OD-3) |
| SND-008 | **Listen and tune** (your phase) | You listen to two or three real projects, and the numbers get tuned | **The fully working process** | Your time | Yes: what sounds wrong |
| SND-009+ | **Later, if wanted** | Importance hints from the component writer, an LLM importance pass, editing single cues | Decide after SND-008 | — | Yes, after listening |

### Why this order

1. **SND-001 first** because it is small, it is independent, and it improves today's videos at once. It also builds the mixing that every later sound goes through.
2. **SND-002 → SND-003 → SND-006 is the main chain.** Each step needs the one before it: no events without a trace, no plan without events.
3. **The kit (SND-004) runs beside SND-002 and SND-003.** It touches different files (storage, an import, a screen). The plan can be built with a small starter kit, so you can decide where the sounds come from while the chain is being built.
4. **The lab comes before the real render** (SND-006 before SND-007). You hear and tune the sounds on single graphics, where it costs nothing, before any real video changes.
5. **The real render changes once** (SND-007), when the lab sounds right, and the old one-sound behaviour is removed in the same step.
6. **Anything with a model in it comes last and is optional** (SND-009+). The spike showed the rules alone give good results. A model is added only if listening finds a gap that the rules can't fix.

### What is already decided

| # | Decision |
|---|---|
| SD-1 | **The motion is found by reading the drawn page** (the DOM motion trace of the spike), not by reading the code's text and not from pixels. It works on every existing graphic without changing how components are written. |
| SD-2 | **Rules in code choose the sound.** Code picks the role, the take, the time and the level. A model never picks a file. An LLM may later only say how important a moment is (SND-010). |
| SD-3 | **One fixed kit, made once, curated by the owner.** No sound is generated per render or per project. Where the takes come from (downloaded or generated once) is open (OD-1). |
| SD-4 | **The effects are mixed like the background music.** They get their own lane, turned down under the narration, with a small cut where speech lives. The master loudness stays as today. |
| SD-5 | **The same project always sounds the same.** Every random choice (take, pitch, level) is seeded per project, so a re-render is identical. |
| SD-6 | **When in doubt, silence.** Exits, idle loops (floats, pulses, slow drawing), specks, slow fades and word-by-word reveals stay silent. One accent at a time, one texture at a time. |
| SD-7 | **The lab first.** The Graphics lab plays the planned sounds (SND-006) before any story render uses them (SND-007). |
| SD-8 | **Nothing breaks on the way.** Until SND-007, renders sound as today. After SND-007, a graphic with no events yet gets one soft sound on its first frame, so no graphic is ever silent by accident. |
| SD-9 | **Evidence sounds stay as they are.** The evidence sound (one per project, on each evidence moment) is not changed here. It could move into the kit later. |

### What still needs deciding

| # | Question | Recommendation | Needed by |
|---|---|---|---|
| OD-1 | Where the kit's takes come from: downloaded free or buy-once packs (Kenney, Sonniss, one paid pack), a Stable Audio 3 batch on our GPU, or both | Both. Downloads for crisp pops and ticks, the batch for swishes and textures. The spike's Stable Audio takes were usable but soft on pops | SND-005 |
| OD-2 | One kit for the whole channel, or a palette per project | One channel kit. It is one curation job and gives a recognisable sound. Palettes can be added later as a column | SND-004 |
| OD-3 | A per-project density choice (subtle, balanced, bold) | Start with one default ("balanced", the spike's rules). Add the choice only if SND-008 shows it is needed | SND-007 |
| OD-4 | Typing reveals and exits: silent, or a quiet sound | Silent. The spike left them silent and it sounded right | SND-008 |
| OD-5 | Importance from hints in the component or from an LLM | Decide after SND-008. Hints are cheaper (SND-009) | After SND-008 |
| OD-6 | Old graphics: trace all of them at once, or only when a render needs them | Only when needed: a render that finds an untraced graphic queues its trace | SND-002 |
| OD-7 | The Stable Audio 3 commercial licence threshold | Check it before generated takes are kept for published videos | SND-005 |

---

## Part 2 — For the agent

## How to use this document

The agent plans each phase against the code as it is then, and implements the phase directly (no hand-off). Every phase has the same fields: Objective, Current state, Scope, Out of scope, Dependencies, Expected outcome, Verification criteria, Completion checklist and Completion notes. Items marked **Planning decides** are left open on purpose and must be settled in the plan.

- **Size** is a rough guide. **Small** is one or two files. **Medium** touches the backend and the motion service, or adds a job. **Large** adds storage, an API and a screen as well.
- **Paid and GPU calls.** Sound generation on the GPU server (SND-004, SND-005) needs the owner's explicit go-ahead, with the number of calls stated first. Traces, events, plans and mixes are local and free.
- **Owner phases** (SND-005, SND-008) are done by the owner. The agent prepares the steps, runs nothing destructive and nothing paid without a go-ahead, and records the results.
- **Git.** The agent leaves changes in the working tree and lists the changed files. It runs no git command that changes state.

### What can run in parallel

- **Storage.** SND-001 took `0114` (beat sounds off). SND-002 adds the trace and event columns, and SND-004 adds the kit table. They are separate migrations. Number them in the order they are written; the first takes `0115`.
- **Places.** SND-001 changes only the mix (`render_commands`, `story_render_plan`). SND-002 changes the motion service and the render jobs. SND-004 adds new files (a service, a job, an API, a screen). These three do not meet.
- **The chain.** SND-003 needs SND-002. SND-006 needs SND-003 and SND-004. SND-007 needs SND-001 and SND-006.

---

## 1. Goal

For a continuous explainer with sound effects on, the owner:

1. hears a sound when something on a graphic visibly happens: a pop when a card pops in, a swish when a panel slides, a soft texture while a line draws, a tick roll and a ding when a number counts up;
2. hears silence where a pro would leave silence: idle loops, small labels arriving with their card, exits, look-alike repeats;
3. never hears the same file twice in a row, and never hears effects covering a word;
4. can hear and tune all of this on single graphics in the Graphics lab before a real video changes;
5. gets the same sound on every re-render of the same project.

---

## 2. Current state

**The sound today** (EXM-006, EXM-007, GRX-005):

- `sound_effects` generates one `graphic` and one `evidence` sound per project with Stable Audio 3 (`write_sound_effect`). The owner picks a take in the Sound effects step.
- `story_render_plan._sound_moments` places the graphic sound at the first frame of every graphic shot and graphic overlay, with its loudest moment on that frame. A sound less than `SOUND_EFFECT_MIN_SPACING_S` (1.5 s) after the previous one is skipped, and so is a sound over a sound bite.
- With `graphic_beat_sounds` on, the same file also plays `graphic_beat_sound_db` softer on every beat.
- `render_sound_effects.gate` reads the selected takes with their measured length, loudest moment and loudness. The render mixes them as **one more lane that nothing ducks**, at the level `sound_effect_level_db`.
- The music lanes are ducked under the narration (`duck_volume_filter`, `duck_windows`). The pre-master goes through two-pass `loudnorm` (`render_story`, `render_commands.master_filters`).

**The graphics today:**

- A graphic is a component written by a model (`graphics_component_writer`). It is drawn by the motion service (`motion/src/server/renders.ts`, `renderMedia` with `concurrency: BROWSER_TABS`), in the `Generated` composition (`motion/src/generated/Generated.tsx`).
- With `stage` on, the composition draws the moving background (`Stage`) under the component.
- Every frame depends only on the frame number (GX-4). Two drawings of one attempt are identical.
- `POST /checks` (`motion/src/server/checks.ts`) draws up to 16 stills. It reads console lines that start with `TEXT_MARKER` (`[generated-text] `) through `onBrowserLog`.
- `render_shot_graphic` draws a shot graphic or overlay attempt (`shot_graphic` rows), checks it with `ffprobe` and stores it. `render_lab_graphic` does the same for the Graphics lab (`lab_graphic_render`) and adds the run's voice.
- Each attempt's resolved brief has the beats (`beats[id].frame`). Graphics run at 24 fps, so one frame is about 42 ms.

**What the spike proved** (Appendix B):

- the trace works on every graphic with no change to the motion service;
- after the cleaning rules, a graphic gets 4 to 20 sounds, about one every 1 to 2 s;
- sounds land on the frame an element arrives (a spot check on contact sheets).

---

## 3. Design

### 3.1 The trace (SND-002)

- The `Generated` composition gets an optional input `trace: true`. With it on, a small tracer wraps the component. At each frame it walks **the component's own elements** (never the `Stage`) and records one entry per visible element. The fields are in Appendix B.2.
- It logs each frame as one console line with a new marker (`[sound-trace] `), and the server collects the lines by frame.
- Frames are drawn in parallel tabs. Every line carries its frame number, so order does not matter. A frame logged twice keeps its last line.
- **Planning decides how the trace is drawn.** It is either a separate pass that loads the frames without taking screenshots (Remotion `renderFrames` with `imageFormat: "none"`, if our version supports it), or a full render whose video is thrown away.
  - The recommendation is a **separate trace request** (`POST /traces`, async like renders). New graphics and old graphics then share one path.
  - A trace that fails never fails the graphic. The graphic then has no events (SD-8).
- The backend stores the trace as gzipped JSON in the project's media, next to the video, and deletes it with the attempt. The attempt gets `trace_path`.
  - **Planning decides** a more compact format if the files are large. #391 has up to 860 elements a frame over 545 frames.
- A job `trace_shot_graphic` is queued after a successful `render_shot_graphic`, and whenever a render plan finds an untraced attempt it needs (OD-6). The lab gets the same job for its renders (`trace_lab_graphic`, or a mode of one job).
- An overlay's full-screen drawing (TRN-005) is a drawing too, and is traced the same way.

### 3.2 The events (SND-003)

- A pure Python module (`graphic_motion_events`) turns a trace and the attempt's beats into a list of events. It ports the spike's rules (Appendix B.3 to B.5):
  1. follow each element across frames (tracks);
  2. find the events;
  3. clean them;
  4. name elements, mark loops, fold children into parents, merge near-simultaneous accents, and group list builds.
- Each event records:
  - `kind`, and its `family` (accent, gesture, continuous, silent);
  - `sync` frame, `start` and `end`;
  - `box` and `sig` (size share);
  - `label`;
  - kind-specific facts (overshoot, distance, seconds, a speed curve, the ticks of a count);
  - flags: `loop`, `beat`, `group` and `group_index`, `children`, `merged`.
- Events are stored on the attempt (`motion_events` JSON) with `events_version`. When the rules change, the version goes up, and events are worked out again from the stored trace with no new drawing.
- The module is deterministic and has no I/O, so it is tested with fixture traces (§3.6).

### 3.3 The kit (SND-004)

- One shared library for the whole channel (OD-2). One row per take: `sound_kit_take`. **Planning decides** the columns. At least:
  - `role`, `state` (candidate, kept, dropped) and `path`;
  - `duration_s`;
  - `peak_s`: the point that lands on the frame, the "sync offset";
  - `integrated_lufs` and true peak;
  - `energy` (soft, medium, bold);
  - `source` (imported, generated, app), `licence` and `origin` (a file name or prompt and seed);
  - `check_result`.
- **The roles at start:** `pop`, `thump`, `tick`, `swish_short`, `swish`, `draw`, `riser`, `ding`. The target is 4 to 6 kept takes for the frequent ones (pop, tick, swish) and 2 to 3 for the others.
- **Ways in:**
  1. **Import** a folder or a zip of audio files with a role. Each file becomes a candidate.
  2. **Generate** a batch with Stable Audio 3 on the GPU server, reusing `music_generator.build_body` and `gpu_server`. The number of calls is stated before running.
  3. **Copy the app's own** existing `graphic` sound takes in as swish candidates.
- **Slicing.** A file with several hits (packs often have 5 to 6 per file, and the spike's prompts asked for a sequence) is cut into takes. Cut at silences, and fall back to onsets for sounds that ring into each other, as the spike's dings did.
- **Automatic checks**, reusing today's sound-effect checks: it starts at once, has one loudest moment and does not clip. Add a sharp-attack check for pop and tick, and a length range per role. Failed candidates are shown but marked.
- **Level matching.** Takes of one role are matched in loudness, from `integrated_lufs`, so the plan's level per role means the same for every take.
- **The screen.** A "Sound kit" screen like the Music lab: roles with counts against the target, each candidate with a player, its check result, and Keep or Drop.

### 3.4 The plan (SND-006)

- A pure Python module (`graphic_sound_plan`) turns events into cues. It ports the spike's planner (Appendix B.6):
  1. **eligibility:** which events can sound, with the reason for each silent one;
  2. **role and level;**
  3. **list builds;**
  4. **density:** largest first, one accent per 250 ms, one texture at a time;
  5. **takes:** round robin, then pitch and level jitter;
  6. **length fit:** swish peak on the fastest frame, textures looped or trimmed, riser end-aligned, loudness following the drawing speed.
- A cue records: `at_s`, `role`, `take_id`, `gain_db`, `cents`, and `fit` (trim or loop, fade in and out, `align_end`, an optional loudness envelope). It also records the event it came from and the reason.
- **Within one graphic** the plan needs only its events and the kit. **Across a video** (SND-007), one shared picker per role and one density budget run over every graphic in story time. A shot graphic and an overlay that overlap compete as one. The seed is the project id.
- The cues become audio in Python (numpy), as the spike did: one effects track, which FFmpeg mixes as one input. This follows the report's advice: one finished track instead of an FFmpeg graph with hundreds of `adelay` inputs.
- **Lab preview.** A lab render with events gets a second video, "with sounds": the planned effects plus the run's voice. The lab page also shows the event table: kind, frames, label, sound or the reason for silence, and a click that seeks the video. The spike's `index.html` is the model for it.

### 3.5 The mix (SND-001, SND-007)

- The effects lane gets the music's treatment:
  - ducked under the narration with the same duck windows, 3 to 6 dB, **Planning decides** the depth;
  - a small dip around 2 to 4 kHz, about −3 dB;
  - a high-pass at about 90 Hz, except for `thump`, which is meant to land between words.
- The level of each role is an offset from the existing `sound_effect_level_db`. Appendix B.6 has the spike's offsets.
- Sound bites stay free of effects, as today.
- The master stays as today (two-pass `loudnorm`).

### 3.6 Testing

- **Reference graphics.** The ten spike graphics (Appendix B.1) stay in the database. They are the reference set for every phase: traced in SND-002, used as fixtures in SND-003 (stored gzipped under the backend tests, trimmed if large), and planned in SND-006.
- **SND-003 tests** check per graphic what the spike found by eye (Appendix B.7). For example: #319's "57" pops land on arrival, not on the overshoot's top; #391's dot grid is a swarm, not 40 pops; #309's word-by-word reveal is silent.
- **SND-006 tests:**
  - the density rules: no two accents within 250 ms;
  - one texture at a time;
  - the round robin: no take repeats within two plays;
  - determinism: the same input gives the same cues;
  - the reasons recorded for silent events.

---

## 4. Phases

### SND-001 — Mix the effects like the music

**Size:** Small.

**Objective.** Today's sound effects stop covering the voice, and the beat repeats stop.

**Current state.** The effects lane is mixed at a fixed level and nothing ducks it (§2). `graphic_beat_sounds` can repeat the graphic sound on every beat.

**Scope.**
- Duck the effects lane under the narration with the duck windows the music uses. Add the 2 to 4 kHz dip and the high-pass (§3.5).
- Record the new constants in the plan, as every mix constant is recorded.
- Set `graphic_beat_sounds` to off by default, and turn it off where it is on. The setting itself is removed in SND-007.

**Out of scope.** Where sounds are placed, and which file plays. Music. The master.

**Dependencies.** None.

**Expected outcome.** A render of a project with sound effects plays the same sounds as before, at the same moments, but softer under speech and less harsh.

**Verification criteria.**
- Render one scene of a project with sound effects before and after. The effects dip under the narration, and the timeline shows the duck on the lane.
- Existing render tests pass, and new tests cover the effects lane's filter chain.

**Completion checklist.**
- [x] Effects lane ducked, with EQ and high-pass
- [x] Constants recorded in the plan
- [x] Beat sounds off by default
- [x] Tests
- [x] `DATABASE_STRUCTURE.md` / settings notes updated if a setting changed

**Completion notes.** Code done 2026-12-10. The real scene render is still to do (see "Not done yet").

- **The lane's filters.** They act on the whole lane, after its sounds are added, not on each sound, so SND-007's single effects track goes through them unchanged.
  - `render_commands.effects_bus_filters` gives, in order, a 2-pole high-pass, a peaking dip and the duck (`duck_volume_filter`).
  - `music_lane_args` gains `bus`, appended after the `amix`. Music lanes pass none and are unchanged.
  - SND-007 note: the high-pass covers the whole lane. A `thump` that should skip it needs its own track, or the high-pass done in the numpy builder.
- **The duck windows.**
  - They are the shot audio's narration windows (`duck_windows(narration + voice, dialogue, 1.0 s)`), not the music's 4 s explainer hold, so a sound in a pause of 1 s or more plays at full level.
  - Only the windows a placed sound touches are kept, ramps included, so the expression stays short.
  - They are recorded as `sound_effects.duck` in story seconds, and `_shift_timeline` moves them for a scene render.
- **The constants** (`story_render_plan`, starting values to tune by ear; all recorded in `constants`):
  - `SOUND_EFFECT_DUCK_DB` −4 and `SOUND_EFFECT_DUCK_RAMP_S` 0.15;
  - `SOUND_EFFECT_HIGHPASS_HZ` 90;
  - `SOUND_EFFECT_PRESENCE_HZ` 3000, `_WIDTH_OCT` 1 (about 2.1 to 4.2 kHz) and `_DB` −3.
- **Older renders.** A timeline frozen before SND-001 is mixed as before. A render with effects made before SND-001 reads as out of date once ("The mix of the sound effects changed since this video was made.").
- **Beat sounds.** The default was already `off`, but the live value was `on`. Migration `0114` deletes the stored value. The setting stays until SND-007.
- **Tests.** The backend had no test suite. pytest is now a dev dependency, configured with `testpaths = ["tests"]` and `pythonpath = ["."]`. `backend/tests/test_effects_lane.py` has 25 tests covering the filters, the lane graph (unchanged without `bus`), the recorded windows, the scene shift, parsing (old, new, malformed) and the out-of-date reason. Run them with `cd backend && uv run pytest`.
- **FFmpeg check** (synthetic tones, local):
  - the duck lowers a sound in a window by 4.00 dB;
  - 3 kHz is cut by 3.00 dB, 1 kHz by 0.2 dB and 60 Hz by 7.8 dB.
- **Checks.** `ruff format --check` passes. `ruff check .` reports only the old E501 in `app/services/lab_deletion.py:796`.
- **Not done yet.** With the owner's go-ahead (local, not paid):
  1. rebuild (`docker compose up --build -d`), so `0114` runs;
  2. render one scene of a project with sound effects (project 94);
  3. check `sound_effects.duck` in its frozen inputs;
  4. listen, and tune `SOUND_EFFECT_DUCK_DB` and the dip by ear.

---

### SND-002 — Record the motion trace

**Size:** Medium.

**Objective.** Every graphic attempt, and every lab render, can have a stored record of what each element does on every frame.

**Current state.** Nothing is recorded. The spike proved the tracer through `POST /checks`, at 16 frames a call, 49 to 199 s per graphic. That is too slow for production, because each call starts a browser.

**Scope.**
- Motion service:
  - the tracer in the `Generated` composition behind `trace: true` (§3.1, Appendix B.2);
  - a trace request (**Planning decides** a separate `POST /traces` or a render mode) that returns the frames;
  - the console marker;
  - a size limit with a clear error.
- Backend:
  - `motion_renderer` calls for the trace;
  - the job `trace_shot_graphic`, and a lab equivalent;
  - queuing after a successful render, and when a render plan finds an untraced attempt (OD-6);
  - storage of the gzipped trace, and its deletion with the attempt;
  - migration `0115` (or the next free number) with `trace_path` on `shot_graphic` and `lab_graphic_render`. The event columns of SND-003 can go in the same migration, so the tables change once.
- Show "traced" (or the trace's error) on the attempt in the API.

**Out of scope.** Turning the trace into events (SND-003). Any sound.

**Dependencies.** None.

**Expected outcome.** The ten reference graphics are traced. A newly drawn graphic is traced on its own after its render.

**Verification criteria.**
- The ten reference graphics trace without error. Record the time per graphic and the file size.
  - **Target:** under 60 s for a 10 s graphic.
  - If a separate pass is not faster than a render, record that and use the render mode.
- Two traces of one attempt are identical.
- The trace never includes `Stage` elements: compare a graphic with `stage` on and off.
- A failing trace leaves the graphic usable and records the error.
- Tests for the job (with a fake motion service), the storage and the deletion.

**Completion checklist.**
- [x] Tracer in the composition, behind the flag
- [x] Trace request in the motion service
- [x] Backend job and queuing, for shots and the lab
- [x] Migration, storage and deletion
- [ ] Reference graphics traced, with times recorded
- [x] `DATABASE_STRUCTURE.md` updated

**Completion notes.** Code done 2026-12-10. The live traces of the reference graphics are still to do (see "Not done yet").

- **Planning decisions.**
  - **The trace request** is a separate `POST /traces`. It waits in the renders' queue (`MAX_PARALLEL`), so renders and traces together never pass that limit. It plays the graphic with Remotion `renderFrames` and `imageFormat: "none"`, so no frame is captured and nothing is encoded. Status, file and removal are on `GET /traces/{id}`, `GET /traces/{id}/file` and `DELETE /traces/{id}`. Each prefix finds only its own kind of job.
  - **The format** is one gzipped JSON document: `{v: 1, width, height, fps, frames, elements_max, frames_data: [[record…] per frame]}`. Records use Appendix B.2's short keys and leave out empty fields. The motion service gzips it. The changes-only form waits until a real file shows it is needed.
  - **The size limit:** 256 MB of raw JSON (`MOTION_MAX_TRACE_BYTES`). Over it the trace stops with "The trace is too large: up to N elements a frame, over the limit of 256 MB." A trace missing any frame also fails, and names the frames.
  - **The error policy.** A failure of the graphic's doing goes in `trace_error`, and no render queues that trace again. Examples: the service says the trace failed, or the file is not a trace. A service that cannot be reached leaves `trace_error` NULL, so the next render tries again. A trace never touches `media_path`, `last_error` or `failed_outright`.
  - **The event columns** of SND-003 (`motion_events`, `events_version`) are in migration `0115`, so the tables change once.
  - **The lab:** only `generated_component` renders are traced. The test card has no row and is not traced.
- **Motion service.**
  - `motion/src/generated/trace.ts` is the tracer (`traceFrame`), and `TRACE_MARKER` (`[sound-trace] `) is in `marker.ts`.
  - With `trace: true`, `Generated.tsx` puts a ref on the component's own root. That is the existing inset-0 div when staged, or a `display: contents` div otherwise, which leaves the layout unchanged. So the walk never reaches the `Stage`, and a normal render is unchanged.
  - It logs `{frame, els}` in a `useLayoutEffect` on the frame. The first frame is held with a `delayRender` until its line is written.
  - `motion/src/server/traces.ts` collects the lines by frame (a frame logged twice keeps its last line), checks that every frame is there, and writes the file.
- **Backend.**
  - Migration `0115_graphic_traces.py` adds to `shot_graphic` and `lab_graphic_render`: `trace_path`, `trace_job_id` (FK `job`, SET NULL), `trace_error`, `motion_events` and `events_version`. It also adds the job types `trace_shot_graphic` and `trace_lab_graphic`.
  - `services/graphic_traces.py` has `trace_body`, `check_trace`, `needs_trace`, `queue_shot_trace`, `queue_shot_traces`, `queue_lab_trace` and `clear_for_retrace`.
  - The job modules are `jobs/trace_shot_graphic.py` (which holds the shared `draw_trace`) and `jobs/trace_lab_graphic.py`.
  - `motion_renderer` gains `TRACES_PATH`, and `path=` on `render_status`, `download_render` and `delete_render`. `motion_draw` passes the path on and uses the trace phases.
  - **Queuing:**
    - `render_shot_graphic._save` and `render_lab_graphic._save` queue a trace in the transaction that saves the video.
    - `story_renders.start_render` and `scene_renders.start_render` queue one for every played attempt that has none (`played_graphics`: graphic shots, overlays and overlays' full-screen drawings). The render does not wait.
  - **API:**
    - Attempts and lab renders gain `traced` and `trace_error`. Overlays gain `full_attempt_id`, `full_traced` and `full_trace_error`.
    - Two new routes queue a trace by hand: `POST /api/projects/{id}/graphics/attempts/{attempt_id}/trace` and `POST /api/lab/graphics/renders/{render_id}/trace`.
    - A `trace_job` summary on the attempt was left out: `traced` and `trace_error` say enough, and the job shows in the jobs list.
  - **Storage and deletion:**
    - Traces are saved with the extension `gz`, since storage takes one extension only.
    - Lab traces are deleted with their run (`lab_deletion`), and `library_deletion.path_in_use` knows `trace_path`.
    - A project's traces go with its folder, and `project_copy` remaps them like any media path.
  - The frontend has only the job labels (`jobFormat.ts`) and the regenerated `schema.d.ts`. It has no screen yet.
- **Tests.** `backend/tests/conftest.py` adds a database per test (a file made from the ORM metadata) and a media store in a temp folder. `backend/tests/test_graphic_traces.py` has 21 tests:
  - the body;
  - the file check (good, wrong frames, wrong version, cut short, not gzip);
  - `needs_trace`;
  - queuing once, after a render save, and not for a template render;
  - the shot job with a fake motion service: stored, the graphic's failure, a bad file, the service down, already traced;
  - the lab job;
  - lab deletion.

  All 46 backend tests pass. `ruff format --check` passes. `ruff check` reports only the old E501 in `app/services/lab_deletion.py:799`. `npm run typecheck` passes in `motion/`, and `typecheck` and `lint` pass in `frontend/`.
- **Local checks done.**
  - **The tracer:** a test component (a springing number that counts to 57, and a line drawn by its dash offset) was bundled into a scratch folder and traced three times through the service's own queue, outside Docker:
    - 80 frames at 1920×1080 traced in 1.2 to 2.0 s;
    - the file was 839 bytes gzipped (25 KB raw);
    - two traces were byte-identical;
    - the traces with the stage on and off were identical, so the stage is never recorded;
    - the pop's box grew from frame 12 (32×46, then 90×129, 117×167, up to 160×171), the text counted to "57", and the dash offset went from 1700 to 0 across frames 30 to 60;
    - `defs` was skipped, and a box of zero size was left out.
  - **Migration `0115`** upgrades, downgrades and upgrades again on a fresh database.
- **Not done yet.** These need the owner's go-ahead. They are local and not paid:
  1. Rebuild (`docker compose up --build -d`), so `0115` runs and the motion image has the tracer.
  2. Trace the ten reference graphics through `POST .../graphics/attempts/{id}/trace`. Record `trace_s` and `size_bytes` from each job's output. The target is under 60 s for a 10 s graphic.
  3. Trace one attempt twice and compare the unpacked files.
  4. Compare one graphic with the stage on and off.
  5. Spot check #319's "57" around frames 233 to 236.

  If frames are reported missing, switch the tracer to a `delayRender` for each frame.

---

### SND-003 — Find the motion events

**Size:** Medium.

**Objective.** Every traced attempt has a clean list of motion events, which can be worked out again whenever the rules change.

**Current state.** The rules exist only in this document (Appendix B.3 to B.5). The spike's code is deleted.

**Scope.**
- The module `graphic_motion_events` (§3.2). It ports the spike's rules, with each threshold as a named constant.
- The `motion_events` and `events_version` columns, written right after a trace.
- A job (or a startup step) that works events out again for attempts with an older `events_version`.
- Fixtures from the reference traces, and tests (§3.6, Appendix B.7).
- The event table on the Graphics lab render page: kind, frames, label and flags. It has no sound yet.

**Out of scope.** Sound choice, which is SND-006. The known gaps in Appendix B.8, except where a fix is cheap. Write each one up instead.

**Dependencies.** SND-002.

**Expected outcome.** Each reference graphic gets events that match the spike's tables (Appendix B.7), within a frame.

**Verification criteria.**
- Tests pass for the expectations of Appendix B.7.
- Raising `events_version` works the events out again for every attempt with no new drawing.
- The lab table for a new lab render reads correctly against its video. Check it by eye on two graphics.

**Completion checklist.**
- [ ] Module with named constants
- [ ] Stored events and version
- [ ] Recompute on version change
- [ ] Fixtures and tests
- [ ] Lab event table

**Completion notes.** _(filled in when done)_

---

### SND-004 — The sound kit

**Size:** Large.

**Objective.** A shared, curated library of sound takes by role, which the plan can draw from.

**Current state.** The only sounds are each project's one `graphic` and one `evidence` take. The spike's stand-in kit is deleted.

**Scope.**
- Migration and storage for `sound_kit_take` (§3.3). Files live in a kit folder of the media store.
- A service with the roles, their targets and their level matching.
- Import (folder or zip, with a role), slicing, the automatic checks, and copying the app's existing graphic takes.
- A generate job for a Stable Audio 3 batch: role, prompts, seeds, and a count shown before running. The spike's prompts are in Appendix B.6 as a start.
- API and the "Sound kit" screen: roles with counts, players, check results, Keep and Drop.
- A small read function for the plan: the kept takes of a role, with `peak_s`, length and loudness.

**Out of scope.** Palettes per project (OD-2). Procedural sounds. Evidence roles.

**Dependencies.** None. It can run beside SND-002 and SND-003.

**Expected outcome.** The owner can bring sounds in, hear them, and keep the good ones.

**Verification criteria.**
- Importing a pack file with several hits gives one take per hit. Each take starts at its hit and has no long silence at its end.
- Takes failing the checks are marked, with the reason.
- Kept takes of one role play at matched loudness, within 1 dB.
- A generate batch runs only after the owner's go-ahead, and records prompt and seed per take.
- Tests for slicing, the checks, level matching and the API.

**Completion checklist.**
- [ ] Migration and storage
- [ ] Import, slicing and checks
- [ ] Copy of app takes
- [ ] Generate job
- [ ] Screen
- [ ] Read function for the plan
- [ ] `DATABASE_STRUCTURE.md` updated

**Completion notes.** _(filled in when done)_

---

### SND-005 — Fill the starter kit (owner phase)

**Size:** The owner's listening time, about one to three hours.

**Objective.** A kit with enough kept takes to sound good: 4 to 6 for pop, tick and swish, and 2 to 3 for thump, swish_short, draw, riser and ding.

**Scope.**
- The owner decides OD-1 and OD-7.
- The agent prepares the downloads (with their licences recorded) or the generate batch (with its call count), and runs them after the go-ahead.
- The owner listens and keeps or drops takes on the screen.

**Dependencies.** SND-004.

**Expected outcome.** Every role reaches its target.

**Completion checklist.**
- [ ] Source decided (OD-1); licence checked (OD-7)
- [ ] Files imported or generated
- [ ] Owner curated every role to its target

**Completion notes.** _(filled in when done: sources, licences, counts per role)_

---

### SND-006 — Plan the sounds, preview in the lab

**Size:** Medium.

**Objective.** The Graphics lab plays each graphic with its planned sounds and shows why each motion sounds or stays silent.

**Current state.** The lab shows the event table (SND-003), with no sound.

**Scope.**
- The lab first draws one new graphic and confirms it has the moving background and the idle motion. The owner saw flat, still lab graphics before (December 2026). The stored lab code looked current, so check the motion service state at render time. Fix it if it is still flat, so lab results reflect today's graphics.
- The module `graphic_sound_plan` (§3.4, Appendix B.6), with every number a named constant.
- The effects track builder (numpy): place, pitch, fit, fade and sum.
- The lab's "with sounds" video: the effects track plus the run's voice, mixed as §3.5 says. Keep the plain video as well.
- The event table gets the sound column (`role/take`, or the reason for silence), and clicking a row seeks the video.
- The plan works with an incomplete kit: a missing role falls back to the nearest one (thump → pop, swish_short → swish, ding → tick, as the spike did), and the page says so.

**Out of scope.** The story render (SND-007). Importance from a model (SND-010).

**Dependencies.** SND-003 and SND-004. SND-005 is needed for good sound, not for building.

**Expected outcome.** The reference graphics sound in the lab like the spike's previews, or better.

**Verification criteria.**
- Tests from §3.6.
- For each reference graphic, the number of sounds is in the spike's range (Appendix B.7), and no two accents fall within 250 ms.
- Two runs of the same plan give the same audio, byte for byte.
- The owner listens to at least three lab previews.

**Completion checklist.**
- [ ] Lab draws current-style graphics (checked or fixed)
- [ ] Plan module and track builder
- [ ] "With sounds" lab video
- [ ] Event table with sound and reasons
- [ ] Fallbacks for a thin kit
- [ ] Tests

**Completion notes.** _(filled in when done)_

---

### SND-007 — Sounds in the real render

**Size:** Medium.

**Objective.** Scene and full renders use the planned graphic sounds instead of one sound per graphic.

**Current state.** `_sound_moments` places one graphic sound per graphic. Beat sounds are off (SND-001).

**Scope.**
- In `story_render_plan`, every graphic shot and graphic overlay in story time gets its events, offset to its place in the story.
- The plan runs across the whole video (§3.4): one picker per role, one density budget, overlapping graphics competing as one, nothing over a sound bite, and evidence sounds kept as today.
- The `sound_effects` key carries the cues. The render builds the effects track and mixes it through the SND-001 lane.
- An attempt without events gets one soft `tick` on its first frame (SD-8), and its trace is queued.
- The render waits for nothing: an untraced graphic does not block a render. Its trace is queued, and the next render uses it.
- Retire the per-project `graphic` sound (the role in `sound_effects`, its part of the Sound effects step) and the `graphic_beat_sounds` settings, once the kit has kept takes for every role. **Planning decides** what happens to stored graphic takes. The recommendation is to keep the files and stop using them.
- Note: a render refuses today when a needed sound has no selected take. The same holds when the kit lacks a role, with a message that names the role.

**Out of scope.** The evidence sound. A density choice per project (OD-3), unless the owner asks for it.

**Dependencies.** SND-001 and SND-006. SND-005 is needed for release.

**Expected outcome.** A real scene render has designed graphic sound. A re-render sounds identical.

**Verification criteria.**
- Render two scenes of one project: one with full graphic shots, one with overlays. Every cue in the timeline points at a real event. Nothing sounds inside a sound bite. Two renders give the same audio.
- Old tests for `_sound_moments` are updated. New tests cover overlap between a shot graphic and an overlay, the first-frame fallback and the refusal message.

**Completion checklist.**
- [ ] Events placed in story time
- [ ] Video-wide plan
- [ ] Cues in the timeline, track built and mixed
- [ ] Fallback and trace queuing
- [ ] Old graphic sound and beat sounds retired
- [ ] Tests
- [ ] `DATABASE_STRUCTURE.md` and settings notes updated

**Completion notes.** _(filled in when done)_

---

### SND-008 — Listen and tune (owner phase)

**Size:** The owner's listening time.

**Objective.** The process is tuned on real videos. At the end of this phase it is fully working.

**Scope.**
- The owner renders two or three real projects and notes what sounds wrong, with a time for each: too many sounds, a missed motion, a wrong kind, too loud.
- The agent turns each note into a rule or number change. It adds the case to the tests, raises `events_version` if an event rule changed, and re-renders.
- Decide OD-3 and OD-4. Decide whether SND-009 or SND-010 is needed (OD-5).
- Check on a phone speaker.

**Dependencies.** SND-007.

**Completion checklist.**
- [ ] Two or three projects listened to
- [ ] Notes turned into changes, with tests
- [ ] OD-3, OD-4 and OD-5 decided

**Completion notes.** _(filled in when done: what changed and why)_

---

### Later, only if SND-008 asks for it

- **SND-009 — Hints from the component writer.** The component prompt asks the model to mark elements with `data-sound="hero"` or `data-sound="none"`. The tracer reads the attribute, and the plan uses it for level and priority. It costs no extra model call. It applies to new graphics only.
- **SND-010 — LLM importance pass.** One call per graphic: the event table plus the narration in, and hero, primary, secondary or ambient per event out. The model never picks a frame or a file, and events it invents are ignored. Use it only if hints are not enough.
- **SND-011 — Single-cue edits.** On a project's graphic: mute a cue, swap its take, nudge it a frame. Stored as overrides on the plan.
- **Also later:**
  - fades done with colour alpha (Appendix B.8);
  - procedural tick rolls and risers;
  - evidence roles in the kit;
  - a frame-difference audit that flags big visual changes with no event.

---

## 5. Progress tracking

| Phase | State | Date | Notes |
|---|---|---|---|
| SND-001 | Code done, live render pending | 2026-12-10 | Lane ducked −4 dB, high-pass 90 Hz, −3 dB dip at 3 kHz; beat sounds off (`0114`); pytest added |
| SND-002 | Code done, live traces pending | 2026-12-10 | `POST /traces` with `renderFrames` and no images; `0115`; two trace jobs; 21 tests |
| SND-003 | Not started | | |
| SND-004 | Not started | | |
| SND-005 | Not started | | Owner |
| SND-006 | Not started | | |
| SND-007 | Not started | | |
| SND-008 | Not started | | Owner |

---

## 6. Risks

- **Trace speed and size.** A graphic with hundreds of elements makes a large trace (#391 has 860 a frame). If a separate pass is slow, trace inside the render. If files are large, store a compact form (only changes between frames).
- **Components that animate in ways the trace does not see.** Colour-alpha fades, canvas drawing, and transforms inside one SVG path. These motions get no sound. That fails safe (silence), but it can miss a real moment. SND-009 hints can cover it.
- **Thresholds tuned on ten graphics.** The rules may need changes on other styles. That is SND-008's job, and `events_version` makes it cheap.
- **Kit quality.** Stable Audio 3 takes were softer on pops than library sounds. OD-1 recommends both sources.

---

## Appendix A — Progress log

_(one entry per phase when done: date, what changed, files)_

- **SND-001** (2026-12-10). The sound effects lane is mixed like the music, and beat sounds are off.
  - `backend/app/services/render_commands.py`: `effects_bus_filters`, and `bus` on `music_lane_args`.
  - `backend/app/services/story_render_plan.py`: the constants, `sound_effects.duck`, `_effect_duck` and the shift in `_shift_timeline`.
  - `backend/app/jobs/render_story.py`: parsing and applying the lane mix.
  - `backend/app/services/story_renders.py`: the out-of-date reason.
  - `backend/app/core/settings.py`: help text.
  - `backend/app/db/migrations/versions/0114_beat_sounds_off.py`.
  - `backend/pyproject.toml` and `backend/uv.lock`: pytest.
  - `backend/tests/test_effects_lane.py`.
  - `DATABASE_STRUCTURE.md`.
- **SND-002** (2026-12-10). Every drawn generated component gets a motion trace, stored as media.
  - `motion/src/generated/trace.ts` (new), `Generated.tsx`, `marker.ts`, `motion/src/types.ts`.
  - `motion/src/server/traces.ts` (new), `renders.ts`, `schema.ts`, `index.ts`.
  - `backend/app/db/migrations/versions/0115_graphic_traces.py` (new), `backend/app/db/models.py`.
  - `backend/app/services/graphic_traces.py` (new).
  - `backend/app/jobs/trace_shot_graphic.py` and `trace_lab_graphic.py` (new).
  - `backend/app/jobs/__init__.py`, `store.py`, `phases.py`, `motion_draw.py`, `render_shot_graphic.py`, `render_lab_graphic.py`.
  - `backend/app/providers/motion_renderer.py`.
  - `backend/app/services/story_renders.py`, `scene_renders.py`, `lab_deletion.py`, `library_deletion.py`.
  - `backend/app/api/shot_graphics.py`, `graphics_lab.py`, `jobs.py`.
  - `backend/tests/conftest.py` and `backend/tests/test_graphic_traces.py` (new).
  - `frontend/src/components/jobs/jobFormat.ts`, `frontend/src/api/schema.d.ts`.
  - `DATABASE_STRUCTURE.md`.

---

## Appendix B — What the spike found, and the rules to port

The spike (9 December 2026) ran outside the app, on stored graphics, through `POST /checks`. Its code and output are deleted. Everything needed to rebuild it is here. The numbers were tuned by eye on ten graphics. They are starting values, not standards.

### B.1 The reference graphics

| Graphic (`shot_graphic.id`) | Project | Size | Length | Narration | Events found | With sound |
|---|---|---|---|---|---|---|
| 391 | 94 | 1920×1080 | 22.7 s | no | 72 | 20 |
| 319 | 94 | 1920×1080 | 12.8 s | yes | 21 | 8 |
| 203 | 94 | 1920×1080 | 12.0 s | yes | 14 | 4 |
| 201 | 91 | 960×1080 panel | 10.9 s | no | 16 | 8 |
| 385 | 94 | 960×1080 panel | 10.8 s | no | 35 | 8 |
| 387 | 94 | 1920×1080 | 10.7 s | yes | 59 | 6 |
| 160 | 91 | 1920×1080 | 9.3 s | yes | 11 | 6 |
| 392 | 95 | 1920×1080 | 6.8 s | yes | 11 | 5 |
| 176 | 91 | 1920×1080 | 5.5 s | yes | 22 | 6 |
| 309 | 94 | 1920×1080 | 4.4 s | yes | 21 | 2 |

**Findings:**

- The trace worked on all ten. It found 2 to 860 elements a frame.
- The first pass was noisy: 35 events on a 5.6 s graphic, many of them false. The rules below fixed most of it.
- The timing was checked by eye on contact sheets of #376, #319 and #385. Pops landed 1 to 2 frames late until the sync moved from the overshoot's top to the arrival frame.

### B.2 The tracer

- It walks the component's own root (a wrapping `div` at `inset: 0`), depth first. It skips `defs`, gradients, `stop`, `filter*`, `clipPath`, `mask`, `pattern`, `style`, `title`, `desc`, `symbol`, `marker`, `metadata` and every `fe*`.
- It skips `display: none`. **Opacity** is the element's own opacity times its parent's, and `visibility: hidden` counts as 0. It skips anything under 0.004.
- **One record per element with a non-empty box:**
  - `p`: a path of tag and child index, for example `/div0/svg1/g0/path2`;
  - `g`: the tag;
  - `o`: opacity, to 3 decimals;
  - `x`, `y`, `w`, `h`: the box relative to the root, rounded;
  - `t`: the element's own text nodes, trimmed, at most 40 characters.
- **For shapes** (`path`, `line`, `polyline`, `polygon`, `circle`, `rect`, `ellipse`) it adds:
  - `da`: the computed `stroke-dasharray`, if any;
  - `do`: `stroke-dashoffset`;
  - `dl` and `dh`: the length and a 31-hash of `d`, or of `points`.
- In the spike, the tracer logged in a `useEffect` on the frame, holding a `delayRender` handle until the log was written.

### B.3 Following elements across frames (tracks)

1. **Stay-put first.** An element with the same tag and text, and a box within 2 px of an element in the previous frame, is that element, whatever its path now. This step matters because an element mounting earlier in the page shifts the paths of the ones after it. The lookup uses a grid of 5 px cells and the neighbouring cells.
2. **Then the path.** An element at a known path is the same element unless the texts differ (two texts that both contain digits may differ, since that is a counter), or unless within 2 frames it jumps more than 30 px **and** resizes by more than 25 %.
3. **Otherwise** it is a new element.

### B.4 The events

Symbols:

- D is the short side of the frame.
- `sig` = max(area ÷ frame area, longest side ÷ D × 0.02).
- *present* means opacity ≥ 0.05; *visible* means opacity ≥ 0.5.
- *Full size* is the median size over frames onset+18 to onset+36.
- *Arrive* is the first frame at 90 % of full size.
- *Cross* is the first frame visible.
- *Settle* is the first frame at ≥ 95 % of final opacity, within 2 % of full size and within 0.5 % of D of the final position.

| Kind | Found when | Sync frame |
|---|---|---|
| pop | present after not, reaches visible within 30 frames; starts under 85 % of full size; overshoots more than 2.5 % within 8 frames after arrive | max(arrive, cross) |
| scale_in | as pop, without the overshoot | max(arrive, cross) |
| grow (entrance) | starts with one side under 50 % and the other over 90 % of full size | onset |
| fade_slow | crossing to visible takes over 0.6 s, or settling takes over 0.9 s with little movement | cross |
| fade_slide | moves more than 1.5 % of D while fading in | cross |
| fade | none of the above | cross |
| exit | was visible within the last 6 frames, then not present | that frame |
| slide | visible, speed over 0.4 % of D a frame, for at least 3 frames, more than 5 % of D in all, not during its entrance | the fastest frame |
| grow (visible) | one side changes over 3 % of D and over 25 % of itself, the other side under 10 %, at least 3 frames | start |
| pulse | size rises over 4 % and returns within 3 %, in under 1.2 s | the largest frame |
| draw | the revealed share of a stroke (1 − offset ÷ dash) rises by over 30 % over at least 3 frames; or a path's shape keeps changing for at least 4 frames. Over 3.5 s it is **draw_long** | start |
| count | the element's text changes to text with digits at least 3 times, changes at most 3 frames apart | the last change |
| swarm | at least 6 specks (sig < 0.0012) appear or move at once, smoothed over 3 frames, for at least 4 frames | start |

A dash counts as drawing only when it hides and reveals the stroke: one number, or two equal numbers. A decorative pattern like `3 16` is not a draw.

### B.5 Cleaning

1. **Lost and found.** An exit followed within 1 frame by an entrance with the same label and box (within 6 px) is no event; drop both.
2. **Stood before.** A one-frame fade where the same text stood within 10 px 1 or 2 frames before is a path change, not an entrance; drop it.
3. **Names.** An element without its own text takes the tallest text inside its box, or `tag W×H`.
4. **Beat.** An event that starts between 3 frames before and 12 frames after a narration beat is marked `beat`.
5. **Loops.** The same kind with the same label (for a swarm, a count within 0.8 to 1.25 ×) and the same size (within 12 px, or 40 px for a swarm) happening 3 times or more, at least 8 frames apart on average: the repeats are marked `loop`, unless they are at a beat. Closer than 8 frames is a list build, not a loop.
6. **Specks.** Events with sig under 0.0012 are dropped (they count only in swarms).
7. **Children.** An event of the same family within 2 frames inside a bigger one's box (3 px tolerance) folds into it. The parent takes the child's text label if it has none.
8. **Merges.** Accents within 2 frames of each other merge into the largest; slides likewise.
9. **Groups (list builds).** Entrances of the same family (accent, draw or grow) starting at most 10 frames after the previous one, with sig within 3 × of it, form a group in order.

### B.6 The plan

**Families:**

- accent: pop, scale_in, fade, fade_slide;
- gesture: slide;
- continuous: grow, draw, count, swarm;
- silent: exit, pulse, fade_slow, draw_long.

**Eligibility and role:**

- **Silent** families, and events marked `loop`, stay silent, with the reason recorded.
- **Accents:**
  - Small ones stay silent, unless they lead a group with sig ≥ 0.006. Small means a fade or fade_slide with sig < 0.02, or any accent with sig < 0.003.
  - Big ones (sig ≥ 0.06) that pop, fade or fade-slide get a **thump**; a thump for a fade or slide is 3 dB softer.
  - Otherwise, pop and scale_in get a **pop** (scale_in 4 dB softer), and fade and fade_slide get a **tick** (fade 3 dB softer).
  - The cue lands 4 ms before the sync frame.
- **Slides:**
  - under 8 % of D: silent;
  - under 0.15 s: a **tick**;
  - up to 0.35 s: a **swish_short**;
  - longer: a **swish**.
  - The loudest point of the swish (an RMS over 10 ms) goes on the fastest frame. A tail longer than 1.5 × the move is faded early.
- **Draw, grow, swarm:**
  - Small ones are silent: length under 12 % of D and sig under 0.01 (not for a swarm).
  - Later group members are silent; the first member's texture runs to the group's end.
  - grow → **riser**, trimmed from its start so its end lands on the landing.
  - draw and swarm → **draw** texture. A swarm's texture runs for at most 3 s and is 1 dB softer.
  - The loudness follows the drawing speed: 0.3 + 0.7 × speed ÷ max speed.
  - A draw or grow ends with a tick 2 dB below the tick level.
- **Count:** ticks on the digit changes (at most 15 a second, 3 dB softer), then a **ding** on the final number.

**List builds** (accent groups):

- if any two members are under 4 frames apart, the whole group gets one sound;
- otherwise each step is 6 dB softer than the first and rises by 40 cents a step;
- steps 7 and later are silent.

**Density**, decided largest sig first:

- no accent or swish within 250 ms of one already kept;
- one texture at a time.

**Takes:**

- round robin per role, never one of the last two;
- pitch ±80 cents (none for ding);
- level ±1.5 dB;
- textures shorter than the motion loop with 50 ms crossfades;
- every texture gets a 30 ms fade-in and an 80 ms fade-out, and lasts at least 0.12 s;
- the spike seeded per graphic; the app seeds per project.

**Levels**, in dBFS with the narration peaking at −3 dBFS:

| Role | Level |
|---|---|
| thump | −14 |
| pop | −15 |
| swish | −17 |
| swish_short | −18 |
| tick | −19 |
| ding | −19 |
| riser | −23 |
| draw | −25 |

In the app these become offsets from `sound_effect_level_db`, applied to level-matched takes.

**Starter prompts for Stable Audio 3**: a sequence of separate hits with silence between them, to be sliced.

- **pop:** "soft UI pop, bubble click, clean transient, no reverb";
- **thump:** "deep soft thump, low impact, short";
- **tick:** "tiny UI tick, crisp click";
- **ding:** "bright small ding, clean chime";
- **swish_short:** "short air swish";
- **draw:** "marker pen drawing on paper, continuous, soft";
- **riser:** "soft rising whoosh, airy, building".

In the spike, the app's own graphic whooshes made usable swishes. The generated pops were soft.

### B.7 What the reference graphics should give

These are the expected results for the SND-003 and SND-006 tests.

- **#319:** the number "57" pops land on its arrival frame (about frames 233 to 234), not on the overshoot's top (236). 21 events, 8 audible.
- **#391:** the dot grid is one swarm, not dozens of pops. Its repeats are loops. 20 audible of 72.
- **#385 (panel):** dense at first; the density rule brings it to 8 audible of 35.
- **#309:** the word-by-word reveal is found and left silent. 2 audible.
- **#392:** a line draw and a swarm overlap. One texture at a time means the larger one wins.
- **Every graphic:** sounds about every 1 to 2 s, and no two accents within 250 ms.

### B.8 Known gaps

- Fades done with colour alpha (`rgba` or `fill-opacity`) instead of `opacity` are not seen.
- Elements without text get labels like `g 306x306` in tables.
- With one texture at a time, a line draw can lose to a swarm at the same moment.
- Look-alike rows needed the narration beats to tell story moments from loops. A graphic without beats relies on the 8-frame rule alone.
- There was no ducking, EQ or loudness pass in the spike. The voice was only normalised to a −3 dBFS peak.
