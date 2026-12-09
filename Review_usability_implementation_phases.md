# Vision AI STD — Review Usability Phases

The owner reviews every graphic, evidence piece and footage moment of an explainer on the pipeline board. Today that means scrolling past every card on every visit, rewriting a graphic's brief on one step and making the graphic again on another, and losing sight of earlier graphics whenever a brief is rewritten (§2). This document makes review quick and redoing a graphic one step:

- every review card can be found by the words spoken over it (§4.2);
- a graphic the owner marked as reviewed stays folded until the graphic the video uses changes (§4.3);
- a graphic is redone from its own card in one step, with an optional note or a brief edited by hand (§4.4 to §4.6, §4.8);
- graphics made from an earlier brief stay on the card and can still be used (§4.7);
- a graphic suggested over some words can carry a note for the model (REV-009);
- evidence and footage the owner has not decided on come first, and decided ones fold away (§4.9);
- on an explainer, a take whose words do not match well enough, or a clip with too few frames, gives a warning and never a block or an automatic retry (§4.10).

- The conventions of `Implementation_phases.md` (§3.3 to §3.5, §6) and `Evidence_layer_implementation_phases.md` apply unchanged. Table and column details go in `DATABASE_STRUCTURE.md`. The newest migration when this was written was `0109`.
- It builds on the explainer graphics phases EXG-004 to EXG-007 (as the docstrings of `services/shot_graphic_briefs.py` and `services/shot_graphics.py` describe them), OVL-002 and OVL-004 of `Graphic_overlays_implementation_phases.md`, and the owner's notes of PHASE-038 (`services/user_feedback.py`).
- Written 2026-12-08, from the owner's review notes.

---

## How to use this document

Use the Opus → Sonnet workflow of `Evidence_layer_implementation_phases.md` ("How to use this document"), with this document's name and the prefix **REV-**. Every phase has the same fields: Objective, Current state, Scope, Out of scope, Dependencies, Expected outcome, Verification criteria, Completion checklist and Completion notes. Items marked **Planning decides** are left open on purpose and must be settled in the plan.

**Owner phases** (REV-011) are done by the owner. The agent prepares the steps, runs nothing destructive and no paid call (no model call, no H3 clip on a real project) without the owner's explicit go-ahead, and records the results.

### Why some phases can run in parallel

- **Two migrations, never at the same time.** Only REV-003 (`review_mark`) and REV-006 (`shot_graphic_choice.attempt_id`) add one. REV-003 landed first with `0110`. `0111` was then taken by the thumbnails (`0111_thumbnail_ideas`), so REV-006 takes `0112` (or the next free number). Every other phase keeps its data in existing JSON (`inputs`, `job.input`, `project.graphic_suggestions`).
- **Four tracks.**
  - **Checks:** REV-001 touches only the explainer's word and frame checks.
  - **Review:** REV-002 (search), then REV-003 (reviewed graphics) and REV-010 (evidence and footage).
  - **Redo:** REV-004 (labels and hover), REV-005 (notes for the graphic writers) and REV-007 (brief by hand), then REV-008 (one Redo), and REV-006 (earlier graphics) after REV-004.
  - **Suggest:** REV-009 (a note on a suggested graphic).
- **The search and the folds are frontend only** for graphics and evidence. Footage needs one more field on its review payload (§4.9).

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

1. finds any graphic, evidence claim or footage mark by typing a few of the words spoken over it;
2. marks a graphic as reviewed. On every later visit it is one folded line, until the graphic the video uses changes; then it opens again and says so;
3. sees the evidence claims and footage marks they have not decided on first, and the decided ones folded in a group of their own;
4. redoes a graphic from its card in one step: a new brief and new graphics, or new graphics from the same brief, with an optional note the model follows;
5. can edit a graphic's brief by hand, the way they edit a video clip's prompt, and make the graphics from it;
6. sees on every graphic which brief it was drawn from, and that brief (and the note used) on hover;
7. understands every button of the graphics cards from its label and its hover text;
8. can still pick a graphic made from an earlier brief after rewriting the brief, with a clear cue that it came from an earlier one;
9. can give a note when marking words as a graphic;
10. on an explainer, is never stopped, and never charged for an automatic retry, because the words heard in a take or the frames of a clip are off: they see a warning and retry by hand when they want to.

Projects that are not explainers are unchanged.

---

## 2. Current state

### 2.1 Reviewing graphics

- **Two steps.** Graphics are two steps of the board: **Graphic briefs** (`GraphicBriefsPanel.tsx`) and **Graphics** (`GraphicsPanel.tsx`), opened by `StepPanel.tsx` (around lines 242 and 244).
- **Every card is fully open.** A Graphics card shows the shot's spoken words (`shot.spoken_text`, `GraphicsPanel.tsx:338`), its times, the brief version, the planner's description, one playback bar, both versions' videos side by side, the version choice (Automatic, Generated component, Building blocks), and per version its attempts and **Ask again**. A project with 30 graphics is 30 tall cards with two videos each.
- **No search, no filter, no fold.** The words are on the card, so the browser's find works, but only on what is rendered and only by scrolling from hit to hit.
- **Nothing is remembered on the board.** `projectPanels.ts` remembers open panels in the browser (`visionaistd.project.{id}.openPanels`), but only the classic project page uses it: the board gives every panel `isOpen: () => true` (`BoardStepDetail.tsx:27-34`).

### 2.2 Redoing a graphic

- **The brief.** `write_shot_graphic_brief` (one model call) writes it from the shot's words and the sentences around them. The Graphic briefs card has **Write again** and **Write again with a note** (`FeedbackModal`, `user_feedback`). The Graphics card has **Write the brief again**, with no note. Its hover text says the graphics are not made again until **Make the graphics** is pressed.
- **A new brief starts empty.** A new brief is a new `shot_graphic_brief` row, and its graphics are read by its `brief_id` (§2.3). The card reads "Nothing made yet" until the owner presses **Make the graphics** or the pipeline runs. This is the two-step problem.
- **Ask again takes no note.** It is one paid model call, a new attempt from the same brief (`shot_graphics.ask_again`). Neither `graphics_component_writer.build_request` nor `graphics_block_scene_writer.build_request` has a feedback block. The only notes they ever get are the repair and retry notes (`repair_request`, `layout_retry_request`, `_with_note`).
- **No edit by hand.** "Nothing here is stored but the versions; there is no manual edit" (`shot_graphic_briefs.py`, docstring). The table already allows it: `shot_graphic_brief.source` is `ai` or `manual` (`DATABASE_STRUCTURE.md` §4.76). The checks a model's brief passes are `shot_graphic_brief_writer.check_answer(answer, shot_words, context_text)`, and their messages are written for the user.
- **What an attempt was drawn from is not shown.** A version card says "Attempt n of m", not which brief it came from, and no hover shows the brief.
- **Unclear words.** "Ask again" (a version) and "Write the brief again" (the brief) sit on one card, with no hover text on the first beyond its cost. The Graphics lab uses "Ask again" for a whole new run, which means something else.
- **A precedent for chaining.** The Graphics lab's brief job starts the engines when it succeeds (`write_lab_graphic_brief.py`, `then_start_engines`, line 159). A failure there never fails the brief job.

### 2.3 Why earlier graphics disappear

- `_rows_by_shot` groups attempts by scene, shot, **brief**, engine and variant. `_build` reads only the group of the shot's newest brief (`shot_graphics.py`, around line 788). Attempts of earlier briefs are still stored but are never listed.
- An attempt is **current** when its recorded `inputs.resolved_sha256` equals the hash of the newest brief resolved now (`_attempt`). The resolved brief contains the brief itself, so an attempt of an earlier brief is never current, even when the words, times, theme and size it was drawn for are all unchanged.
- `shot_graphic_choice` names an engine and a `brief_id`, and counts only while that brief is the newest. So the owner chooses a version, never an attempt, and a new brief resets the choice. The video used (`_used`) is the newest current attempt of the chosen version.
- Story renders read only `entry.used` (`story_renders.py`, around lines 392 and 743). The pipeline reads `entry.done` (`story_pipeline_targets.py`, around line 2337). The full-screen drawing of an overlay (TRN-005) is looked up under the newest brief (`_full_engine`, `_start_full`).

### 2.4 Suggesting a graphic

- The selection bar (`SelectionToolbar.tsx`) offers **Evidence** (with "Note for the research" under More), **Footage** (with "What should the viewer see?") and **Graphic**, which takes no note: "The kind and the note are for the evidence part."
- A suggestion is `{id, start, end, text}` (`graphic_suggestions.py`). `GraphicSuggestionIn` in `api/projects.py` forbids other keys. Ranges that overlap or touch are merged (`_merge`), and `reanchor` follows edits of the story.
- An overlay's brief is told only `OVERLAY_DESCRIPTION` ("The owner asked for a graphic over these words. Show what they say.") where a shot has the planner's description (`shot_graphic_briefs.py:62`).
- GLM's proposals (`graphic_proposals.py`) are kept or dropped in the mark-up step. A kept one is copied into the suggestions with no note.

### 2.5 Reviewing evidence and footage

- **By claim and by mark, in story order, all open.** `EvidenceReview.tsx:670-681` renders every claim of the newest round as a `ClaimCard` with its pieces inside. `FootageReview.tsx:835-865` does the same for marks. Neither has a search, a filter, a sort or a fold.
- **The decisions already live on the server.**
  - Evidence: each piece has a `verdict` (accepted, rejected or null), each claim has `decided` (`evidence_review.is_decided`: every usable piece has a verdict, and something is shown or "No proof on screen" is set), and the review lists `undecided` claim ids. Stored in `evidence_review.content`.
  - Footage: each piece has a `verdict`, each mark has `undecided` (a count) and `no_footage`. Stored in `footage_decision.content`.
- **The words.** A claim card shows its words (`claim.text`) and the whole sentence (`claim.sentence`). A footage mark shows only its words (`mark.text`): `FootageReviewMarkOut` (`api/footage_review.py:122-139`) has no `sentence`, although the round brief has one (`footage_rounds.brief_marks`). No payload has a scene id.

### 2.6 The explainer's word and frame checks

None of the checks below has a branch for the project's kind: an explainer is judged exactly like a story.

- **Words heard in a clip** (`services/dialogue_check.py`).
  - `compare` scores the words heard in an H3 clip against the shot's line: the `SequenceMatcher` ratio as a percentage, tried with four rules (`RULES`: exact, numbers, spelling, homophones). Below the setting `dialogue_match_threshold` (default 80) the take fails with `DIALOGUE_MISMATCH` ("matches the dialogue by X%; Y% is needed").
  - It also fails, whatever the threshold, with `NO_SPEECH`, `EXTRA_SPEECH` and, for a shot with no lines, `SPEECH_IN_SILENT_SHOT` (`compare_silent`).
  - A failed check is stored with `kind: "clip"` (`to_json`), which makes it retryable.
  - The job is `check_take_dialogue` (`_compare_and_store`, around lines 234 to 328). A pass selects the take. A fail sets `retry_take_id`, and `_retry` calls `shot_takes.queue_retry`.
  - On a continuous explainer a presenter shot uses the scene's voice take (the clip's own sound is dropped at render), yet the check still decides and retries.
- **Frames of a clip** (`services/take_validation.py`, `_clip_problems`).
  - `WRONG_FRAME_COUNT` when the measured frames differ from those requested (more or fewer), and `TOO_SHORT` when they are fewer than the shot's target needs. Both are `kind: "clip"` failures, next to `UNREADABLE`, `DECODE_ERROR`, `NO_AUDIO` and `WRONG_SIZE`.
  - Run by `generate_shot._check_and_store` (which retries) and `check_shot_takes` (older takes, no retry), both through `shot_takes.judge_take`.
- **Retries.** `queue_retry` (`services/shot_takes.py`, around 1557) retries a `clip` failure up to the setting `shot_take_max_retries` (default 2), each retry a paid H3 clip. When they are used up, the shot is `failed`.
- **The block.** `_evaluate_shot_generation` turns a failed shot into a block (`_failed_shot_reason`: "No take passed its dialogue check … Generate the shot from its own button to retry, or select one of its takes to use it anyway"). The run stops, and scene and story renders wait for it.
- **The render.** `story_render_plan` allows a clip one frame short and repeats its last frame (D-9). A clip shorter than that raises `RenderPlanError` ("A clip is shorter than its shot … Regenerate it, or select another take"), even for a take the owner accepted with **Use anyway**.
- **The escapes today.** **Use anyway** on a take (`select_take`, which also stops the retries); **Score dialogue again**; the global settings (`shot_take_max_retries` 0 stops retries for every project; neither setting lifts the block).
- **Warnings that already exist and do not block.**
  - A dialogue check that passes with a problem attached: `NOT_VERIFIABLE` (orange "Speech not verifiable" on the take in `ShotTakesPanel.tsx`).
  - A report-only check (`report_only`, `kind: None`): shown, never decides the selection, never retried.
  - Step notes: `StepView.warnings`, shown on the board under the step and in a run in yellow.
  - Render-plan warnings: `{code, scene_id, shot_id, message}`, for example `TAKE_OUT_OF_DATE`, shown by `StoryRenderPanel.tsx` and `SceneRenderList.tsx`.
- **The voice take's word timing is a different check.** On a continuous explainer, a scene's synthesized take whose words match below `word_timing_match_threshold` (default 70) gets estimated timing and blocks cut planning (`take_timings.poor_match_reason`: "… too few to cut on. Make the scene's take again."). It is not part of video creation, and the cuts and graphic beats are placed on those word times. A recorded take already only warns (`keep_poor_match`). See Q-R9.

---

## 3. Decisions

