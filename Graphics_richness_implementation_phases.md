# Vision Studio — Richer Graphics Phases

> **Update (2026-12-09, migration `0113`):** the building-blocks engine (`remotion_blocks`, with its block scenes, layout checks and the callout and shot version choice) has been removed. Every graphic is now made only as a generated component. The text below is kept as history.

A **graphic** in a continuous explainer is a Remotion component that a model writes for the words of a graphic shot or a graphic overlay (the `generated_component` version). The graphics work, but they look like slides: a flat dark background, outlined boxes, icons drawn by hand, elements that enter once and then stand still, and now and then a broken layout. This document makes them look finished (a style guide, a moving background, examples, a look review, sounds on the beats), gives the model better material (icons and real pictures), and adds new kinds of graphics (words that appear as they are spoken, quote cards, chapter cards, timelines, maps and headline collages), so that more of a video can be graphics and fewer presenter and B-roll shots are needed.

Evidence and footage stay exactly as they are. They give the video its realism, and nothing here touches them (GX-2).

- The conventions of `Implementation_phases.md` (§3.3 to §3.5, §6), `Evidence_layer_implementation_phases.md`, `Graphic_overlays_implementation_phases.md` and `Footage_broll_implementation_phases.md` apply unchanged. Table and column details go in `DATABASE_STRUCTURE.md`. The newest migration when this was written was `0108`.
- Written 2026-12-05, from a design discussion with the owner after looking at the graphics of project 91 (§2).

---

## How to use this document

Use the Opus → Sonnet workflow of `Evidence_layer_implementation_phases.md` ("How to use this document"), with this document's name and the prefix **GRX-**. Every phase has the same fields: Objective, Current state, Scope, Out of scope, Dependencies, Expected outcome, Verification criteria, Completion checklist and Completion notes. Items marked **Planning decides** are left open on purpose and must be settled in the plan.

**Size** (in §5 and on each phase) is a rough guide to how much work a phase is: **Small** is a prompt or one or two files; **Medium** touches the backend and the motion service, or adds a job; **Large** adds storage, an API and a panel as well.

**Paid calls.** Most phases are checked by making graphics again, which is a model call per graphic (and a vision call from GRX-004 on). The agent makes no paid call on a real project without the owner's explicit go-ahead, and says how many calls a check needs before asking.

**Owner phases** (GRX-013) are done by the owner. The agent prepares the steps, runs nothing destructive and no paid call without the owner's explicit go-ahead, and records the results.

### Why some phases can run in parallel

- **One migration.** Only GRX-010 creates storage (§4.13), designed for every source of pictures, so GRX-011 needs none. No two phases fight over an Alembic revision number.
- **The instructions are in parts.** GRX-001 splits the component instructions into named parts (§4.2). Each later phase adds to its own part (the look, the tools, a kind, the examples), so two phases meet only when they edit the same part.
- **Three separate places.** The motion service (GRX-002, GRX-009, GRX-012), the backend prompts and briefs (GRX-001, GRX-003, GRX-006, GRX-007, GRX-008) and the jobs and render plan (GRX-004, GRX-005) change different files.
- **Kinds share one list.** Each kind phase adds its entries to `graphics_brief_writer.KINDS`, `KIND_RULES` and the API `Literal`s, so GRX-006, GRX-007, GRX-011 and GRX-012 each run alone or one after the other on those lines.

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

For a continuous explainer with graphics on, the owner:

1. gets graphics that look finished: one clear focus, depth, a background that moves, real icons, and motion that does not freeze once the last element has arrived;
2. never sees a broken graphic in the video: overlapping text, a title squeezed into a column of one word per line, an empty card or an icon written as a word is found and fixed before the owner looks at it;
3. hears a graphic build: a soft sound on the moments it changes;
4. gets new kinds of graphics where there is a presenter or B-roll shot today: the spoken words appearing as they are said, quote cards, chapter cards, timelines, maps, headline collages, and graphics with real logos and photos;
5. sees the planner and GLM use those kinds, so a video has more graphics and fewer presenter and B-roll shots;
6. keeps every evidence shot, card, split stretch, footage clip and sound bite exactly as today.

Nothing here makes an existing graphic out of date (GX-5). A project renders as today until its graphics are made again.

---

## 2. Current state

**What project 91 shows** (2026-12-05). Its 15 scenes' latest shot plans give this screen time: presenter 310 s (42 %), evidence 167 s (23 %), graphic shots 163 s (22 %), B-roll 91 s (12 %, `insert` and `action`), sound bite 5 s. The owner's graphic overlays cover more on top. So the presenter is the largest share, and B-roll the most expensive one per second.

The last frames of eight of its graphics (four overlays, each in both versions) show:

- **Generated component** (the version the owner uses). The richest: icons drawn by hand in SVG (a brain, a stopwatch, a GPU chip), small uppercase labels above titles, strike-throughs, glows. But uneven: one title broke into a column of one word per line and runs over a card; two texts touch; one card is left empty; the hand-drawn icons vary in quality.
- **Building blocks.** Outlined boxes with a label in the middle. The brief asked for icons and a strike; the library has neither, so the model wrote "Memory chip" and "Struck out" as text.
- **Both.** The same flat dark background; every element fades or slides in once and then stays still until the cut; the lower part of the frame is often empty; each graphic starts from an empty frame, so a run of graphics feels like a slideshow.

**Why, in the code:**

- **What the model may use.** `graphics_code_checks.ALLOWED_IMPORTS` and `motion/src/generated/modules.ts` allow `react`, `remotion`, `@remotion/shapes` and `@remotion/paths`, and no address of any kind. There are no icons and no pictures, so every icon is drawn from scratch.
- **What the model is told about looks.** `graphics_component_writer._RULES` asks for "a graphic that is clear, well designed and fits the line", "a fade plus a short slide" and "Vary the layout from one line to the next". Nothing about hierarchy, depth, filling the frame, motion after entry, or keeping a title from wrapping into a column. No example of a good component.
- **The background.** `motion/src/generated/Generated.tsx` paints `theme.background` as a flat colour under the component, and `_RULES` tells the model to paint the theme's `background_style` itself "if you want it". `graphic_theme` has four still styles (`solid`, `gradient`, `grid`, `glow`).
- **What the model knows of the words.** `graphicProps` (`motion/src/generated/props.ts`) gives `facts`, `beats` (a frame and what it `shows`), the theme, the safe area and the caption zone. The time of each spoken word is in the timing that `shot_graphics.resolve_for_shot` builds, but `graphics_resolve.resolve` does not put the words in the resolved brief. So a component can time things to beats only, never to a word.
- **What is checked.** `shot_graphic_common.check_component` (`POST /checks`) transpiles the code, draws still frames and reports errors and the text on screen. The number rule (G-7) turns untraced numbers into warnings. Nobody looks at the picture. A render error queues a repair (`render_shot_graphic`, the repair mode of `write_shot_graphic_component`, the setting `graphics_component_repairs`).
- **Kinds.** `graphics_brief_writer.KINDS` is `kpi`, `comparison`, `trend`, `process`, `list`, `statement`, `concept` (repeated in `api/graphics_lab.py` and `api/graphic_briefs.py`). GLM's proposals (`graphic_proposals_writer._RULES`) know `chart`, `diagram` and `text`.
- **The planner** (`cut_planning_writer`). A graphic is "for numbers, comparisons, changes over time, the steps of a process, a short list, or one key statement"; B-roll is for "examples, places, objects and descriptions"; and "Prefer to open and close on the presenter … go back to the presenter for the main points and the transitions. Do not leave the presenter off screen for a long stretch."
- **Sound** (`sound_effects`, EXM-006 and EXM-007). One graphic sound per project, played at the first frame of each graphic shot and overlay (`story_render_plan._sound_moments`), at least `SOUND_EFFECT_MIN_SPACING_S` (1.5 s) after the previous sound, never over a sound bite.
- **What makes a graphic out of date.** An attempt is current when the hash of its resolved brief is the one worked out now (`shot_graphics`). The instructions are not in that hash, so changing them makes nothing out of date. Adding a key to every resolved brief would make every graphic out of date.

What exists and is reused:

