# Vision Studio — Visuals Agent Phases

The visuals of an explainer are its evidence, footage and graphics. Until now they were made in 4 manual steps:
1. GLM proposed items, which was a paid call.
2. Claude reviewed them and added more in one chat.
3. Claude gathered the evidence in a second chat, opened in the round folder.
4. Claude gathered the footage in a third chat.

The owner moved things along in between. Two things held the quality back:

1. **The app enforced timing minimums that blocked creative choices.**
   - Each footage piece had at least 1.5 s and each footage mark at least 2 s, so a montage of 5 names showed 1 photo.
   - A graphic overlay had at least 3 s, so a one-word highlight ran on into the next shot.
   - A graphic or footage mark crossing a scene cut was split in two. A scene cut is a boundary a model chooses, and the owner should never need to know about it.
2. **The review followed fixed layout rules that were partly editorial guesses.** On 2026-12-14 the owner dropped them: the agent decides per video.

This document makes the app render exactly what the agent marks. It puts GLM suggestions behind a project setting that is off by default. And it adds one command, `/vision-visuals <project>`, that does the whole pass:
- review and add items, and critique them;
- show the owner a beat map at one checkpoint;
- write both briefs;
- research evidence and footage in fresh background sessions;
- verify, import and report.

- The conventions of `Implementation_phases.md` (§3.3 to §3.5, §6) apply unchanged, D-11 included: there is no test suite, and checks are throwaway scripts.
- The newest migration when this was written was `0118`.
- Written 2026-12-14, from a design discussion with the owner. The plan behind it was approved the same day.
- Git stays read-only for the agent. The owner commits.

---

## How to use this document

The agent plans a phase, implements it, verifies it and fills its Completion notes in the same session; there is no hand-off to another model. Every phase has the same fields: Objective, Scope, Out of scope, Verification criteria and Completion notes. Items marked **Planning decides** are left open on purpose.

**Owner phases** (VIS-008) are done by the owner. The agent prepares the steps and runs no paid call on a real project without the owner's explicit go-ahead.

---

## 1. Goal

1. The app renders what the agent marks:
   - a footage mark shows every piece chosen for it, however fast;
   - a graphic lasts exactly as long as its words;
   - neither is cut in two by a scene boundary.
2. A project asks GLM for evidence claims, footage marks or graphic proposals only when its **AI suggestions** setting is on. It is off by default, and for existing projects. The code stays.
3. One command does the visuals pass with no hand-offs and one owner checkpoint. Quality comes before tokens: fresh contexts for each heavy stage, independent critics, and verification of every capture.

A project that has none of these items renders as before, apart from the removed minimums.

---

## 2. Current state (2026-12-14)

- **Footage placement** ([footage_placement.py](backend/app/services/footage_placement.py)):
  - `MIN_S` is 2.0 s per part;
  - `MIN_PIECE_S` is 1.5 s per piece; pieces that don't fit are left out with a `LEFT_OUT` note;
  - a cursor shares one mark's pieces across its parts in a scene;
  - `_snap` keeps 1.5 s pieces;
  - a new scene starts the pieces again.
- **Graphic overlay placement** ([graphic_overlays.py](backend/app/services/graphic_overlays.py)): `MIN_S` is 3.0 s, with a run-on of up to 1 s lead. An overlay is placed per scene, so a suggestion crossing a scene cut gives one overlay, one brief and one graphic in each scene.
- **The full render already works across cuts.** `render_story` lays each overlay over every shot it crosses on one story timeline (`story_render_plan._overlay_entries`, `render_story.card_overlays`). A joined overlay needs no render change.
- **GLM** is asked once by a pipeline run (`story_pipeline_targets._evaluate_evidence_claims`, `_evaluate_graphic_suggestions`, `_evaluate_footage_marks`), and again only by the owner's click. These are paid calls (GLM-5.3 on Bitdeer by default).
- **The research rounds** are written by the app, then run by hand in Claude Code or Cursor opened in the round folder. The skill imports at the end.
- **No preview** of placement exists before scenes and shot plans do.

---

## 3. Decisions

| ID | Decision |
|---|---|
| VA-1 | No minimum length for a footage piece or a footage mark, and none for a graphic overlay. The physical floor is 1 frame at the project's frame rate. The agent controls length through the words it marks. |
| VA-2 | The layout "rules" of earlier reviews are not rules. Evidence and a graphic may share words (a split screen). Graphics may be back to back. Same-document evidence may be adjacent (the app scrolls the page). Footage and graphics may be any length. The agent decides per video. |
| VA-3 | Hard limits stay: notes and hints are at most 300 characters; items whose words changed are unusable; a graphic is capped at the motion service's frame limit. |
| VA-4 | A project setting `ai_suggestions` (off by default, and for existing projects) gates every GLM suggestion call: the pipeline steps are skipped as done, and the suggest endpoints refuse. Existing proposals stay visible and decidable. |
| VA-5 | A graphic or footage mark is kept whole across a scene cut by joining at placement. Scenes, takes and clips are never touched. |
| VA-6 | Research runs in separate headless Claude Code sessions opened in each round folder, never in the repo, with only the research skill's tools. The coordinator runs in the repo. |
| VA-7 | One owner checkpoint after the review and before any brief is written. It can be skipped with `--go`. |
| VA-8 | Visuals between sections (in the pauses) are later work. |
| VA-9 | With AI suggestions off, the run waits for the visuals pass. Each layer (evidence, footage, graphics) is undecided until the visuals agent's apply or the owner decides it (`evidence_decided`, `footage_decided`, `graphics_decided`). Until then its proposal step waits for the owner (not "skipped"), and no scene is planned. An empty decided layer is "None for this video". Adding an item by hand does not decide a layer. Layers that already had items are decided by the migration. |

---

## 4. Design

### 4.1 Footage without minimums (VIS-002)
- A footage part runs from the middle of the pause before its first word to the middle of the pause after its last word. It never covers drawn shots, overlays or split stretches.
- Every piece chosen for the mark is shown, sharing the part's time evenly; the video `length_s` and still `STILL_MAX_S` caps stay.
- When evidence or a graphic interrupts a mark, its pieces are **shared across the parts in order**, in proportion to each part's length, with at least one piece per part, cycling when there are more parts than pieces.
- A piece is at least 1 frame at the project's frame rate. Only at that physical limit are pieces dropped, with a note.
- Snapping a boundary to a pause keeps each piece at least half of its even share, and moves at most a quarter of it, or `SNAP_S`, whichever is less.
- **Short page and PDF pieces** (about 1.2 s or less) land on their focus with no camera move.
- **Credits:** a montage shows one credit line for its part, naming its sources in order.
- **Cuts:** pieces under 1 s are joined by plain cuts.
- **Pieces per mark:** an agent round may keep up to 9 pieces per mark.