| ID | Decision |
|----|----------|
| RV-1 | **Search by the spoken words.** Every review panel (Graphic briefs, Graphics, Evidence review, Footage review) gets a search box that keeps only the cards whose words match. It runs in the browser on what the panel already loaded. |
| RV-2 | **A reviewed mark for graphics, kept in the project.** The owner marks a graphic as reviewed. The mark is stored in the database with what was reviewed (the video used), so it survives a refresh, another browser and the board. When the video used changes, the mark lapses and the card opens again with "Changed since you reviewed it". |
| RV-3 | **Evidence and footage need no new mark.** Their decisions already say what is reviewed: a decided claim, and a mark with nothing undecided. Those fold into a "Decided" group. |
| RV-4 | **Folded, not hidden.** A reviewed or decided card folds to one line (its words, its state, the version used) at the end of its scene or list. The search covers folded cards too. A switch shows only what is left to review. |
| RV-5 | **One Redo, from the Graphics card.** One dialog redoes a graphic: a new brief and then new graphics, or new graphics from the same brief, for one or both versions, with an optional note. A new brief starts the graphics by itself once it is saved, as the Graphics lab's **Make all** does. |
| RV-6 | **The brief is the graphic's prompt.** It is what the graphic writers are given, as the H3 prompt is what a video clip is made from (the owner's reading is right). So it can be edited by hand. A brief edited by hand is a new `manual` version, checked by the same `check_answer` as the model's. A number must still be said in the words around the shot, and a beat must still fall on a phrase of the shot. |
| RV-7 | **Notes are data.** A note follows PHASE-038 (`user_feedback`): it goes in the user message as `USER FEEDBACK`, next to the earlier result, and the fixed `INSTRUCTION` paragraph is always in the instructions. The checks do not change, so a note cannot get a broken graphic stored. The note is recorded on what it produced and offered again as the starting text next time. |
| RV-8 | **Every attempt names its brief.** A version card shows "brief v3 · attempt 2". Hovering it shows that brief (intent, visual brief, beats) and the note used, if any. |
| RV-9 | **Earlier graphics stay.** A version card lists the attempts of every brief of the shot, newest first, those of an earlier brief marked "earlier brief". An attempt of any brief can be used when it still **fits**: its own brief is not out of date, and its video was drawn from what that brief resolves to now (same words, times, theme and size). The owner picks one with **Use this one**. The pick survives new briefs. **Automatic** clears it. |
| RV-10 | **Clear words.** The buttons say what they do and what they cost, and hover text explains what is kept (§4.4). |
| RV-11 | **A note on a suggested graphic.** Marking words as a graphic takes an optional note, stored on the suggestion and given to the brief writer as data. Changing it makes that graphic's brief out of date. A graphic shot (the planner's) has no suggestion: its note is given in Redo. |
| RV-12 | **Warn, don't block, on an explainer's clips.** For an explainer (`explainer.is_explainer`), the words-heard checks of a clip (`DIALOGUE_MISMATCH`, `NO_SPEECH`, `EXTRA_SPEECH`, `SPEECH_IN_SILENT_SHOT`) and its frame checks (`WRONG_FRAME_COUNT`, `TOO_SHORT`) pass with a warning. The take can be selected, nothing is retried automatically, the pipeline does not stop, and the render holds the last frame of a short clip. The owner retries with **Regenerate** when they want to. A clip that cannot be read, does not decode, has no sound or has the wrong size still fails and retries as today. Stories keep today's rules. |

---

## 4. Design

### 4.1 How it fits

```
Graphics card
  search box (spoken words)                                          REV-002
  reviewed mark -> folded line, lapses when the video used changes   REV-003
  buttons: Redo… / Edit the brief… / Make the graphics               REV-004, REV-008
    Redo: [new brief + graphics | graphics from this brief] + note   REV-005, REV-008
    Edit the brief: manual version (checked) [+ make the graphics]   REV-007
  version cards: attempts of every brief, "brief v2 · attempt 3"     REV-004, REV-006
    hover: the brief and the note; Use this one (pin)                REV-006

Story mark-up: Graphic + note -> suggestion.note -> brief writer     REV-009
Evidence and footage review: search, to decide first, decided fold  REV-002, REV-010
Explainer checks: warnings instead of failures and retries          REV-001
```

### 4.2 Search by the spoken words (REV-002)

- **One component.** `SpokenSearch` (in `frontend/src/components/common/`): a text box, a count ("4 of 31") and a clear button. Each panel passes its cards' searchable text.
- **What is searched.**
  - Graphic briefs and Graphics: the spoken words (`spoken_text`), the words before and after where the panel has them, the shot id ("shot 4" matches `shot_4`) and the scene title.
  - Evidence: the claim's words (`text`), its sentence and the owner's note (`hint`).
  - Footage: the mark's words (`text`), its sentence (added in REV-010) and the owner's note (`note`).
- **How it matches.** Both sides are folded the same way: lower case, accents removed, punctuation turned into spaces. A card matches when every word of the query is in it, in any order; the last word may be a prefix, so it matches while typing. **Planning decides** whether "20" also finds "twenty" (the backend has `number_words.py`; the default is no).
- **What it shows.** Matching cards only, scenes with no match hidden, the matched words highlighted in the spoken text. A folded card that matches stays folded but is listed.
- **Not remembered.** The query lives in the panel and is cleared when the step closes. **Planning decides** whether it is kept in the page URL.

### 4.3 Reviewed graphics (REV-003)

- **Table `review_mark`** (migration, §5):

| Column | Type | Description |
|---|---|---|
| `id` | INTEGER | Primary key |
| `project_id` | INTEGER, FK → `project.id` | `ON DELETE CASCADE` |
| `kind` | TEXT | `graphic_shot` or `graphic_overlay` (`CHECK`); room for more kinds later |
| `scene_id` | TEXT | The scene's slug id |
| `item_id` | TEXT | The shot id, or the overlay's `{first}-{last}` |
| `fingerprint` | TEXT | What was reviewed (below) |
| `created_at` | DATETIME | |

  `UNIQUE (project_id, kind, scene_id, item_id)`. Marking writes or replaces the row; unmarking deletes it.
- **The fingerprint** of a graphic is the id of the attempt the video uses (`entry.used.attempt.row.id`), and for an overlay that has a full-screen drawing (TRN-005) also that drawing's attempt id, as `"<used>"` or `"<used>/<full>"`. A graphic with no video used cannot be marked ("Nothing is used in the video yet").
- **Read on every read** of the graphics state, like everything else there: `reviewed` is true when the row's fingerprint equals today's, `review_lapsed` when a row exists and differs. A lapsed row is kept until the owner marks or unmarks again, so the card can say "Changed since you reviewed it".
- **API.** `PUT /api/projects/{id}/graphics/{scene_id}/{shot_id}/reviewed` and `.../overlays/{overlay_id}/reviewed` with `{reviewed: bool}`. The fingerprint is worked out by the server, never sent. `ShotGraphicShotOut` gains `reviewed` and `review_lapsed`.
- **The folded card.** One line: a check mark, the shot id (or "Graphic over"), the spoken words (two lines at most), "Used: Generated component, brief v3 · attempt 2". No video is loaded. A click unfolds it for this visit only; that changes nothing stored.
- **Order.** In each scene, the cards to review keep the plan's order and come first; then "Reviewed (n)", folded. A lapsed card counts as to review.
- **Top of the panel.** "12 of 31 reviewed", a switch "To review / All" (default All), and **Next to review**, which scrolls to the first open card.
- **The Graphic briefs step** shows the same mark read-only and folds those briefs the same way.
- **The board.** The Graphics step's notes say "12 of 31 graphics reviewed". The mark never blocks anything.
- **Project copy.** The fingerprint names attempt ids, which a copy renumbers. **Planning decides** whether `copy_project` maps the ids or leaves the marks out (the default: leave them out).
- **Why the database and not the browser.** A mark is a decision about the project's content. It must survive another browser and a refresh on the board (which remembers nothing today), and its fingerprint is checked where the video used is decided.

### 4.4 The Graphics card's buttons and words (REV-004)

| Today | New | Hover text |
|-------|-----|------------|
| Write the brief again | **Redo…** (REV-008) | "Choose what to make again: a new brief and new graphics, or new graphics from this brief. You can add a note. The earlier graphics stay and can still be used." |
| — | **Edit the brief…** (REV-007) | "Change the brief by hand, like a video prompt. It is checked the same way as the model's." |
| Make the graphics | **Make the graphics** (only shown when something is missing) | "Makes only what is missing for the newest brief. Nothing is asked again when a video is current." |
| Ask again (on a version) | **New try** | "One paid model call: the model writes this version again from the same brief. The earlier tries stay." With REV-005, **New try with a note…** next to it. |
| Attempt buttons `1 2 3` | `v3·1 v3·2 v2·1` | The brief and the note of that attempt (the hover card below). |
| Automatic / Generated component / Building blocks | unchanged | "Automatic uses the generated component, and the building blocks only when the component failed for good." |

- On the Graphic briefs card, **Write again** becomes **Rewrite the brief** and **Write again with a note** becomes **Rewrite with a note…**, with the hover text "One paid model call. The graphics of the earlier brief stay; make the graphics again from the Graphics step or with Redo."
  - Until REV-006 the earlier graphics leave the card when a brief is rewritten, so REV-004's hover text for **Rewrite the brief** (both steps) says only that the graphics are not made again until **Make the graphics** is pressed. REV-006 (and REV-008, for Redo) bring in the wording above.
- **The brief on hover.** A `BriefHoverCard` (the pattern of `PromptHoverCard.tsx`): kind, intent, visual brief, the beats ("when the shot says … shows …"), the facts, "written by the model" or "edited by you", and the note it was written with.
- **The API** adds to each attempt `brief: {id, version, source, note}` and its own `note` (REV-005). Briefs are read once per shot, not per attempt.

### 4.5 Notes for the graphic writers (REV-005)

- `graphics_component_writer.build_request` and `graphics_block_scene_writer.build_request` take `feedback: user_feedback.Feedback | None`.
  - The note goes in the user message: `user_feedback.blocks(feedback, "PREVIOUS COMPONENT")` (the code), or `"PREVIOUS SCENE"` (the elements).
  - `user_feedback.INSTRUCTION` is added to both writers' instructions always, so the instructions are the same with or without a note. The Graphics lab uses the same writers and gets it too; it has no note.
  - The repair and retry notes are added to the same body, so a repair keeps the owner's note.