- **A vision call.** `photo_describer` sends a picture to the vision model (`vision_llm_model`, on Bitdeer) as an `image_url` part. The look review (GRX-004) follows it.
- **Pictures in a render request.** The evidence and footage clips carry their pictures in the request (`ImagePayload`, `useBlobUrl` in `motion/src/shared/camera.tsx`, `EVIDENCE_BODY_LIMIT_BYTES` of 32 MB; a generated render has `BODY_LIMIT_BYTES` of 1 MB). Pictures in graphics (GRX-010) follow them.
- **The repair path** of `write_shot_graphic_component` (repair mode, the `repair` block, `repair_request`). A look repair takes it.
- **The Graphics lab.** A line in, the engines' videos out, side by side. It shares `graphics_component_writer` with shot graphics and overlays, so it is the test bench for every prompt change.

---

## 3. Decisions

| # | Decision |
|---|----------|
| GX-1 | **The generated component is the engine that gets better.** The owner uses it. The building blocks engine is not changed (it still runs and its library stays version 1). Callouts (`callout_component_writer`) are out of scope. |
| GX-2 | **Evidence and footage stay as they are.** No phase changes evidence shots, cards, split stretches, footage clips, sound bites, or the planner's evidence and sound bite rules. New kinds take screen time from presenter and B-roll shots only. |
| GX-3 | **The number rule stays** (G-7, OV-4). A number on screen is a fact or a derived value, or (for the word kinds of GRX-006) a word the narrator says. A year is a fact with the unit `none`. |
| GX-4 | **Every frame depends only on the frame number.** Grain and drift use Remotion's seeded `random(seed)` or a noise function of the frame, never `Math.random`, so two renders of one attempt are identical. |
| GX-5 | **Nothing existing goes out of date.** A new look or new instructions apply to new attempts (Make, Ask again). New data in the resolved brief (words, pictures) is added only to the briefs that use it, so the hash of every other graphic is unchanged. |
| GX-6 | **The renderer draws what every graphic shares** (the stage of GRX-002); the model draws the content. What the model can get wrong and does not need to decide is not left to it. |
| GX-7 | **The container stays the security boundary** (G-8). A new import is added to both allow lists (`ALLOWED_IMPORTS` and `modules.ts`) or not at all. Pictures reach a component as props, never as an address the model types. |
| GX-8 | **The look review finds defects; it does not judge taste.** It lists concrete problems (text overlapping, cut or in the caption area, a one-word column, an empty card, an icon written as a word), and each is sent back once, like a render error. The owner still chooses between versions. |
| GX-9 | **New kinds are kinds of the brief.** The planner still plans a `graphic` shot with a description, and GLM and the owner still mark words; the brief writer chooses the kind. There is no new shot type. |

---

## 4. Design

### 4.1 How it works

```text
planner, GLM or owner chooses words for a graphic            (new kinds named: GRX-008)
 -> the brief writer chooses the kind (new: kinetic, quote,
    chapter, timeline, map, collage) and any pictures         GRX-006, 007, 010, 011, 012
 -> the resolved brief (+ words for word kinds,
    + pictures when the brief uses some)                      GRX-006, GRX-010
 -> the component call: instructions in parts, the look,
    examples, icons, pictures                                 GRX-001, 003, 009, 010
 -> the browser check (as today), the render on the stage     GRX-002
 -> the look review: a vision model looks at frames of the
    video; problems go back once as a repair                  GRX-004
 -> the scene render: sounds on the beats                     GRX-005
```

### 4.2 The instructions in parts (GRX-001)