### 4.2 Graphics without minimums (VIS-003)
An overlay runs exactly over its words, from the middle of the pause before to the middle of the pause after. Its brief knows its length, so a short one is designed as a quick reveal. `GAP_S` between overlays, the sound-bite rule and the frame cap stay.

### 4.3 Whole across a scene cut (VIS-004, VIS-005)
- After every scene's timeline is known, a suggestion's run that ends on scene A's last word joins its run that starts on scene B's first word. The condition is that both plans are current and no sound bite sits between them.
- The joined overlay is keyed in scene A, with its words counted across both takes. Its part in B blocks footage and hides shots there. Its brief reads both takes, and either one changing makes it out of date.
- Scene B's own render shows the overlay from the frame where scene B starts.
- As built (VIS-004):
  - A suggestion over a whole scene joins on both sides (a chain).
  - While the scene on the other side is not current, the part waits, with a note.
  - A part that meets evidence is not joined, with a note (planning decided: no split of a joined overlay).
  - A joined overlay over the cap is not joined either, with a note.
  - The overlay cap is now the motion service's 4320 frames.
- Footage marks join the same way, and the sequence of pieces carries on instead of starting over.

### 4.4 The visuals preview (VIS-006)
`GET /api/projects/{id}/visuals-preview` lists every item in story order with times, plus:
- **warnings** (information): footage hidden under evidence or a graphic, graphic ranges that will merge, items too short to read, same-document evidence that will scroll and a split that would stop it, very fast montages;
- **errors** (the hard limits of VA-3).

It reuses the app's constants and span code, so its numbers always match the app.

**As built:**
- **Two routes.** `GET` previews the stored items. `POST` previews a **draft**: each list sent (`evidence`, `footage`, `graphics`) replaces the stored list for that answer only, and nothing is stored. The coordinator checks its draft with it before the checkpoint (VA-7). A draft item gives `text` and, when the words occur more than once, `start`. A draft footage mark may give `pieces`, the number it is meant to show, for the montage check.
- **Entries.** In story order: each claim (`evidence` or `soundbite`), footage mark, graphic suggestion, and each run of words with none of them (`presenter`). Each entry has:
  - `start_s` and `end_s`, from the first word's start to the last word's end. The app adds half the pause on each side.
  - `shown_s`, the time actually on screen.
  - `estimated`.
  - `shares`, the other layers' items on the same words.
- **Times.** A scene whose plan is current gives its words where its timeline plays them, from its story start, so they are the app's own. A scene with a timed take but no current plan gives the take's times, after the scene before. Any other word takes `1 / WORDS_PER_SECOND`, which is 2.5 words a second, the footage brief's estimate.
- **Warnings:**
  - footage hidden under evidence, a sound bite, a graphic, or a drawn shot of a current plan;
  - a one-word footage part or graphic run that gets nothing;
  - graphic suggestions in a draft that touch and are stored as one;
  - an item under 0.5 s;
  - a graphic and evidence that split (sharing 2 s or more), or under 2 s where the graphic covers the evidence full screen;
  - back-to-back evidence that scrolls one page, or what stops it: another document, a split, a scene cut, or a second claim under 2.5 s;
  - a montage under 0.2 s a piece;
  - a sound bite's script warnings;
  - a claim whose reviewed round shows nothing;
  - GLM proposals nobody decided on.
- **Errors:**
  - a note or hint over 300 characters;
  - words that are not in the story, are not whole words, or overlap an item of the same layer;
  - a graphic over 4320 frames (180 s);
  - a sound bite the script rules block;
  - over 100 items in a layer;
  - a draft for a layer the project does not have.
- **What it cannot know.** Before planning, a claim is taken to show on its words, as a shot or a card. The planner may still draw a graphic shot there, in which case the evidence becomes a source line and nothing splits. An evidence shot may also reach past its claim's words. For a planned scene, the shot plans are the truth.

### 4.5 The coordinator skill (VIS-007)
`tools/visuals-skill/vision-visuals/`, installed like the research skills. The stages:
1. Load.
2. Draft, then preview.
3. Two independent critics (a fact-checker and a producer), then preview again.
4. `visuals_review.md`, then the **checkpoint**.
5. Apply through the API.
6. Write both briefs.
7. Two headless research sessions in the round folders.
8. Verify every capture, re-run failures, import.
9. Report.

Each stage reads its state from the API first, so a run can resume.

**As built:**
- **Files.** `tools/visuals-skill/vision-visuals/` holds:
  - `SKILL.md`: goals, toolbox, app facts, limits and the stages;
  - `reference.md`: API recipes, file formats, preview codes, the resume table, the critic, checker and redo prompts, the review template and the headless details;
  - `api.py`: reads, the preview, briefs, imports and jobs;
  - `apply.py`: the draft into the app;
  - `run_research.sh`: one headless research session.

  `tools/visuals-skill/install.sh` copies them to `~/.claude/skills/vision-visuals/` and writes that folder into the permission patterns. The scripts use only the standard library and talk only to the app.
- **Permissions.** Without asking, the skill may run only the read commands:
  - `api.py get`, `preview` and `wait`;
  - `command -v claude`.

  It may also read `~/VisionAIStdData`, and edit files under `explainer_scripts/`. Everything that writes to the app or starts a session asks the owner: `apply.py`, `api.py brief` and `import`, and `run_research.sh`. `reference.md` gives the 4 settings lines that remove those prompts once the owner trusts the flow. The checkpoint stays where the owner says go.
- **Working files.**
  - `explainer_scripts/<folder>/visuals/`:
    - `draft.json`, the preview's draft body with an `id` on every item;
    - `drops.json`, `{id: why}`;
    - `preview.json`.
  - `explainer_scripts/<folder>/visuals_review.md`.
- **`apply.py`.** A dry run by default; `--apply` writes.
  - **Refuses** a draft with errors, with touching graphics, or with an item without its own id.
  - **Matches** draft items to stored ones by id and words, else by words alone.
  - **Drops:** a dropped GLM claim or mark keeps its reason as its hint or note; an owner's item is deleted.
  - **Graphics:** it decides every undecided graphic proposal (kept when its words are a suggestion of the draft), then PUTs the suggestions if they differ.
  - **Afterwards** it compares the stored preview with the draft's. Re-running it on a matching project makes 0 calls.
- **`run_research.sh evidence|footage <round> [prompt]`.** It refuses:
  - a missing research skill;
  - a folder without its brief;
  - a repository;
  - a missing `claude` (`CLAUDE_BIN` overrides the PATH).

  It then runs `claude -p` in the round folder with `--permission-mode dontAsk --strict-mcp-config`, the built-in tools research uses (no Write or Edit), and `--allowedTools` set to the research skill's own `allowed-tools` plus Skill and Agent. The prompt comes from the round's README or is a redo prompt, and the log is `<round>.log`.

---

## 5. Phase overview