- **The earlier result** is the input of the attempt the owner is looking at when they press **New try with a note…** (the API takes its id, `from_attempt`), else the version's newest attempt that has an input. When none has one, the note goes without a previous block.
- **Recorded.** On the new attempt's `inputs.feedback` (`{text, base_version, from_attempt}`, `base_version` being the from-attempt's number, 0 when there is none) and on the write job's `input.feedback` (`Feedback.for_job()` plus `from_attempt`). Offered again as the starting text the next time. A repair after a failed render carries the same note (REV-005).
- **API.** `POST .../graphics/{scene_id}/{shot_id}/{engine}/ask-again` (and the overlay route) take an optional body `{note?: str, from_attempt?: int}`, `note` at most `user_feedback.MAX_CHARS`. No body is today's behaviour.
- **Not affected.** `inputs.resolved_sha256` does not include the note, so a note never makes a video out of date.
- The second-shape write of an overlay (TRN-005) gets no note: it starts from code that already follows it (decided in REV-005). A two-size write is one call and carries it.
- `PREVIOUS COMPONENT` is the code, in a ```` ```tsx ```` fence (not JSON), always whole: stored code is at most `MAX_CODE_CHARS` (decided in REV-005).

### 4.6 Editing a brief by hand (REV-007)

- **Edit the brief…** opens an editor on the newest brief, on the Graphics card and on the Graphic briefs card:
  - kind (select), intent and visual brief (text, with the limits of `LIMIT_NAMES` as counters);
  - facts (label, value, scale, unit, "said as"), derived values (label, operation, of), beats (phrase, shows, refs), each with add and remove;
  - the shot's words and the sentences around them above the form, to copy phrases from.
  **Planning decides** whether there is also a raw JSON view.
- **Save** sends the whole brief: `POST /api/projects/{id}/graphic-briefs/{scene_id}/{shot_id}/manual` (and the overlay route) with `{content, base_version, then_make?}`.
  - The server rebuilds the material as a model run does (`_material`, `_overlay_material`) and checks `content` with `check_answer(content, shot_words, context_text)`. A failure is a 422 with its message ("f2: '40%' is not said in the shot's words or the sentences around them"), and the editor keeps what was typed.
  - Saved as the next version: `source` `manual`, `job_id` NULL, `inputs` the same shape as a model version plus `edited_from: {id, version}`. So "out of date" works unchanged.
  - Refused while a brief job of the shot is active, when the brief cannot be written now (`blocked_reason`), or when `base_version` is no longer the newest ("The brief changed while you edited it").
- **Save and make the graphics** does the same, then starts the versions named in `then_make` (§4.8, `start_versions`) in the same request.
- **The Graphic briefs card** shows "Edited by you" for a manual version.
- `shot_graphic_briefs.py`'s docstring ("there is no manual edit") and `DATABASE_STRUCTURE.md` §4.76 are updated.

### 4.7 Earlier graphics stay (REV-006)

- **Listing.** `_build` reads the attempts of every brief of the shot, not only the newest. A version's `attempts` are all of them, newest brief first and newest attempt first within a brief.
- **Fits.** For each earlier brief B that has attempts with a video:
  1. B's own out-of-date reasons with today's material (`_out_of_date_reasons`, `_overlay_out_of_date_reasons`) are empty;
  2. B is resolved now with `_prepare` (or `_prepare_overlay`), which gives its hash;
  3. an attempt of B **fits** when it has a video and its recorded `resolved_sha256` is that hash.
  
  For the newest brief this is today's `current`. Each attempt gets `fits` and keeps `current` (newest brief only), so the rule of `_used` and the pipeline is unchanged when nothing is picked.
- **The pick.** `shot_graphic_choice` gains `attempt_id` (INTEGER, NULL, FK → `shot_graphic.id`, `ON DELETE CASCADE`).
  - **Use this one** on an attempt that fits writes the row with `attempt_id`, its `brief_id` and its `engine`.
  - `_used` returns it first, with `because` `picked`, while it fits. When it no longer fits, the shot falls back to the rule and the card says "Your pick (brief v2 · attempt 3) no longer fits: <reason>".
  - A pick is not reset by a new brief, unlike today's version choice (which stays as it is: it names a version of the newest brief).
  - **Automatic** deletes the row, as today.
- **The cue.** Attempts of an earlier brief have a dashed outline and an "earlier brief" badge, and their hover is that brief (§4.4). An attempt that does not fit is greyed, with the reason on hover, and cannot be picked.
- **Readers.**
  - Story renders: unchanged, they read `used`.
  - Pipeline: a shot whose pick fits is `done`, so the Graphics step makes nothing for it, even when the newest brief has no graphics. Its board note says "Uses a graphic from an earlier brief (v2)".
  - An overlay's full-screen drawing (TRN-005): `_full_engine` and `_start_full` read the rows of the used attempt's brief, not of the newest brief.
  - A reviewed mark (REV-003) whose fingerprint is the picked attempt stays reviewed across new briefs.
- **Planning decides** whether an earlier attempt that no longer fits only because the theme changed may be drawn again for the new theme with no model call (`_again_from`). The default: no, only in a later phase if the owner asks.

### 4.8 Redo from the card (REV-008)

- **Redo…** opens one dialog:
  - **What to make again:** "A new brief, then new graphics" (default when the brief is out of date or the owner has a note about content) or "New graphics from this brief (v3)".
  - **Versions:** Generated component, Building blocks (both ticked by default; a version being made is disabled).
  - **Note (optional):** prefilled with the last note used for this shot. "The model reads it as your wish and follows it within its rules."
  - **The cost:** "2 model calls: the brief, then 1 per version", worked out from the choices.
- **A new brief, then new graphics:**
  - `start_shot` and `start_overlay` of `shot_graphic_briefs` take `then_make: {engines, note}`, stored on the job's input.
  - The note goes to the brief writer as feedback (with `PREVIOUS BRIEF`, as today) and, when the brief is saved, to each version's write as a note with no previous block (the brief changed, so the earlier code is not the starting point).
  - After the brief is saved, the job calls `shot_graphics.start_versions(session, project, scene_id, shot_id, engines, note, target)`: one new attempt per named version, like **New try**. A failure there never fails the brief job; it is written on `job.output.then_make_error` and shows on the card. This is the lab's `then_start_engines`.
  - While it runs, the card says "Rewriting the brief, then making the graphics".
- **New graphics from this brief:** one **New try** (with the note) per named version.
- **The earlier graphics stay** on the card throughout (§4.7).
- **The pipeline** is unchanged: it keeps making only what is missing.

### 4.9 Evidence and footage review (REV-010)

- **Search** (§4.2) at the top of both reviews.
- **Groups.** In story order, the claims (or marks) to decide come first. Then "Decided (n)", folded:
  - a claim is decided when `claim.decided` is true;
  - a mark is decided when it is live, `undecided` is 0, and something is shown on it or `no_footage` is set (`footage_review.is_decided`, returned as `mark.decided`; the rule of a claim, decided in REV-010). A mark where nothing usable was found and nothing is shown stays to decide. The **Review done** rule is unchanged, so it can be pressed while such a mark is listed;
  - a mark that changed since its round (not live) cannot be decided in it: it folds with the decided ones, "Changed since this round: run a new round to review it", and does not count as to decide.
- **The folded line.** Evidence: the claim's words, "3 accepted · 1 rejected", what is shown. Footage: the mark's words, "2 accepted", "No footage here" when set. No picture or video is loaded. A click unfolds it for this visit.
- **Top of the review.** "Still to decide: 4 of 17" (from `undecided`), a switch "To decide / All" (default All), and **Next to decide**.
- **A change moves a card.** When the owner's last verdict decides a claim, it folds after the save, with a short "Moved to Decided" note so it does not seem to vanish. **Planning decides** whether it folds at once or on the next load (the default: at once, with the note).
- **Footage gets its sentence.** `FootageReviewMarkOut` gains `sentence`, from the round brief, and the mark card shows it dimmed under the words, as the claim card does (left out when it is the words themselves).
- No new storage: the groups are worked out from the decisions the server already returns.

### 4.10 Warnings instead of blocks (REV-001)

- **Which checks warn.** On an explainer only:
  - the words-heard problems `DIALOGUE_MISMATCH`, `NO_SPEECH`, `EXTRA_SPEECH` and `SPEECH_IN_SILENT_SHOT`;
  - the frame problems `WRONG_FRAME_COUNT` and `TOO_SHORT`.
  
  One list of codes, `WARN_ONLY_ON_EXPLAINER`, in one place: `services/take_warnings.py` (decided in REV-001), a pure module that the two checks, the API and the board read. Everything else is unchanged.
- **A dialogue check that only warns.** `check_take_dialogue` passes the project's kind to the judging. A failure whose codes are all on the list is stored as a pass with its problems attached, `kind: None` and `warn_only: true`, the way `NOT_VERIFIABLE` passes today. So the take is selected by the usual rule (`selected_at`, unless the owner chose another), `retry_take_id` is never set, and `_usable` counts it.
- **A frame check that only warns.** `judge_take` keeps those two problems in `validation.warnings` and passes the clip when nothing else failed. `generate_shot._check_and_store` then goes on to the dialogue check as for any good clip and never queues a retry for them.
- **The render.** For an explainer, a selected clip that is short by more than one frame is no longer refused: its last frame is held for the missing frames, as D-9 already does for one frame. The render plan gets a warning `CLIP_SHORT` ("The clip of the shot s3 of scene 2 (take 1) is 14 frames short; its last frame is held for 0.6 s."), shown where `TAKE_OUT_OF_DATE` is, when more than one frame is held (one frame stays D-9's silent repeat). There is no floor (the owner's choice in REV-001): only a clip whose frame count cannot be read is still refused.
- **Where the owner sees it.**
  - On the take (`ShotTakesPanel.tsx`): an orange badge, "Words heard 64% (80% wanted)" or "14 frames short", with the problem's message on hover, like "Speech not verifiable".
  - On the shot row: "Used with a warning. Regenerate to try again." No "Retries used up" line, because no retry was made.
  - On the board: the shot generation step's notes count them ("3 clips have warnings: scene 2 s3, …"), through `StepView.warnings`. The step is done.
  - In a story or scene render: the `CLIP_SHORT` warnings.
- **Retry by hand.** Unchanged: **Regenerate** (same prompt, edited prompt, or feedback to the prompt writer). A manual generate of a shot whose selected take only warns makes a new take; the owner selects the one they prefer.
- **Takes made before.** A take that failed one of these checks before REV-001 stays failed until it is judged again. **Score dialogue again** judges the dialogue with the new rule. A take that failed on its frames is left as it is (the owner's choice in REV-001): the owner presses **Use anyway** on it, or regenerates; **Check takes** is unchanged.
- **Not changed.** The thresholds and settings; the checks themselves (the score is still measured and shown); stories; the voice take's timing (Q-R9).

### 4.11 What runs again

| Change | What runs again |
|--------|-----------------|
| REV-001 lands | Nothing by itself: no take changes state until it is judged again. **Score dialogue again** (no H3 clip) turns explainer takes that failed on words into selected takes with a warning. Renders of explainers that were refused for a short clip can run. |
| REV-002, REV-004, REV-010 land | Nothing. |
| REV-003 lands | Nothing. No graphic is reviewed until the owner marks it. |
| REV-005 lands | Nothing. The instructions of the graphic writers change (`INSTRUCTION`), which marks nothing out of date. |
| REV-006 lands | Nothing. Shots with no pick use the same video as before. |
| REV-007, REV-008 land | Nothing until the owner uses them. |
| REV-009 lands | Nothing until the owner writes a note. A note added or changed makes that graphic's brief out of date, so its next run writes the brief again (a paid call) and the graphics after it. |

---

## 5. Phase overview

| Id | Title | Kind | Hard dependencies | Status |
|----|-------|------|-------------------|--------|
| REV-001 | Explainer checks warn, never block | Code | — | Completed |
| REV-002 | Search by the spoken words | Code | — | Completed |
| REV-003 | Reviewed graphics fold | Code, migration | — | Completed |
| REV-004 | Clear buttons, and the brief on hover | Code | — | Completed |
| REV-005 | Notes for the graphic writers | Code | — | Completed |
| REV-006 | Earlier graphics stay and can be picked | Code, migration | REV-004 | Completed |
| REV-007 | Edit a brief by hand | Code | — | Completed |
| REV-008 | One Redo from the Graphics card | Code | REV-005, REV-007 | Completed |
| REV-009 | A note on a suggested graphic | Code | — | Completed |
| REV-010 | Evidence and footage: to decide first | Code | REV-002 | Completed |
| REV-011 | Owner review on a real project | Owner | REV-001 to REV-010 | Not Started |

**Tracks that can run at the same time:**

- **Checks:** REV-001.
- **Review:** REV-002, then REV-003 and REV-010 side by side.
- **Redo:** REV-004, REV-005 and REV-007 side by side; then REV-006 (after REV-004) and REV-008 (after REV-005 and REV-007).
- **Suggest:** REV-009.
- REV-003 and REV-006 each add a migration, so they never run at the same time.

**Suggested order** for the most relief soonest: REV-001, REV-002, REV-003, REV-004, then the rest.

**Progress snapshot:** 10 of 11 completed (REV-001 to REV-010).

---

## 6. Phases

### REV-001 — Explainer checks warn, never block

**Status:** Completed (2026-12-08; the owner still has to rebuild the real app so the new code runs there)

**Objective.** On an explainer, a clip whose words heard do not match, or that has too few (or too many) frames, is used with a warning: no automatic retry, no block, no refused render (RV-12, §4.10).

**Current state.** These are `kind: "clip"` failures for every project: retried up to `shot_take_max_retries`, then the shot is `failed` and blocks the run, and the render refuses a clip more than one frame short (§2.6).

**Scope.**
- `WARN_ONLY_ON_EXPLAINER` and the kind passed to the judging.
- `check_take_dialogue._compare_and_store`: a warn-only pass (`warn_only`, `kind: None`, problems kept), selected by the usual rule, never retried.
- `shot_takes.judge_take` and `generate_shot._check_and_store`: frame problems in `validation.warnings` on an explainer; no retry for them.
- `story_render_plan`: hold the last frame of a short clip on an explainer; the `CLIP_SHORT` warning; scene renders too.
- `story_pipeline_targets._evaluate_shot_generation`: the step note counting clips with warnings.
- API: the warnings on `ShotTakeOut` (inside `validation` and `dialogue_check`, or a `warnings` list; **Planning decides**). Frontend: the badges and the shot row line of §4.10.
- `DATABASE_STRUCTURE.md`: `validation.warnings` and `dialogue_check.warn_only` on `shot_take`.
- **Planning decides:** where the list lives; the render's floor; how takes failed before are judged again.

**Out of scope.** The voice take's word timing (Q-R9). Stories. The thresholds.

**Dependencies.** None.

**Expected outcome.** On a copy of an explainer, a presenter take that matched 64% is selected with an orange "Words heard 64% (80% wanted)" badge, no retry job is queued, the shot generation step is done with a note, and the scene renders. A story project with the same take still fails and retries as today.

**Verification criteria.**
- The judging on samples, for an explainer and a story: each warn-only code alone; a warn-only code with `NO_AUDIO` (fails on both); a pass.
- With a fake check result in a throwaway copy: no retry job is queued on an explainer; one is on a story.
- The render plan on a copy: a clip 1, 14 and 60 frames short on an explainer (held, with `CLIP_SHORT`) and on a story (as today).
- Identity on a copy of every real project: no take or shot changes state until it is judged again.
- Standard checks.

**Completion checklist.**
- [x] Warn-only judging (dialogue and frames)
- [x] No retry, no block
- [x] Render holds the last frame
- [x] Badges, shot row, board note
- [x] Checks above (see the notes for what was not checked)

**Completion notes.**
- **Decisions.**
  - The list is `take_warnings.WARN_ONLY_ON_EXPLAINER`, in the new pure module `backend/app/services/take_warnings.py`: `warns_only(project)`, `soften_validation`, `soften_dialogue`, `validation_warnings`, `dialogue_warnings`, `take_warnings_of`.
  - The rule is applied when a check is **stored**, so a softened check is a plain pass (`passed: true`, `kind: null`). `_usable`, `_selected_id`, `_retryable_failure`, `_repeated_answer` and `queue_retry` are unchanged.
  - Render floor: none (the owner's choice). Takes that failed on frames before REV-001 are left to **Use anyway** (the owner's choice); **Check takes** is unchanged. `CLIP_SHORT` only when more than one frame is held.
- **Stored.** `shot_take.validation.warnings` (the frame problems of a clip that passed) and `shot_take.dialogue_check.warn_only` (true on a pass that only warns; `problems`, `outcome` and `similarity` kept). The frozen timeline's shot entry gains `hold_short: true` for an explainer take shorter than its shot. `DATABASE_STRUCTURE.md` has the update and Section 5 text. No migration.
- **Where.**
  - `shot_takes.judge_take` loads the project and softens the frame check.
  - `jobs/check_take_dialogue._compare_and_store` softens the words check (not a report) and decides on the stored `passed`. Its `output.check` gains `warn_only`.
  - `shot_takes.rescore_dialogue` does the same; warn-only passes are counted under `now_passing_by_rule["warning"]` (`shot_takes.WARNING_RULE`).
  - `story_pipeline_targets._warned_clips_note` adds the step note "n clips are used with a warning (…). Regenerate one from its shot to try again." (at most 8 named).
  - `story_render_plan`: `CLIP_SHORT`, and `hold_short_clips` on `_build`, `build_plan` and `build_scene_plan`, passed as `take_warnings.warns_only(project)` by `story_renders._plan_of`, `scene_renders._plan_scene` and `music_preview.build`. `build_timing_plan` is unchanged.
  - `jobs/render_story`: `Shot.hold_short`, `probe_shot` no longer refuses such a take, and the trim gets `hold_frames=shot.frames`.
  - `render_commands.trim_args(hold_frames=1)` → `tpad=stop_mode=clone:stop={hold_frames}`. With the default the arguments are exactly as before.
- **API.** `TakeValidationOut.warnings`, `TakeValidationOut.expected_frames`, `TakeDialogueOut.warn_only`; render `WarningCode` gains `clip_short`. `schema.d.ts` was regenerated from the app's own OpenAPI (it also picked up earlier drift: `lost` on the scene filter counts and the reading-text route's order).
- **Frontend** (`ShotTakesPanel.tsx`):
  - orange badges "Words heard 64% (80% wanted)", "No words heard", "Extra speech", "Speech in a silent shot" and "14 frames short" / "6 frames over", with the problems and what to do on hover;
  - the heard words in orange;
  - the frame warnings under the take;
  - "Used with a warning. Regenerate to try again." on the shot row;
  - the rescore report's "with a warning" rule label.
- **Checked** (no paid call, no H3 clip, copies of the 2026-12-08 snapshot in a throwaway folder; the three projects of the snapshot are all explainers).
  1. Judging on samples, rule on (explainer) and off (story). Each of these passes with warnings on an explainer and fails unchanged on a story: short (`wrong_frame_count` + `too_short`), too many frames, mismatch, no speech, speech in a silent shot. A short clip without sound fails unchanged on both. A clean pass, a report and a failure with another code are untouched.
  2. The real `_compare_and_store` on six newest takes of project 94 with words that do not match. On an explainer: stored as a pass with `warn_only`, the take selected, `retry_take_id` None, no `generate_shot` job, shot `generated`. With the rule off: a failure, `retry_take_id` set, shot `failed`, and `queue_retry` went on to queue the clip. It stopped only because the copy has no reference picture files. (Switching the project's kind to `story` on a copy makes its prompts out of date, so that copy could not show the retry.)
  3. The render plan for a real scene of project 94, with a selected take 1, 14 and 60 frames short:
     - without the hold (as a story): 1 plans (D-9), and 14 and 60 are refused with today's sentence;
     - with the hold: all three plan with `hold_short`, and `CLIP_SHORT` for 14 (0.6 s) and 60 (2.5 s), none for 1;
     - an unreadable count is still refused;
     - with no short clip, the scene's and the whole story's plans are identical with the hold on and off.
  4. FFmpeg on a 73-frame clip with `trim_args(frames=134)`: 134 frames with the hold, 74 without (today); `trim_args` with the default equals the code before.
  5. Identity on the snapshot, old code against new for all three projects, identical:
     - every shot's status, selected take and needs-review;
     - the shot generation step's targets, blocks and notes;
     - the next render's refusal and warnings.
  6. The API and the board, served from an explainer copy with the startup tasks off (no dispatcher):
     - the six warned takes come back with `warn_only` and the frame take with `warnings` and `expected_frames`;
     - the shot generation step is done (87 of 87) with the note naming the six clips.
  7. `ruff check` and `ruff format --check` on the changed files, `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. The takes panel was not looked at in a browser (the Chrome extension was not connected): the badges and lines are checked only by the type checker and by the data the API returns.
  2. No real render ran with a held frame (the copy has no clip files): the job's acceptance and the trim were checked separately (3, 4).
  3. A real explainer take judged by Parakeet with the new rule: the owner's step (REV-011).