`graphics_component_writer._RULES` becomes named parts joined in this order: the task; the props; this graphic (size, frames, safe area, caption area, background); the hard rules (imports, frame tools, numbers, beats, colours and fonts, text size, banned calls, one default export); **the look** (new); **the tools** (shapes and paths today; icons from GRX-009, pictures from GRX-010, maps from GRX-012); **the kind** (a note for the brief's kind, added by each kind phase); **the examples** (GRX-003). The hard rules keep their wording.

The look, as a starting text to tune by eye in GRX-001:

- **One focus.** One hero element (the number, the chart, the key word) takes at least a third of the frame; everything else supports it.
- **Three levels of text.** A small uppercase label, the title, the body. At most two text sizes besides the hero.
- **Fill the frame.** The content uses the safe area down to the caption area. No large empty region without a reason. Nothing in the caption area.
- **Depth.** Cards on `surface` with a soft shadow and a thin lighter edge; a soft glow of `accent` behind the hero. No outlined box with a label in the middle as the whole design.
- **Icons** are clean line icons with one stroke width, never a word in place of an icon (GRX-009 later gives a ready set).
- **Text** that fits: a title on one line or two balanced lines, never a column of one word per line; boxes are sized from their text.
- **Motion.** Elements enter with a spring with a slight overshoot or an ease-out, on their beat. After it, each keeps a gentle life: a slow float of a few pixels, one pulse on the hero, a line that keeps drawing. Nothing new enters in the last half second.
- **One idea per graphic,** with about 12 words of text at most besides labels and numbers.

**Planning decides** (GRX-001): the final wording; whether the look changes with the theme's `mood`.

**Decided** (GRX-001): one look text for every graphic, plus one sentence that sets the pace of the motion after entry by the theme's `motion` (`snappy`, `smooth`, `calm`) and the brief's mood. The final wording is `_LOOK` in `graphics_component_writer.py`.

### 4.3 The stage (GRX-002)

The stage is drawn by the `Generated` composition under the component, in renders and in `POST /checks` (so the text report is unchanged):

- the theme's `background` with two or three large, soft areas of `accent` and `surface` that drift slowly (one cycle is longer than the graphic);
- a fine film grain at low opacity, seeded by the frame (GX-4);
- a vignette, darker at the edges.

**The push-in.** A slow scale of the whole picture, about 1.00 to 1.03 over the graphic, makes even a still frame feel filmed. At 1.03 from the centre, an edge moves 1.5 % of the frame, inside the 5 % safe margin. **Planning decides** whether the stage applies it to the component's layer or the look asks the model for it, and how the four `background_style` values map onto the stage (for example, `grid` lines that drift with the soft areas).

**Decided** (GRX-002): the push-in scales the stage only, never the component, so the safe area and the caption area stay exact to the pixel (scaling the component would move content at the bottom of the safe area about 10 px into the caption area at 1080 p). Every style gets the soft areas, the grain and the vignette over its own base: `solid` the flat `background`, `gradient` a vertical gradient from `background` to `surface`, `grid` today's faint grid drifting slowly, `glow` an extra, stronger area of `accent` in the centre. The grain is an SVG `feTurbulence` at 5 % opacity whose seed changes every 2 frames. The code is `motion/src/generated/Stage.tsx`.

**Its version.** The component job writes `stage: 1` on the attempt's `input` (beside `code`, `checks` and `warnings`), and the render job and the checks pass it to the composition. An attempt without it is drawn as today, on the flat colour. So an old attempt renders exactly as before, and the resolved brief and its hash do not change (GX-5). The "this graphic" part of the instructions says that a moving background is already there and that the component must not paint an opaque background over the whole frame.

### 4.4 Examples (GRX-003)

Two to four components, picked by the owner from attempts made after GRX-001 and GRX-002, are kept in the code (`backend/app/services/graphics_examples/`, one `.tsx` file per example with a one-line note of its kind and what makes it good) and given to the model in the examples part, introduced as "the quality to reach, not a layout to copy".

**Planning decides:** how many, and whether all are sent or only the one nearest the brief's kind; a cap on their total size (they are sent with every component call, so they add to its input tokens).

**Decided** (GRX-003, 2026-12-06): **deferred; no examples are sent.** The first attempts on the look and the stage showed defects (an empty card, an overflowing pill, a label under a shape, a fallback text for a fact), not a lack of quality, and one real component is 12,000 to 19,000 characters, two to three times the whole instructions. Whole examples would make every call much longer and pull layouts towards them, while the defects are better met by sharper rules and a review of the picture (the owner's own for now, since the look review, GRX-004, is deferred too). The look part was refined instead (GRX-003's completion notes). The loader stays in the code and sends nothing while `backend/app/services/graphics_examples/` has no `.tsx` file; if examples come back, short technique snippets are preferred to whole components.

### 4.5 The look review (GRX-004)

- **When.** After the render of a component succeeds (`render_shot_graphic`), for graphic shots and overlays, when the setting `graphics_look_review` is on.
- **Frames.** Taken from the rendered video with FFmpeg: the frame where the last beat's entrance has finished, one frame in the middle, and the last frame (at most four). **Planning decides** the exact frames.
- **The call.** A new job, `review_shot_graphic_look` (a paid job, so the rules of `jobs/llm_call.py` hold), sends the frames to `vision_llm_model` as `image_url` parts, the way `photo_describer` does, with this checklist: text that overlaps other text; text that is cut or runs outside the frame; text in the caption area; a column of one word per line; an empty card or a large empty region; an icon written as a word; more than one place competing for attention. The answer is `{problems: [{frame, problem}], score}`, where an empty list means fine and `score` (1 to 5, "looks finished") is for the owner's information only.
- **The repair.** When there are problems and look repairs are left, a new attempt is made in the repair mode of `write_shot_graphic_component`, with the problems as its errors ("When the video was looked at, it had these problems: …") through `repair_request`. Its video is reviewed again. A setting `graphics_look_repairs` (default 1) caps look repairs. **Planning decides** whether it is separate from `graphics_component_repairs` or shares its budget.
- **Stored** on the attempt: `metrics.look_review` (frames, problems, score, model), and the problems as warnings. The Graphics panel shows them.
- **Which version is used** stays as today (the owner's choice, else the default rule of `shot_graphics`). **Planning decides** whether a look repair that has more problems than the attempt it repairs can become the default.
- **Cost.** One vision call per graphic made, plus at most one component call and one local render for each look repair.

**Decided** (GRX-004, 2026-12-06): **deferred to the end of the plan.** The owner reviews every graphic by hand for now, so a paid vision call per graphic adds cost and moving parts without changing what reaches a video. Nothing depends on it. Built later, its checklist covers the new kinds (GRX-006, 007, 011, 012) instead of being rewritten for them, and is drawn from the defects the owner actually keeps seeing. It comes back after GRX-008, or earlier if the number of graphics per video makes the owner's review too slow.

### 4.6 Sounds on the beats (GRX-005)

Today the graphic sound plays once, at a graphic's first frame. With the switch `graphic_beat_sounds` on, it also plays at each beat frame of the used attempt (read from its resolved brief), softer (starting at −6 dB, tuned by ear), on the same lane, under the same rules: at least 1.5 s after the previous sound and never over a sound bite. The music placement and the timing sources do not read beats, so they stay current. A render goes out of date for new beats only through the used attempt changing, which already makes it out of date.

**Planning decides:** a second, smaller sound (a role `graphic_beat`, a tick or a pop, made by its own `sound_effect` round) or the same sound played softer (the default: no migration and no new take); where the timeline reads the beat frames.

**Decided** (GRX-005, 2026-12-06): **the same sound, softer, behind two global settings** (Music group): `graphic_beat_sounds` (`on` or `off`, default `off`) and `graphic_beat_sound_db` (how much softer than the graphic's first-frame sound, default −6, from −20 to 0). There is no project switch, migration, new role or new take. The beat frames are read where the render already reads the used attempt (`story_renders._graphic_source`, from `inputs.resolved.beats`) and carried on `GraphicSource.beats`. Beats are placed **after** every first-frame moment and only where they are 1.5 s from every placed sound on **both** sides, so turning them on never removes a graphic's or an evidence's own sound. A beat on the clip's first frame is not added. The timeline's `sound_effects` gets `beat_offset_db` only when they are on, so a timeline made with them off is unchanged.

### 4.7 New kinds

| Kind | What it shows | Takes time from | Extra input | Phase |
|------|---------------|-----------------|-------------|-------|
| `kinetic` | The spoken words appear as they are said; key words larger or in `accent` | Presenter (statements, punchlines, questions) | Words | GRX-006 |
| `quote` | A quote card: the quote's words and who said them | Presenter, B-roll | Words | GRX-007 |
| `chapter` | A title card at the start of a part of the video | Presenter | — | GRX-007 |
| `timeline` | Dated events on an axis that draws as each is said | B-roll | Years as facts | GRX-007 |
| `map` | Countries or places lit, lines between them | B-roll (places) | Map shapes | GRX-012 |
| `collage` | Headlines, posts and pages flying in and stacking | B-roll | Pictures | GRX-011 |

Each kind is added to `graphics_brief_writer.KINDS` and `KIND_RULES` (shared by the Graphics lab and graphic shots), to the API `Literal`s (`api/graphics_lab.py`, `api/graphic_briefs.py`) and `schema.d.ts`, and gets its own kind part in the component instructions. `check_brief` keeps its rules; a kind may have no facts.

### 4.8 Words in the resolved brief (GRX-006)

- For a brief whose kind is in `WORD_KINDS` (`kinetic`, and `quote` from GRX-007), `graphics_resolve.resolve` adds `words: [{text, frame, end_frame}]`, from the timing it already receives (the shot's or overlay's words on the clip's clock, or the lab's estimated timing). `graphicProps` passes `words` to the component. Briefs of other kinds get no key, so their hashes do not change (GX-5).
- **Numbers in spoken words.** A word kind shows the narrator's words, which may contain a number ("31 billion"). It is said, so it passes the warning check of the text on screen as it is; the hard rule "show a number only as `facts[id].display`" gets an exception for word kinds. **Planning decides** the wording.

### 4.9 Icons (GRX-009)

- One icon package is added to the motion service and to both allow lists. The starting choice is Lucide (`lucide-react`, ISC licence): about 1,500 line icons in one stroke style, which suits the look of §4.2. **The owner confirms the package and its licence before GRX-009 starts.**
- The model is given the icon names it may use in the tools part. The static checks refuse a name the package does not export (the list is made from the package when the image is built), so a wrong name is a corrected retry and not a render error.
- Icons take `theme` colours and the stroke width the look sets.

**Planning decides:** all names, or a curated list of about 200 grouped by topic, to keep every request short.

### 4.10 Pictures in graphics (GRX-010, GRX-011)

- **A project's pictures for graphics.** The owner adds pictures to a project: a logo, a headshot, a product shot, a screenshot. Each has a short name (`qwen_logo`), a label ("Qwen logo") and a kind (`logo`, `photo`, `screenshot`), and is stored as an `asset` (`assets.add_asset`) plus a row of the new table (§4.13). GRX-011 adds pictures already captured by evidence and footage rounds, by reference and without copying.
- **The brief** may list the pictures it uses (`images: ["qwen_logo"]`), chosen by the brief writer from the project's list (name, label, kind). A name not in the list is refused.
- **The resolved brief** of a brief with pictures has `images: {name: {sha256, width, height, label, kind}}`. Briefs without pictures have no key (GX-5). A replaced picture changes the hash, so the graphics that use it go out of date.
- **The render and the checks** carry the pictures' bytes, as the evidence clip does (`ImagePayload`), scaled down to at most 1,280 px on the longer side. The generated render's body limit is raised for them (the evidence clip's 32 MB is the model).
- **The component** gets `images: Record<name, {src, width, height, label}>`, where `src` is a blob address the composition makes (`useBlobUrl`), and draws them with Remotion's `Img`. It never types an address (GX-7), so the static checks stay as they are.

**Planning decides:** the limits (pictures per brief, bytes, formats; transparent PNG for logos); what happens to a brief whose picture is removed (default: it is out of date, with a reason).

### 4.11 Maps (GRX-012)

A module bundled with the motion service (`motion/src/maps/`, importable as `@vision/maps` through both allow lists), made once by a build script from Natural Earth's public-domain country shapes: SVG paths of the world's countries in one fixed projection, `countryPath(code)`, `project(lon, lat)` for a point, and the map's size. The brief names its places. No request leaves the container when a map is drawn.

**Planning decides:** country codes only, or cities with coordinates too; the projection; the level of detail (it sets the module's size).

### 4.12 What runs again

| The owner | Runs again | Does not run again |
|-----------|------------|--------------------|
| deploys any phase | nothing | every existing brief, graphic and render stays current |
| presses Make or Ask again on a graphic | its component call, browser check, render and look review (and a look repair) | its brief, other graphics, shots, clips |
| replaces or removes a picture a brief uses | the briefs that use it, their graphics, the renders | everything else |
| turns beat sounds on | the scene and video renders | graphics, briefs, music placement |

### 4.13 What the one migration creates (GRX-010)

A table for a project's pictures for graphics (**Planning decides** the names): `id`, `project_id`, `name` (unique in the project among pictures not removed), `label`, `kind` (`logo`, `photo`, `screenshot`), `source` (`owner`, `evidence`, `footage`), `asset_id` (for `owner`), `source_ref` (the evidence piece or footage item, for the other two; first written by GRX-011), `created_at`, `removed_at`. All three sources are in the CHECK from the start, so GRX-011 adds no migration.

---

## 5. Phase overview

| Id | Title | Kind | Size | Hard dependencies | Status |
|----|-------|------|------|-------------------|--------|
| GRX-001 | Instructions in parts, and the look | Code | Small | — | In Progress |
| GRX-002 | The stage: a moving background | Code | Medium | GRX-001 | In Progress |
| GRX-003 | Examples in the instructions | Code | Small | GRX-001 | Deferred |
| GRX-004 | The look review | Code | Medium | — | Deferred |
| GRX-005 | Sounds on the beats | Code | Medium | — | In Progress |
| GRX-006 | Spoken words for graphics, and kinetic text | Code | Medium | GRX-001 | Not Started |
| GRX-007 | Quote, chapter and timeline graphics | Code | Small | GRX-006 | Not Started |
| GRX-008 | The planner and GLM ask for the new graphics | Code | Medium | GRX-006, GRX-007 | Not Started |
| GRX-009 | Icons | Code | Small | GRX-001 | Not Started |
| GRX-010 | Pictures in graphics | Code | Large | GRX-001 | Not Started |
| GRX-011 | Headline collage from captures already made | Code | Medium | GRX-010 | Not Started |
| GRX-012 | Maps | Code | Medium | GRX-001 | Not Started |
| GRX-013 | A real video with the new graphics | Owner | — | GRX-001, GRX-002, GRX-005 to GRX-008 | Not Started |
| GRX-014 | Layered illustrations | Code, later | Large | — | Deferred |
| GRX-015 | Graphics that flow into each other | Code, later | Large | — | Deferred |

**Tracks that can run at the same time:**

- **Look:** GRX-001 → GRX-002 → GRX-003. GRX-004 deferred to the end (§4.5, "Decided"); it can run at any time once picked up.
- **Sound:** GRX-005 at any time.
- **Kinds:** GRX-006 → GRX-007 → GRX-008. GRX-012 after GRX-001; once it is done, the planner and GLM text for maps is added (in GRX-008 if it has not run yet, else as a small follow-up).
- **Material:** GRX-009 after GRX-001. GRX-010 → GRX-011.

**Suggested order** (biggest gain for the least work first): GRX-001, GRX-002, GRX-003, GRX-006, GRX-007, GRX-008, GRX-009, GRX-005, GRX-010, GRX-011, GRX-012, GRX-004. GRX-013 once GRX-008 is done.

**Progress snapshot:** 0 completed, 3 in progress, 2 deferred (GRX-001: code done and the app rebuilt; the owner's check of six graphics remains. GRX-002: code done, the app rebuilt and new graphics made on the stage; a fix for components hidden under the stage needs the motion image rebuilt. GRX-003: deferred in favour of a refined look part, which runs once the backend is rebuilt. GRX-004: deferred to the end while the owner reviews graphics by hand. GRX-005: code done and checked on project 91 without a render; the backend rebuild and the owner's listen to a throwaway render remain).

---

## 6. Phases

### GRX-001 — Instructions in parts, and the look

**Status:** In Progress · **Size:** Small

**Objective.** The component call is told what a finished graphic looks like (§4.2), in instructions split into parts that later phases add to.

**Current state.** `graphics_component_writer._RULES` is one text, filled in by `_instructions`. It is used by the Graphics lab (`write_lab_graphic_component`) and by graphic shots and overlays (`write_shot_graphic_component`); callouts reuse only `repair_request`. §2, "What the model is told about looks".

**Scope.**
- `_RULES` split into the parts of §4.2, joined in that order; the hard rules keep their wording.
- The look part, starting from the text of §4.2.
- Until GRX-002, the "this graphic" part keeps today's sentence about the background, and the look asks for a soft background of the theme's style.
- **Planning decides:** the final wording; whether the look changes with the theme's `mood`.

**Out of scope.** The stage (GRX-002); examples (GRX-003); icons (GRX-009); the building blocks engine (GX-1).

**Dependencies.** None.

**Expected outcome.** A new attempt of a graphic has one focus, depth, a filled frame and gentle motion after its beats.

**Verification criteria.**
- The new instructions for a lab run and for a graphic shot are the old ones plus the look part (a diff of the two texts is shown in the completion notes).
- With the owner's go-ahead (paid): **Ask again** on six graphics of project 91 that the owner picks, one of each kind used there. The frames at the end of the last beat and the last frame, before and after, are shown side by side to the owner.
- The browser check fails no more often than before on those six (failures counted).
- Standard checks.

**Completion checklist.**
- [x] Instructions in parts
- [x] The look part
- [ ] The six graphics before and after, seen by the owner
- [x] Standard checks
- [x] Owner: real app rebuilt so the new code runs there

**Completion notes.** Code done 2026-12-05. No migration, API or frontend change. The real app was rebuilt the same day (`docker compose up --build -d`, with the owner's go-ahead), and the running backend has `_LOOK`. Waiting for the owner to pick the six graphics for the paid check.

- **The parts.** In `backend/app/services/graphics_component_writer.py`, `_RULES` is gone. In its place are `_TASK` (the task and the answer format), `_PROPS`, `_THIS_GRAPHIC`, `_HARD_RULES`, `_LOOK` and `_TOOLS` (today's "USEFUL" paragraph). `_PARTS` joins them in that order with a blank line between parts, and `_instructions` fills in the same placeholders over the joined text as before. There is no kind part or examples part yet: the kind phases (GRX-006 on) and GRX-003 add theirs after `_TOOLS`. A kind part needs `brief["kind"]` passed into `_instructions`.
- **Unchanged.** Every part except `_LOOK` keeps today's wording, including the hard rules and the "this graphic" sentence about the flat background (GRX-002 changes that sentence). The callers did not change: `write_lab_graphic_component` and `write_shot_graphic_component` both go through `build_request`. Callouts use only `parse_code` and `repair_request`, which are untouched. The instructions are not in the hash of the resolved brief, so no existing graphic goes out of date. Only the `instructions_sha256` recorded on new jobs is different.
- **Mood decision.** One look text for every graphic, plus one sentence that sets the pace of the motion by the theme's `motion` and the brief's mood (§4.2).
- **The diff of the instructions.** `_instructions` was run before and after the change on a landscape lab-shaped resolved brief (1920 x 1080, 30 fps) and a portrait shot-shaped one (1080 x 1920, 24 fps). The two diffs are identical apart from the filled-in values. The look part was added between the hard rules and the tools, and the closing "Design freely … Vary the layout from one line to the next." paragraph moved to the end of the look part, so the guard against every graphic looking the same (§8.2) stays. No other line changed. The lab diff, with `background_style` `glow` and `motion` `snappy`:

```diff
 - Write exactly one `export default`. Plain TypeScript and JSX are fine; types are not checked.
 
-USEFUL. `@remotion/shapes` has `Circle`, … `AbsoluteFill` is a full-size positioned box.
+THE LOOK. Make a finished explainer graphic, not a slide.
+- One focus. One hero element (the number, the chart or the key word) takes at least a third of the safe area; everything else supports it.
+- Three levels of text: a small uppercase label, the title, the body. At most two text sizes besides the hero.
+- Fill the frame. Use the safe area down to the caption area, with no large empty region without a reason. Nothing in the caption area.
+- Depth. Cards on `theme.surface` with a soft shadow and a thin, lighter edge; a soft glow of `theme.accent` behind the hero. An outlined box with a label in the middle is never the whole design.
+- Background. Paint a soft background in the theme's style (glow) from `theme.background` and `theme.surface`, so the frame is not a flat colour.
+- Icons are clean line icons drawn in SVG with one stroke width. Never write a word in place of an icon.
+- Text fits: a title on one line or two balanced lines, never a column of one word per line. Size every box from its text.
+- Motion. Each element enters on its beat with a spring with a slight overshoot, or an ease-out. After that it keeps a gentle life, worked out from the current frame: a slow float of a few pixels, one pulse on the hero, a line that keeps drawing. Nothing new enters in the last half second.
+- Match the pace of that motion to the theme's snappy motion and the brief's mood: snappy is quick and crisp, smooth is fluid, calm is slow and quiet.
+- One idea per graphic, with about 12 words of text at most besides labels and numbers.
 
 Design freely: choose the layout, the shapes and the motion so that the picture suits the line. Do not reuse a fixed template. Vary the layout from one line to the next.
+
+USEFUL. `@remotion/shapes` has `Circle`, … `AbsoluteFill` is a full-size positioned box.
```

- **Checks.** `ruff format --check .` passes, and `ruff check` passes on the changed file. `ruff check .` still reports one E501 (line too long) in `app/services/lab_deletion.py:796`, which was already committed (`68fab16`) and is not part of this phase. `npm run lint` and `npm run typecheck` pass.
- **Not done yet.** The paid check, which is **Ask again** on six graphics of project 91 picked by the owner (6 component calls, plus any repairs, capped by `graphics_component_repairs`).

### GRX-002 — The stage: a moving background

**Status:** In Progress · **Size:** Medium

**Objective.** Every new graphic is drawn on a moving background that the renderer paints (§4.3).

**Current state.** `Generated.tsx` paints a flat `theme.background` under the component; the instructions tell the model to paint the theme's `background_style` itself; `graphic_theme` has four still styles.

**Scope.**
- A `Stage` component in the motion service, drawn under the component by `Generated.tsx` when the input has `stage: 1`, in renders and in `POST /checks`.
- `write_shot_graphic_component` (and the lab's component job) writes `stage: 1` on the attempt's `input`; `render_shot_graphic`, `render_lab_graphic` and the checks pass it on.
- The "this graphic" part of the instructions says the moving background is there and that the component must not paint an opaque background over the whole frame. The look's sentence about painting a background goes.
- The four `background_style` values mapped onto the stage.
- **Planning decides:** the push-in (the stage's or the model's); the grain's strength and how often it changes; the mapping of the styles.

**Out of scope.** Callouts (a transparent canvas), evidence and footage clips, the building blocks engine.

**Dependencies.** GRX-001 (the parts it edits).

**Expected outcome.** New attempts move under their content; old attempts render exactly as before.

**Verification criteria.**
- A render of an existing attempt (no `stage`) gives the same frames as before (decoded frames compared).
- Two renders of one new attempt give the same frames (GX-4).
- On a copy of the real database: `shot_graphics.state` of every graphics project has the same hashes and the same current attempts before and after.
- With the owner's go-ahead (paid): **Ask again** on three of GRX-001's six graphics; the owner watches them.
- The time a frame takes to render, before and after, is noted (grain and blur cost time).
- Standard checks.

**Completion checklist.**
- [x] `Stage` and its version on the attempt
- [x] Instructions updated
- [x] Old attempts unchanged, new ones deterministic
- [x] Render time noted
- [ ] Three graphics made again on the stage, seen by the owner (paid)
- [x] Standard checks
- [x] Owner: real app rebuilt so the new code runs there (the backend and the motion image together)
- [ ] Owner: motion image rebuilt again for the fix of components hidden under the stage

**Completion notes.** Code done 2026-12-06. No migration, API or frontend change. The real app is not rebuilt yet, and the paid check of three graphics waits for the owner's go-ahead (and for GRX-001's six to be picked).

- **The stage.** `motion/src/generated/Stage.tsx`, drawn by `Generated.tsx` under the component when the input's `stage` is 1 (the constant `STAGE_VERSION` there). Without it, or with another value, the composition's DOM is exactly today's. Decisions in §4.3: push-in on the stage only, the style mapping, the grain. Each frame depends only on the frame number: the drift is `sin`/`cos` of the frame over a cycle of `max(1.5 x frames, 20 s)`, and the grain's `feTurbulence` seed is `floor(frame / 2)`.
- **The version on the attempt.** `graphics_component_writer.STAGE_VERSION = 1`. `write_shot_graphic_component` and `write_lab_graphic_component` write it on the saved input (`{code, checks, warnings, stage}`) and send it with every browser check. The repair mode writes it too, because a repair is asked with the new instructions. The render jobs needed no change: `render_body` already sends the attempt's whole input, and the composition reads `input.stage`. `render_shot_graphic._check_again` (a new theme) now keeps every key of the input and checks it on its own stage, so a copied attempt keeps the stage it was written for.
- **`POST /checks`.** An optional `stage` (only `1` is accepted) in `checksRequestSchema`; `checks.ts` passes it to the composition as `input: {stage}`. A callout check with a stage is refused with a sentence (a callout is transparent).
- **Instructions.** The "this graphic" sentence about the flat colour is replaced, and the look's "Background." bullet is removed. The diff (attempt 69 of project 91, landscape, `glow`, `smooth`):

```diff
-... The theme background (glow, smooth motion) is already painted under your component as a flat colour; paint the brief's background style yourself if you want it.
+... A moving background in the theme's style (glow, smooth motion) is already drawn under your component: soft drifting light, a fine grain and a vignette. Do not paint an opaque background over the whole frame; draw only your content on top of it.
@@ THE LOOK
-- Background. Paint a soft background in the theme's style (glow) from `theme.background` and `theme.surface`, so the frame is not a flat colour.
```

- **Old attempts unchanged.** The new motion code was built as a separate image and run beside the real one (same network and limits; the real app was not touched, and the image was removed afterwards). Attempts 69 (shot, 132 frames) and 7 (overlay, 90 frames) of project 91, with no `stage`, were rendered by the running motion service and by the new one: `frame_difference` gives 0 differing frames for both.
- **Deterministic.** The same two attempts with `stage: 1` (sent directly, not stored), rendered twice: 0 differing frames. Against the render without the stage, every frame differs, and the frames show the stage under the component, which has not moved.
- **Hashes.** On a copy of the real database (SQLite backup), `shot_graphics.state` of every graphics project, worked out by the old code and by the new code: 40 shots and overlays and 92 current attempts, identical hashes, statuses and current attempts.
- **Render time.** Attempt 69: 4.45 s without the stage, 7.98 s and 8.36 s with it (about 0.035 s more a frame at 1920 x 1080). Attempt 7: 2.65 s against 5.26 s and 5.39 s. The browser check: 1.79 s against 2.11 s (9 frames) and 1.19 s against 1.79 s (7 frames); its text report is identical with and without the stage. Most of the extra time is probably the full-frame grain; if it matters, it can be drawn at half size and scaled up.
- **Checks.** `ruff format --check .` passes; `ruff check .` reports only the E501 in `app/services/lab_deletion.py:796` already noted in GRX-001. `npm run typecheck` in `motion/` passes (the motion service has no lint script).
- **Not done yet.** The real app rebuilt with the backend and the motion image together (`docker compose up --build -d`). A backend that writes `stage: 1` with the old motion image would draw new graphics on the flat colour. Then the paid check: **Ask again** on three of GRX-001's six graphics (3 component calls, plus any repairs).
- **Rebuilt, and a fix found after (2026-12-06).** The real app was rebuilt and new attempts of project 91 were made on the stage (shot graphics 94 to 105). Attempt 103 (an overlay, 101 frames) rendered as the stage alone. Its root is a bare `<svg>` with no `position`, and the stage's layers are positioned, so the browser painted them over it whatever their order; the browser check passed because it reads the text of the page, not the picture. **Fix:** `Generated.tsx` now wraps the component in `<div style={{position: "absolute", inset: 0}}>` when it draws the stage (the same box as before, so the component's layout does not change); without the stage the DOM is exactly as before. Checked on a separate image of the new motion code run beside the real one (removed afterwards): 103's stored code now draws in full; attempt 97 (stage, root already positioned) and attempt 93 (no stage) give 0 differing frames against the running service. `npm run typecheck` passes. **Not done yet:** the motion image rebuilt (`docker compose up --build -d motion`), then 103's video drawn again from its stored code (its stored video is the stage alone).

### GRX-003 — Examples in the instructions

**Status:** Deferred · **Size:** Small

**Objective.** The model sees two to four excellent components as the quality to reach (§4.4).

**Current state.** The instructions have no example.

**Scope.**
- The agent lists candidate attempts made after GRX-001 (and GRX-002 when it is done), with their frames; the owner picks the examples.
- `backend/app/services/graphics_examples/` with one file per example and its note.
- The examples part of the instructions.
- **Planning decides:** how many; all of them or the one nearest the brief's kind; the cap on their size.

**Out of scope.** A button in the app to mark an attempt as an example (later, if the folder proves the idea).

**Dependencies.** GRX-001. GRX-002 first is better, so the examples are drawn on the stage.

**Expected outcome.** New attempts reach the examples' level more often, and their layouts still vary.

**Verification criteria.**
- With the owner's go-ahead (paid): **Ask again** on GRX-001's six graphics, shown beside the earlier versions; the owner checks that no example's layout is copied as it is.
- The input tokens of a component call, before and after, are noted.
- Standard checks.

**Completion checklist.**
- [ ] Examples picked by the owner (deferred: no examples)
- [x] Examples folder and part (the loader; it sends nothing while the folder is empty)
- [x] The look part refined from the defects of the first attempts on the stage (in place of examples)
- [ ] The six graphics, seen by the owner (paid; now a check of the refined look)
- [x] Token cost noted
- [x] Standard checks

**Completion notes.** Deferred 2026-12-06 by the owner's decision, after looking at the first attempts on the look and the stage (§4.4, "Decided"). No migration, API or frontend change.

- **What the attempts showed.** Project 91's shot graphics 94 to 103 made on the stage: 97 and 101 look finished; 103 was hidden under the stage (a GRX-002 bug, fixed there); 94 empties at its end because its last beat asks it to. The real defects: 95 left a card empty and wrote its text below it, 96's pill is smaller than its text, 98's label sits under a knob, and 95 wrote a fallback text (`facts.f1 ? … : "50%"`). The number warnings of 94 and 96 (24, 48, 12, 0.5) are font sizes, frame offsets and opacities that equal a fact's value, not typed facts.
- **Why no examples.** Those are defects, not a lack of quality, and an example does not teach the model to avoid them. One component is 12,000 to 19,000 characters, against 5,810 for the whole instructions (landscape lab brief), so two examples would make each call about four to six times longer, and whole components invite their layouts to be copied (§8.2).
- **The loader** stays in `graphics_component_writer.py`: `_examples_part()` reads `backend/app/services/graphics_examples/*.tsx` (first line the note `// <kind>: <what makes it good>`), runs `check_code` on each, caps them at `MAX_EXAMPLES` = 4 and `MAX_EXAMPLES_CHARS` = 60,000, and is added after the placeholders are filled (an example's JSX can hold `{size}`). The folder holds only `.gitkeep`, so the instructions are byte-identical to before the loader (checked).
- **The refined instructions** (5,810 to 6,291 characters, about 120 more input tokens a call). Three bullets of the look and one sentence added to the numbers rule:

```diff
-- Text fits: a title on one line or two balanced lines, never a column of one word per line. Size every box from its text.
+- Text fits: a title on one line or two balanced lines, never a column of one word per line. Size every box, pill and badge from its text, with padding on every side and no fixed width or height that the text can overflow.
+- Clear space. No text touches or sits under a shape, a line, a marker or another card; leave a gap around every label.
+- Every card holds its own content inside its edges: put a card's text in it, not below it. Once its beat has passed, no card or panel is empty.
@@ THE RULES
 ... must not contain a number that the line does not say.
+Every id of the brief is in `facts`: read it directly, and never write a fallback text or number for a missing one.
```

- **Checks.** `ruff format --check .` passes; `ruff check .` reports only the E501 in `app/services/lab_deletion.py:796` already noted in GRX-001.
- **Not done yet.** The backend rebuilt so the refined instructions run; then, with the owner's go-ahead (paid), **Ask again** on 95, 96 and 98 (3 component calls, plus any repairs) to see whether the defects are gone.

### GRX-004 — The look review

**Status:** Deferred · **Size:** Medium

**Objective.** A vision model looks at every new graphic's video, and concrete problems are sent back once (§4.5).

**Current state.** `check_component` reports errors and the text on screen; nobody looks at the picture. `photo_describer` is the pattern for a vision call; `render_shot_graphic` queues a repair after a render error.

**Scope.**
- The job type `review_shot_graphic_look`, queued when a component's render succeeds, for graphic shots and overlays, when `graphics_look_review` is on.
- Frames from the video with FFmpeg; the request built the way `photo_describer` builds its own; the answer checked.
- A look repair through the repair mode of `write_shot_graphic_component`, capped by `graphics_look_repairs`.
- The review stored on the attempt, its problems as warnings, and both shown in the Graphics panel.
- The settings in `core/settings.py`.
- **Planning decides:** the frames; the checklist's wording; whether the review is on by default; a separate or a shared repair budget; which version is the default when a look repair is worse.

**Out of scope.** The Graphics lab (later, if it helps), callouts, the building blocks engine.

**Dependencies.** None. Best after GRX-001.

**Expected outcome.** Broken graphics like those of §2 are fixed before the owner sees them, or carry warnings that say what is wrong.

**Verification criteria.**
- With the owner's go-ahead (paid, eight vision calls): the review of the eight project 91 videos of §2. It should name the broken title, the touching texts, the empty card and the icon names written as text. What it finds is recorded as it is, including any problem it invents.
- A look repair end to end on a throwaway app: problems, a new attempt, a second review.
- With the setting off, no review job is queued.
- Standard checks.

**Completion checklist.**
- [ ] Job, frames and request
- [ ] Look repair
- [ ] Stored, warnings and panel
- [ ] Settings
- [ ] Checks above
- [ ] Standard checks
- [ ] Owner: real app rebuilt so the new code runs there

**Completion notes.** Deferred 2026-12-06 by the owner's decision, to the end of the suggested order (§4.5, "Decided"). Nothing was built. When it is picked up, its checklist is written from the defects the owner noted while reviewing by hand, and covers the kinds added by then.

### GRX-005 — Sounds on the beats

**Status:** In Progress · **Size:** Medium

**Objective.** The graphic sound also plays, softer, at each beat of a graphic (§4.6).

**Current state.** `story_render_plan._sound_moments` gives the first frame of each graphic shot and overlay; `_sound_effects_entry` places the sounds with the spacing and sound bite rules; `sound_effects` makes the project's graphic sound.

**Scope.**
- The switch `graphic_beat_sounds` (**Planning decides** whether it is a project switch or a setting).
- Beat moments from the used attempt's resolved brief, with their own gain, under the existing rules.
- Render out-of-date reasons when the switch changes.
- **Planning decides:** a second sound or the same sound softer; the gain; where the beat frames are read.

**Out of scope.** A sound for each kind; any change to the music.

**Dependencies.** None.

**Expected outcome.** A graphic is heard as it builds.

**Verification criteria.**
- With the switch off, the frozen timeline of a real project is identical before and after.
- With it on: sound entries at beat frames, none within 1.5 s of the previous one, none over a sound bite; the music placement stays current.
- A throwaway render that the owner listens to.
- Standard checks.

**Completion checklist.**
- [x] Switch and beat moments
- [x] Out-of-date reasons
- [ ] Checks above (all but the owner's listen to a throwaway render)
- [x] Standard checks
- [ ] Owner: real app rebuilt so the new code runs there

**Completion notes.** Code done 2026-12-06. No migration, API or frontend change (the Settings page draws the two new settings by itself). The decisions are in §4.6, "Decided".

- **Settings.** `core/settings.py`: `graphic_beat_sounds` (`on` or `off`, default `off`) and `graphic_beat_sound_db` (default −6, −20 to 0), both in the Music group after the sound effect level. `render_sound_effects.gate` reads them into `SoundEffectSource.beat_offset_db` (None when off).
- **Beats.** `story_renders._graphic_beats` reads `inputs.resolved.beats` and `fps` of the used attempt (both engines record them) into `GraphicSource.beats`, `(id, seconds from the clip's first frame)`; an attempt without them has none. `story_render_plan._beat_moments` turns them into moments of kind `graphic_beat` (rank 2, role `graphic`, id `graphic_beat:<ref>#<beat id>`) at `start_frame + round(seconds × fps)`, for graphic shots and overlays, keeping only a beat strictly after the entry's first frame and before its end.
- **Placement.** `_sound_effects_entry` places through one helper, first every moment as before (same order, same checks, same result), then the beats, each skipped when it is outside the video, over a sound bite, or within 1.5 s of any placed sound before it ("too close to the previous sound effect") or after it ("too close to the next sound effect"). A beat's gain is the graphic sound's gain plus the offset. With beats on, the entries are sorted by start sample and the key records `beat_offset_db`; with them off neither happens.
- **Out of date.** `story_renders.sound_effect_reasons` (story and scene renders) adds "Sounds on the graphics' beats have been switched on/off since this video was made." and "The level of the beat sounds changed since this video was made." A render made before GRX-005 has no `beat_offset_db`, so it stays current while the setting is off. The music placement is made from plans without sound effects (`next_render_sources`, `timing_sources`), so it never reads beats.
- **Checked on project 91, read only, no render.** The old code (the backend image built before the change) and the new code (the same image with the new `app/` mounted read-only), run side by side on the same data with the setting off: the full render's timeline, the timelines of all 15 scene renders and every render's out-of-date reasons are identical. (A first comparison against a snapshot taken earlier differed only because new graphic attempts, ids 112 to 121, were made in between.) With beats on in memory (−6 dB, the real setting untouched): the full plan goes from 78 to 156 sound entries; every first-frame entry is still there and unchanged; no two placed sounds are less than 1.5 s apart; each beat's gain is the graphic sound's gain minus 6 dB (6.0 → 0.0, the graphic sound being at the +6 dB boost cap); in scene `verdict` every placed beat's loudest moment is exactly on its beat's frame (13 placed, 7 skipped with their reason). The reasons for the five cases (off/off, off/on, on/off, on/on, −6/−3) are as written above. Project 91 is at 24 fps like the clips, so a project at another frame rate was not tried; the frames go through seconds, as the overlays' do.
- **Checks.** `ruff format --check .` passes; `ruff check .` reports only the E501 in `app/services/lab_deletion.py:796` already noted in GRX-001. The backend has no test suite.
- **Not done yet.** The real app rebuilt with the new backend (`docker compose up --build -d`); then, with the owner's go-ahead (local, not paid), the setting turned on and a throwaway scene render (for example `verdict` of project 91) for the owner to listen to and tune `graphic_beat_sound_db`.

### GRX-006 — Spoken words for graphics, and kinetic text

**Status:** Not Started · **Size:** Medium

**Objective.** A graphic can time its text to each spoken word, and the new kind `kinetic` shows the words as they are said (§4.7, §4.8).

**Current state.** The words are in the timing given to `graphics_resolve.resolve` but not in the resolved brief; `statement` shows one sentence large; §2, "Kinds".

**Scope.**
- `kinetic` in `KINDS`, `KIND_RULES`, the API `Literal`s and `schema.d.ts`.
- `WORD_KINDS`; `resolve` adds `words` for them; `graphicProps` passes `words`; the props in the instructions show `words` as present for word kinds only.
- The kind part for `kinetic`: which words to stress, how many words are on screen at once, how they leave.
- The number rule for spoken words (§4.8).
- **Planning decides:** whether `statement` stays as it is (the default: yes, for a sentence shown whole); whether the brief marks the stressed words (checked against the line) or the component chooses them; the wording of the number rule.

**Out of scope.** The planner and GLM using the kind (GRX-008).

**Dependencies.** GRX-001.

**Expected outcome.** A brief of kind `kinetic` gives a graphic whose words land on the frames where they are spoken.

**Verification criteria.**
- On a copy of the real database, the hashes of every existing graphic are unchanged (GX-5).
- With the owner's go-ahead (paid): a lab run and one overlay of kind `kinetic`. Words appear within one frame of their time, checked with `POST /checks` at the words' frames (`at_frames`) and its report of the text on screen.
- Standard checks.

**Completion checklist.**
- [ ] Kind and API
- [ ] Words in the resolved brief and the props
- [ ] Kind part and number rule
- [ ] Checks above
- [ ] Standard checks
- [ ] Owner: real app rebuilt so the new code runs there

**Completion notes.**

### GRX-007 — Quote, chapter and timeline graphics

**Status:** Not Started · **Size:** Small

**Objective.** Three more kinds: `quote`, `chapter` and `timeline` (§4.7).

**Current state.** After GRX-006, kinds and word kinds can be added.

**Scope.**
- The three kinds in `KINDS`, `KIND_RULES`, the API `Literal`s and `schema.d.ts`; `quote` in `WORD_KINDS`.
- A kind part for each: a quote card shows the quote's words and the person who said them (as the words say); a chapter card shows a short title of the part, written by the model with no number unless one is said; a timeline shows years as facts with the unit `none`, at most 8 events, drawn as each is said.
- **Planning decides:** where a chapter's title comes from (the scene's name in the story, or the model); whether a chapter card is only for the first words of a scene.

**Out of scope.** The planner and GLM (GRX-008).

**Dependencies.** GRX-006.

**Expected outcome.** Briefs of the three kinds give their graphics.

**Verification criteria.**
- Hashes of existing graphics unchanged on a copy (GX-5).
- With the owner's go-ahead (paid): one lab run of each kind.
- Standard checks.

**Completion checklist.**
- [ ] Three kinds and API
- [ ] Kind parts
- [ ] Checks above
- [ ] Standard checks

**Completion notes.**

### GRX-008 — The planner and GLM ask for the new graphics

**Status:** Not Started · **Size:** Medium

**Objective.** The planner and GLM's proposals use the new kinds where a presenter or B-roll shot would be today, so a video has more graphics and fewer presenter and B-roll shots.

**Current state.** §2, "The planner" (`_GRAPHIC_TYPE_TEXT`, `_GRAPHIC_BROLL_USE`, the presenter rules) and "Kinds" (GLM's `chart`, `diagram`, `text`; `WORDS_PER_PROPOSAL` of 100).

**Scope.**
- The planner, with graphics on: a graphic shot is also for a key statement shown as words, a quote, the start of a part, dates, and (once GRX-012 is done) places. The presenter rule is loosened.
- GLM's proposals: the kinds `kinetic`, `quote`, `chapter` and `timeline` (and `map` and `collage` once built).
- With graphics off, the planner's request is byte-identical. The evidence and sound bite rules are not touched (GX-2).
- **Planning decides:** the new presenter rule (default: the presenter opens and closes the video and appears at least once in every scene); a limit on graphics in a row (default: at most three graphic shots back to back), to keep a rhythm; whether `WORDS_PER_PROPOSAL` changes.

**Out of scope.** Planning existing scenes again. New text affects only plans made after it.

**Dependencies.** GRX-006, GRX-007.

**Expected outcome.** A newly planned scene has a smaller presenter share and more graphics.

**Verification criteria.**
- For projects with graphics off, the planner's requests are byte-identical before and after (a real snapshot).
- Every existing plan stays current on a copy of the real database.
- With the owner's go-ahead (paid): two scenes of a throwaway copy of project 91 planned again (no clip is made). Their screen time by shot type is compared with §2.
- Standard checks.

**Completion checklist.**
- [ ] Planner text
- [ ] GLM proposals
- [ ] Identity checks
- [ ] Two scenes planned again and compared
- [ ] Standard checks
- [ ] Owner: real app rebuilt so the new code runs there

**Completion notes.**

### GRX-009 — Icons

**Status:** Not Started · **Size:** Small

**Objective.** The model imports real icons instead of drawing them (§4.9).

**Current state.** The two allow lists (§2); every icon is drawn by hand.

**Scope.**
- The package in `motion/package.json`, in `ALLOWED_IMPORTS` and in `modules.ts`.
- The list of names it exports, made when the image is built and read by the static checks; an unknown name is refused with a sentence.
- The tools part of the instructions lists the icons.
- **Planning decides:** the package (Lucide by default, once the owner has confirmed it and its licence); all names or a curated list.

**Out of scope.** Logos and photos (GRX-010).

**Dependencies.** GRX-001.

**Expected outcome.** Icons in new graphics are crisp and consistent.

**Verification criteria.**
- A component with an icon passes the checks and renders; an unknown name is refused before anything runs.
- The motion image builds; its size before and after is noted.
- With the owner's go-ahead (paid): GRX-001's six graphics again, side by side.
- Standard checks.

**Completion checklist.**
- [ ] Package and allow lists
- [ ] Name check
- [ ] Tools part
- [ ] Checks above
- [ ] Standard checks
- [ ] Owner: real app rebuilt (the motion image too)

**Completion notes.**

### GRX-010 — Pictures in graphics

**Status:** Not Started · **Size:** Large

**Objective.** The owner adds logos, headshots, product shots and screenshots to a project, and briefs and components use them (§4.10, §4.13).

**Current state.** `asset` and `assets.add_asset`; the evidence clip's `ImagePayload`; a generated render's 1 MB body limit; a brief has no pictures.

**Scope.**
- The migration (§4.13), the models and `DATABASE_STRUCTURE.md`.
- Add, list, rename and remove pictures in the Graphics step (a small "Pictures for graphics" panel), with its API.
- The brief writer is given the project's pictures; `images` in the brief, checked.
- `images` in the resolved brief; the out-of-date reason when a picture is replaced or removed.
- The render and check requests carry the pictures, scaled down; the body limit is raised.
- `images` in `GraphicProps`, blob addresses made by the composition; the tools part of the instructions.
- **Planning decides:** the limits; what removing a picture does; whether graphic shots and overlays share one list (default: yes).

**Out of scope.** Pictures from evidence and footage (GRX-011); finding logos on the web.

**Dependencies.** GRX-001.

**Expected outcome.** A graphic that compares two models shows their logos.

**Verification criteria.**
- The migration up, down and up again on a throwaway `DATA_DIR`.
- Hashes of every existing graphic unchanged on a copy (GX-5).
- With the owner's go-ahead (paid): a brief with two pictures, end to end on a throwaway app.
- A request near the new body limit renders; one above it is refused with a sentence.
- Standard checks.

**Completion checklist.**
- [ ] Migration, models, `DATABASE_STRUCTURE.md`
- [ ] Panel and API
- [ ] Brief and resolved brief
- [ ] Render requests and props
- [ ] Checks above
- [ ] Standard checks
- [ ] Owner: real app rebuilt so the migration and the new code run there

**Completion notes.**

### GRX-011 — Headline collage from captures already made

**Status:** Not Started · **Size:** Medium

**Objective.** The kind `collage`: headlines, posts and pages that evidence and footage rounds have already captured fly in and stack (§4.7, §4.10).

**Current state.** Evidence pieces and footage items are stored with their pictures; GRX-010's pictures for graphics.

**Scope.**
- Picture rows with the sources `evidence` and `footage`, by reference; "Use in graphics" on a reviewed evidence piece or footage item.
- The kind `collage` and its kind part (cropping to the headline, stacking with a slight turn, a slow push).
- A collage never replaces an evidence shot or card (GX-2): the brief writer is told not to make a collage over the words of a claim that has evidence.
- **Planning decides:** where "Use in graphics" lives; how strictly the words of a claim are kept free of collages.

**Out of scope.** New capture rounds made only for collages.

**Dependencies.** GRX-010.

**Expected outcome.** A line like "everyone is talking about it" shows a stack of real headlines.

**Verification criteria.**
- Evidence shots, cards and footage clips of a real snapshot unchanged (state compared before and after).
- With the owner's go-ahead (paid): one collage from three captures, end to end on a throwaway app.
- Standard checks.

**Completion checklist.**
- [ ] Sources and "Use in graphics"
- [ ] Kind and kind part
- [ ] Checks above
- [ ] Standard checks

**Completion notes.**

### GRX-012 — Maps

**Status:** Not Started · **Size:** Medium

**Objective.** The kind `map` (§4.7, §4.11).

**Current state.** No map data in the motion service.

**Scope.**
- The build script, the module and its place in both allow lists.
- The kind `map`, the places in the brief and their checks, and the kind part.
- **Planning decides:** codes or cities too; the projection; the level of detail.

**Out of scope.** Street maps, map tiles, any request at render time.

**Dependencies.** GRX-001.

**Expected outcome.** A sentence about two countries shows them lit on a map, with a line between them.

**Verification criteria.**
- The module builds; its size is noted.
- With the owner's go-ahead (paid): a world map and a two-country map from lab runs.
- Standard checks.

**Completion checklist.**
- [ ] Build script and module
- [ ] Kind, brief and checks
- [ ] Checks above
- [ ] Standard checks
- [ ] Owner: real app rebuilt (the motion image too)

**Completion notes.**

### GRX-013 — A real video with the new graphics

**Status:** Not Started

**Objective.** The owner checks the whole look and the new kinds on a real video.

**Scope.** With the real app rebuilt after GRX-001, GRX-002 and GRX-005 to GRX-008 (GRX-003 and GRX-004 are deferred): a new short explainer (or a copy of project 91), planned with GRX-008, its graphics made with the new look, a full render. The owner watches it and notes what to tune: the look, the motion, the sounds, the share of screen time by shot type compared with §2. The agent records the notes and confirms that no evidence shot, card or footage clip changed.

**Dependencies.** GRX-001, GRX-002, GRX-005 to GRX-008.

**Completion notes.**

### GRX-014 — Layered illustrations (later)

**Status:** Deferred · **Size:** Large

**Objective.** A drawn picture that moves in depth, in place of a B-roll clip of an object or a scene.

**Idea.** One still from an image model (Seedream, or Qwen-Image on the GPU server) in one house style for the video, split into three or four depth layers, and moved with parallax and a slow camera in a new composition, with labels and arrows on top. It costs one image instead of a video clip. The split needs a depth or segmentation model on the GPU server, which has not been tried here, so this starts with a spike: one picture split and moved by hand, judged by the owner.

### GRX-015 — Graphics that flow into each other (later)

**Status:** Deferred · **Size:** Large

**Objective.** Two graphics back to back in a scene feel like one piece, not two slides.

**Idea.** The second graphic's component call is given the first one's code (or a description of its last frame) and starts from that picture, moving its parts into the new layout. It changes what makes a graphic out of date (the previous graphic's code becomes an input) and needs planning for each pair of shots.

---

## 7. Progress tracking

Follow §7 of `Evidence_layer_implementation_phases.md`: when a phase changes status, update its **Status** line in §6, its row in the §5 table and the **Progress snapshot**, and add a row to Appendix A. Write the **Completion notes** before marking a phase Completed. If a decision or the design changes, update §3 or §4 too.

---

## 8. Open questions and risks

### 8.1 Open questions

| ID | Question | Default until answered |
|----|----------|------------------------|
| Q-R1 | Which icon package, and is its licence fine? | Lucide (ISC), confirmed by the owner before GRX-009. |
| Q-R2 | Is the look review on by default? | On, with one look repair (answered when GRX-004, now deferred, is picked up). |
| Q-R3 | Beat sounds: a second sound, or the same one softer? | Answered (GRX-005): the same sound, softer by the setting `graphic_beat_sound_db` (default −6 dB), switched on by the setting `graphic_beat_sounds`. |
| Q-R4 | How far should "go back to the presenter" be loosened? | The presenter opens and closes the video and appears at least once in every scene. |
| Q-R5 | Can old graphics get the stage without a new model call? | No: only new attempts (GX-5). A "draw again on the stage" button could come later. |
| Q-R6 | Where do pictures come from besides the owner's uploads? | Evidence and footage captures (GRX-011). The app does not search the web for logos. |

### 8.2 Risks

- **Every graphic starts to look the same.** A strong look and examples pull layouts together. The instructions keep "vary the layout", and GRX-003 sends no whole examples for this reason (deferred).
- **Longer, costlier calls.** The look, the examples and an icon list add input tokens to every component call. GRX-003 and GRX-009 measure it.
- **Render time.** Grain, blur and soft shadows on every frame cost time. GRX-002 measures it (a frame takes about 0.15 s in the checks today).
- **The vision model misses or invents problems.** It only looks for defects (GX-8). An invented problem costs at most one repair, and the owner sees the warnings and chooses.
- **Too many graphics.** With fewer presenter shots, a video can feel impersonal. GRX-008's limit on graphics in a row and the owner's viewing in GRX-013 are the guard.
- **Rights to pictures.** Logos and headshots are the owner's choice and responsibility; the app never fetches them.
- **Bigger render requests** with pictures (GRX-010) use more memory in the motion container. The scale-down and the body limit bound it.

---

## Appendix A — Progress log

| Date | Phase | Change |
|------|-------|--------|
| 2026-12-05 | — | Document written. |
| 2026-12-05 | GRX-001 | In Progress: the instructions are in parts and have the look part; the app is rebuilt; the paid check of six graphics remains. |
| 2026-12-06 | GRX-002 | In Progress: the stage, its version on the attempt and the new instructions; old attempts render identically, new ones deterministically, hashes unchanged; the app rebuild and the paid check of three graphics remain. |
| 2026-12-06 | GRX-002 | Fix: a component whose root is not positioned was hidden under the stage (attempt 103); `Generated.tsx` wraps it in a positioned layer when the stage is drawn; checked on a separate image; the motion image rebuild remains. |
| 2026-12-06 | GRX-003 | Deferred: no whole examples (they are long and invite copying, and the defects seen are not a lack of quality); the loader stays, sending nothing while its folder is empty; the look part refined from the defects of the first attempts on the stage. |
| 2026-12-06 | GRX-004 | Deferred to the end of the suggested order: the owner reviews graphics by hand for now; nothing depends on it; GRX-013 no longer waits on it. |
| 2026-12-06 | GRX-005 | In Progress: beat sounds behind two global settings (off by default), the same graphic sound softer, placed after the first-frame sounds with the spacing on both sides; with the setting off every timeline and reason of project 91 is identical to the old code's; the backend rebuild and the owner's listen to a throwaway render remain. |