| Id | Title | Kind | Hard dependencies | Status |
|---|---|---|---|---|
| VIS-001 | Project setting "AI suggestions" | Code | — | Completed |
| VIS-002 | Footage without minimums | Code | — | Completed (one owner check left) |
| VIS-003 | Graphics without minimums | Code | — | Completed |
| VIS-004 | A graphic stays whole across a scene cut | Code | VIS-003 | Completed |
| VIS-005 | Footage continues across a scene cut | Code | VIS-002, VIS-004 | Completed |
| VIS-006 | Visuals preview endpoint | Code | VIS-003 | Completed |
| VIS-007 | The `vision-visuals` coordinator skill | Code + skill | VIS-001, VIS-006 | Completed (the live run moves to VIS-008) |
| VIS-008 | Owner pilot on project 98 | Owner | VIS-007 | Not Started |
| VIS-009 | The run waits for the visuals pass | Code + skill | VIS-001, VIS-007 | Completed (deploy and project 100 check left) |

**Progress snapshot:** VIS-001 to VIS-006 completed (2026-12-14): Track A (the app) is done, and so is the preview the skill uses. Left to the owner after a rebuild: VIS-002's full render by eye, and a joined graphic and joined footage seen in a full render (a joined graphic needs a paid brief and graphic). VIS-007 completed (2026-12-15): the `vision-visuals` skill, its scripts and installer. Next: VIS-008, the owner's pilot. It needs the `claude` command on the PATH (or `CLAUDE_BIN`) and the owner's go for paid research sessions.

---

## 6. Phases

### VIS-001 — Project setting "AI suggestions"

**Status:** Completed (2026-12-14)

**Objective:** no GLM suggestion call unless the project asks for it.

**Scope:**
- **Migration `0119`:** `projects.ai_suggestions`, a Boolean that is false by default, for existing projects too.
- **API:** create, update and read in `api/projects.py`, the same pattern as `sound_effects`.
- **Pipeline:** when the setting is off, the steps `evidence_claims`, `graphic_suggestions` and `footage_marks` are already done (skipped), and no job is made.
- **Suggest endpoints:** the three of them refuse (422) through a check in each service's `start_suggest`.
- **Frontend:** a toggle in the project settings and the create modal. The suggest buttons are hidden when the setting is off.
- **Limits:** the API's hint and note `max_length` matches the services' 300.

**Out of scope:** removing any GLM code.

**Verification criteria:**
- on a throwaway data folder: migration up, down and up;
- new and existing projects are off, and a pipeline run makes no suggest job;
- the endpoints answer 422 when off and work when on;
- the toggle saves.

**Completion notes:**
- **Backend:**
  - migration `0119_ai_suggestions` adds `project.ai_suggestions` (the table is `project`; BOOLEAN, NOT NULL, `server_default 0`);
  - `services/projects.py`: `create_project(ai_suggestions=False)`, plus the `validate_project`, `update_project` and `_prepare_value` checks. Only a continuous explainer can have it on ("AI suggestions are only for an explainer with a continuous voice."), the same rule as `footage` and `sound_effects`;
  - `api/projects.py`: `ProjectCreate.ai_suggestions` (StrictBool, default false), `ProjectUpdate` and `ProjectDetail`.
- **Gate:** `start_suggest` in `evidence_claims`, `footage_marks` and `graphic_proposals` raises `projects.AI_SUGGESTIONS_OFF_MESSAGE` after the `blocked_reason` check, so both the API (422) and anything else that calls it are covered.
- **Pipeline:** `_evaluate_evidence_claims`, `_evaluate_footage_marks` and `_evaluate_graphic_suggestions` return `_ai_suggestions_off()`. That is one done target with the board note "AI suggestions are off, so GLM is not asked." Only these three evaluators read `has_ai_version`, so no later step waits for GLM.
- **Limits:** the API `max_length` of the evidence hint (`EvidenceMarkIn` and the PATCH body) and of the footage note (`FootageMarkIn` and the PATCH body) is now the services' constants (`HINT_MAX_CHARS`, `NOTE_MAX_CHARS`, 300), instead of 1000.
- **Frontend:**
  - `schema.d.ts` regenerated from the local backend's OpenAPI; the only change is the 3 `ai_suggestions` fields;
  - `settingsDraft.ts` and `ProjectSettingsForm.tsx`: an "AI suggestions" switch in the continuous-explainer block;
  - `CreateProjectModal.tsx`: the switch, always off for a new project and not remembered from the last one, because each ask is a paid call;
  - `StoryMarkup.tsx`: the three Ask GLM buttons show only when it is on. With it off, an old GLM failure alert and a finished job's badge are hidden too, but a running job's badge still shows.
- **Verification (D-11, throwaway checks; no paid call, no job run):**
  1. On a throwaway `DATA_DIR`: `alembic upgrade head`, then `downgrade -1`, then `upgrade head`, all clean. `alembic check` shows no difference for the new column; it does list FLOAT/REAL type differences on other tables, which were there before.
  2. TestClient without the lifespan, so no dispatcher runs; 22/22 pass:
     - a story defaults off, and asking for it on (POST or PATCH) is 422;
     - a non-bool is 422;
     - an explainer row defaults off in the database;
     - the three suggest endpoints are 422 with the off message;
     - the three evaluators give one done target; no job is made;
     - PATCH on works, the evaluators are then not done, and `start_suggest` gets past the gate in all three services;
     - PATCH off works.
  3. UI: the built frontend in headless Chromium (the Playwright of `tools/evidence-capture`), `/api` sent to a test backend on the throwaway database (Origin dropped), with any POST to a suggest endpoint aborted (there were none); 12/12 pass:
     - the step "Propose the evidence claims" shows the story and no Ask GLM button, with the board note;
     - the settings switch is off, turns on and saves (the API reads true);
     - the three Ask GLM buttons then show;
     - it switches off again and saves;
     - no page errors, and 0 jobs in the database at the end.
  4. `ruff check` and `ruff format --check` pass on the changed backend files. Ruff on the whole of `app` fails only on an older E501 in `app/services/lab_deletion.py:805`, a file this phase does not touch. `tsc -b`, ESLint on the changed files and `vite build` pass.
- **Docs:** `DATABASE_STRUCTURE.md` has an update entry and the column row.
- **For the owner:** the Docker app runs this only after a rebuild (`docker compose up --build -d`, as in the README), which applies the migration. Every project, project 98 included, is off after the migration.

### VIS-002 — Footage without minimums

**Status:** Completed (2026-12-14). One check is left to the owner: a full render with a montage, by eye.

**Objective:** §4.1.

**Scope:**
- `footage_placement.py`: the count, the run-on, the notes, sharing across parts, the snap bounds, and the frame floor.
- The `story_pipeline_targets` note branch.
- `footage_clip_layout._timeline`: land on the focus for short pieces.
- The montage credit line.
- Plain cuts for short pieces in `visual_track`.
- `MAX_PIECES_PER_MARK` raised to 9.
- The footage doc §4.9 and the footage skill text.