- **Found, not fixed (outside this phase).**
  - `shot_takes.queue_retry` logs `take.shot_id` after `session.rollback()` when `_queue` raises `ShotTakesError`. The attribute is expired by then, so the async session raises `MissingGreenlet` instead of logging.
  - `ruff check .` reports a line too long in `services/lab_deletion.py:796`, which this phase did not touch.

### REV-002 — Search by the spoken words

**Status:** Completed (2026-12-08; the owner still has to rebuild the real app so the new frontend runs there)

**Objective.** The owner finds a graphic, a brief, a claim or a footage mark by typing words spoken over it (RV-1, §4.2).

**Current state.** No review panel has a search. The words are on the graphic and claim cards; the footage card has the mark's words only.

**Scope.**
- `SpokenSearch` and the shared matching function (fold, words, prefix), in `frontend/src/components/common/`.
- The box in `GraphicBriefsPanel`, `GraphicsPanel`, `EvidenceReview` and `FootageReview`, with the count and the highlight.
- Scenes (graphics) with no match are hidden while a query is typed.
- **Planning decides:** number words; whether the query is kept in the URL; whether the highlight is in the spoken words only or in the sentence too.

**Out of scope.** Folds and groups (REV-003, REV-010). The footage `sentence` field (REV-010; until then footage is searched on its words and note).

**Dependencies.** None.

**Expected outcome.** On a project with about 30 graphics, typing three words of one shot leaves one card. Clearing the box brings all back.

**Verification criteria.**
- Unit checks of the matching function: case, accents, punctuation, word order, a prefix as the last word, an empty query, a query with no match.
- In the running app (the `run` skill, a copy of a real project), each of the four panels filters and counts correctly, and a card that is being made keeps polling.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` in `frontend/`.

**Completion checklist.**
- [x] `SpokenSearch` and matching
- [x] Four panels
- [x] Checks above

**Completion notes.**
- **Decisions.**
  - Numbers are matched as written: "20" does not find "twenty".
  - The query is not kept in the URL. It is `useState` in each panel, so it is gone when the step closes.
  - The highlight is wherever searched text is shown: the spoken words, the words before and after (briefs), the claim's sentence and the owner's note (claim `hint`, mark `note`). Ids and scene titles are searched but not marked.
  - Apostrophes are dropped ("dont" finds "don't"). Every other non-letter, non-digit is a space ("shot 4" finds `shot_4`). Every query word but the last must be a whole word; the last may be the start of one.
  - A card that does not match is **hidden, not unmounted** (`display: none`): its unsaved local state stays, such as a footage trim, a chosen attempt or the safe-area switches. Polling is per query, so a hidden card that is being made keeps updating. A video or sound playing in a card is paused when the card is hidden.
- **Where.**
  - `frontend/src/components/common/spokenMatch.ts`: pure, no imports. `queryWords(query)`, `searchText(...parts)`, `matchesQuery(words, text)`, `highlightRanges(text, words)` and `foldWithMap(text)`. It is not called `spokenSearch.ts` because macOS does not tell it apart from `SpokenSearch.tsx`.
  - `frontend/src/components/common/SpokenSearch.tsx`:
    - `SpokenSearch`: the box, a clear button, Escape to clear, the "4 of 31" count and "Nothing matches".
    - `Highlighted`: strings and Mantine `Mark`, nested in the caller's `<Text>`.
    - `SearchHit`: the hiding wrapper, `data-search-hit`. It pauses media when hidden.
  - **Graphic briefs and Graphics.** `briefSearchText` / `graphicSearchText` (the words; `words_before` and `words_after` on briefs only, since the Graphics payload has none; a graphic shot's id; the scene title). A scene with no match is hidden through `SearchHit` as well. `ShotGraphics` gets `hidden` and calls `sync.pause()` while it plays.
  - **Evidence review.** The claim's `text`, `sentence` and `hint`. **Still to decide** and **Review done** count every claim, not the matches.
  - **Footage review.** The mark's `text` and `note`. REV-010 adds `sentence` as one more argument to `searchText`.
- **Checked** (no paid call, nothing pressed but the search box).
  1. Matching: a throwaway `node:test` script, run by Node 24 on the module itself. 11 cases pass: case, accents both ways, combining marks, punctuation, apostrophes, word order, the last word as a prefix and a partial earlier word not matching, an empty or blank query, no match, "20" not finding "twenty", and highlight spans mapped back to the original text, also after an emoji.
  2. The running app: the new frontend served by Vite with `/api` and `/media` proxied to the running backend, driven by headless Chromium (the Playwright of `tools/evidence-capture`).
     - Projects 94 and 91, read only. Graphic briefs (63 and 41 cards), Graphics (63 and 41), Evidence (91: 57 claims) and Footage (91: 18 marks).
     - On each panel:
       - three rare words of one card leave exactly that card ("1 of N") and only its scene;
       - the count equals the cards shown;
       - every card stays mounted;
       - a last word typed in part still matches;
       - a query with no match shows "Nothing matches";
       - Escape brings all cards back;
       - leaving the step and opening it again in the app clears the query;
       - no request other than GET was sent.
     - A graphic video playing in a card was paused when the search hid it.
     - Screenshots of Graphic briefs and Evidence show the box, the count and the marks.
  3. `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. A card that is being made, while it is hidden: no job was active, and none was started (that is a paid call). Its polling is per query (`refetchInterval`), and the card stays mounted.
  2. An unsaved footage trim kept across a search: nothing was typed in the trim fields. The card stays mounted (checked), which is what keeps that state.
  3. Not looked at with the Chrome extension (not connected).

### REV-003 — Reviewed graphics fold

**Status:** Completed (2026-12-08; the owner still has to rebuild the real app so the migration and the new frontend run there)

**Objective.** A graphic the owner marked as reviewed is one folded line on every later visit, until the video it uses changes (RV-2, RV-4, §4.3).

**Current state.** Every Graphics card is fully open, and the board remembers nothing.

**Scope.**
- Migration: `review_mark` (§4.3). `DATABASE_STRUCTURE.md` gets its section.
- `services/review_marks.py` (or inside `shot_graphics`; **Planning decides**): the fingerprint, mark and unmark, and the read that `shot_graphics.state` joins.
- API: the two `reviewed` routes; `reviewed` and `review_lapsed` on `ShotGraphicShotOut`. The OpenAPI types in `frontend/src/api/schema.d.ts` are regenerated.
- Frontend:
  - the mark toggle on the card;
  - the folded line, the order (to review first, "Reviewed (n)"), "Changed since you reviewed it";
  - the panel's top line, the "To review / All" switch and **Next to review**;
  - the same folds on the Graphic briefs step, read-only.
- The board note "n of m graphics reviewed".
- `copy_project`: leave the marks out, or map them (**Planning decides**).

**Out of scope.** Evidence and footage (REV-010). Any effect of the mark on the pipeline.

**Dependencies.** None. REV-002's search covers folded cards once both are in.

**Expected outcome.** Marking three graphics and refreshing shows them folded at the end of their scenes. Pressing **New try** on one and the new attempt becoming the used video opens it again with "Changed since you reviewed it".

**Verification criteria.**
- The fingerprint on sample entries: a shot, an overlay with a full-screen drawing, a shot with no video (refused).
- Mark, refresh, unmark; a lapsed mark after a new used attempt; Automatic against a version choice changing the used attempt.
- The migration upgrades and downgrades on a copy of the live database.
- Standard checks: `ruff check`, `ruff format --check`, the frontend checks.

**Completion checklist.**
- [x] Migration and `DATABASE_STRUCTURE.md`
- [x] Service and API
- [x] Folds on both graphics steps
- [x] Board note
- [x] Checks above

**Completion notes.**
- **Decisions.**
  - The service is `services/review_marks.py`: the table's reads and writes and the pure rule (`graphic_fingerprint`, `review_state`). It does not import `shot_graphics`. `shot_graphics.set_reviewed` (find, refuse, write, commit) follows `set_choice`, and `_build` reads the marks once and passes each entry's stored fingerprint to `_shot_entry`, which already has `used` and `full`. `ShotEntry` gains `review_fingerprint`, `reviewed` and `review_lapsed`.
  - `copy_project` leaves the marks out (Q-R8): `review_mark` is in `_DROPPED_TABLES`. Note that a project with graphics still cannot be copied at all: the `shot_graphic*` tables are in neither list of `project_copy.py`, which is unchanged here.
  - An overlay marked while its full-screen drawing is still being made records `"<used>"`; when the drawing lands its fingerprint becomes `"<used>/<full>"` and the mark lapses, since the video changed. An overlay whose drawing failed for good (`panel_only`) stays `"<used>"`.
  - A mark on a graphic that has no video used any more counts as lapsed.
  - The board note is board-only. `StepView` gains `board_notes`, which `pipeline_board._read_step` adds after `warnings`; a pipeline run's report never gets it, so "n of m graphics reviewed" does not repeat in every run. The note is written when the project has at least one graphic.
  - The Graphic briefs step reads the marks from the graphics query (`useShotGraphics`, shared with the Graphics step); the brief payloads are unchanged. It has the top line, the switch, **Next to review**, the folds and the lapsed badge, and no mark button.
  - The search counts the cards the switch lists: with "To review", reviewed cards are not counted.
  - Unfolding is panel state (`unfolded`), for this visit only. Marking or unmarking a card drops it from that set, so a card marked folds at once. An unfolded reviewed card has **Fold** and **Unmark**; a lapsed card has the badge "Changed since you reviewed it" and **Mark as reviewed again**. **Mark as reviewed** is greyed with a tooltip when nothing is used.
- **Where.**
  - Backend:
    - `app/db/models.py`: `ReviewMark`;
    - `app/db/migrations/versions/0110_review_marks.py`;
    - `app/services/review_marks.py`;
    - `app/services/shot_graphics.py`;
    - `app/api/shot_graphics.py`: `reviewed` and `review_lapsed` on `ShotGraphicShotOut` (and the overlays), `ShotGraphicReviewedIn` / `Out`, the two `PUT .../reviewed` routes;
    - `app/services/story_pipeline.py` (`StepView.board_notes`), `story_pipeline_targets.py` (`_evaluate_graphics`), `pipeline_board.py`, `project_copy.py`.
  - Frontend:
    - `src/api/schema.d.ts` (regenerated) and `src/api/shotGraphics.ts`: `useSetGraphicReviewed` and `useSetOverlayGraphicReviewed`, which refresh the graphics and the board;
    - `src/components/story/reviewMarks.ts`: pure helpers (`reviewKey`, `reviewStates`, `splitForReview`, `firstToReview`, `usedLine`, `graphicLabel`);
    - `src/components/story/GraphicReview.tsx`: `ReviewSummary`, `ReviewedDivider`, `ReviewedLine`. They are two files because of react-refresh's one-kind-of-export rule, and named apart because macOS does not tell `graphicReview` from `GraphicReview`;
    - `GraphicsPanel.tsx` and `GraphicBriefsPanel.tsx`.
- **Checked** (no paid call; nothing was pressed in the real app).
  1. The rule: a throwaway script on `graphic_fingerprint` and `review_state`, 8 cases pass, including an overlay with a full drawing (`"374/375"`), an overlay whose drawing lands after it was marked (lapses) and a graphic with nothing used (`None`).
  2. The migration, on a copy of the live database in the scratchpad: `upgrade head`, `downgrade -1` (the table is gone, head `0109`), `upgrade head`. `alembic check` reports only the known FLOAT/REAL differences.
  3. The API, on a backend run on that copy with `--lifespan off` (no job dispatcher, so nothing queued could run), project 94 (63 graphics):
     - marking a shot gives `203`, and an overlay with a full drawing gives `374/375`;
     - an overlay of project 91 with no video is refused (422, "Nothing is used in the video yet …"), and so is an unknown shot;
     - choosing Building blocks on a marked shot lapses it, and Automatic makes it reviewed again;
     - marking again records the new video, and unmarking deletes the row;
     - the board's Graphics step says "3 of 63 graphics reviewed".
  4. The running app: the new frontend served by Vite, `/api` proxied to that backend and `/media` to the live app (read only), driven by headless Chromium (the Playwright of `tools/evidence-capture`). The test proxy dropped the `Origin` header: the backend's origin check refuses a PUT from another port. On project 94:
     - **Mark as reviewed** on a card folds it at the end of its scene under "Reviewed (n)", and the top line goes from 1 to 2 of 63;
     - after a refresh it is still folded;
     - the folded line loads no video (121 → 119 `<video>` elements);
     - unfolding shows **Fold** and **Unmark**, and **Fold** folds it again;
     - "To review" leaves the folded lines out;
     - a search on a folded line's words lists it, and the count is right;
     - **Next to review** scrolls up to the first open card;
     - the lapsed shot shows "Changed since you reviewed it" and **Mark as reviewed again**;
     - Graphic briefs shows "2 of 63 reviewed", the same folds and the lapsed badge, with no mark button;
     - the board says "2 of 63 graphics reviewed";
     - the only non-GET request was the one PUT.
  5. `ruff check` and `ruff format --check` pass on the files changed. `ruff check app` reports one line too long in `app/services/lab_deletion.py`, which was there before and is not touched here. `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. **New try** making a new used attempt (a paid call). The lapse was checked by changing the version choice instead, which changes the used attempt the same way.
  2. Not looked at with the Chrome extension.

### REV-004 — Clear buttons, and the brief on hover

**Status:** Completed (2026-12-08; the owner still has to rebuild the real app so the new frontend and API run there)

**Objective.** Every button of the graphics cards says what it does and what it costs, and every attempt shows the brief it was drawn from on hover (RV-8, RV-10, §4.4).

**Current state.** "Ask again" and "Write the brief again" sit side by side with little explanation. An attempt does not say which brief it came from.

**Scope.**
- The labels and hover texts of §4.4 on both graphics steps (except Redo and Edit, which their phases add).
- API: `brief` on each attempt (`id`, `version`, `source`, `note`), and the briefs of the shot read once.
- `BriefHoverCard` on each attempt button and on the brief version line.
- Attempt buttons labelled "v3·2". Until REV-006 every attempt is of the newest brief, so the label only adds the version.

**Out of scope.** Listing earlier briefs' attempts (REV-006).

**Dependencies.** None.

**Expected outcome.** The owner can tell from the card alone what **New try**, **Rewrite the brief** and **Make the graphics** each do, and see the brief of any attempt without leaving the Graphics step.

**Verification criteria.** The running app on a copy of a real project: every button has its hover text, and the hover card shows the brief of the attempt (checked against the Graphic briefs step). Standard checks.

**Completion checklist.**
- [x] Labels and hover texts
- [x] `brief` on attempts
- [x] `BriefHoverCard`
- [x] Checks above

**Completion notes.**
- **Decisions.**
  - **The API.** Each attempt has `brief: {id, version, source, note}` (`ShotGraphicAttemptBriefOut`; `note` is the owner's note the brief was written with). Each shot and overlay has `briefs`: every brief its listed attempts name, plus the newest, each once and in full (the Graphic briefs step's `BriefOut`, with the beats' `at_s`). Until REV-006 that is the newest brief only; REV-006 adds the earlier briefs to the same list. The hover card reads the content from `briefs` by id, so nothing is fetched on hover. The attempt's own note (REV-005) is not in yet.
  - **Make the graphics only when something is missing.** The shot gains `missing` (`ShotEntry.missing`): a version that is not being made, has no current video and has not failed outright, or an overlay's full-screen drawing that a start would make. It is worked out by the same two guards `_start_engine` and `_start_full` now use (`_engine_wants_work`, `_full_wants_work`), so the button and the start cannot disagree. It does not look at `can_run`: a missing graphic that cannot be made now keeps a greyed button and its reason. On project 94, 3 of 63 graphics show it, each a building-blocks version that failed but not for good, which **Make the graphics** retries as before.
  - **Interim hover text for Rewrite the brief** (see §4.4): it does not claim the earlier graphics stay, because until REV-006 they leave the card.
  - **Labels.** **Ask again** → **New try** (and the alert "Could not start a new try"; the failed-outright note says "Press New try"); **Write the brief again** → **Rewrite the brief**; on Graphic briefs **Write again** → **Rewrite the brief** and **Write again with a note** → **Rewrite with a note…**; "Brief version 3" → "Brief v3"; the attempt line "Brief v3 · attempt 2 of 3"; attempt buttons "v3·2". The settings help of the component repairs says **New try**. The Graphics lab keeps its own **Ask again**.
  - **Every attempt has a hover**: the attempt buttons, the attempt line (so a version with one attempt and no buttons has one too) and the "Brief v3" line of the card. The card shows the brief's version, kind, who wrote it, the intent, the visual brief, the numbers, the beats ("At 0.1 s, “Then in August”: The timeline draws …") and the note it was written with.
  - The Graphic briefs card says "edited by you" for a manual version (`briefSourceText`), ready for REV-007.
  - The folded line ("Used: …, brief v3 · attempt 2") reads the used attempt's own brief version, so it stays right once REV-006 lists earlier briefs.
- **Where.**
  - Backend: `app/services/shot_graphics.py` (`ShotEntry.missing`, `_engine_wants_work`, `_full_wants_work`); `app/services/shot_graphic_briefs.py` (`beat_times`, public); `app/api/graphic_briefs.py` (`brief_out(row, beat_times)`, public); `app/api/shot_graphics.py` (`ShotGraphicAttemptBriefOut`, `brief`, `briefs`, `missing`); `app/core/settings.py` (help text).
  - Frontend: `src/api/schema.d.ts` (regenerated), `src/api/shotGraphics.ts` (error text); `src/components/story/briefText.ts` (`factText`, moved from Graphic briefs, `attemptLabel`, `briefSourceText`); `src/components/story/BriefHoverCard.tsx`; `GraphicsPanel.tsx`, `GraphicBriefsPanel.tsx`, `reviewMarks.ts`.
- **Checked** (no paid call; nothing was pressed that starts a job).
  1. The rule: a throwaway script on `_engine_wants_work` and `_full_wants_work`, 9 cases pass (both ready; blocks none, failed, out of date; component failed outright with blocks ready; both being made; an overlay's full drawing none, ready, failed for good).
  2. The API, on a backend run on a copy of the live database with `--lifespan off`, project 94 (63 graphics, 155 attempts): every attempt's `brief` names the shot's brief and version; every shot's `briefs[0]` equals the `brief` of the Graphic briefs step for the same shot, field for field; `missing` as in the decisions above. The OpenAPI diff is only the new fields and the docstrings.
  3. The running app: the new frontend served by Vite, `/api` proxied to that backend (the `Origin` header dropped, as in REV-003) and `/media` to the live app, driven by headless Chromium, with every non-GET `/api` request aborted (there were none). A note was added to one brief in the copy (no project has a brief written with a note). On project 94:
     - Graphics: 63 **Rewrite the brief**, 126 **New try**, 3 **Make the graphics**, no **Ask again** or **Write the brief again**; their hover texts are those of §4.4; the attempt buttons read "v1·4 v1·3 …";
     - hovering an attempt button opened the card with the brief's intent (the same as on Graphic briefs), its numbers, its beats, "written by the model" and the note; hovering "Brief v1" opened the same brief; the version switch has its tooltip;
     - Graphic briefs: 63 **Rewrite the brief** and 63 **Rewrite with a note…** with their hover texts, no **Write again**.
  4. `ruff check` and `ruff format --check` pass on the backend files changed; `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.** The Chrome extension; a manual brief (none exists until REV-007); an overlay's hover with a real note.

### REV-005 — Notes for the graphic writers

**Status:** Completed (2026-12-08; the owner still has to rebuild the real app so the new frontend and API run there)

**Objective.** **New try with a note…** makes one version again with the owner's note, which the model follows within its rules (RV-7, §4.5).

**Current state.** **Ask again** takes no note, and the two graphic writers have no feedback block.

**Scope.**
- `graphics_component_writer` and `graphics_block_scene_writer`: `feedback` on `build_request`; `INSTRUCTION` in the instructions.
- `write_shot_graphic_component` and `write_shot_graphic_scene`: read `input.feedback`, pass it on, and keep it through repairs and retries.
- `shot_graphics.ask_again` and `_write`: `note` and `from_attempt`; recorded on `inputs.feedback` and the job's input.
- API: the optional body of both ask-again routes.
- Frontend: **New try with a note…** (the `FeedbackModal`), prefilled with the last note of that version; the note shown on the attempt's hover (REV-004's card, if it is in).
- **Planning decides:** the second-shape write and the note; how long a `PREVIOUS COMPONENT` may be before it is left out (a component may be up to `MAX_CODE_CHARS`).