**Verification criteria:**
- pure checks of `place_footage`: 5 photos over 0.8 s; a mark interrupted by evidence; snapping; the 1-frame floor;
- motion renders of a 0.4 s page piece and a 0.3 s photo;
- one full render with a montage, checked by eye.

**Completion notes:**
- **`footage_placement.py`:**
  - Removed: `MIN_S`, `MAX_LEAD_S`, `MIN_PIECE_S`, the run-on and lead, the `too_short` reason, and the count limit.
  - A part is exactly its words, and every piece plays.
  - **Floor:** one frame at the project's fps plus `FRAME_MARGIN_S` (2 ms). The edges are rounded to milliseconds and frames twice on the way to the render, and without the margin a piece of exactly one frame could lose it.
  - `place_footage(..., fps)` gets the fps from the new `shot_plans._Loaded.fps` (from `project.fps`).
  - **Sharing across parts:** `_allot` shares a mark's pieces across its parts in a scene, in order. With more pieces than parts, each part gets at least one and the rest by largest remainder in proportion to the parts' lengths, ties going to the earlier part. With no more pieces than parts, one each, going round the list. This replaces the cursor.
  - **The floor in use:** a part shorter than the floor gets `no_room`. A part shorter than a frame per piece shows its first pieces, and the rest get `left_out` (new wording). A video shorter than a frame is never shown.
  - **`_snap`:** it reaches `min(SNAP_S, 25% of the even share)` and keeps each piece at least `min(its share, max(floor, 50% of the even share))`.
- **Pipeline:** the `story_pipeline_targets._footage_notes` branch is kept, not removed. `left_out` still exists for the floor case, so "left out / cut short" stays right.
- **`footage_clip_layout`:** `LAND_S` 1.2 and `lands(frames, fps)`. A page or PDF clip that short does not move:
  - with a focus, both cameras are on the focus, and the timeline has `landed: true` and no sweep;
  - without one, both cameras are the first framing (the top of a page, the whole PDF page).
  - `resolved.timeline.landed` is sent only when true, so every other request is byte for byte as before.
- **Motion:**
  - `motion/src/footage/props.ts` accepts `timeline.landed`: focused without a sweep, and refused together with a sweep;
  - `Footage.tsx` draws the highlight whole on every frame of a landed clip;
  - `tsc --noEmit` passes.
- **Credits:** `render_story._with_footage_credits` gives one source line for the touching pieces of one part, by the placed key's `{part}:{item}`. It runs from the first credited piece to the last, and each label is named once: "Photo: Reuters, AP · Video: CNBC". A single piece keeps its own line, and the frozen timeline is unchanged.
- **Transitions:** `visual_track.FAST_FOOTAGE_S` 1.0. Footage to footage where either piece is under 1 s gets no transition.
- **Brief:** `footage_rounds.MAX_PIECES_PER_MARK` is 9; the capture tool accepts `p1` to `p9` from the brief.
- **Skill:** `vision-footage` `SKILL.md` and `reference.md` now say short marks are fine and how to keep a fast sequence (one piece per thing the note lists, numbered in the order the words name them, chosen to read at a glance). Reinstalled with `install.sh`.
- **Owner pieces:** the order of the pieces shown is the owner's (the accept order, which can be changed). The skill does not promise `p1` plays first.
- **Docs:** `Footage_broll_implementation_phases.md` §4.9 is rewritten. The FTG-004 notes are marked superseded, Q-F2 is answered and the brief example says 9. `DATABASE_STRUCTURE.md` has an update entry.
- **Verification (D-11, throwaway; no paid call, the live app untouched):**
  1. `vis002_place.py`, pure, 29/29:
     - `_allot` on 6 cases and 500 random ones;
     - 5 photos over 0.8 s give 5 pieces of 0.16 s, in order and touching, from the part's start to its end;
     - a 0.4 s mark lasts exactly 0.4 s;
     - a mark cut by an evidence shot gives 1 + 3 pieces across the parts, none over the evidence;
     - 1 piece over 2 parts shows in both;
     - 0.1 s with 5 pieces shows 2, with 3 `left_out` notes; 0.03 s is `no_room`;
     - a 0.3 s video is capped; a video under a frame is left out and the photo fills;
     - snapping moves to pauses within reach, keeps the floor, does not move past a quarter of the share, and a long part still snaps 0.4 s;
     - over 3000 random parts at 24, 25, 30 and 60 fps and random scene offsets, every piece is at least one frame after `_ms` and `frame_at`.
  2. `vis002_misc.py`, 14/14: the montage credit line; single pieces and gaps; plain cuts under 1 s and moves at 1.25 s; the landed page and PDF; the 29-frame and 30-frame threshold; a long page unchanged.
  3. **Motion renders** on this checkout's motion service (bundled and run on port 8095, then stopped), from the backend's own layout and request code, with synthetic pictures. All 8 drew, with the right frame counts:
     - a page with a focus at 0.4 s, 2 frames and 1 frame;
     - a page without a focus at 0.4 s;
     - a PDF with a focus at 3 frames;
     - a photo at 0.3 s and at 1 frame;
     - a 2.5 s page on the old path.

     The 1- and 2-frame focused pages would have been refused before. Frame 0 of the 0.4 s page shows the camera on the focus with the highlight drawn.
  4. **The live database, copied read-only** (SQLite backup) and migrated: the old module (git HEAD) and the new one on every project with footage. No placed key is lost, and these change (pieces moved / added):

     | Project | Moved | Added |
     |---|---|---|
     | 91 | 5 | 10 |
     | 92 | 3 | 2 |
     | 94 | 4 | 1 |
     | 95 | 4 | 2 |
     | 96 | 5 | 1 |
     | 97 | 2 | 1 |
     | 98 | 0 | 0 (no footage gathered yet) |

     Every `left_out` note is gone: the pieces the owner chose but the old minimum dropped are shown now. A short mark no longer runs on: project 96's `scene_missing_model_hook/113-115` is now two pieces in 0.21 s (it was one piece of 2 s), and project 91's "on the papers," (`no_room` before) is placed. Each moved or added piece has its clip drawn again on the next run (the motion service, no paid call), and the renders of those projects read as out of date.
  5. `ruff check` and `ruff format --check` pass on the changed files.
- **Not done (owner check):** the full render of a montage by eye. The stored media is in the Docker volume, so a render needs the rebuilt app. Good candidates: project 97 `scene_famous_passports` (now 3 pieces of about 1.2 s each) and project 96 `scene_missing_model_hook` (2 pieces in 0.21 s), for the cuts and the single credit line.

### VIS-003 — Graphics without minimums

**Status:** Completed (2026-12-14)

**Objective:** §4.2.

**Scope:**
- `graphic_overlays.py`: remove the run-on and lead.
- Check that `graphics_resolve.resolve` and the generated-component brief cope with about 12 frames.
- The brief knows the overlay's length.
- The overlays doc §4.2.

**Verification criteria:** a one-word overlay lasts its word; its graphic is made and renders.

**Completion notes:**
- **`graphic_overlays.py`:**
  - Removed: `MIN_S`, `MAX_LEAD_S`, `GAP_S` (it was used only by the run-on) and the run-on and lead code.
  - An overlay is exactly its run, cut at a sound bite as before. The cap (`MAX_FRAMES`, `too_long`) is unchanged.
  - New `FLOOR_S` (one frame at 24 fps plus 2 ms, as for footage). Below it the reason is `no_room`, with new wording.
  - Neighbours meet at most in the middle of the pause between them.
- **Brief writer** (`shot_graphic_brief_writer._RULES`): a BEATS line says a graphic whose words take under about 1.5 s is a flash: one beat on the first words, and one `kpi` number or a `statement` of a word or a few. It already got `shot_seconds`. The instructions are not versioned, so no brief becomes out of date because of this.
- **Component writer** (`graphics_component_writer`):
  - `SHORT_S` 1.5. A "FLASH" block is added after THIS GRAPHIC only when the graphic is shorter than that: readable from its first frame, entering within 3 frames, and no move that cannot finish.
  - Longer graphics get exactly the instructions they had. The usual rule ("complete about half a second later") cannot fit a 9-frame graphic.
- **Unchanged, checked:**
  - overlays pass `frames` explicitly (`shot_graphics`), so `graphics_resolve.MIN_FRAMES` (72) does not apply;
  - resolve keeps beat frames inside the clip (`min(..., frames - 1)`);
  - the motion check draws only frames inside the clip;
  - TRN-001 already cuts plainly into an overlay under 0.5 s.
- **Known behaviour:** a short overlay over evidence is not split: `split_stretches.MIN_SPLIT_S` (2 s) is an anti-flicker rule of the split, not an overlay minimum. The flash covers the evidence full screen for its words. This goes in the skill's app-behaviour section (VIS-007).
- **GLM:** `graphic_proposals_writer.PHRASE_MIN_WORDS` (6) is kept; only its comment changed, since it named the removed `MIN_S`. GLM is off unless the project turns it on (VIS-001).
- **Docs:** `Graphic_overlays_implementation_phases.md` §4.2 and a `DATABASE_STRUCTURE.md` update entry.
- **Verification (D-11, throwaway; no paid call):**
  1. `vis003_place.py`, pure, 9/9:
     - a one-word overlay is exactly its span (2.13 to 2.47 s);
     - neighbours meet exactly;
     - an overlay is cut at a sound bite with no run-on and never covers it;
     - less than a frame beside a bite is `no_room`;
     - over 30 s is still `too_long`;
     - the scene end caps it;
     - over 3000 random short overlays, each is at least one render frame;
     - a 0.34 s overlay draws 9 frames.
  2. A real generated overlay graphic (live copy, `shot_graphic` 470, 152 frames) drew at 9 frames and at 2 frames in this checkout's motion service, with its beats squeezed into the clip, with no error and the right frame counts. That is what a one-word overlay's graphic gets. No model call: a new graphic for a short overlay needs the paid brief and component calls, left to the owner's pilot.
  3. **Live copy, old module (git HEAD) against new:** 9 overlays change span, in projects 92 (1), 94 (1), 95 (3), 96 (3) and 97 (1); 91 and 98 have none. They are the overlays that were lengthened to 3 s or led in. All 9 have a brief, which is now out of date because the overlay moved, so **running graphics again on those projects writes 9 new briefs and graphics (model calls, about 18 or more)**. No overlay key is added or lost.
  4. `ruff check` and `ruff format --check` pass on the changed files.

### VIS-004 — A graphic stays whole across a scene cut

**Status:** Completed (2026-12-14)

**Objective:** §4.3 for graphics.

**Scope:**
- the join pass in `shot_plans`;
- scene B's blocked spans and hidden shots;
- brief material from two takes;
- graphic sounds hidden by story frames;
- a clip offset for scene B's render;
- the overlay frame cap raised to the motion service's;
- a "waiting for the next scene" state.

**Planning decides:** a joined overlay over evidence in scene B. The default is to split it in B like any overlay; otherwise, don't join and give a note.

**Verification criteria:** on a copy of a project:
- one key and one brief for a suggestion across a cut;
- continuous in the full render;
- scene B's render shows the offset part;
- other overlays unchanged.

**Completion notes:**
- **`graphic_overlays.py`:**
  - New pure `join_at_cuts(scenes, spans)`, which reads a `SceneCut` per scene: current or not, its total and word count, its place in the story text, its overlays, and the keys of those that meet evidence. It returns a `Joined` per scene: its overlays, the `Carried` parts it shows, the parts that wait, and `CutNote`s.
  - A suggestion's run counts as running on across a cut when it ends on the scene's last word at the scene's end and the suggestion's text goes on into the next scene. It counts as carried on when it starts on the first word at 0 and the text began in the scene before.
  - Chains over whole scenes are joined.
  - If any part of a chain waits, all of it waits (`waiting_next`, `waiting_before`), so no half gets a brief.
  - A part that meets evidence (`cut_evidence`), or a whole over the cap (`cut_too_long`), stays as separate overlays with a note.
  - `Overlay` gains `parts` (a `Part` per later scene: its words, span there, `offset_s` into the overlay, `word_offset`), `reaches` and `part_in`.
  - `MAX_FRAMES` is 4320, the motion service's cap; the `too_long` text says "about 3 minutes".
- **`shot_plans._build`:** now two passes. Pass 1 covers each scene's status, evidence, overlays and split stretches. Then `_join_overlays` runs, then pass 2 covers footage and hidden shots.
  - Scene B's footage is blocked by the carried part, and its covers hide the shots under it.
  - `SceneEntry` gains `carried_overlays` and `overlay_notes`. Waiting parts are in `unplaced_overlays`.
  - Without suggestions, the join is an identity.
- **`shot_graphic_briefs`:** `_overlay_material` reads a joined overlay's words on from the later takes (`_later_takes`).
  - B's words are timed `offset_s` plus their scene time.
  - The context runs over both takes, with B's unit ids prefixed by its scene.
  - The saved inputs record `overlay.parts` (scene, words, take and timing ids).
  - A new reason fires when they change, so either take changing makes the brief out of date.
  - A later take that cannot be read blocks the brief with its reason.
  - Briefs of overlays that were not joined record no `parts` and read exactly as before: checked, no existing brief reads the new reason.