**Out of scope.** Notes when a new brief chains into graphics (REV-008 uses this phase's path).

**Dependencies.** None.

**Expected outcome.** A note like "make the bars horizontal and the labels larger" on a chart's component gives a new attempt whose request holds the earlier code and the note, and whose code changes what was asked.

**Verification criteria.**
- The request bodies on samples: no note (identical to today apart from `INSTRUCTION`), a note with a previous component, a note with a previous scene, a note with no previous input.
- One real call is the owner's step (REV-011). Here a throwaway script with a fake model checks that the note reaches the request, the repair request and `inputs.feedback`.
- Standard checks.

**Completion checklist.**
- [x] Writers
- [x] Jobs
- [x] Service and API
- [x] **New try with a note…**
- [x] Checks above

**Completion notes.**
- **Decisions.**
  - **Second-shape write: no note.** `_write` is never given a note with `full_of`. A component written for both sizes in one call (`full_resolved`) carries it, and the full-screen attempt copies its panel's `inputs`, note included.
  - **`PREVIOUS COMPONENT` is always sent whole**, as code in a ```` ```tsx ```` fence: `user_feedback.blocks` would `json.dumps` it into one escaped string. Stored code has passed `check_code`, so it is at most `MAX_CODE_CHARS` (40,000); longer code (a guard only) or no code leaves the block out and the note goes alone. On project 94 a previous component of 29,754 characters took the user message from 2,863 to 32,747 characters. `PREVIOUS SCENE` is `{"elements": [...]}` of the attempt's input, without `layout`, through `user_feedback.blocks`.
  - **The feedback's shape.** `user_feedback.read` and `text_of` need an int `base_version`, so it is the from-attempt's `attempt` number, 0 when there is no earlier result; `from_attempt` is the row id (or null). Job: `for_job()` plus `from_attempt`; attempt: the same without `previous`.
  - **The earlier result.** The input of `from_attempt` when the owner names one (the attempt the card shows); else the version's newest attempt that has an input. A `from_attempt` that is not an attempt of that version is refused ("That try is not one of this version's."); an empty or too long note gets `user_feedback.clean`'s sentence; both are 422. A `from_attempt` with no note is ignored.
  - **Repairs keep the note.** The repairs inside the job (`repair_request`), the layout retry and the cut-off retry are built on the noted body. A repair queued after a failed render (`queue_repair`) copies the write job's `input.feedback` (falling back to the attempt's `inputs.feedback`) to the new job and attempt, so repair mode rebuilds the same body.
  - **`INSTRUCTION`** is the last part of the component's instructions before the examples, and comes before the answer shape in the block scene's. The Graphics lab gets it too and never has a note. The region map has neither.
  - **The card.** **New try with a note…** sits beside **New try** with the same disabled rule, and opens the `FeedbackModal` ("New try of the generated component, with a note"), prefilled with the version's newest note. It sends `{note, from_attempt}` with the attempt the card shows. The attempt line and the attempt buttons show "This try was made with your note" on hover, under the brief.
- **Where.**
  - Backend: `app/services/graphics_component_writer.py` (`feedback`, `_feedback_blocks`, `INSTRUCTION` in `_PARTS`); `app/services/graphics_block_scene_writer.py` (`feedback`, `INSTRUCTION`); `app/jobs/write_shot_graphic_component.py`, `app/jobs/write_shot_graphic_scene.py` (`_Task.feedback`); `app/services/shot_graphics.py` (`ask_again`'s `note` and `from_attempt`, `_feedback_for`, `_feedback_of`, `feedback` on `_write`, `_new_row`, `_attempt_inputs`; `queue_repair`); `app/api/shot_graphics.py` (`ShotGraphicAskIn`, `note` on `ShotGraphicAttemptOut`).
  - Frontend: `src/api/schema.d.ts` (regenerated), `src/api/shotGraphics.ts` (`askBody`); `src/components/story/GraphicsPanel.tsx`, `BriefHoverCard.tsx` (`note`).
  - `DATABASE_STRUCTURE.md`: `shot_graphic.inputs.feedback` and the write jobs' `input.feedback`.
- **Checked** (no paid call; no model and no motion service was called).
  1. **The request bodies**, with throwaway scripts on the job inputs and attempts of project 94 from a copy of the live database, compared with the writers as they were before. 20 checks pass:
     - with no note, the user message and every other key are identical, and the instructions differ only by `INSTRUCTION`;
     - a note with a previous component: a tsx fence holding the raw code, then `USER FEEDBACK` last;
     - a note with a previous scene: JSON;
     - a note with no previous: the note alone;
     - the repair request and the layout retry keep the note;
     - the region map has no note.
  2. **The jobs with a fake model**, on that copy, with `llm_call.ask_model`, the browser check and the layout check replaced. 24 checks pass:
     - `ask_again` refuses an empty note, a note of 2,001 characters and a foreign `from_attempt`;
     - with a note and `from_attempt`, the job's `input.feedback` has the from-attempt's code, number and id, the attempt's `inputs.feedback` has the same without `previous`, and the resolved hash is unchanged;
     - the component job sends the noted first request and a repair that keeps the note, then saves the attempt;
     - `queue_repair` of that attempt copies the feedback, and the repair-mode job's request has the note and the render error;
     - the scene job, with no `from_attempt`, takes the newest attempt's elements, and its layout retry keeps the note;
     - a plain **New try** writes no feedback.
  3. **The API**, on a backend run on the copy with `--lifespan off`:
     - project 94's 155 attempts each have `note`;
     - an extra key, a 2,001-character note, a blank note and a foreign `from_attempt` are each a 422 with its message;
     - the OpenAPI diff is only `ShotGraphicAskIn`, the two request bodies, `note` and the docstrings.
  4. **The running app**: Vite with `/api` proxied to that backend and `/media` to the live app, in headless Chromium, with every non-GET `/api` request recorded and aborted. A note was written by hand into one attempt (261) of the copy. 11 checks pass:
     - 126 **New try with a note…** buttons, one per **New try**, with their hover text;
     - the attempt's hover shows its note, and another attempt's shows none;
     - the dialog opens prefilled with that note;
     - submitting sent one POST to that version's `ask-again` with `{note, from_attempt: 261}`;
     - a plain **New try** sends no body.
  5. `ruff check` and `ruff format --check` pass on the backend files changed (`ruff check app` still reports only the old long line in `app/services/lab_deletion.py`); `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. A real model call with a note (the owner's step, REV-011): whether the model changes what the note asks and keeps the rest.
  2. An overlay's **New try with a note…** and a two-size component write with a note: they take the same code path as a shot, but none was run.
  3. Not looked at with the Chrome extension.

### REV-006 — Earlier graphics stay and can be picked

**Status:** Completed (2026-12-08; the owner still has to rebuild the real app so migration `0112`, the new frontend and the API run there)

**Objective.** After a brief is rewritten, the graphics of earlier briefs are still on the card, marked as such, and one that still fits can be used (RV-9, §4.7).

**Current state.** Only the newest brief's attempts are listed (§2.3). A choice names a version of the newest brief.

**Scope.**
- `shot_graphics`: list every brief's attempts; `fits` per attempt (§4.7); the pick in `_used` (`because` `picked`) and in `done`; `_full_engine` and `_start_full` on the used attempt's brief.
- Migration: `shot_graphic_choice.attempt_id`. `DATABASE_STRUCTURE.md` §4.78.
- API: `fits` and `brief` on attempts; `PUT .../choice` takes `{engine}` as today or `{attempt_id}`; `used.because` gains `picked`.
- Frontend: attempts of every brief with the cue, **Use this one**, the "no longer fits" line, the board note.
- **Planning decides:** whether a picked attempt is also listed on top of its version card; the board note's words.

**Out of scope.** Drawing an earlier attempt again for a new theme (§4.7, last bullet).

**Dependencies.** REV-004 (the attempt labels and the hover). Not at the same time as REV-003 (migrations).

**Expected outcome.** The owner rewrites a brief and makes new graphics, prefers the old chart, presses **Use this one** on it, and the next story render uses it. A new brief after that keeps the pick.

**Verification criteria.**
- `fits` on samples: an earlier brief with nothing changed but the brief (fits); the take timed again (does not fit); a new theme (does not fit); an overlay that moved (does not fit).
- The pick: used while it fits; falls back with the reason when it does not; kept across a new brief; cleared by Automatic.
- Identity check on a copy of every real project: with no pick, `used` and `done` are the same as before for every shot and overlay.
- The migration upgrades and downgrades on a copy.
- Standard checks.

**Completion checklist.**
- [x] Listing and `fits`
- [x] Migration and the pick
- [x] Full-screen drawing on the used brief
- [x] Frontend
- [x] Checks above

**Completion notes.**
- **Decisions.**
  - **The rule stays on the newest brief.** `EngineEntry.attempts` is still the newest brief's attempts only, so `status`, `best`, `failed_outright`, `missing`, every start and the pipeline read exactly what they read before. The earlier briefs' attempts are in a new `EngineEntry.earlier` (newest brief first, newest attempt first), and `EngineEntry.listed` is both. Mixing them in would have made a new brief with no attempts look `out_of_date`, and a start would have drawn the old code again instead of writing for the new brief. The API lists `attempts + earlier` as one list, each with `earlier`.
  - **`fits`** (on every attempt, with `misfit`, the reason, when it has a video and does not fit): for the newest brief, a current video of a brief that is not out of date; for an earlier brief B, B is not out of date against the shot now (`shot_graphic_briefs.reasons_of`, which reads the material the brief state already worked out; the entries gain `material`), B resolves now (`_prepare` / `_prepare_overlay`) and the attempt's recorded hash is that resolution's. `current` is unchanged.
  - **The pick** is a `shot_graphic_choice` row with `attempt_id` (migration `0112`, `ON DELETE CASCADE`), `brief_id` and `engine` the attempt's. `_used` takes it first while it fits (`because` `picked`). When it does not fit the shot is back on the rule and `pick_problem` says "Your pick (brief v1 · attempt 1) no longer fits: the shot was planned again, and its words, times or description changed." A version choice replaces the pick (same row, `attempt_id` NULL) and Automatic deletes it. `PUT .../choice` takes `{engine}` or `{attempt_id}` (`extra="forbid"`, not both: 422); a try of another graphic, a try with no video and a try that does not fit are each a 422 with their sentence.
  - **The pipeline does not spend on a picked graphic.** A shot whose pick fits is `done`, so the Graphics step skips it. `start_shot` and `start_overlay` gain `keep_pick`, which the pipeline passes. A picked graphic then gets only what the pick still needs (an overlay's full-screen drawing), never the newest brief's versions. **Make the graphics** (no `keep_pick`) still makes the newest brief's graphics and keeps the pick (the owner's choice).
  - **The full-screen drawing (TRN-005)** is keyed on the used attempt's brief, and `full_resolved` is that brief's. `_start_full` works on the entry as that brief sees it (`_for_used_brief`: its brief, resolution and material), so the new attempt is numbered and recorded under that brief. `_full_wants_work` for a pick asks that the pick fits and that nothing of its brief's version is being made.
  - **Board notes** (`StepView.board_notes`): "Uses a graphic from an earlier brief: Scene 2, shot s3 (v2)" and "1 pick no longer fits, back on the rule: …" (the first three, then "and n more").
  - **Readers.** Story and scene renders read `used` and `full_video` and are unchanged. The render's out-of-date sentence now names the brief ("Generated component, brief v1 · attempt 1; this video used Generated component, attempt 2"), because attempt numbers start again with each brief. `queue_repair` still repairs only the newest brief's panels.
  - **`from_attempt`** of **New try with a note…** may name a try of an earlier brief: the note is about the try the owner is looking at.
  - **The card** (decisions of §4.7 and §8.2, the owner's answers). Each version lists its tries as "v2·1 | v1·5 v1·4 …", the earlier ones dashed. More than three earlier tries sit behind "Earlier briefs (n)", unless the one used or shown is among them. A try that has a video and does not fit is faded, and its hover (the brief) ends with "Cannot be used now: …", also shown under it. The card opens on the try the video uses (the pick is not listed twice). The shown try has the badges "earlier brief" and "Used in the video" (· "your pick"). **Use this one** is offered on a try that fits and is not used, except the newest brief's newest fitting try, which the version switch already chooses, so a project with no earlier briefs shows no new button. The switch has a greyed "Your pick" segment while a pick holds. The folded line (REV-003) reads `used.brief_version`, and `used` gains `brief_version`. The hover text of **Rewrite the brief** on both steps now says the earlier brief's graphics stay and can still be used ("or with Redo" waits for REV-008).
  - **Not done:** drawing an earlier attempt again for a new theme (§4.7, last bullet; the default).
- **Where.**
  - Backend: `app/db/migrations/versions/0112_graphic_pick.py`; `app/db/models.py` (`ShotGraphicChoice.attempt_id`); `app/services/shot_graphic_briefs.py` (`material`, `reasons_of`); `app/services/shot_graphics.py` (`AttemptEntry.fits` / `misfit`, `EngineEntry.earlier` / `listed`, `ShotEntry.briefs` / `pick` / `pick_problem` / `used_brief` / `used_prepared`, `_fitted`, `_BriefView`, `_view`, `_engines`, `_earlier_ids`, `_briefs_of`, `_earlier_views`, `_versions`, `_resolve_pick`, `_used_view`, `_for_used_brief`, `_stale_reason`, `USED_PICKED`, `set_choice`'s `attempt_id`, `keep_pick`); `app/services/story_pipeline_targets.py` (`keep_pick`, `_note_pick`, `_first_few`); `app/services/story_renders.py` (`_used_text`); `app/api/shot_graphics.py` (`earlier`, `fits`, `misfit`, `ShotGraphicPickOut`, `pick`, `pick_problem`, `brief_version` on `used`, `picked`, `ShotGraphicChoiceIn` / `Out`).
  - Frontend: `src/api/schema.d.ts` (regenerated), `src/api/shotGraphics.ts` (`choiceBody`, `attemptId`); `src/components/story/GraphicsPanel.tsx` (`onPick`, `AttemptButton`, the toggle, **Use this one**, the switch); `BriefHoverCard.tsx` (`misfit`); `reviewMarks.ts` (`usedLine`); `GraphicBriefsPanel.tsx` (hover texts).
  - `DATABASE_STRUCTURE.md`: §4.78, the foreign keys and the update note.
- **Checked** (no paid call; no job ran: the backend ran on a copy of the live database with `--lifespan off`).
  1. **Baseline first**: before any change, the old backend on the copy answered the graphics state and the board of the three projects with graphics (91, 92, 94: 111 graphics).
  2. **The migration** on that copy: `upgrade head`, `downgrade -1` (no column, head `0111`), `upgrade head`; `alembic check` reports only the known FLOAT/REAL differences.
  3. **Identity**: with no pick, every graphic's `used`, `status`, `reasons`, `can_run`, `missing`, `choice`, reviewed state, `resolved` and newest-brief attempts are the same as the baseline, and the three boards are equal. 27 earlier attempts are now listed (project 94: 4 overlays and 1 shot have two briefs). Run again after all the checks below: still identical.
  4. **The pick through the API**, 34 checks: a pick of an earlier attempt is used (`picked`, brief v1) and the shot is ready; the board note; a try with no video, a try of another graphic, both keys and an unknown key are refused; a reviewed mark on the pick stays reviewed when a new brief (v3) is added, the pick holds, **Make the graphics** is still offered and v2's tries become earlier and fit; a version choice of an empty newest brief is refused; a version choice replaces the pick and Automatic clears it. It does not fit (and the shot falls back, with `pick_problem`, the faded try's reason and the board note) when the earlier brief is out of date, when the attempt was drawn for another theme, when the take was timed again and when an overlay moved. An overlay with a full-screen drawing, given a new brief: nothing used; picked: used and ready, and its reviewed fingerprint names the earlier brief's full drawing (`285/<full>`). Every edit of the copy was restored.
  5. **The starts with the job makers faked**, 10 checks: a picked overlay whose full drawing is out of date is not done; the pipeline's start (`keep_pick`) only redraws the full drawing, against brief v1 and its own resolution; **Make the graphics** also writes both versions of the newest brief; a picked shot with an empty newest brief is done, `keep_pick` starts nothing, the button writes the newest brief; a note may be about an earlier try.
  6. **The running app**: Vite with `/api` proxied to that backend (the `Origin` header dropped) and `/media` to the live app (read only), in headless Chromium, with every non-GET `/api` request recorded and every one but `PUT .../choice` aborted. 18 checks on project 94: no **Use this one** anywhere at first; "Earlier briefs (5)" opens five dashed buttons; the blocks' one earlier try shown dashed; the hover of v1·1 is brief v1; the shown earlier try has "earlier brief"; **Use this one** sent `{attempt_id: 241}`; after a reload the used line says "brief v1 · attempt 1 (your pick)", the switch shows "Your pick" and the card opens on the pick; with the brief made out of date, the "no longer fits" line, the reason under the try and no **Use this one**; Automatic sent `{engine: null}` and cleared it; only the two choice requests were sent.
  7. `ruff check` and `ruff format --check` pass on the backend files changed (`ruff check app` still reports only the old long line in `app/services/lab_deletion.py`); `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. A real redraw of an earlier brief's full-screen drawing (it was checked with the job makers faked) and a real story render using a pick.
  2. Not looked at with the Chrome extension.

### REV-007 — Edit a brief by hand

**Status:** Completed (2026-12-08; the owner still has to rebuild the real app so the new frontend and API run there)

**Objective.** The owner edits a graphic's brief as they would a video prompt, and it is saved as a new version when it passes the same checks as the model's (RV-6, §4.6).

**Current state.** Briefs are written only by the model; the table already allows `manual`.

**Scope.**
- `shot_graphic_briefs`: `save_manual` for shots and overlays, with the material rebuilt, `check_answer`, the refusals and `edited_from`.
- API: the two `manual` routes, with `then_make` (which starts versions through REV-008's `start_versions`, or REV-005's `ask_again` until then; **Planning decides**).
- Frontend: the editor on both graphics steps; "Edited by you".
- Docstring and `DATABASE_STRUCTURE.md` §4.76 (the `manual` source and `edited_from`).

**Out of scope.** Editing the code or the block scene of an attempt.

**Dependencies.** None.

**Expected outcome.** The owner changes the visual brief and one beat's "shows", saves, and the brief is version n+1, "Edited by you", ready. A number that the words do not say is refused with the checker's message.

**Verification criteria.**
- `save_manual` on samples: a valid edit; a fact not said; a beat phrase not in the shot; a stale `base_version`; a brief job active; an overlay.
- A manual version goes out of date like a model one when the take is timed again.
- Standard checks.

**Completion checklist.**
- [x] Service and API
- [x] Editor
- [x] Docs
- [x] Checks above

**Completion notes.**
- **Decisions** (the owner's, 2026-12-08, and the plan's).
  - **The pipeline is unchanged** (owner): a manual brief that goes out of date is written again by the model like any other, with no "replace your edit?" step. The edited version stays as an earlier brief, and its graphics stay pickable (REV-006).
  - **A form only, no JSON view** (owner).
  - **`then_make` uses `shot_graphics.start_versions`, added here** (owner): one **New try** (`ask_again`) per named version, each asked on its own, so one that cannot start does not stop the other. It returns the jobs and a sentence per version that was not started. REV-008 reuses it from the brief job. It is called by the API after the save (`shot_graphics` imports `shot_graphic_briefs`, so the service cannot call it without a cycle). A version not started is `then_make_error` on the answer; the brief is saved either way, and the editor then says "Saved as brief vN. Some graphics were not started: …" before it closes.
  - **The save.** `save_manual` and `save_manual_overlay` rebuild the material exactly as a run does (`_ready_shot` / `_ready_overlay`, factored out of `_queue` / `_queue_overlay`, which are unchanged in behaviour), then refuse while a brief job of the graphic waits or runs (`BEING_WRITTEN_MESSAGE`), when there is no brief, when `base_version` is not the newest (`BriefChangedError`, **409**, "The brief changed while you edited it (it is now v3). Close the editor and open it again…"), when `check_answer` refuses (its own sentence, 422) and when the checked brief equals the newest ("This is the same as brief v3, so nothing was saved."). The row is `source` `manual`, `job_id` NULL, `inputs` from `_saved_inputs` / `_overlay_saved_inputs` with no feedback plus `edited_from`. `save_version` gains `source` and an optional `job_id`.
  - **`content` is a free object in the request** (`dict[str, Any]`): `check_answer` validates it and answers in sentences; a strict Pydantic model would answer with lists the frontend cannot show.
  - **A failure older than a manual version is not shown.** `_failure` hid a failed brief job only when the newest brief's `job_id` was newer; a manual version has none, so it now also hides a job that finished before the manual version was saved.
  - **The editor** (`BriefEditorModal`, mounted only while editing): the words before, the shot's words (bold) and the words after; kind; intent and visual brief with counters; numbers (label, value, unit, scale, which is greyed unless the unit is US dollars, Indian rupees or a count, and "said as"); worked-out values (op and the facts they are of); beats in order (phrase, shows, the numbers they show, up, down). New ids are the first free `f`/`d`/`b` number; removing a number removes it from every `of` and `refs`. Save is greyed with a sentence ("Give the number f4 a label.") until the draft can be sent; the server stays the judge. **Save** and **Save and make the graphics** (both versions, "2 paid model calls" on hover). A refused save keeps the editor open with what was typed and the server's sentence.
  - **Where the button is.** **Edit the brief…** beside **Rewrite with a note…** on Graphic briefs, and beside **Rewrite the brief** on Graphics, with the hover text of §4.4 (plus "asks no model; the earlier brief's graphics stay"). The Graphics step reads the Graphic briefs step's state for it (`useGraphicBriefs`, `briefEditOptions`), so the editor has the words around the shot and the same newest brief and refusal the save is checked against, with no API change; when it cannot be edited the button is greyed and its hover ends with "Not now: …".
- **Where.**
  - Backend: `app/services/shot_graphic_briefs.py` (`SOURCE_MANUAL`, `BriefChangedError`, the messages, `save_version`'s `source` / `job_id`, `_ready_shot`, `_ready_overlay`, `_check_manual`, `save_manual`, `save_manual_overlay`, `_failure`, the docstring); `app/services/shot_graphics.py` (`start_versions`); `app/api/graphic_briefs.py` (`GraphicBriefManualIn` / `Out`, the two `manual` routes, 409 and 422).
  - Frontend: `src/api/schema.d.ts` (regenerated), `src/api/graphicBriefs.ts` (`useSaveManualBrief`); `src/components/story/briefDraft.ts` (the draft, its rules and `briefEditOptions`); `src/components/story/BriefEditorModal.tsx` (`BriefEditorModal`, `BriefEditing`); `GraphicBriefsPanel.tsx`, `GraphicsPanel.tsx`.
  - `DATABASE_STRUCTURE.md`: the REV-007 update note and the manual version in §4.76.
- **Checked** (no paid call; no job ran: the backend ran on a copy of the live database, upgraded to `0112`, with `--lifespan off`).
  1. **`save_manual` on samples**, a throwaway script on project 94, 21 checks: a valid edit of the visual brief and one beat's "shows" is v2, `manual`, no job, `edited_from`, no feedback, the same `inputs` keys, and ready; a fact whose "said as" is not said, a beat phrase not in the shot, a stale `base_version` (`BriefChangedError`), an unchanged brief and a waiting brief job are each refused with their sentence; a failed job older than the manual version shows no error and a newer one does; with the take's timing id changed the manual version is out of date ("The words of the voice take were timed again since this brief was written."); an overlay (`28-43`) is saved with `target` `overlay` and no plan, and a bad kind is refused. Every row was removed again.
  2. **The API**, 11 checks: 200 with the manual brief and its beat times; 422 with a string `detail`; an extra key and an unknown engine are 422; 409 for a stale version; the Graphics step reads the new version; `then_make` of both versions queued two write jobs (not run) and both versions read "writing"; a version that could not start is named in `then_make_error` ("Generated component: This version is already being made.") and the brief is saved; the overlay route saves and refuses an unchanged brief. The OpenAPI diff is only the two routes and their two models.
  3. **The running app**: Vite with `/api` proxied to that backend (the `Origin` header dropped) and `/media` to the live app, in headless Chromium; only the manual saves without `then_make` reached the backend, every other non-GET was recorded and aborted. 18 checks: 63 **Edit the brief…** on each step with the hover text; a manual version reads "edited by you"; the editor opens prefilled; adding a number greys Save with its reason and its id joins the beats' Numbers list; removing it enables Save; a phrase not in the shot is refused with the checker's sentence and the typed text is kept; a good edit closes the editor and the card says "Version 5, edited by you"; on Graphics the editor shows the words around the shot and **Save and make the graphics** sends `then_make: ["generated_component", "remotion_blocks"]`; a failed save keeps the editor open.
  4. `ruff check` and `ruff format --check` pass on the backend files changed (`ruff check app` still reports only the old long line in `app/services/lab_deletion.py`); `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. **Save and make the graphics** making real graphics (two paid calls; the owner's step, REV-011). The queueing was checked through the API with nothing run.
  2. A brief with no numbers edited into one with numbers and a worked-out value, end to end in the browser (the rules were checked by the service script and the form's greying).
  3. Not looked at with the Chrome extension.

### REV-008 — One Redo from the Graphics card

**Status:** Completed (2026-12-09; the owner still has to rebuild the real app so the new frontend and API run there)

**Objective.** Redoing a graphic is one dialog on its card: a new brief and then new graphics, or new graphics from the same brief, with an optional note (RV-5, §4.8).

**Current state.** Rewriting the brief and making the graphics are two buttons, the second often on another step, and only the brief takes a note.

**Scope.**
- `shot_graphics.start_versions` (one new attempt per named version, with a note). Added in REV-007; REV-008 calls it from the brief job.
- `shot_graphic_briefs.start_shot` and `start_overlay`: `then_make`; `write_shot_graphic_brief` calls `start_versions` after the save, never failing for it, and writes `then_make_error`.
- API: `then_make` on the brief run body.
- Frontend: the Redo dialog on the Graphics card; "Rewriting the brief, then making the graphics"; **Write the brief again** removed from the Graphics card.

**Out of scope.** The pipeline (unchanged).

**Dependencies.** REV-005 (the note on a version's write), REV-007 (`then_make` is shared with the editor).

**Expected outcome.** One press of **Redo** with "make it a timeline" gives a new brief and, without another press, new attempts of both versions, while the earlier graphics stay visible.

**Verification criteria.**
- With a fake model: a brief job with `then_make` queues one write per named version after the save; a failing `start_versions` leaves the brief saved and the job succeeded with `then_make_error`; a cancelled brief job starts nothing.
- The cost line matches what is queued.
- Standard checks.

**Completion checklist.**
- [x] `start_versions` and `then_make`
- [x] Brief job
- [x] Dialog
- [x] Checks above

**Completion notes.**
- **Decisions.**
  - **The default in the dialog** (owner, 2026-12-09): "A new brief, then new graphics" when the brief is out of date, has never been written or its newest job failed; otherwise "New graphics from this brief". The second is greyed, with the reason under it ("The brief is out of date.", "There is no brief yet.", "The brief is not ready."), whenever the brief is not ready, because **New try** refuses then.
  - **The chain is the lab's pattern.** `start_shot` and `start_overlay` take `then_make` (engine keys) and store `input.then_make = {engines, note}`. After the brief is saved and the job finished in one transaction (as before), `write_shot_graphic_brief` calls `shot_graphics.start_versions` in a new session, nudges the dispatcher, and merges `then_make_jobs` and `then_make_error` into the finished job's output (`store.merge_output`). It never fails the job: a refused version is named ("Building blocks: This version is already being made."), and an unexpected error becomes "The graphics were not started: …". A job cancelled before it finishes saves and starts nothing. A malformed `then_make` fails the job as a bad input.
  - **The versions' note has no previous block, with no new code.** `start_versions` → `ask_again(note=…)` takes the newest brief's attempts for the earlier result, and the brief just saved has none, so `previous` is null and `base_version` 0 (§4.8).
  - **A run with `then_make` is never deduped silently**: while a brief job of the graphic waits or runs it is refused (422, "The brief of this shot is already being written."), like a note. A plain run still returns the waiting job.
  - **A note with no brief yet** (the brief writer needs a brief to write a note against): with `then_make` the brief is written without it and the note goes to the versions only; the dialog says so. Without `then_make` it is refused as before.
  - **New graphics from this brief** is the REV-005 path, from the browser: one `ask-again` per ticked version, each with `{note, from_attempt}` of the try the card shows, or no body without a note. Each is asked on its own; the dialog stays open and names every version that was not started.
  - **The card.** **Rewrite the brief** is gone from the Graphics card; **Redo…** takes its place with the §4.4 hover text and is greyed while the brief is being written. The dialog: what to make again, the versions (a version being made is unticked and greyed, "(being made)"), the note prefilled with the graphic's newest note (of its briefs and of every listed try, by date), the cost ("3 paid model calls: the brief, then 1 per version", "1 paid model call: 1 per version") and **Redo**, greyed with no version ticked. While the brief is written the card says "Rewriting the brief, then making the graphics" (`brief_then_make`) or "Rewriting the brief", in place of the blocked reason. A `then_make_error` shows in orange ("The new brief was saved, but some graphics were not started: …") while the newest brief is that job's and something is still missing (`missing`).
  - **The Graphics step now polls while a brief is being written** (it only polled while a version was being made), and a brief run refreshes the Graphics step too, so the card follows the chain without a reload.
  - The Graphic briefs step's hover texts end with "… from the Graphics step or with Redo." (§4.4). **Edit the brief…** and **Make the graphics** are unchanged. The pipeline is unchanged.
- **Where.**
  - Backend: `app/services/shot_graphic_briefs.py` (`_start_notes`, `_then_make_of`, `then_make` on `_queue`, `_queue_overlay`, `start_shot`, `start_overlay`, the docstring); `app/jobs/write_shot_graphic_brief.py` (`_read_then_make`, `_Task.then_make_engines` / `then_make_note`, `_then_make`, the docstring); `app/services/shot_graphics.py` (`ShotEntry.brief_job`, `brief_then_make`, `then_make_error`); `app/api/graphic_briefs.py` (`GraphicBriefRunIn.then_make`); `app/api/shot_graphics.py` (`brief_then_make`, `then_make_error`).
  - Frontend: `src/api/schema.d.ts` (regenerated), `src/api/graphicBriefs.ts` (`thenMake`, `runBody`, `afterRun`), `src/api/shotGraphics.ts` (`isShotGraphicPolled`); `src/components/story/redo.ts` (`REDO_HOVER`, `RedoRequest`, `lastNote`, `graphicsRefusal`, `redoCost`), `src/components/story/RedoModal.tsx`; `GraphicsPanel.tsx` (`onRedo`, `newTries`, the card's lines), `GraphicBriefsPanel.tsx` (hover texts).
  - `DATABASE_STRUCTURE.md`: the REV-008 update note and the `write_shot_graphic_brief` job section.
- **Checked** (no paid call; no model, motion service or H3 was called; everything ran on a copy of the live database, head `0112`).
  1. **The brief job with a fake model** (`llm_call.ask_model` and the model target replaced), a throwaway script on project 94, for a shot (`scene_three_sizes_hook/shot_2`) and an overlay (`28-43`), 64 checks: with both versions and a note, the input has `then_make` and `feedback`, the graphic reads `brief_then_make` while queued, a second run with a note or `then_make` is refused, the job succeeds, two write jobs are queued with the note, `previous` null, `from_attempt` null and `base_version` 0, the output has `then_make_jobs` and `then_make_error` null, and both versions read "writing"; with the blocks already being made, the brief is saved, the job succeeded, one write started and `then_make_error` starts "Building blocks:"; with `start_versions` raising, the brief is saved, the job succeeded with "The graphics were not started: boom", nothing queued and the card's `then_make_error` set; cancelled before it finished, no brief and no write; with no `then_make`, no new output keys and no write; a malformed `then_make` fails with "This job has no shot to read."; a note with no brief is refused alone and, with `then_make`, goes only to `then_make.note` (trimmed, engines once).
  2. **The API**, on a backend run on the copy with `--lifespan off`: an extra key, an unknown engine and three engines are 422; a run with a note and both versions is 202 and the job input holds them; another run with `then_make` while it waits is 422 with its sentence, a plain one returns the same job; the overlay route queues with `then_make`; every graphic has `brief_then_make` and `then_make_error`, true only for the two queued. The OpenAPI diff is only `then_make`, the two fields and the docstring.
  3. **The running app**: Vite with `/api` proxied to that backend (the `Origin` header dropped) and `/media` to the live app (read only), in headless Chromium; every non-GET `/api` request was recorded, the `run` and `ask-again` ones answered with a fake 202 and every other aborted (there were none). 27 checks on project 94: a **Redo…** on every open card and no **Rewrite the brief**; its hover text; the card being rewritten says "Rewriting the brief, then making the graphics" and its **Redo…** is greyed; a ready brief opens on "New graphics from this brief (v1)" with both versions ticked and "2 paid model calls: 1 per version"; the costs 3, 2 and 1 follow the choices, and **Redo** is greyed with no version; a new brief sends one `run` with `{feedback, then_make: [both]}` and closes; graphics from this brief send one `ask-again` per version with the note and the try each version shows, and no body without a note; a version being made (a real **New try** queued on the copy) is unticked and greyed; with notes written by hand into two tries of the copy, the dialog is prefilled with the newer; a brief made out of date in the copy opens on the new brief, with the other choice greyed and "The brief is out of date.".
  4. `ruff check` and `ruff format --check` pass on the backend files changed (`ruff check app` still reports only the old long line in `app/services/lab_deletion.py`); `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. A real Redo making real graphics (one to three paid calls; the owner's step, REV-011): whether the model follows the note in the brief and then in both versions.
  2. The race where the pipeline starts a version between the brief's commit and `start_versions`: that version is then made without the note, and `then_make_error` says it was already being made.
  3. Not looked at with the Chrome extension.

### REV-009 — A note on a suggested graphic

**Status:** Completed

**Objective.** Marking words as a graphic takes an optional note, which the brief writer follows (RV-11, §2.4).

**Current state.** Graphic suggestions have no note; the overlay's brief is told only `OVERLAY_DESCRIPTION`.

**Scope.**
- `graphic_suggestions`: an optional `note` (at most 300 characters, as the research note), kept by `normalise` and `reanchor`. When `_merge` joins two suggestions their notes are joined with " / " (decided in REV-009: distinct notes only; a join over 300 characters is refused when the owner marks, and cut to 300 when a story edit joins them, so a later save is never refused for it).
- `api/projects.py`: `note` on `GraphicSuggestionIn` and `GraphicSuggestionOut`.
- The overlay's brief:
  - the note goes in the material the model sees as the owner's note, as data, with one fixed sentence in the instructions ("The owner's note on this graphic, when there is one, says what they want it to show; follow it within these rules");
  - `inputs.overlay.note` is recorded;
  - `_overlay_out_of_date_reasons` adds "Your note on this graphic changed." when it differs (a missing note and an empty one are the same).
- Frontend:
  - the selection bar: **Graphic** opens a row like **Footage**, "What should the graphic show? (optional)", and Enter marks (decided in REV-009: **G** opens the row, as Q-R6's default says; **Both** carries the note when the row is open);
  - the graphic's detail in the story mark-up shows the note and lets the owner edit it;
  - the overlay's cards on both graphics steps show the note.
- `DATABASE_STRUCTURE.md`: the suggestion's shape and the brief's `inputs.overlay.note`.

**Out of scope.** A note for GLM's **Suggest graphics** run (Q-R5). Notes on evidence or footage suggestions.

**Dependencies.** None.

**Expected outcome.** The owner marks "costs fell by half in two years" with the note "a before/after bar pair". The overlay's brief request holds the note, and the brief is a chart of two bars.

**Verification criteria.**
- `normalise`, `_merge` and `reanchor` with notes; the API refuses a note over the limit.
- The brief request on samples, with and without a note; the out-of-date reason when the note changes, and none for old briefs with no note.
- Standard checks.

**Completion checklist.**
- [x] Suggestion `note`
- [x] Brief request and out of date
- [x] Selection bar and mark-up detail
- [x] Checks above

**Completion notes.**

- **Done** (2026-12-09). No migration; head stays `0112`.
  - **The suggestion.** `graphic_suggestions.normalise` reads an optional `note` (stripped; empty or missing is no note; over `MAX_NOTE_CHARS` = 300 or not text is refused), and `_merge` carries it: the distinct notes of joined suggestions are joined with " / ", refused over 300 characters when the owner marks and cut to 300 by `reanchor`. A suggestion with no note is stored exactly as before (`{id, start, end, text}`). `take_suggestions`, `scene_suggestions` and `fingerprint` are unchanged, so a note changes no shot plan and no fingerprint. Keeping a GLM proposal copies the stored entries, notes included.
  - **To the brief.** `graphic_overlays.Wanted` and `Overlay` gain `note`, set in `shot_plans` from the suggestion of each run (a suggestion split by a sound bite gives every run the note). `shot_graphic_brief_writer.build_request` takes `owner_note` and adds the block "OWNER'S NOTE ON THIS GRAPHIC (what the owner wants it to show)" after the description; the sentence on how to read it is always in the instructions, so `instructions_sha256` is the same with or without a note. `shot_graphic_briefs` puts the note on the job input (`owner_note`) and on the version's `inputs.overlay.note` (a hand-edited version too), and `_overlay_out_of_date_reasons` adds "Your note on this graphic changed." when it differs (none recorded is the same as none). `write_shot_graphic_brief` reads `owner_note` and passes it on.
  - **API.** `note` on `GraphicSuggestionIn` (max 300) and `GraphicSuggestionOut`, and on the overlay models of both graphics steps.
  - **Frontend.** The selection bar: **G** (or **Graphic**) opens the row "What should the graphic show? (optional)"; **Enter** or **Mark graphic** marks, Escape drops the selection; **Both** carries the note when the row is open. The mark-up keeps every note when it sends the list again (mark, remove), shows a graphic's note in the list row, and edits it in the graphic's detail (saved on blur or Enter, with "Changing it makes the brief out of date."). The step's intro mentions the note. Overlay cards on Graphic briefs and Graphics show "Your note: …", and the search there also matches the note.
  - **Files.** Backend: `app/services/graphic_suggestions.py`, `app/services/graphic_overlays.py`, `app/services/shot_plans.py`, `app/services/shot_graphic_brief_writer.py`, `app/services/shot_graphic_briefs.py`, `app/jobs/write_shot_graphic_brief.py`, `app/api/projects.py`, `app/api/graphic_briefs.py`, `app/api/shot_graphics.py`. Frontend: `src/api/schema.d.ts` (regenerated), `src/components/story/SelectionToolbar.tsx`, `StoryMarkup.tsx`, `GraphicReview.tsx` (`OwnerNote`), `GraphicsPanel.tsx`, `GraphicBriefsPanel.tsx`. `DATABASE_STRUCTURE.md`: the REV-009 update note, §4.76 and the `write_shot_graphic_brief` job.
- **Checked** (no paid call; no model was called; everything ran on a copy of the live database, head `0112`).
  1. **Pure**, 16 checks: no note keeps the old shape; empty and `None` notes are dropped, a note is stripped; 301 characters and a number are refused; joined notes give "A / B", the same note twice gives "A", a note and none give the note, a join over 300 is refused; `reanchor` keeps notes through an edit and cuts a long join; `build_request` has the same instructions hash with and without a note, the rule sentence always, and the block only with a note.
  2. **Project 94 with a fake model** (`llm_call.ask_model` replaced), 20 checks: a note on the suggestion of overlay `scene_three_sizes_hook/28-43` makes only that brief out of date, with "Your note on this graphic changed."; every other graphic brief keeps its status; the ranges of the suggestions are unchanged; the graphics state carries the note; the queued job has `owner_note` and `saved_inputs.overlay.note`; the job's request has the block, it succeeds and its version records the note and reads ready; a hand edit records the note; removing the note makes the brief out of date again and nothing else changes.
  3. **The API**, in process on the copy, 7 checks: a list with a note is saved and returned (`null` for the rest); 301 characters, a number and an extra key are 422; both overlay models carry `note`. The OpenAPI diff with the live app is only the `note` fields and a docstring (and the REV-008 fields, which the running container does not have yet).
  4. **The running app**: Vite with `/api` proxied to a backend on the copy (`--lifespan off`) and `/media` to the live app, headless Chromium; the suggestion saves went to the copy, every other non-GET request was recorded and aborted (there were none). 21 checks on project 94: **G** opens the note row with the focus there and sends nothing; typing and **Enter** send one save whose new entry has the note, snapped to whole words, with the other notes sent again and no empty note; the bar closes; Escape in the row drops it and sends nothing; the list row shows the note; the detail shows it and saves a change on blur with the others unchanged; **Remove** keeps the others' notes; Graphics and Graphic briefs show "Your note: …" on the overlay and keep it when searching by the note.
  5. `ruff check` and `ruff format --check` pass on the backend files changed; `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. A real brief written with a note (one paid call; the owner's step, REV-011): whether the model draws what the note asks.
  2. Not looked at with the Chrome extension.

### REV-010 — Evidence and footage: to decide first

**Status:** Completed (2026-12-09; the owner still has to rebuild the real app so the new backend field and frontend run there)

**Objective.** In both reviews, what the owner has not decided on comes first, and decided claims and marks fold into a group of their own (RV-3, RV-4, §4.9).

**Current state.** Both reviews list everything open, in story order (§2.5). Footage marks show no sentence.

**Scope.**
- `FootageReviewMarkOut.sentence` from the round brief; the footage card shows it.
- The groups, folded lines, top line, switch and **Next to decide** in `EvidenceReview` and `FootageReview`.
- The "Moved to Decided" note after a decision folds a card.
- The search of REV-002 includes the footage sentence.

**Out of scope.** Any new storage. Changes to what "decided" means.

**Dependencies.** REV-002.

**Expected outcome.** A review with 17 claims, 13 of them decided, opens on the 4 left, with "Decided (13)" folded below.

**Verification criteria.**
- The running app on a copy of a project with an imported round of each: groups, counts and folds match `undecided`; a decision moves a card; a fold survives a refresh because it is worked out from the decisions.
- Standard checks.

**Completion checklist.**
- [x] Footage `sentence`
- [x] Groups and folds in both reviews
- [x] Checks above

**Completion notes.**
- **Decisions** (the owner's, while planning).
  - **A decided mark** is live, has no undecided piece, and has something shown or "No footage here" set: the rule of a claim (`evidence_review.is_decided`). The server works it out (`footage_review.is_decided`, pure) and returns `decided` on each mark, next to `undecided`. Nothing is stored. A mark whose pieces were all rejected and that shows nothing stays to decide, although `undecided` is 0 and **Review done** is not refused for it (the finish rule is unchanged).
  - **A mark that is no longer live** folds with the decided ones, with a grey "Changed" badge and "Changed since this round: run a new round to review it". It does not count in "Still to decide".
  - **A card folds at once** when a save decides it. Where it was, "c48 “…” moved to Decided · Show" stays for 6 seconds; **Show** opens it in the Decided group and scrolls to it. A decided card that stops being decided opens again at its place among those to decide.
  - The switch "All / To decide" starts on All. Unfolding is for this visit only (panel state, as in REV-003).
  - The footage sentence is left out when it is the mark's words themselves.
- **Where.**
  - Backend:
    - `app/services/footage_review.py`: `_Context.brief_by_id` (the round brief's entries), `ReviewMark.sentence` and `decided`, `is_decided`;
    - `app/api/footage_review.py`: `sentence` and `decided` on `FootageReviewMarkOut`.
  - Frontend:
    - `src/api/schema.d.ts` (regenerated: only the two fields);
    - `src/components/story/decisionGroups.ts`: `claimDetail`, `markDetail`, `MARK_NOT_LIVE_LINE` and `useDecisionFolds`, which keeps `unfolded` and `moved` and adjusts them while rendering when a decision changes (no effect sets state, for react-hooks 7);
    - `src/components/story/DecisionReview.tsx`: `DecisionSummary`, `DecidedDivider`, `DecidedLine` and `MovedNote`;
    - `EvidenceReview.tsx` and `FootageReview.tsx`. They use `splitForReview`, `firstToReview` and `reviewCardId` of `reviewMarks.ts` unchanged. Claim and mark cards get `id="review-card-<id>"` and a **Fold** button when opened from the Decided group. The search counts what the switch lists. The footage search adds `sentence`.
- **Checked** (no paid call; nothing was pressed in the real app).
  1. `is_decided`: a throwaway script, 6 cases pass (an undecided piece; all decided with something shown; nothing found and nothing shown; "No footage here"; not live, with and without "No footage here").
  2. The API, on a copy of the live database in the scratchpad (deleted afterwards), with the backend run with `--lifespan off`: project 91's 18 marks carry their brief's sentence, 17 are decided, and f8 (every piece rejected, nothing shown) is not. The OpenAPI diff is only `sentence` and `decided`.
  3. The running app: Vite with `/api` proxied to that backend (the `Origin` header dropped) and `/media` to the live app, headless Chromium (the Playwright of `tools/evidence-capture`), project 91. 33 checks pass:
     - **Evidence (57 claims, all decided):**
       - "Everything is decided", 57 folded lines, no picture or video loaded, and **Next to decide** greyed;
       - unfold and **Fold**;
       - "To decide" leaves the lines and the divider out;
       - a search on a folded claim's words lists it ("1 of 57");
       - turning "No proof on screen" off on c48 makes it undecided: "1 of 57", "Decided (56)", and c48 open at the top;
       - **Next to decide** scrolls to it;
       - turning it on again folds it at once with "moved to Decided";
       - **Show** opens it, and the note goes;
       - after a refresh it is folded.
     - **Footage (18 marks):**
       - "Still to decide: 1 of 18", with f8 first and open and its sentence shown, then "Decided (17)";
       - every loaded picture belongs to the open f8, and unfolding f5 loads its pieces;
       - a search on words found only in f5's sentence lists it ("1 of 18");
       - "No footage here" on f8 moves it to Decided (18) with the note, which goes after 6 seconds;
       - turning it off brings f8 back.
     - The only writes were the two PUTs of c48 and the two of f8, to the copy; no other non-GET request was sent.
  4. `ruff check` and `ruff format --check` pass on the two backend files; `npm run lint`, `npm run typecheck` and `npm run build` pass.
- **Not checked.**
  1. A review with a mark that is no longer live (none on the copy): the "Changed" line is checked only by the type checker.
  2. Not looked at with the Chrome extension.
- **Seen, for REV-011.** A footage mark folds as soon as its last piece is decided. The owner then sets its start and end, or the portrait crop, after **Show** or a click on the line. The owner's review shows whether that is acceptable or whether a card decided during the visit should stay open until it is folded by hand.

### REV-011 — Owner review on a real project

**Status:** Not Started

**Objective.** The owner uses the new review on a real explainer and tunes the words, the defaults and the folds.

**Scope.**
- With the real app rebuilt, on a real project (or a copy, the owner's choice):
  - review all graphics with search and marks;
  - redo two graphics, one with a new brief and one with a note on a version, and edit one brief by hand;
  - pick a graphic of an earlier brief and render the story;
  - mark a graphic with a note;
  - review an evidence round and a footage round;
  - make an explainer's take and clips and see the warnings (REV-001).
- The owner settles the open questions of §8.1 that are still open. The agent records the results and updates §3.

**Dependencies.** REV-001 to REV-010.

**Completion notes.**

---

## 7. Progress tracking

Follow §7 of `Evidence_layer_implementation_phases.md`: when a phase changes status, update its **Status** line in §6, its row in the §5 table and the **Progress snapshot**, and add a row to Appendix A. Write the **Completion notes** before marking a phase Completed. If a decision or the design changes, update §3 or §4 too.

---

## 8. Open questions and risks

### 8.1 Open questions

| ID | Question | Default until answered |
|----|----------|------------------------|
| Q-R1 | Is the reviewed mark kept in the project or in the browser? | In the project (RV-2): it survives the board and another browser. |
| Q-R2 | Does the Graphics step open on "To review" or "All"? | All, with reviewed cards folded at the end of each scene. |
| Q-R3 | Does a pick of an earlier attempt survive a new brief? | Yes, until the owner picks another or chooses Automatic. |
| Q-R4 | When the owner redoes a graphic with a new brief, are both versions made? | Both, as the pipeline does; the dialog can untick one. |
| Q-R5 | A note for GLM's **Suggest graphics** run as a whole? | No: the note is per graphic. |
| Q-R6 | Does **G** still mark a graphic at once? | No: it opens the note row, and Enter marks (as **F** does for footage). Built this way in REV-009. |
| Q-R7 | Does search also match "twenty" for "20"? | No. |
| Q-R8 | Are reviewed marks copied with a project? | No. |
| Q-R9 | Does a continuous explainer's synthesized voice take with a poor word match also only warn (its timing kept, as for a recorded take)? | No: the cuts and the graphic beats are placed on those word times, so it still blocks cut planning. |
| Q-R10 | Do `NO_SPEECH`, `EXTRA_SPEECH` and `SPEECH_IN_SILENT_SHOT` warn too, or only the percentage (`DIALOGUE_MISMATCH`)? | All four warn: they are the same words-heard check. |
| Q-R11 | Is warn-only a fixed rule of explainers, or a project setting? | A fixed rule of explainers. |

### 8.2 Risks

- **Notes that fight the rules.** A note can ask for a number that is not said, or for something the blocks cannot draw. The checks still refuse it and the model is told to follow the rules first (`INSTRUCTION`), so the result may not be what the note asked. The attempt's hover shows the note, so the owner sees what was asked.
- **A hand-edited brief that passes the checks but reads badly.** The checks cover numbers and beat phrases, not taste. The owner sees the result before it is used.
- **Many attempts on one card.** Listing every brief's attempts can make a version card long. The attempt buttons stay one row; **Planning decides** in REV-006 whether attempts of earlier briefs are behind a "Show earlier" toggle when there are more than a few.
- **Picks that stop fitting silently.** A pick that no longer fits falls back to the rule; the card and the board say so, and a reviewed mark on it lapses.
- **The cost of Redo.** One press can start three paid calls. The dialog shows the count before the press.
- **Clips used with a warning reach the video.** A presenter clip whose lips do not match the words, or a clip whose last frame is held, is in the render unless the owner regenerates it. The warnings on the take, the board and the render say where they are; the owner's review (REV-011) shows whether a held frame of a long gap looks acceptable or needs a floor.

---

## Appendix A — Progress log

| Date | Phase | Change |
|------|-------|--------|
| 2026-12-08 | — | Document written. |
| 2026-12-08 | REV-001 | Completed: explainer clips whose words heard or frames are off are used with a warning; no retry, no block, the render holds the last frame. |
| 2026-12-08 | REV-002 | Completed: a search by the spoken words in Graphic briefs, Graphics, Evidence review and Footage review; matching cards only, the count, the matches marked. |
| 2026-12-08 | REV-003 | Completed: `review_mark` (migration `0110`); a graphic marked as reviewed folds to one line at the end of its scene until the video it uses changes; "To review / All", **Next to review**, the same folds on Graphic briefs, and "n of m graphics reviewed" on the board. |
| 2026-12-08 | REV-004 | Completed: **New try**, **Rewrite the brief** and **Rewrite with a note…** with hover texts that say what they do and cost; **Make the graphics** only when something is missing (`missing`); attempts labelled "v3·2" and the brief they were drawn from (and its note) on hover, from `brief` on each attempt and `briefs` on each graphic. |
| 2026-12-08 | REV-005 | Completed: **New try with a note…** gives a version's writer the owner's note with the code or scene of the try being looked at (`PREVIOUS COMPONENT` / `PREVIOUS SCENE`, `USER FEEDBACK`); `INSTRUCTION` in both writers; the note is kept through repairs (also after a failed render), recorded on `inputs.feedback`, offered again and shown on the attempt's hover. |
| 2026-12-08 | REV-006 | Completed: `shot_graphic_choice.attempt_id` (migration `0112`); a version card lists the tries of earlier briefs too (dashed, "Earlier briefs (n)" past three), each with `fits` and why not; **Use this one** pins a try that fits, across new briefs, and the shot falls back with "Your pick … no longer fits" when it stops fitting; the pipeline spends nothing on a picked graphic; an overlay's full-screen drawing follows the picked brief. |
| 2026-12-08 | REV-007 | Completed: **Edit the brief…** on both graphics steps opens a form on the newest brief (with the words around the shot); a save is a new `manual` version checked by the same `check_answer`, recorded with `edited_from`, refused when a job is writing it, when it changed meanwhile (409) or when nothing changed; **Save and make the graphics** starts both versions through the new `shot_graphics.start_versions`. |
| 2026-12-09 | REV-008 | Completed: **Redo…** on the Graphics card replaces **Rewrite the brief**: one dialog makes a new brief and then new tries of the ticked versions (`then_make` on the brief run, started by the brief job after the save through `start_versions`, never failing it, with `then_make_error` on its output and the card), or new tries from this brief, with an optional note prefilled from the last one and the cost shown; the card says "Rewriting the brief, then making the graphics" while it runs. |
| 2026-12-09 | REV-010 | Completed: the evidence and footage reviews list what is still to decide first and fold decided claims and marks into "Decided (n)" (one line each, no picture loaded); "Still to decide: x of y", "All / To decide", **Next to decide**, and "moved to Decided · Show" where a card just decided was; footage marks get `sentence` (shown and searched) and `decided` (live, nothing undecided, something shown or "No footage here"), and a mark changed since its round folds with "Changed". |
| 2026-12-09 | REV-009 | Completed: marking words as a graphic takes an optional note ("What should the graphic show?", **G** then **Enter**), stored on the suggestion (`note`, joined with " / " when two suggestions join), editable in the mark-up, shown on the overlay cards and found by the search; the overlay's brief writer gets it as "OWNER'S NOTE ON THIS GRAPHIC" and records it in `inputs.overlay.note`, and a changed note makes only that brief out of date. |