- **Render:**
  - `story_renders._overlay_sources` adds, for scene B, an `OverlaySource` with `home_scene_id` and `start_s` before 0.
  - `story_render_plan._overlay_entries`:
    - leaves such a part out when the home scene is in the render (the full render lays the overlay once, from A, across the cut);
    - otherwise lays it from the render's first frame with `clip_offset` and `shown_in`, whose `source_frames` count the offset.
  - The render job parses `clip_offset` (default 0; refused when negative or with pieces) and plays the clip from it (`card_overlays`).
  - The graphic sounds' covers are matched by story frames instead of by scene. A carried part's sounds are dealt with the scene it is shown in, and its clock starts before the render.
  - `overlay_reasons` and `played_graphics` treat a carried overlay as part of scene B's render (`story_renders.shown_in`).
- **Caps:** `shot_graphics.MAX_FRAMES` is `graphics_resolve.MAX_FRAMES` (4320). Footage stills keep their own 720-frame cap (`footage_placement._STILL_MAX_FRAMES`), so footage is unchanged.
- **Board:** the graphic briefs step's warnings list each cut note. Waiting parts appear with the other graphics that got none. No API or frontend change.
- **Verification (D-11, throwaway; no paid call, no job):**
  1. `vis004_join.py`, pure, 36/36:
     - a plain join (key, end, text, part, offset, word offset);
     - each way of waiting;
     - a locked tail when the next scene is out of date: drawn, no wait;
     - evidence and too-long notes;
     - different suggestions;
     - a three-scene chain;
     - a chain that waits;
     - a suggestion that ends at the cut;
     - two chains through one scene;
     - a lead pushed by a sound bite.
  2. `vis004_integration.py` on the live copy, with a suggestion across a real cut added in memory (rolled back), 43/43 on project 96 (`scene_verdict_switch_or_stay` | `scene_ninth_question_and_close`) and 43/43 on project 91 (`opening_hook` | `presenter_intro`):
     - placement and B's part: B's footage stays off it, B's covered shot is hidden, and no other overlay of the project changed;
     - brief material from both takes: B's first word timed after the cut, the context across both;
     - saved inputs and the out-of-date reason;
     - the graphics entry waits for its brief;
     - full-render entry, one across the cut;
     - A's render cut at A's end;
     - B's render: from B's first frame, with a clip offset within one frame of where the full render is at B's start;
     - shifted, parsed and laid by the render job, so the clip plays from the offset;
     - sounds hidden across the cut;
     - B's render staleness.
  3. **The live copy as it is:** no suggestion crosses a scene cut, so the join changes nothing there.
     - The new cap places one more overlay: project 94, `scene_solving_the_puzzle` `8-73`, 30.6 s, which was too long before. Running graphics there writes its brief and graphic (model calls).
     - No existing brief reads the new reason.
  4. `ruff check` and `ruff format --check` pass on the changed files.
- **Not seen:** a joined graphic in a real full render. It needs a paid brief and graphic, so it is left to the owner's pilot.

### VIS-005 — Footage continues across a scene cut

**Status:** Completed (2026-12-14)

**Objective:** §4.3 for footage.

**Scope:** join a mark's runs across a cut, continue the pieces, and update B's blocked spans.

**Verification criteria:** a montage across a cut plays on without restarting.

**Completion notes:**
- **`footage_placement.place_story(scenes, spans, fps)`** (new, pure) places the footage of all scenes together from a `SceneRuns` per scene. A scene's `SceneRuns` holds:
  - its runs, shots, blocked spans and pauses;
  - its total and word count;
  - its place in the story text.
- **How a run joins across a cut:** a mark's run on a scene's last words, at its end, joins the mark's run on the next scene's first words, at 0, when both scenes are current and the mark's text runs across the cut.
  - A chain goes on through a scene only while that scene's lead run is also its tail run. So a mark split by a sound bite inside a scene joins on each side separately.
  - The chain becomes one `Wanted` in the scene where the words start: the later words are shifted by the scenes' lengths and numbered on.
  - That scene is placed with the later scenes' pauses, the cut itself as a pause, and their blocked spans and drawn shots, all shifted.
  - Pieces that reach into a later scene get `PlacedPiece.carried` (`PieceCarry`: span there, `offset_s` already played).
  - That scene then places its own runs with the carried pieces blocked, and gets them as `CarriedPiece`s.
  - With nothing across a cut, the result is exactly `place_footage` per scene (checked).
- **`shot_plans`:** `_footage` becomes `_footage_runs`, which builds the `SceneRuns`. `_build`'s pass 2 calls `place_story` once.
  - `SceneEntry.carried_footage` is new.
  - Hidden shots count carried parts.
  - The marks whose words are all a sound bite are still `unplaced_footage` of their scene.
- **Render:**
  - `story_renders._footage_sources` adds a scene's carried pieces as `FootageSource`s with `home_scene_id`, starting before 0 when they cross.
  - `story_render_plan._footage_entries` leaves them out when the home scene is in the render. Otherwise it lays them from the first frame with `clip_offset` and `shown_in`, whose `source_frames` count the offset.
  - The render job parses `clip_offset` on footage (default 0, refused when negative) and plays from it.
  - `footage_reasons` counts a carried piece in scene B's render.
  - Credits group by part as before (VIS-002).
- **Footage still cap:** unchanged at 30 s (`_STILL_MAX_FRAMES`, from VIS-004).
- **Docs:** `Footage_broll_implementation_phases.md` §4.9 and a `DATABASE_STRUCTURE.md` entry.
- **Verification (D-11, throwaway; no paid call, no job):**
  1. `vis005_story.py`, pure, 25/25:
     - a join (pieces in order in one part keyed in A, edges rising, the later pieces carried with right spans and offsets);
     - B out of date (A alone);
     - one video playing once across the cut;
     - B's evidence shot and overlay avoided (a one-word leftover gets `one_word`);
     - a chain over a whole scene;
     - a mark split by a sound bite in B, joining A and C separately;
     - with nothing across, identical to `place_footage` per scene.
  2. `vis005_integration.py` on the live copy:
     - For projects 91, 92, 94, 95, 96 and 97, footage is identical to placing each scene alone (no live mark crosses a cut): 31, 9, 29, 14, 11 and 3 pieces, none carried.
     - On project 96, a mark added in memory across `scene_verdict_switch_or_stay` | `scene_ninth_question_and_close`, 48/48 checks in total, with four pieces and then one 20 s video:
       - all pieces in A, in order, keyed `79-86` (A has 82 words);
       - the four-piece case put a piece boundary exactly on the cut;
       - the video played once across it (33.125 to 36.625 s, B sees 1.917 s already played);
       - the other footage unchanged;
       - full render: each piece once, touching;
       - A's render: cut at A's end;
       - B's render: the carried pieces with offsets within a frame of the full render;
       - parsed and laid from the offset;
       - B's render staleness.
  3. VIS-002, VIS-003 and VIS-004 checks re-run: all pass. VIS-003's "over 30 s" case now reads "over 180 s", because of VIS-004's cap.
  4. `ruff check` and `ruff format --check` pass on the changed files.
- **Not seen:** joined footage in a real full render, left to the owner after a rebuild. A cut-crossing mark has to be made first; none exists on live data.

### VIS-006 — Visuals preview endpoint

**Status:** Completed (2026-12-14)

**Objective:** §4.4.

**Scope:** `services/visuals_preview.py` (pure) and a GET endpoint.

**Verification criteria:** on project 98, the timeline and warnings match `explainer_scripts/qwen4_vs_gemma4/visuals_review.md`.

**Completion notes:**
- **`services/visuals_preview.py`** (new):
  - `build(Inputs)` is pure: the entries, warnings, errors and totals.
  - `draft_claims`, `draft_marks` and `draft_graphics` read a draft.
  - `preview(session, project, draft)` reads the project:
    - the claims as `evidence_claims.state` gives them, with the sound bite rules;
    - which claims a reviewed round shows (`evidence_review.shown_claims` and `shown_soundbites` against `evidence_rounds.state().covered`);
    - the documents of their first and last pieces (`evidence_item` `kind`, `pdf_sha256` and `source.final_url`, as `evidence_continuity` compares them);
    - the marks and their pieces shown (`footage_decisions.shown_marks`);
    - the graphic suggestions;
    - the scenes (`speech_synthesis.state`), the timed takes (`take_timings.scene_clocks`) and, for planned scenes, the plan's timeline, story start and drawn shots (`shot_plans.state`).
  - The numbers are the app's own:
    - `WORDS_PER_SECOND`;
    - `split_stretches.MIN_SPLIT_S` and `evidence_continuity.MIN_FOLLOW_S`;
    - `graphic_overlays.MAX_FRAMES` and `FPS`;
    - the services' note limits and item caps.
  - The take words are matched to the story's words by `graphic_suggestions.take_suggestions`.
  - Draft graphics are merged as `graphic_suggestions._merge` merges them.
  - The one-word rules are those of `footage_placement._parts` and `shot_plans._graphic_overlays`.
- **`api/visuals_preview.py`** (new):
  - `GET` and `POST /api/projects/{id}/visuals-preview`, with `VisualsPreviewOut` (entries, warnings, errors, totals, `words_per_second`, `draft`) and `VisualsDraftIn`.
  - 422 without a saved story, 404 without the project.
  - A draft may break the app's limits (up to 500 items, 5000-character notes), so that the preview can say what is wrong instead of refusing.
  - `schema.d.ts` was regenerated: additions only.
- **Verification (D-11, throwaway; nothing written, no job, no call):**
  1. `vis006_checks.py`, pure, 54/54:
     - estimated times and presenter runs;
     - footage partly, fully and one-word hidden, and under a sound bite;
     - a graphic beside a sound bite;
     - a split versus a graphic over evidence;
     - scroll pairs: unknown, the same and different documents, a cut, a split, too short, a word between;
     - fast montages, undecided proposals, every error;
     - take times: timed, after a take, stale, an unsaid word;
     - draft locating (once, twice, missing, not whole words, overlap), merging and snapping;
     - kept documents, pieces and nothing-shown;
     - drawn shots.
  2. `vis006_api.py` on the live copy, 36/36:
     - **Project 98 (no scenes):**
       - 1,725 words: 315 under evidence, 263 under footage, 509 under graphics and 638 presenter;
       - about 690 s;
       - 24 evidence claims, 19 footage marks and 27 graphics;
       - the beat order of the review's beat map;
       - no errors;
       - two warnings: c18 → c34 → c19, the back-to-back licence receipts, which the review styles as a quick stack.
       - All of this matches `visuals_review.md`.
     - The stored lists sent back as a draft give the same preview.
     - A changed draft gives a split, a merge, hidden footage and a fast montage.
     - Bad drafts give errors; an unknown field gives 422 and a missing project 404.
     - Every project answers in under 0.4 s.
     - **On projects 91, 94 and 96 (planned):**
       - each timed graphic starts 0 to 0.4 s after the placed overlay, which starts at the middle of the pause before;
       - each placed footage mark's seconds are within 1 s of `shown_s`;
       - every footage mark the app reports as covered is predicted.
  3. `ruff check` and `ruff format` pass; `tsc -b` passes.
- **Not done:** no UI. The preview is for the coordinator skill (VIS-007) and for the API.

### VIS-007 — The `vision-visuals` coordinator skill

**Status:** Completed (2026-12-15). The live run of stages 6 to 9 moved to VIS-008: it needs `claude` and paid sessions.

**Objective:** §4.5.

**Scope:**
- the skill's `SKILL.md`, `reference.md` and `install.sh`;
- a check that `claude` is on the PATH;
- the memory note reduced to a pointer.

**Verification criteria:**
- stages 1 to 5 write nothing before the checkpoint;
- a dry run of stages 6 to 9 on project 98 (with the owner's go).

**Completion notes (2026-12-15):**
- **Built** as described in §4.5 "As built". Also:
  - the README gained a "visuals skill" section;
  - the "rules" sections of the project 96 and 98 reviews are marked as dropped, so the skill doesn't read them as rules;
  - the agent's memory note is now a pointer to the skill.
- **Checks.** These ran on a throwaway copy of the database through `TestClient`. Nothing left the machine.
  - **`apply.py`, 19/19.**
    - The dry run lists 13 calls and writes nothing.
    - `--apply` makes the app match the draft:
      - evidence: a GLM claim kept, one dropped with its reason, a hint changed, an owner's claim deleted, a new claim with its kind, and a new sound bite with its speaker;
      - footage: a GLM mark dropped with its note, a note changed, a new mark;
      - graphics: GLM's proposals decided, 3 suggestions.
    - Running it again makes 0 calls.
    - It refuses a draft with errors, one without ids, and touching graphics, and writes nothing.
  - **`api.py`, 12/12.**
    - Reads, the stored and draft preview tables, and `--out` (refused outside the working folder).
    - Brief and import wait for their job and print the round or the report. A failed job is reported.
  - **`run_research.sh`**, with a fake `claude`:
    - the arguments (dontAsk, the tool list, the research skill's allowed tools, Skill and Agent);
    - the README prompt on stdin, and the round folder as the working folder;
    - the log, and a redo prompt;
    - the refusals.
  - **`install.sh`**, into a temporary home:
    - the folder is written into every pattern;
    - a reinstall works;
    - a foreign folder and a link are refused;
    - notes appear for missing research skills and a missing `claude`.
  - `ruff check` and `ruff format` pass.
- **"Stages 1 to 4 write nothing" holds by construction.** The only commands allowed without asking are reads, and `apply.py`, the brief and the sessions come after the checkpoint in the skill. A real model session was not run, because it is paid and needs `claude`, so it is checked in VIS-008.
- **For the owner:**
  - `claude` is not on the PATH yet. Install it, or set `CLAUDE_BIN`, for example to the binary the Cursor extension bundles.
  - The headless sessions honour the owner's own `~/.claude/settings.json` allow rules, as a hand-opened round does. Some of those rules are broad and come from other projects, for example `Bash(npm run *)`. Review them before VIS-008.

### VIS-008 — Owner pilot on project 98

**Status:** Not Started

**Objective:** run `/vision-visuals 98`, compare its results with a manual round, and tune the skill.

**Steps (prepared by VIS-007):**
1. **Install `claude`** for the terminal, or set `CLAUDE_BIN` in `~/.zshenv`.
2. **Install the skills.** Run these, then restart Claude Code:
   - `tools/evidence-skill/install.sh`: the installed copy, checked on 2026-12-15, is older than the repository's;
   - `tools/footage-skill/install.sh`: that copy is current, so this is only if it changes again;
   - `tools/visuals-skill/install.sh`.
3. **Rebuild the app:** `docker compose up --build -d`.
4. **Review `~/.claude/settings.json`.** The headless research sessions honour its allow rules.
5. **Run it.** Open Claude Code in the repository and type `/vision-visuals 98 the review is done, start at the briefs`. Project 98's items were applied by hand on 2026-12-14, and there is no `visuals/draft.json` for them.
6. **Compare the rounds** with a manual round. Judge whether the checkers' verdicts match your review in the app.
7. **Do a full run** on a fresh project with AI suggestions off.

**Completion notes:** —

### VIS-009 — The run waits for the visuals pass

**Status:** Completed (2026-12-17; the rebuild and the check on project 100 are left)

**Why:** with AI suggestions off (VIS-001), the three proposal steps were "done (skipped)", and the evidence and footage steps then counted "no claims" and "no marks" as done. So a project whose visuals pass had not run went on to shot planning with no visuals at all (projects 99 and 100). The owner asked on 2026-12-15 for the run to wait for the agent unless the owner moves a layer on by hand (VA-9).

**What changed:**
- **Storage:** migration `0120` adds `project.evidence_decided`, `footage_decided` and `graphics_decided` (BOOLEAN, default 0). Backfill: a layer is decided when it has any stored version of its claims, marks or graphic proposals, or kept graphic suggestions. On the live data that is every layer of projects 91 to 99; project 100 waits on all three.
- **Rule:** `services/visuals_pass.py` (pure): a layer waits when it is on, AI suggestions are off and it is not decided.
- **Pipeline:** `_ai_suggestions_off(project, layer)` in `story_pipeline_targets.py` returns a target that awaits the owner ("Waiting for the visuals pass: run /vision-visuals <id>, or choose "None for this video" ...") while the layer waits, and a done target with the note "The <layer> are decided." once it is. With AI suggestions on, nothing changes.
- **Shot planning:** `shot_plans._load` holds every scene that needs a plan with `visuals_pass.VISUALS_FIRST_MESSAGE` while any layer waits; the shot plans step treats it as awaiting the owner, like `EVIDENCE_FIRST_MESSAGE`. Plans already made are kept.
- **API:** the three fields are in `ProjectDetail` and `ProjectUpdate` (`PATCH /api/projects/{id}`), only for a continuous explainer.
- **Owner controls:** the story markup page shows a status line per layer (`VisualsPassStatus.tsx`): "Waiting for the visuals pass" with **None for this video** (no items) or **Done** (items marked by hand), and "Set · N" or "None for this video" with **Reopen**.
- **Skill:** `apply.py` marks each layer in the draft decided as its last call, only once the stored items match the draft, and only for layers not decided yet (so the 0-call resume check still holds). An empty list decides "None for this video". `SKILL.md` and `reference.md` say so.
- **Not done:** the steps keep their names ("Propose the ..."); the visuals preview does not return the flags (the skill reads them from the project).

**Checks:** 10 new tests (`tests/test_visuals_pass.py`): the rule, each proposal step waiting and making no call, decided steps done with a note, the owner's PATCH and its refusals. All 351 backend tests pass; ruff clean; the frontend type-checks. Migration `0120` runs up, down and up on an empty database. The backfill was read (read-only) on the live database.

---

## 7. Progress tracking

When a phase changes status, update its Status line, its row in §5, the snapshot and the log. If a contract changes, update §3 or §4.

## 8. Open questions and risks

| ID | Question | Default until answered |
|---|---|---|
| Q-V1 | How short can a graphic be and still read? | The agent decides; the preview warns under about 0.5 s |
| Q-V2 | Do very fast montages feel busy with pushes? | Plain cuts under 1 s per piece |
| Q-V3 | The `claude` command line is not installed on the owner's Mac yet | VIS-007 checks for it (`run_research.sh`, `install.sh`) and stops with install steps; `CLAUDE_BIN` can point to an existing binary |

---

## Appendix — Progress log

| Date | Phase | Change |
|---|---|---|
| 2026-12-14 | — | Document written from the approved plan |
| 2026-12-14 | VIS-001 | Completed: `project.ai_suggestions` (migration `0119`), suggest endpoints and pipeline steps gated, settings and create switches, Ask GLM buttons hidden when off |
| 2026-12-14 | VIS-002 | Completed: footage placed exactly on its words with every piece shown (frame floor), pieces shared across parts, landed page/PDF clips, one credit line per montage part, plain cuts under 1 s, 9 pieces per mark. Full render by eye left to the owner |
| 2026-12-14 | VIS-003 | Completed: overlays placed exactly on their words (one-frame floor), flash rules for the brief and component writers. 9 existing overlays change span (their briefs go out of date) |
| 2026-12-14 | VIS-004 | Completed: overlays joined across scene cuts (chains, waiting, notes), brief material from both takes, scene B's render from a clip offset, overlay cap 4320. No live overlay crosses a cut; the cap places one more (project 94) |
| 2026-12-14 | VIS-005 | Completed: a mark's runs across scene cuts placed as one (`place_story`), pieces carried into the next scene, scene B's render from a clip offset. No live mark crosses a cut, so live footage is unchanged |
| 2026-12-14 | VIS-006 | Completed: `GET`/`POST /api/projects/{id}/visuals-preview` (stored items or a draft, nothing stored): entries in story order with the app's own times, warnings and errors. Matches project 98's review; times and hidden footage match the app on planned projects |
| 2026-12-15 | VIS-007 | Completed: the `vision-visuals` skill (`SKILL.md`, `reference.md`), `api.py`, `apply.py`, `run_research.sh` and `install.sh`; README section; past reviews' rules marked as dropped. Checks on a throwaway database; the live run of stages 6 to 9 moves to VIS-008 |
| 2026-12-17 | VIS-009 | Completed: the run waits for the visuals pass (migration `0120`, three decided flags, proposal steps await the owner, shot planning held, owner controls on the story markup page, `apply.py` decides the layers). Rebuild and project 100 check left |
