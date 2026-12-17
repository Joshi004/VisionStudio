# Vision AI STD — UI and UX Revamp: Implementation Phases

**In one line:** turn a frontend that works but feels assembled into a calm, professional production tool. That means one visual language in light and dark, a project workspace that shows where everything stands, review screens built for speed with bulk decisions and the keyboard, and feedback that says what happened without walls of text.

- **Written** 2026-12-17 from:
  - a full audit of `frontend/src` (about 68,000 lines of UI code, not counting the generated `api/schema.d.ts`);
  - screenshots of every page of the running app, on projects 94 and 98 (both explainers), at 1440 × 900 and 1100 × 800.
- **Mostly frontend.** The few backend changes are listed in §4.18 and named in their phases. Each one follows the conventions of `Implementation_phases.md` §3.4.
- **Builds on:**
  - `Performance_and_Pipeline_Board_analysis.md`: the board, the activity revision, and the storyboard idea of §5.6 that was never built.
  - `Review_usability_implementation_phases.md` (REV-001 to REV-011): search by the spoken words, the reviewed-graphics fold, and undecided-first evidence and footage. These are kept and moved into the new review screen.
- **Git** stays read-only for whoever builds this. The owner commits.

---

## How to use this document

1. Take the first phase in §6 whose status is **Not Started** and whose dependencies are **Completed**. Phases on different tracks can be built at the same time (§5).
2. **Plan it.** Read the phase, §3 Decisions, the parts of §4 Design it names, and the **Completion notes** of the phases it depends on. Settle every **Planning decides** item in the plan.
3. **Take the "before" screenshots** of the pages the phase touches with the screenshot set (§4.19). Before UX-003 exists, use any read-only Playwright script that follows §4.19.
4. **Build it.** Check every item under **Done when**, tick the checklist as you go, and write the **Completion notes**. They must give:
   - the real names of components, hooks, files and any endpoint;
   - every "Planning decides" item and how it was settled;
   - anything done differently from Scope;
   - the paths of the before and after screenshots.
5. Update the phase's **Status** line, its row in §5, and add a line to Appendix A.

A phase marked **Owner** is run by the owner. A phase with an **Owner checkpoint** stops at that point until the owner has answered.

| Status | Meaning |
|---|---|
| Not Started | No work yet. |
| In Progress | A plan exists and building has started. |
| Blocked | It cannot go on. The Status line says why and what it waits for. |
| Completed | Checklist ticked, every "Done when" item checked, Completion notes written. |
| Deferred | Postponed by the owner. |

If a check fails and the fix is outside the phase, mark it **Blocked**: do not quietly widen the scope. If a phase changes something in §4, update §4 too.

**Paid work.** No paid model call and no remote-server job during building or checking, unless the owner says so first. A reversible decision made on a real project during a check (accept, reject, mark reviewed, use this take) is undone afterwards, and the Completion notes say so.

---

## Contents

1. [Goal](#1-goal)
2. [What exists today](#2-what-exists-today)
3. [Decisions](#3-decisions)
4. [Design](#4-design)
5. [Phase overview](#5-phase-overview)
6. [Phases](#6-phases)
7. [Open questions and risks](#7-open-questions-and-risks)
- [Appendix A: Progress log](#appendix-a-progress-log)
- [Appendix B: Screen inventory](#appendix-b-screen-inventory)
- [Appendix C: Words, today and target](#appendix-c-words-today-and-target)

---

## 1. Goal

When the revamp is done, the owner:

1. **Sees a tool that looks made, not assembled.**
   - One theme in light and dark, with real typography and icons.
   - Even spacing, and colour that always means something.
   - No all-capital badges, no default blue on everything, no engineering text in the header.
2. **Knows where a project stands at a glance.** Opening a project shows:
   - progress by stage;
   - what needs them;
   - what is running;
   - what is out of date, with one action to bring it up to date.
3. **Decides many things at once.** Every list of similar things can be filtered, searched, multi-selected and acted on in bulk:
   - graphics, evidence pieces, footage moments, clip takes, music takes;
   - proposals, out-of-date items;
   - scenes, characters, jobs.

   Paid work shows its count and cost before it starts, and reversible decisions can be undone.
4. **Reviews at speed.** Graphics, evidence, footage, clips and music are reviewed in one review screen:
   - big media;
   - keyboard decisions;
   - automatic move to the next item;
   - versions compared side by side.
5. **Sees the work, not the manual.**
   - A step's work is visible in the first screen.
   - Help text is one line, with the rest behind an ⓘ.
   - Technical details (seeds, tokens, fingerprints, passed checks) are behind **Details**.
6. **Gets feedback where they are.**
   - Success and failure appear as a toast and on the item itself.
   - Open steps update while a run goes on.
   - Nothing says "Press Refresh".
7. **Never loses work by accident.**
   - Unsaved edits are guarded.
   - A recording cannot vanish with Escape.
   - Destructive and paid actions say exactly what they will do before they do it.
8. **Finds anything fast.** A command palette (⌘K) reaches every project, step, lab and setting. Long lists stay smooth.

**Not in this plan:**
- Changing what the pipeline does, how jobs run, or the data model. The only exceptions are the backend additions in §4.18.
- A new frontend stack. It stays React, Mantine, TanStack Query and React Router.
- Phone or tablet layouts. The app runs on a Mac: 1280 px and wider is the target, and 1024 px must stay usable.
- More than one user.
- The Demo lab (`demo-lab/`). It can take the theme later (§7.1).

### 1.1 Principles

These settle any choice a phase leaves open.

1. **Content first.** The media and the decision are the largest things on the screen.
2. **One primary action per view.** Everything else is secondary or in a menu.
3. **Show state, not instructions.**
4. **Summary first, details on demand.**
5. **Same thing, same look, same word**, everywhere.
6. **Every list scales:** filter, search, select, bulk.
7. **Safe by default:** confirm what destroys or costs, and offer undo where possible.
8. **Keyboard first** for repeated work.
9. **Quiet chrome:** borders rather than shadows, and colour only for meaning.

---

## 2. What exists today

### 2.1 In numbers

Counted in `frontend/src`, without `api/schema.d.ts`:

| What | Count |
|---|---|
| Buttons / icon buttons / tooltips | 621 / 4 / 12 |
| Inline alerts (of them red) | 522 (396) |
| Spinners / skeleton loaders | 154 / 0 |
| Dimmed hint texts (`c="dimmed"`) | 872 |
| Inline style objects (`style={{…}}`) | 478, with 8 hard-coded hex colours |
| Separate status label maps (`const …STATUS…`, `…STATE…`) | about 50 |
| "Press Refresh" messages | 17 |
| Lists with multi-select | 5, all for deleting or purging |
| Places with keyboard shortcuts | 2 (the mark-up selection bar, the boundary cut slider) |
| Browser tab titles | 1, the same on every page |
| Guards against losing unsaved changes | 0 |

Page height and density at 1440 × 900, project 98 (14 scenes, 42 graphics, 57 evidence clips, 51 shots), measured on the running app:

| Page (step key) | Height | Buttons | Media on the page |
|---|---|---|---|
| Music takes (`music_generation`) | 16,100 px | 162 | 48 audio players |
| Classic view, every panel closed | 8,800 px | 89 | none |
| Graphics (`graphics`), 39 of 42 folded | 8,300 px | 83 | 3 videos |
| Final render (`render`) | 7,200 px | 4 | 15 videos |
| Publish to YouTube | 6,800 px | 49 | 4 pictures |
| Footage review (`footage`) | 6,000 px | 24 | none visible |
| Graphic briefs (`graphic_briefs`) | 6,000 px | 50 | none |
| Shot plans (`shot_plans`) | 5,900 px | 72 | none |
| Evidence review (`evidence`) | 5,800 px | 40 | none visible |
| Speech (`speech_units`) | 5,200 px | 98 | 16 audio players, 521 badges |
| Music lab | 9,400 px | 77 | 19 audio players |
| Voice lab | 6,000 px | 57 | 21 audio players |

### 2.2 Look and feel

- **No theme at all.** `main.tsx` renders a bare `<MantineProvider>`. That means:
  - Mantine's default blue, the system font and default sizes;
  - no CSS file of our own;
  - no icon set: 19 Unicode characters stand in (← ↗ ⚠ ✓ ▶ ×);
  - light mode only.
- **All-capital badges everywhere:** "DONE", "LANDSCAPE", "33 CLAIMS COUNT".
- **Flat hierarchy.**
  - Steps are stacks of bordered Papers nested up to three deep.
  - `Title order={4}` (69 uses) heads almost every section.
  - Nearly everything else is dimmed text.
- **Colour carries little meaning.**
  - Green "Done" badges fill the step list.
  - "Out of date" is yellow on the board but orange in panels.
  - "Next" and "Ready" share violet; "Waiting" and "Off" share grey.
  - The Reject button is grey in evidence and red in footage.
  - The music "Reject" never shows red, because its variant is `default` (`MusicTakesPanel.tsx:582-592`).
- **Engineering status in the header:** "Backend OK · FFmpeg 7.1.5-0+deb13u1", as green text.

### 2.3 Shell and navigation

- **Sidebar:** four text links and "Demo ↗". No icons, no recent projects, no way to jump to a step.
- **Header:** the name, the backend text, and a global **Refresh** that reloads every query (`hooks/useRefreshAll.ts`).
- **Remote-server banners** (`GpuBanner.tsx`) are full Alerts with paragraphs, at the top of every page.
- **No orientation aids:**
  - every browser tab is titled "Vision AI STD";
  - no breadcrumbs, only "← All projects" links;
  - no search and no command palette.

### 2.4 Projects

- **The list** (`pages/ProjectsPage.tsx`) is a table with these columns:
  - name and orientation;
  - "Created", to the second;
  - "Story: Yes/No", which is Yes on every row;
  - a red **Delete** on every row.

  It does not show the kind (all nine projects are explainers, which the list never says), a picture, progress or last activity. There is no search and no sort.
- **New project** (`CreateProjectModal.tsx`, 665 lines) is one modal with:
  - numbered fields 1 to 6 and several switches;
  - a paragraph under each;
  - several choices that "cannot be changed later".

### 2.5 The project workspace (board)

- **Header:**
  - the name and an orientation badge;
  - the sentence "Generation size 1920 x 1088. The final video is…";
  - **Classic view** and **Project settings** buttons;
  - a one-sentence status Paper. On project 94, with five steps out of date, it reads "Nothing running. No step can be started by hand right now." (`board/BoardHeader.tsx`).
- **Step list** (`board/BoardStepList.tsx`):
  - 6 "Project" items with no status. Thumbnail and Publish are listed first, although they come last.
  - Then 47 steps under 9 plain group labels, with "DONE" on nearly every row.
  - Each row's details are one comma string, and its reason is cut to one line.
  - The list scrolls in its own box, `calc(100vh - 92px)`, with a sticky offset hard-coded to 76 px.
- **Nothing selected** shows "Choose a step on the left to open it." There is no overview.
- **Below 1200 px** both columns stack: the list box comes first, and the step starts about 990 px down the page.
- **An open step** (`board/BoardStepDetail.tsx`) shows, in order:
  - the board's label as a title;
  - the backend notes as dimmed lines: 12 of them on "Generate the clips";
  - the panel's own, differently worded title ("Draw the characters" then "Character images"; "Plan the speech" then "Speech units");
  - the panel's own paragraph.
- **The open step does not follow a run.** The activity revision reloads only the board (`api/pipelineBoard.ts:98-101`), and refetching on window focus is off (`queryClient.ts`). A panel refreshes only while its own data shows a running job.
- **The classic view** (`pages/ProjectPage.tsx`) is a column of 36 collapsible panels.
  - It is missing 8 newer panels: thumbnail, evidence, footage, graphic briefs, graphics, callout plan, graphic theme and callout graphics.
  - It ends with a dead `StageList` where every stage reads "Available".

### 2.6 Step panels

- **The first screen is spent on instructions.**
  - Hint paragraphs run 17 lines on Speech, 13 on Shot definitions, 12 on Clips and 11 on the Run.
  - On Final render, eight long orange sentences come before the video.
  - The work itself often starts below the fold.
- **Errors are far from the cause.**
  - They stack at the top of a panel (up to 11 on Clips, 21 on Mark up) under one generic title, such as "Could not generate the clips" for a failed take selection.
  - On Graphics and Evidence they appear far from the row that failed.
- **One busy flag per panel.** When one item works, every button on the page is disabled. This happens on Clips, Graphics, Graphic briefs, Evidence, Footage, Mark up, Out of date and Music takes.
- **Reviewers see engineering details:**
  - five green "FRAMES: OK / SIZE: OK / CODEC: OK…" badges;
  - token counts, seeds and raw JSON ("What was sent");
  - "brief v1 · attempt 1" and API fingerprints.
- **One thing, many places.**
  - A shot is spread over six steps: plans, definitions, references, requests, prompts and takes (`board/StepPanel.tsx`).
  - A scene is spread over five lists, and a character over five panels.
  - Scene views show raw ids instead of names (`SceneDefinitionView.tsx:60-96`, `SceneStagingView.tsx:32, 85-91`).
- **Copy written for the classic page:** "Save the story above first", "open What is out of date below".

### 2.7 Review and decisions

- **Every item is a fully open card, about a screen tall:**
  - 30 graphics come to about 30 screens;
  - 17 evidence claims with about 3 pieces each come to about 50 cards;
  - Music takes is 16,100 px.
- **Clip takes are reviewed blind.** Only the selected take has a player (`ShotTakesPanel.tsx:868-876`). Selecting a take also stops its automatic retries (:413, :756-757).
- **Media is small and cannot be compared.**
  - A graphic has one version, and its tries swap in place ("v3·1", "v3·2"), never side by side.
  - Evidence screenshots are 360 px and footage videos 240 px, with no zoom.
- **Navigation is thin.**
  - The only filters are All / To review (graphics) and To decide (evidence, footage).
  - There is no status filter, no sort and no jump to a scene.
  - "Next to review" sits in a header that scrolls away.
- **The review is buried.** Evidence and footage review start below the research round: the folder path, the agent prompt, and an import report that lists every claim again. Footage lists its marks three times.
- **Two different fold kits** show progress differently: "12 of 31 reviewed" (`GraphicReview.tsx`) versus "Still to decide: 4 of 17" (`DecisionReview.tsx`).
- **Review points** (`ReviewPointPanel.tsx`):
  - an Approve/Reject switch per target, with no preview, no "Reject all" and no note;
  - on the board, **Show** opens another step, which throws away the choices already made (:50-57).

### 2.8 Bulk actions

- **Multi-select exists only to delete** projects, lab samples and library items, and to purge jobs on the remote server.
- **Elsewhere, bulk means a header button that acts on everything:** "Generate all", "Make images for all", "Define all", "Link all", "Keep all as is". Nothing lets the owner pick some items, then:
  - accept, reject, mark reviewed or lock them;
  - regenerate them, with or without one note;
  - use them anyway, accept them as they are, or keep or drop them.

  This holds on every list.
- **The API decides one item at a time.**
  - Evidence claims, footage pieces, graphics, take selections, music takes and staleness all have per-item endpoints.
  - Only four batch endpoints exist: link-all for characters, link-all for environments, keep-all for recording boundaries, and make-all in the graphics lab.
  - Jobs have per-job Cancel and Resubmit, plus a bulk purge.

### 2.9 Feedback, loading and errors

- **Success is almost never confirmed.** "Saved" on the story is the main exception.
- **Errors** are inline red Alerts, and 17 of them say "Press Refresh to try again".
- **Loading** shows spinners only.
- **Progress** is per-job badges only: no project progress and no time estimate.
- No toasts and no undo.

### 2.10 Paid, remote-server and destructive actions

- **These start paid work in one click, with no count and no confirmation:**
  - Run whole pipeline, Generate all, Generate scene, "Same prompt, new seed";
  - Make all speech, Generate missing scenes;
  - New try, Make callout graphics, "4 ideas, prompts and pictures";
  - Ask GLM…, and Make again / Re-define / Redo per picture angle;
  - Draft again, which also starts four thumbnail pictures;
  - "Reject and rewrite" on music, and "Choose this direction" on the Music Bible.

  Where a cost is stated at all, it is in a `title` hover.
- **These destroy or change things with no confirmation:**
  - Stop the run (4 places);
  - unlink, changing a pinned version, removing a cast member;
  - "Write a new round", removing a music anchor.
  - Worst, in footage review: **Remove** deletes the owner's own uploaded file, but on an agent's piece the same label only rejects it (`FootageReview.tsx:703-710, 828-835`).
- **Some confirmations are red although nothing is lost:** `ReplaceManualModal`, "Derive a voice".
- **Good models to copy:**
  - the remake dialog with a cost sentence (`RunSceneButton.tsx:114-135`);
  - "2 paid model calls" (`RedoModal`, `redo.ts`);
  - the YouTube upload confirmation.

### 2.11 Media

- **Players are native** `<audio>` (29) and `<video>` (17) at a dozen sizes: video 320, 420, 480 or 640 px; audio 420 px, full width or 32 px high. Several can play at once.
- **Pictures are hard to judge:**
  - environment references are cropped by `objectFit: cover`;
  - thumbnails are 90 to 160 px, with no lightbox;
  - prompt hover cards cover the picture after 250 ms.
- **The best media UI is worth reusing:** the waveform and draggable cut in `BoundaryCutModal.tsx`, and the frame-accurate synced player of the graphics lab (`useSyncedVideos.ts`, `GraphicsPlaybackBar.tsx`).

### 2.12 Forms and editors

- **Drafts are lost silently** when the owner:
  - opens another step (the story draft);
  - collapses a scene (`SceneSection.tsx:90-94`);
  - closes a modal with Escape (`BriefEditorModal.tsx:118`);
  - presses "Draft again" on YouTube.

  A whole-video recording is lost to the Escape key (`common/FloatingWindow.tsx:121-132`, `VoiceRecorder.tsx:68-88`).
- **Save is unclear:**
  - it is disabled without a reason (`ShotDefinitionEditor.tsx:621`, `ShotPlanEditor.tsx:248`);
  - validation happens on the server only and shows as one Alert above Save;
  - long forms (about 25 fields) put Save at the bottom;
  - Save and Cancel sit on the left in forms but on the right in modals.
- **Reordering** uses Up/Down text buttons or ← → buttons.
- **"Save story" warns too late.** It reports that later steps went out of date only after saving (`StoryEditor.tsx:111-120`).

### 2.13 Words

- **About 50 status maps.**
  - "Done" is also called Made, Recorded, Ready, Planned, Defined, Chosen, Compiled, Generated, Current and Uploaded.
  - "Not started" has six wordings and "undecided" has four.
- **More than 30 redo verbs**, including Redo, Retry, Make again, Re-run, Re-define, Re-plan, Re-extract, Re-stage, New try, Ask again, Write again, Draw again, Redraw and Draft again.
- **Three different "redo with a note" dialogs:**
  - the note is required, up to 2,000 characters;
  - the note is optional, with a cost line;
  - the note is required, up to 1,000 characters, with no cost line.
- **Internal names leak into the UI:**
  - model and tool names as everyday words: "Ask GLM…", "GLM proposals", "H3 prompts";
  - a terminal command: "Run /vision-visuals 98";
  - "Character Lab" on environment panels.

### 2.14 The labs

- **One page, nine equal tabs** (`pages/LabPage.tsx`).
  - Two libraries (Characters, Environments) sit beside seven playgrounds (Image, Video, Voice, Music, Sound kit, Graphics, Text).
  - Every tab stays mounted, so hidden labs keep fetching and polling.
  - Switching tabs drops the open item from the address (`?character=`, `?run=`, `?trial=`…).
  - Form values survive a tab switch but not a reload.
- **Results sit under long forms.**
  - Image, Video, Voice, Music and Graphics each put a long form first and the results below it.
  - Video has 11 controls plus the composers.
  - Seedream has 12 controls, including protocol-test fields such as "Extra JSON" and the name of the file field.
- **Runs open in three different ways:**
  - a drawer (Image);
  - a page that replaces the tab (Graphics, Characters, Environments, Sound kit);
  - inline cards only (Video, Voice, Music).
- **Reviewing and keeping is missing.**
  - Verdicts exist only in Music and the graphics lab, and bulk selection can only delete.
  - Character takes, saved voices and library pictures cannot be deleted at all.
  - Yet the sound kit's **Drop** deletes a take and its file for good, in one click (`soundKit/SoundKitRolePage.tsx:333-342`).
- **Media:**
  - pictures open as raw files in a new tab;
  - side-by-side videos are not synced;
  - no library, run list or library drawer has search, filters or sorting.
- **Paid work:** more than 20 paid or remote-server buttons start in one click.
  - The sound kit asks first: "This makes 6 calls on the GPU server", then "Make 6 calls?". The graphics trial asks too.
  - The Image lab shows the price on the button: "Run (about $0.035)".
- **Done well:**
  - the Text lab: the chat list beside the thread, Enter to send, and confirmed rename and delete;
  - the character library grid;
  - `AdoptVersionDialog`, the only multi-select "approve" screen, which preselects sensibly.

### 2.15 Activity and Settings

- **Activity** (`pages/ActivityPage.tsx`):
  - Three filters come first.
  - Then two capacity panels and "Scheduler health" (the dispatcher loop, database connections), so the jobs table starts below the fold.
  - The checkboxes only purge on the remote server.
- **Settings** (`pages/SettingsPage.tsx`):
  - 13 tabs over two rows, with number bubbles that count the settings changed from their default. Nothing explains them.
  - Each setting has its own Save and Reset.
  - The first tab opens on the connection test and the API fingerprints.

### 2.16 Keyboard and accessibility

- **Shortcuts exist in only two places:** the mark-up selection bar (E, G, B, F, Esc, with hints on the buttons) and the boundary-cut slider.
- **Clickable things cannot take focus.** Papers, `<mark>` elements and scene titles are clickable but have no role, so the keyboard cannot reach them.
- **Status is shown by colour alone** in timeline severity, heard-text colour, and the dashed border on graphics from an earlier brief.
- **Screen readers and focus:** there is no live region, and focus is lost when a decided card folds away.

### 2.17 What works and stays

These are good, and the new design builds on them:
- The board's idea itself: one small request, steps grouped, the open step in the address, panels loaded only when opened.
- `DecisionReview` and `decisionGroups`: still-to-decide counts, a To decide filter, Next to decide, and a 6-second "moved to Decided · Show" note.
- `SpokenSearch`: search by the spoken words, with "4 of 31".
- `SelectionToolbar`'s keyboard work, with key hints on its buttons.
- `BriefEditorModal`'s checks in the browser and its character counters.
- `BoundaryCutModal`'s waveform and its keyboard slider.
- The graphics playback bar: frames, beats, the safe area and the caption area.
- The confirmations listed in §2.10, the YouTube upload progress, and the draft editor's counters and undo.
- `FullRecordingPanel`'s "Keep all as is": the model for bulk decisions.
- The character library's picture grid, the best-looking page today.
- The empty state of the thumbnail studio.

---

## 3. Decisions

| ID | Decision |
|---|---|
| D-1 | **Stay on Mantine 9.** Add only its official packages, at the same version as `@mantine/core`: `@mantine/notifications`, `@mantine/modals` and `@mantine/spotlight`. Add no other UI library. Any other new package needs the owner's OK, recorded in the phase's Completion notes; the candidates so far are `@tanstack/react-virtual` (UX-031) and a drag-and-drop helper (§4.15). |
| D-2 | **Icons:** `@tabler/icons-react` only, and one icon per concept (§4.3). No Unicode characters as icons. |
| D-3 | **Font:** Inter Variable, bundled with `@fontsource-variable/inter`. There is no CDN, so it works offline. Code, ids and paths use the system monospace font. |
| D-4 | **Light and dark.** The app follows macOS by default, with a toggle it remembers. Media always sits on a dark, neutral **stage**, whatever the theme, so pictures and video are judged the same way. |
| D-5 | **Styling:** theme tokens, then `theme.components` defaults, then CSS modules for shared components. No new hard-coded colours. Inline styles only for computed geometry: positions and sizes. |
| D-6 | **One status dictionary and one verb list** (§4.11, Appendix C). A panel never defines its own status map. |
| D-7 | **Help text moves out of the panels** into a help registry (`frontend/src/help/`), shown behind ⓘ. At most one line of description stays visible per section. |
| D-8 | **Bulk actions start in the browser.** They loop over today's per-item endpoints: three at a time, with an outcome per item, and a Cancel. A batch endpoint is added only when a phase shows it is needed, for atomicity or speed. |
| D-9 | **One review screen** with an adapter per kind: graphics, evidence, footage, clip takes, music takes, sound effects. Step panels keep a compact list and an **Open review** button. |
| D-10 | **Live updates.** The open step follows the project's activity revision. No "Press Refresh" text remains, and the global Refresh moves into the top bar's menu. |
| D-11 | **Paid, remote-server and destructive actions:** every paid or remote-server action says what it starts (the count, and the cost when it is known) and asks once. A destructive action names what goes and uses red. A confirmation that loses nothing is never red. |
| D-12 | **The board stays the project's page** and gains an Overview. The classic view keeps working until UX-033: shared changes reach it, but it gets no new features. **Owner decision (2026-12-17, revised the same day): the classic view is removed entirely in UX-033.** The board is the only project page. |
| D-13 | **No automated UI test suite**, as in `Implementation_phases.md` D-11. Checking means the standard checks, the screenshot set (§4.19) and the manual flows each phase lists. |
| D-14 | **Where new UI lives:** shared UI goes in `frontend/src/ui/` (with `media/`, `review/` and `selection/` subfolders). Help texts go in `frontend/src/help/`. Domain panels stay in `frontend/src/components/`. |
| D-15 | **Desktop only.** The main target is 1280 px and wider, and 1024 px stays usable. Below 1200 px the step list becomes a drawer. |
| D-16 | **No half-done app between phases.** A phase that introduces a pattern adopts it where its Scope says. The other places are named in later phases, and the app works fully after every phase. |
| D-17 | **Review state keeps its current homes.** Decisions keep using the existing endpoints and tables (`evidence_review`, `footage_decision`, `review_mark`, the take choices). The revamp adds no second record of the same decision. |

---

## 4. Design

The sketches below are to scale only roughly. They fix what goes where, not pixel values. Values that are not given are left to Mantine's defaults once the theme of §4.1 is in place.

### 4.1 Visual language

**Colour.** One brand colour, cool neutrals, and fixed meanings. The values are the starting point: the owner approves or adjusts them in UX-003 on the `/dev/ui` gallery page.

| Token | Light | Dark | Use |
|---|---|---|---|
| Brand (`iris`, shade 6) | `#5B5BD6` | `#5B5BD6` filled; `#8C90EE` (shade 4) for links and the focus ring | primary buttons, focus ring, links, selection, "Running" |
| Canvas | `#F6F7F9` | `#101114` | page background behind cards |
| Surface | `#FFFFFF` | `#17191D` | cards, panels, the rail |
| Surface raised | `#FFFFFF` + shadow | `#1E2025` | menus, popovers, drawers, modals |
| Surface hover | `#F1F3F5` | `#24272D` | row hover, table header |
| Border | `#E3E6EB` | `#2B2F36` | card and input borders, dividers |
| Border strong | `#CDD2D9` | `#3A3F48` | focused inputs, the selected card |
| Text | `#15171C` | `#E7E9ED` | body text |
| Text muted | `#5E6571` | `#A0A6B0` | secondary text, one-line descriptions |
| Text faint | `#8A919C` | `#6F7682` | timestamps, counts, placeholders |
| **Stage** | `#0B0C0E` | `#0B0C0E` | behind every picture and video, in both themes |

The full `iris` ramp (shades 0 to 9): `#EEF0FF #E0E3FF #C5C9FD #A7ACF7 #8C90EE #7477E4 #5B5BD6 #4C4ABF #3F3D9E #33317D`.

*As built in UX-003* (`frontend/src/ui/theme/`): the tokens are the CSS variables `--app-canvas`, `--app-surface`, `--app-raised`, `--app-hover`, `--app-border`, `--app-border-strong`, `--app-text`, `--app-muted`, `--app-faint`, `--app-stage` (and `--app-on-stage`, `--app-stage-neutral` `#808080` for graphics with transparency), read in code through `tokens` (`ui/theme/tokens.ts`) and `tint(color, percent)` for overlays. Mantine's `gray` ramp is replaced by the cool neutrals above and its `dark` ramp is laid out so Mantine's own shades land on the tokens (dark 0 text, 2 muted, 3 faint, 4 border, 5 hover, 6 raised, 7 surface, 9 canvas). Filled buttons use shade 6 in both themes (white text stays at 5:1; shade 5 gave 3.9:1); links and the focus ring use shade 4 in dark. The "light" variant (badges, alerts, light buttons) is a pale shade-0 fill with a dark readable text in light mode, and a 14 % tint with shade-3 text in dark mode, so a red badge still reads red.

**Meaning colours** use Mantine's palettes: success `teal`, warning `yellow`, danger `red`, info `blue`, attention `orange`. Each status in §4.11 has exactly one of these.

**Type.**
- Inter Variable for everything, falling back to `system-ui`. `ui-monospace, SFMono-Regular, Menlo, monospace` for ids, paths, prompts and code.
- Numbers in tables, timers, counts and timecodes use `font-variant-numeric: tabular-nums`.
- Mantine's `fontSizes` become: `xs` 12, `sm` 13, `md` 14, `lg` 16, `xl` 18 px. **The body size is 14 px** (`md`), dense enough for a production tool.
- Line height is 1.5 for body text and 1.3 for headings.

| Role | Size / line height | Weight | Use |
|---|---|---|---|
| Page title | 24 / 32 | 600 | one per page: "Projects", the project's name |
| Section title | 18 / 26 | 600 | a step's title, a settings group |
| Card title | 15 / 22 | 600 | a card, a drawer, a modal |
| Body | 14 / 21 | 400 | everything else |
| Small | 13 / 19 | 400 | descriptions, table cells in dense lists |
| Label | 12 / 16 | 600, uppercase, letter-spacing 0.04 em | group labels in the rail and the sidebar **only** |

**Spacing and shape.**
- A 4 px grid. Mantine `spacing`: `xs` 8, `sm` 12, `md` 16, `lg` 24, `xl` 32.
- `radius`: `xs` 4, `sm` 6, `md` 8 (the default), `lg` 12 for cards, `xl` 16 for modals and drawers.
- Shadows are light: `xs` for a hovered clickable card, `md` for menus and popovers, `lg` for modals. Dark mode leans on borders and lighter surfaces instead of shadows.
- **Density:** controls are 32 px high (`sm`), list rows 36 px, table rows 40 px (`verticalSpacing` 10 px, as built).
- **Motion:** 120 ms for hover and press, 180 ms to expand or collapse, 220 ms for drawers, all easing out. Nothing moves when the system asks for reduced motion.
- **Focus:** a 2 px `iris` ring, offset 2 px, shown on keyboard focus only (`:focus-visible`).

### 4.2 Component defaults

Set once in `theme.components`, so call sites stop repeating props.

| Component | Default |
|---|---|
| Button | `size="sm"`, `radius="md"`, weight 500, with an icon on the left when the verb has one (§4.3). **At most one filled button per view region.** Secondary is `default`, tertiary is `subtle`. Destructive is `red`, filled only inside a confirmation. |
| ActionIcon | `variant="subtle"`, `size="md"`. Always inside a Tooltip, and always with an `aria-label`. |
| Badge | `variant="light"`, `size="sm"`, `radius="sm"`, **sentence case** (`text-transform: none` in the theme), weight 500, 12 px text and 20 px high at `sm`. Status badges come only from `StatusBadge` (§4.11). |
| Paper / card | `withBorder`, `radius="lg"`, `p="md"`, no shadow. The theme sets only `radius="lg"`: Modal and Drawer draw their content with Paper, so a default border or padding would reach them; call sites give `withBorder` and `p`. A clickable card gets a hover border and the `xs` shadow. **Never nest more than two levels**: use dividers and section headings inside a card. |
| Modal | `centered`, `radius="xl"`, overlay blur 2 px. Primary button on the right, Cancel to its left. Enter confirms, Escape cancels. |
| Drawer | from the right, `size` 440 px (the inspector) or 720 px (a run in a lab), `radius` on the inner edge. |
| Tooltip | `withArrow`, `openDelay` 300 ms, at most 280 px wide. **Never the only place** for important information such as a cost or a reason. |
| Tabs | underline style for page sections; `SegmentedControl` for filters with counts. |
| Table | sticky header (below the app header; at the top of a scroll container), `verticalSpacing` 10 px, `highlightOnHover`, tabular numbers, the header row on the hover surface. |
| Alert | `variant="light"`, with an icon by colour. **Only for a state that blocks work or needs action.** Messages about what just happened are toasts (§4.12). |
| Inputs | `size="sm"`. A description longer than one line moves into an `InfoHint` (ⓘ) next to the label. |
| NavLink | 32 px high, an icon on the left, counts on the right. |
| Loader | only inside buttons and small inline spots. First loads use skeletons (§4.12). |

### 4.3 Icons

Tabler icons, with a stroke of 1.75. Sizes: 14 px inline, 16 px in buttons, 18 px in navigation, 20 px in page headers. **One icon per concept, everywhere.** Below are the defaults; Planning in UX-004 may change a name if a better Tabler icon fits, and then updates this table.

| Concept | Icon | Concept | Icon |
|---|---|---|---|
| Projects | `IconLayoutGrid` | Generate | `IconSparkles` |
| Activity | `IconActivity` | Regenerate | `IconRefresh` |
| Lab | `IconFlask` | Regenerate with a note | `IconMessagePlus` |
| Settings | `IconSettings` | Retry | `IconRotateClockwise` |
| Demo | `IconPresentation` | Edit | `IconPencil` |
| Story | `IconBook2` | Accept / Reject | `IconCheck` / `IconX` |
| Characters | `IconUsers` | Mark reviewed | `IconChecks` |
| Environments | `IconMapPin` | Use this | `IconCircleCheck` |
| Scenes | `IconSlideshow` | Lock / Unlock | `IconLock` / `IconLockOpen` |
| Speech | `IconMicrophone` | Delete | `IconTrash` |
| Music | `IconMusic` | Run / Stop / Continue | `IconPlayerPlay` / `IconPlayerStop` / `IconPlayerTrackNext` |
| Shots | `IconVideo` | Preview | `IconEye` |
| Graphics | `IconChartDots3` | Open review | `IconListCheck` |
| Render | `IconMovie` | Compare | `IconLayoutColumns` |
| Thumbnail | `IconPhoto` | Upload / Download | `IconUpload` / `IconDownload` |
| Publish | `IconBrandYoutube` | Copy | `IconCopy` |
| Paid call | `IconCoin` | Uses the remote server | `IconServer2` |
| Help | `IconHelpCircle` | Keyboard shortcuts | `IconKeyboard` |
| More actions | `IconDots` | Filter / Sort | `IconFilter` / `IconArrowsSort` |

Status icons are in the §4.11 table.

*As built in UX-004* (`frontend/src/ui/icons.ts`): every name above is kept. Call sites use `Icons.<concept>` (`Icons.generate`, `Icons.paid`, `Icons.openReview`…), never a Tabler name, and the §4.11 status icons are there too under their keys in camel case (`Icons.done`, `Icons.needsYou`, `Icons.outOfDate`…). Concepts added for things the app already showed:

| Concept | Icon | Concept | Icon |
|---|---|---|---|
| `info` (the ⓘ of `InfoHint`) | `IconInfoCircle` | `external` (opens in a new tab) | `IconExternalLink` |
| `back` | `IconArrowLeft` | `arrowRight` ("becomes", in a line) | `IconArrowRight` |
| `moveUp` / `moveDown` | `IconArrowUp` / `IconArrowDown` | `moveEarlier` / `moveLater` | `IconArrowLeft` / `IconArrowRight` |
| `previous` / `next` (frame, beat) | `IconChevronLeft` / `IconChevronRight` | `collapsed` / `expanded` | `IconChevronRight` / `IconChevronDown` |
| `menu` (a button that opens a menu) | `IconChevronDown` | `remove` (out of a list; never red) | `IconX` |
| `pause` | `IconPlayerPause` | `add` | `IconPlus` |
| `search` | `IconSearch` | `empty` (`EmptyState` default) | `IconInbox` |
| `copied` | `IconCheck` | `remoteServer`, `paid` | as above |
| `cancelled` (status, UX-006) | `IconBan` | `paused` (status) | uses `pause` |

Sizes are `ICON_SIZE`: `badge` 12 (added: a 12 px icon in a 20 px badge), `inline` 14, `button` 16, `nav` 18, `header` 20. The stroke is set once in `ui/theme/global.css` (`.tabler-icon { stroke-width: 1.75 }`), so call sites give only the size. `.app-spin` turns the running icon (and stops under reduced motion).

*Added in UX-010*: `systemStatus` (`IconHeartbeat`), the system status where it is named in a list (the command palette).

*Added in UX-013* for the workspace: `overview` (`IconLayoutDashboard`, the Overview entry), `steps` (`IconListDetails`, the button that opens the rail's drawer) and `classicView` (`IconLayoutRows`).

*Added in UX-012* for the project's kind: `storyKind` (`IconMasksTheater`) and `explainerKind` (`IconChalkboard`), on the new-project cards and as the picture of a project card that has none (UX-011).

*Added in UX-009* for the shell: `collapseSidebar` / `expandSidebar` (`IconLayoutSidebarLeftCollapse` / `IconLayoutSidebarLeftExpand`), `themeSystem` / `themeLight` / `themeDark` (`IconDeviceDesktop` / `IconSun` / `IconMoon`), `reload` (`IconReload`, Refresh all and Check now; not Regenerate), `notFound` (`IconFileUnknown`), `chosen` (`IconCheck`, the chosen item of a menu) and `crumbSeparator` (`IconChevronRight`).

*Added in UX-008* for the media kit: `play` (`IconPlayerPlay`), `volume` / `muted` (`IconVolume` / `IconVolumeOff`), `loop` (`IconRepeat`), `fullscreen` / `exitFullscreen` (`IconMaximize` / `IconMinimize`), `zoomIn` / `zoomOut` / `zoomReset` (`IconZoomIn` / `IconZoomOut` / `IconZoomReset`) and `close` (`IconX`, closing a viewer).

### 4.4 App shell

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ [logo] Vision AI STD │ Projects › Gema4VsQwen4 › Graphics      [⌘K  Search…]   [⟳ 2] [●] [◐] [?] │ top bar, 52 px
├──────────────┬───────────────────────────────────────────────────────────────────────────────┤
│ [▦] Projects │                                                                               │
│ [∿] Activity │                                                                               │
│ [⚗] Lab      │                          page content                                         │
│ [⚙] Settings │                                                                               │
│              │                                                                               │
│ RECENT       │                                                                               │
│  Gema4VsQwen4│                                                                               │
│  DeepSeek4.1…│                                                                               │
│  AI Simplifi…│                                                                               │
│              │                                                                               │
│ TOOLS        │                                                                               │
│  Demo lab ↗  │                                                                               │
│              │                                                                               │
│ [«] Collapse │                                                                               │
└──────────────┴───────────────────────────────────────────────────────────────────────────────┘
  sidebar 232 px (64 px collapsed, remembered)
```

- **Sidebar.** Four main items with icons. **Recent:** the last five projects opened, remembered in the browser. **Tools:** the Demo lab link. A collapse toggle that the browser remembers. When collapsed, the icons show tooltips.
- **Top bar, left:** breadcrumbs built from the route. The project crumb opens a menu of recent projects, and the step crumb opens the project's steps.
- **Top bar, right:**
  - **Search (⌘K)** opens the command palette (§4.5).
  - **Jobs** shows the running and queued counts. Its popover lists the active jobs, each with its project and step, and links to Activity. Hidden when nothing is active.
  - **System status** is a dot: green, amber or red. Its popover lists the backend, files folder, FFmpeg, database snapshot, remote server and API contract, each with its state and a link to fix it. This replaces "Backend OK · FFmpeg…" and the full-page banners.
  - **Theme** toggles light, dark and system.
  - **Help** opens the keyboard shortcuts and a short "About" with the app's version.
  - **Refresh all** moves into the help menu (D-10).
- **Banners.** A full-width banner appears only when work is blocked: the remote server is unreachable, or the API changed and jobs are waiting. It is one line plus **Details** and an action ("Review in Settings"), and it can be dismissed until the state changes. "Busy" shows only on the status dot.
- **Page titles** in the browser tab: `Graphics · Gema4VsQwen4 — Vision AI STD`.

*As built in UX-009* (`frontend/src/components/shell/`, `components/AppLayout.tsx`): `AppShell` with `layout="alt"`, so the sidebar is full height with the brand row in it and the top bar (52 px) beside it. Routes carry `handle: { crumb, width }` (`routeHandle.ts`); crumbs are `page`, `project` (menu: this project, Recent, All projects), `step` (menu: Overview, the project items, every step with its status icon) and `labTab`. Recent is five `{id, name}` in local storage, checked against the projects list. The Jobs button reads `GET /api/jobs?status=running&status=queued` (`useActiveJobs`), refreshed after every successful action. The status dot is `summarizeSystem` over `/api/health` and `/api/gpu/status`: rows Backend, Database, Files folder, FFmpeg, Database snapshot, Remote server and Remote server API, each with a dictionary key and a link (`/settings?tab=Backups`; since UX-027 the remote server rows link to the System page, `/system#remote-server` and `/system#remote-server-api`). The banner also covers a backend that does not answer or is degraded, and an API change only while jobs wait for it. Reading pages (Settings, project settings, the classic view) are 960 px and centred. *Since UX-027:* the sidebar has a fifth main item, **System** (`/system`, `Icons.systemStatus`), under Settings; the status popover's header has **Open System**, and the banner's action opens System ("Open System" for an unreachable server, "Review the API" while jobs wait for an API change). The command palette lists the System page beside "System status" (UX-014). The theme is an icon menu (System, Light, Dark); help holds Keyboard shortcuts (`keyboardMap.ts`, the keys that exist today), About (build time, database revision, FFmpeg) and Refresh all. Error pages sit inside the shell and use `EmptyState`.

### 4.5 Command palette and keyboard

**The palette (⌘K, built on `@mantine/spotlight`)** searches:
- projects, by name;
- the current project's steps, each with its status icon;
- the current project's scenes ("Scene 4 · Names, Engines and Luggage" opens that scene's workspace once UX-026 exists);
- lab tabs, settings groups, and pages such as Activity and System;
- **actions:**
  - New project;
  - Run only what is out of date (current project);
  - Open review: graphics, evidence or footage (current project);
  - Show failed jobs;
  - Switch theme.

Recently used entries come first.

**Global keys.** These are ignored while focus is in a text field, a textarea or an editable element.

| Keys | Does |
|---|---|
| ⌘K | Command palette |
| ? | Keyboard shortcuts |
| G then P / A / L / S | Go to Projects / Activity / Lab / Settings |
| [ and ] | Previous / next step in the project |
| / | Focus the page's search box |
| Esc | Close the top drawer or menu, or clear the selection |

**List keys** (any list with selection): J/K or ↓/↑ move, X selects, Shift+click selects a range, ⌘A selects everything the filter shows, Enter opens.

**Review keys:** see §4.14.

*As built in UX-010.* The palette is `components/shell/palette/CommandPalette.tsx` on `@mantine/spotlight` with its own store (`paletteStore.ts`: `openCommandPalette`), opened by ⌘K and the top bar's **Search…** field (`SearchButton.tsx`). Entries come from `usePaletteEntries` and are ranked by `paletteSections` (`paletteSearch.ts`): every typed word must appear in the label, description, group or keywords; the group with the best match comes first, eight rows per group. With nothing typed it shows Recent, Actions and Pages. Recent is the last twelve entry ids in `visionaistd.paletteRecent` (five shown, the matching ones first). Groups: Actions (New project opens the new-project dialog in place; Run only what is out of date opens `pipeline/run?scope=out_of_date` with that choice made and asks nothing until Regenerate is pressed and confirmed; Open review: graphics, evidence or footage opens that step until UX-017; Show failed jobs; Switch theme; Use the system theme; Keyboard shortcuts), This project (Overview, the project items, every step with its `StatusIcon`, project settings, the classic view), Scenes (`useScenes`, asked only while the palette is open; a scene opens the Scenes step at `?scene=<id>`, which scrolls to it and tints it, until UX-026), Projects, Pages (with System status, which opens the status popover), Lab and Settings (the groups from `GET /api/settings`, Secrets and Backups). No entry starts paid, remote-server or destructive work.

Keys are registered with `useShortcut(keys, handler, { scope, description, enabled, within, inFields, whileOverlay })` (`ui/keyboard/`): one document listener, keys matched with `@mantine/hooks`' hotkey matcher, sequences as "g p", a symbol ("?", "/", "[") matched as typed, the newest registration winning (so G in mark-up beats G then P). Keys never fire in a text field, textarea, select or editable element, nor while a visible dialog, drawer, popover or menu is open, unless `inFields` (only ⌘K), `whileOverlay` or `within` (an element that has the focus, such as the cut-point slider) say so. The `?` dialog (`KeyboardShortcutsDialog`) shows `keyboardMap.ts` merged with every registered shortcut by scope. `/` focuses the field marked `{...PAGE_SEARCH_PROPS}`, else a search input or a field whose placeholder starts with "Search", else opens the palette. `[` and `]` follow the board's order and skip switched-off steps. ⌘K over another modal does nothing, so no question is left open behind it.

### 4.6 Projects home and new project

```
Projects                                [Search projects…] [Kind ▾] [Sort: Last activity ▾] [▦|☰]  [+ New project]
┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐
│ ┌───────────────────┐ │ │                       │ │                       │ │                       │
│ │   thumbnail 16:9  │ │ │                       │ │                       │ │                       │
│ └───────────────────┘ │ │                       │ │                       │ │                       │
│ Gema4VsQwen4      [⋯] │ │ DeepSeek4.1Flash      │ │ …                     │ │ …                     │
│ Explainer · 16:9      │ │ Explainer · 9:16      │ │                       │ │                       │
│ ▰▰▰▰▰▰▰▰▰▱ 46 of 47   │ │ ▰▰▰▰▰▰▰▰▰▰ Done       │ │                       │ │                       │
│ ● 1 needs you         │ │ Rendered 13:37        │ │                       │ │                       │
│ Updated 2 h ago       │ │ Updated yesterday     │ │                       │ │                       │
└───────────────────────┘ └───────────────────────┘ └───────────────────────┘ └───────────────────────┘
```

- **Cards** (the default) or a **table** (the toggle is remembered). Each project shows:
  - its picture: the chosen thumbnail, else a poster of the newest render, else the presenter's picture, else a placeholder for its kind;
  - its kind and shape;
  - a progress bar of steps done, and the "Needs you" count;
  - the length of the newest render;
  - its last activity, relative.
- **Search** by name. **Filters:** kind, and needs you / running / done. **Sort:** last activity, name, created.
- **⋯ menu:** Open, Settings, Delete…. Delete is no longer a red word on every row. Select mode and bulk delete stay as they are.
- **Empty state:** a short sentence and **New project**.
- **New project** becomes a five-step dialog: Format → Kind → Speech and voice → Visuals → Review.
  - Orientation, kind and speech are shown as visual cards: shapes for the orientation, and a short "what you get" for each kind.
  - A lock icon marks the choices that cannot be changed later, with that fact in its tooltip.
  - Defaults come from the last project (`lastProjectSettings.ts`).
  - The Review step lists every choice, with Back and **Create project**.
- **Project settings** uses the same sections as the wizard, with a sticky save bar (§4.15).

### 4.7 Project workspace

```
┌─ top bar ────────────────────────────────────────────────────────────────────────────────────────────────┐
├─ project bar (sticky, 56 px) ─────────────────────────────────────────────────────────────────────────────┤
│ Gema4VsQwen4  [Explainer] [16:9 · 24 fps ⓘ]     ● Idle · 46 of 47 done · 1 needs you     [▶ Run ▾]  [⋯]   │
├─ step rail (280 px) ───────┬─ step content (fluid) ─────────────────────────────┬─ inspector (440 px) ──────┤
│ [Search steps…]            │ step header (§4.9)                                │ opens on demand:          │
│ (Needs you 1)(Problems 0)  │ ───────────────────────────────────────────────── │ the selected item's       │
│ (Running 0)(Out of date 5) │ toolbar: search · filters · view · Select         │ details, versions,        │
│ (All)                      │                                                    │ prompt, technical         │
│ [⌂] Overview               │ content: grid, list or editor                      │                           │
│ ▾ STORY             4/4 ✓  │                                                    │                           │
│   ✓ Story text  1,482 words│                                                    │                           │
│   ✓ Story Bible            │                                                    │                           │
│ ▸ CHARACTERS        5/5 ✓  │                                                    │                           │
│ ▸ ENVIRONMENTS      3/3 ✓  │                                                    │                           │
│ ▾ GRAPHICS          4/6 ↻  │                                                    │                           │
│   ↻ Make the graphics      │                                                    │                           │
│     62 of 64 · 2 out of date                                                    │                           │
│ ▸ RENDER            0/2 ↻  │        [ bulk bar floats here while selecting ]    │                           │
│ ▾ PUBLISH                  │                                                    │                           │
│   Thumbnail · YouTube      │                                                    │                           │
└────────────────────────────┴────────────────────────────────────────────────────┴───────────────────────────┘
```

- **Project bar.** The name, kind and shape chips (size and fps in the chip's popover) and the run state:
  - Idle, Running (with the current step and "n of m"), Paused, Waiting for you, or Reviewing.
  - **Continue** and **Stop** appear here, and Stop asks first.
  - **Run ▾** is a split button: Run everything, Run only what is out of date, Choose scenes…. Each opens the confirmation of §4.12 with what it will start.
  - **⋯** holds Project settings and Delete project…. (The classic view was removed in UX-033.)
- **Step rail.**
  - Steps are grouped by stage. A group can collapse, and shows "done of total" with an icon for its worst status. The collapse state is remembered per project.
  - **The steps that matter open themselves:** groups with work that needs the owner, a problem, or a running job.
  - Rows are one line: a status icon, the label, and a right-aligned count. The details ("62 of 64 · 2 out of date") show as a second line only on rows that are not done.
  - Filter chips with counts: Needs you, Problems, Running, Out of date, All.
  - Search box over the step names.
  - The project items get a live status: Story text (word count, unsaved), Cast, Out of date (count). Thumbnail and Publish move to a **Publish** group at the end. "Run the whole story" becomes the project bar's Run, plus the Overview.
  - Keyboard: J/K move, Enter opens, [ and ] from anywhere.
- **Responsive.**
  - At 1200 px and wider, the rail is docked (and can collapse to 56 px icons).
  - Below 1200 px, it is a drawer opened from the project bar.
  - The step content never starts below the rail.
- **Inspector.** A right-hand drawer for "this item's details": a shot, a take, a claim piece, a job. It is docked at 1440 px and wider, and overlays the content below that. Its tab and the item are in the address (`?item=…&tab=…`).
- **Navigation keeps work.** Changing step asks before discarding an unsaved editor (§4.15).

*As built in UX-013* (`frontend/src/components/board/`): the project's routes have `handle.width: "workspace"`, which fills the content area edge to edge. The shell gives `--app-sticky-top` (the top bar's offset); the workspace raises it by the 56 px project bar, so sticky table headers and the compare transport stop below the bar, and nothing uses a fixed offset. The rail is `StepRail.tsx` (rules in `railModel.ts`, remembered choices in `useRailState.ts`: groups per project in local storage, each choice lapsing when the group's worst status changes; filter and search per tab). A group opens itself for a problem, needs you, a running job, out-of-date work, the next step or the open step. The project items are Story text, Cast, Run (kept, with the run's state, until UX-016) and Out of date; Thumbnail and YouTube are under Publish. `[` and `]` follow `workspaceOrder`, the rail's order. The inspector is `Inspector.tsx` with `useInspector()` (`open(item, tab)`, `close()`); a kind of item is an entry in `INSPECTOR_KINDS` (title, tabs, body), and the first is `job:<id>`. The project bar uses `VideoFormatChip` (UX-012). `/projects/:id` shows the Overview (`board/overview/Overview.tsx`, UX-014; the placeholder is gone).

### 4.8 Overview and "Needs you"

The default when a project opens (`/projects/:id`, no step selected).

```
Overview                                                                     Updated 4 s ago
┌ Progress ───────────────────────────────────────────────────────────────────────────────────┐
│ Story ▰▰  Characters ▰▰▰  Environments ▰▰  Scenes ▰▰▰  Speech ▰▰▰  Music ▰▰▰  Shots ▰▰▰▰  │
│ Graphics ▰▰▱  Render ▱▱                                                                     │
│ 41 of 47 done · 5 out of date · nothing running            [↻ Run only what is out of date] │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
┌ Needs you (3) ────────────────────────────────┐ ┌ Video ──────────────────────────────────┐
│ ✋ Review point · after shot planning          │ │ [poster of the newest render]           │
│    14 items to approve            [Review]    │ │ 13:37 · rendered 12 Dec, 21:40          │
│ ⚠ 2 graphics failed               [Open]      │ │ Out of date: 2 scenes changed           │
│ ? 4 proposals to decide           [Open]      │ │ [Open render]  [Publish]                │
└───────────────────────────────────────────────┘ └─────────────────────────────────────────┘
┌ Scenes ─────────────────────────────────────────────────────────────────────────────────────┐
│ Scene                        Def Events Staging Speech Shots Clips Graphics Footage Render  │
│ 1  The Puzzle                 ●    ●      ●       ●      ●     ●     ◐        ●       ○     │
│ 2  Who I Am and Why…          ●    ●      ●       ●      ●     ●     ●        ●       ●     │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
┌ Recent activity ───────────────────────────────┐
│ 21:40  Render finished · 13:37                  │
│ 21:12  12 graphics made · 2 failed              │
└────────────────────────────────────────────────┘
```

- **Progress:** one segment per stage, coloured by its worst status. Clicking a segment opens the stage's first step that is not done.
- **Needs you** gathers what is spread across three places today (the board header, `StoryPipelinePanel` and `StoryMarkup`'s filter):
  - review points and scene reviews;
  - failures, owner steps and overwrite-consent requests;
  - proposals to decide and items waiting for review.

  Each row opens the right place: the review screen (§4.14), the step, or the run's review queue.
- **Video:** the newest render's poster, its length and age, why it is out of date, and the open and publish actions.
- **Scenes matrix:** one row per scene and one dot per scene-level step, with a tooltip on each dot. A cell opens that step filtered to that scene. This needs per-scene states from the backend (§4.18).
- **Recent activity:** the project's last ten finished or failed jobs, grouped by step.

*As built in UX-014* (`frontend/src/components/board/overview/`, rules in `overviewModel.ts`): the board comes from the page and everything else from one read-only `GET /api/projects/{id}/overview` (`api/projectOverview.ts`), asked once the board has loaded and again whenever the board's revision changes (its key holds the revision), so the server reads the scenes matrix from the board it has just made. The cards: **Progress** (one segment per stage, as wide as its steps and never narrower than its name, a tick per step in its status colour, a status mark for the stage's worst status that is not done; under it "41 of 46 done · 5 out of date · nothing running"; **Run only what is out of date** when idle with out-of-date steps, else **Run everything** when idle and not done, both opening UX-013's run dialog), **Needs you** and **Recent activity** in the left column beside **Video**, then **Scenes**. "Needs you" lists, most pressing first: the run's review point with its item count, up to three scenes waiting for their own review (then "n more scenes wait for review"), the run waiting for the owner or paused, every step with a problem (failed count and reason) or waiting for the owner's part, "The last run left n things as they are" (targets it needed consent to replace; **Run…** opens the run dialog, where the consent is given), and the model's evidence, footage and graphic suggestions to decide. Until the review screens exist (UX-016 on) review rows open the Run item and the rest open their step. The video card plays the newest render in place (`VideoPlayer` with its poster), says its length and age and up to two reasons it is out of date ("and n more reasons" opens Render), with **Open render** and **Publish**; without a render it says so on the stage. The scenes matrix has a row per scene and, under each stage, a dot per step with work in that scene (hollow while it waits, a small grey point where the step has nothing for the scene), a tooltip with the step, the status, "n of m done" and the reason, and a legend of the statuses shown; a dot opens the step with `?scene=<id>` (a step that cannot filter yet ignores it), and the matrix is one Tab stop with the arrow keys, Home and End moving between dots. Recent activity shows ten groups of jobs of one type that ended one after another ("Graphic trace · 8 finished"), each opening its newest job in the inspector, and links to Activity filtered to the project.

### 4.9 Step anatomy and the help registry

Every step uses one `StepHeader`, and the panel below it **never repeats the title**.

```
[icon] Make the graphics   [↻ Out of date]  62 of 64 · updated 3 s ago        [▶ Open review · 14]  [Make missing (2)]  [⋯]
Each graphic is drawn as code from its brief and the project's theme.  ⓘ About this step
▸ 12 notes   ▸ 4 warnings
──────────────────────────────────────────────────────────────────────────────────────────────────────
[Search the spoken words  /]   (All 64)(To review 14)(Failed 2)(Out of date 2)        [▦|☰]  [Select]
```

- **Line 1:**
  - the board's label, which becomes the single name of the step;
  - the status and the progress;
  - "updated n s ago", from live updates (§4.12);
  - **one** primary action;
  - up to two secondary actions;
  - **⋯** holding the rest: "Regenerate all", "Write the briefs again", version history, open the job.
  - When the name and the actions do not fit side by side (a narrow window, the inspector open), the actions move under the name, right-aligned (UX-033).
- **Line 2:** a summary of at most 100 characters, and **ⓘ About this step**. That opens a popover, or a side panel for long texts, with today's paragraph, edited for the new layout (no "above" or "below").
- **Line 3:** the backend's `notes` and the panel's warnings as **collapsed** groups with counts.
  - Opening them shows a short list, each line with an icon and, where it fits, a link to the item.
  - A blocking reason is never collapsed: it shows as one Alert with its action.
- **Toolbar:** search, filter chips with counts, view (grid or list), Select. Filters and the view are in the address, so a link reopens the same view.
- **Help registry** (`frontend/src/help/steps.ts`, plus `help/panels.ts` for sections inside panels):

  ```ts
  export const STEP_HELP: Record<string, { summary: string; about: string }> = {
    graphics: {
      summary: "Each graphic is drawn as code from its brief and the project's theme.",
      about: "…today's paragraph from GraphicsPanel.tsx, edited (Markdown)…",
    },
  };
  ```

  Panels take their help only from here. A step with no entry shows no ⓘ, and the registry has a check that warns about steps without one.

*As built in UX-015* (`frontend/src/ui/step/`, `frontend/src/help/`): `StepHeader`, `StepNotes`, `StepToolbar`, `OutOfDateNotice`, `OffNotice`, and `PanelHeader`, which every step panel renders first: inside the board's open step it hands its actions (primary, secondary, ⋯), notes, blocking reason and `dataUpdatedAt` up to the header through `StepChromeContext`; elsewhere it draws a section heading. A step of two panels wraps each in `StepSection`. `STEP_HELP` is typed over `STEP_KEYS`, so a missing entry fails the type check, and `warnMissingStepHelp` names a served step without help in development. The board's notes and the panel's are drawn in one toggle per kind. The header's actions read primary, secondary, ⋯.

### 4.10 Lists, selection and bulk actions

**One selection model for every list of similar things.**
- **Selecting:**
  - A checkbox appears on hover, and on every row once anything is selected.
  - Clicking the row still opens or focuses the item. The checkbox, or ⌘-click, toggles it.
  - Shift-click selects a range in the order shown.
  - The header checkbox selects everything the filter shows, and a link offers "Select all 64 in this list".
  - Esc clears the selection.
- **The selection survives a filter change.** The bar then says "12 selected · 3 hidden by the filter", and actions apply to all twelve after the confirmation names the count.
- **The bulk bar** floats at the bottom centre of the content area:

  ```
  ┌───────────────────────────────────────────────────────────────────────────────────────┐
  │  12 selected · 3 hidden   [✓ Accept] [✕ Reject] [↻ Regenerate with a note…] [⋯]   [Clear ⎋] │
  └───────────────────────────────────────────────────────────────────────────────────────┘
  ```

  An action that cannot apply to some of the selected items says so in its tooltip ("4 of 12 have nothing to regenerate") and applies to the rest.
- **The runner** (`runBulk`):
  - It calls the per-item endpoint for each item, three at a time.
  - Progress shows in one updating toast: "Accepting 7 of 12…", with **Cancel**.
  - At the end it shows either "12 accepted · Undo", or a result dialog listing the failures with their reasons and **Retry failed**. The dialog generalises today's `BulkResultList`.
- **Undo** is offered only where an inverse exists today (§4.14 lists them per kind). Where none exists, the action confirms first instead.
- **Paid bulk actions** confirm with the count and the cost (§4.12) before the first call.
- **Pending state is per item.** Panel-wide `busy` flags go: only the rows being changed show a spinner, and only their buttons are disabled.

API sketch (UX-007 settles the details):

```ts
const selection = useSelection<string>({ orderedKeys });  // toggle, range, set, clear, has, count, hiddenCount
<SelectableRow selection={selection} itemKey={key}>…</SelectableRow>
<BulkActionBar selection={selection} actions={actions} />
await runBulk({ verb: "Accept", items, run: (item) => accept.mutateAsync(item), concurrency: 3, undo });
```

*As built (UX-007).* `ui/selection/`: `useSelection<K, T>({ orderedKeys, knownKeys?, items?, keyOf? })` (it keeps the last version of hidden items, so `selection.items` can name them), `SelectionCheckbox` (`overlay` / `overlay="corner"` on cards), `SelectableRow` and `selectableRowProps` (for `Table.Tr` and `Paper`), `SelectAllHeader`, `BulkActionBar` (`BulkAction`: `applies` + `skipReason` / `noneReason`, `disabledReason`, `cost`, `destructive`, `inMenu`; "· n hidden" with the reason in its tooltip), `runBulk` on `runQueue` (three at a time; deletes one at a time), `BulkResultList` / `BulkResultDialog` / `openBulkResultDialog`, `DeleteDialog` (choices, kept items with reasons, Stop, Retry failed) and `useListKeyboard`. A bulk action keeps the selection after it runs, except what was deleted.

### 4.11 Status and words

**One status dictionary** (`frontend/src/ui/status.ts`), shown only through `StatusBadge` (the full form) or `StatusDot` (dense lists). Every one of today's maps (about 50) maps onto these keys.

| Key | Label | Colour | Icon | Meaning |
|---|---|---|---|---|
| `done` | Done | teal | `IconCircleCheck` | finished and up to date |
| `running` | Running | iris (animated) | `IconLoader2` | a job is working on it |
| `queued` | Queued | gray | `IconClock` | waiting for a free slot |
| `needs_you` | Needs you | orange | `IconHandStop` | the owner must act |
| `problem` | Problem | red | `IconAlertTriangle` | a step with failures or a block |
| `failed` | Failed | red | `IconAlertTriangle` | a job or an item failed |
| `out_of_date` | Out of date | yellow | `IconHistory` | its inputs changed after it was made |
| `ready` | Ready | iris, outlined | `IconPlayerPlay` | can start now |
| `waiting` | Waiting | gray | `IconHourglass` | waits for another step |
| `paused` | Paused | yellow, outlined | `IconPlayerPause` | held back until someone continues it (added in UX-006, Appendix C.1) |
| `off` | Off | gray, faint | `IconCircleOff` | switched off for this project |
| `cancelled` | Cancelled | gray, faint | `IconBan` | a job stopped before it finished (added in UX-006, for jobs) |
| `not_started` | Not started | gray, outlined | `IconCircleDashed` | nothing made yet |
| `to_review` | To review | iris, light | `IconEye` | waits for the owner's decision |
| `accepted` | Accepted | teal | `IconCheck` | a piece, clip or target approved |
| `rejected` | Rejected | red, light | `IconX` | a piece, clip or target turned down |
| `reviewed` | Reviewed | teal, outlined | `IconChecks` | a graphic the owner looked at |
| `changed` | Changed since review | yellow | `IconRefreshDot` | reviewed, but the thing the video uses changed |
| `in_use` | In use | teal | `IconPin` | the take, try or version the video uses |
| `locked` | Locked | gray | `IconLock` | kept from automatic changes |
| `warning` | Warning | yellow | `IconAlertCircle` | usable, with a caveat |

The board's backend statuses map as: `attention` to `problem`, `owner` to `needs_you`, and the rest by name.

*As built in UX-006:* `ui/status.ts` holds the dictionary (`STATUS`, `StatusKey`, `statusLabel`) and the only translation of the API's words: `toStatus(word)` for words that mean the same everywhere (`defined`, `planned`, `compiled`… are `done`; `none`, `not_defined`… are `not_started`; `in_progress`, `generating`… are `running`), and `toStatus(word, context)` where a word changes meaning (`board`, `job`, `jobStage`, `trial`, `soundSource`, `avTest`, `lane`, `round`, `footageMark`, `recording`: the board's `ready` can start, a take's `ready` is done). Both are typed, so a word the dictionary does not know fails the type check. Research results keep their own words through `researchOutcome(word)` (Found, Partly found, Nothing found, Contradicted, Blocked, No result, Unusable result), each drawn as the key of the same meaning. `StatusBadge` (`ui/StatusBadge.tsx`) takes `status`, an optional `detail` (the tooltip: what exactly is happening, when, or why it failed) and, rarely, a `label` with more exact words for the same meaning ("Dismissed", "Retired", "None for this video"; never a synonym of another key's word). `StatusDot` and `StatusIcon` carry the words in the tooltip and `aria-label`. On `/dev/ui` under Status.

**One verb list.** Each canonical verb has one meaning. Appendix C maps today's words onto them.

| Verb | Meaning |
|---|---|
| **Generate** | make something that does not exist yet |
| **Regenerate** | make a new version from the same inputs |
| **Regenerate with a note…** | the same, with a note the model follows (`RegenerateDialog`, `ui/RegenerateDialog.tsx`, the app's one note dialog) |
| **Retry** | run again after a failure |
| **Edit…** | change by hand |
| **Use this** | pick one of several versions, takes, tries or looks |
| **Use anyway** | use something that failed a check |
| **Lock / Unlock** | keep a pick from automatic changes |
| **Accept / Reject** | decide on an evidence or footage piece, a sound bite, or a review target |
| **Mark reviewed / Unmark** | graphics |
| **Keep / Dismiss** | the model's suggestions (today "Keep / Drop" on proposals) |
| **Suggest…** | ask the model for proposals (today "Ask GLM…"; the model is named in the tooltip) |
| **Run / Stop / Continue** | the pipeline |
| **Preview** | draw a quick preview video |
| **Import** | bring a research round's results in |
| **Delete…** | destroy something; always asks, always red |
| **Remove** | take out of a list, with nothing destroyed; never red |
| **Save / Discard changes** | editors; "Cancel" only closes a dialog that changed nothing |
| **Load more** | paging |

**Writing rules:**
- Use sentence case everywhere.
- Name what the owner sees, never the internal mechanism or the model.
- Times use one module (`format.ts`):
  - `m:ss` for lengths and positions;
  - `m:ss.s` where tenths matter;
  - ranges as `0:12–0:17`;
  - dates relative ("2 h ago"), with the exact time on hover.
- An error says what happened and what to do, next to the cause. **No text tells the owner to press Refresh.**

### 4.12 Feedback

- **Toasts** (`@mantine/notifications`):
  - They appear at the top right, at most three at a time.
  - Success closes itself after 4 s and is short ("12 pieces accepted"), with **Undo** when possible.
  - An error stays until it is closed. It shows the backend's `detail` and **Retry** when the action can be repeated.
  - Starting jobs gives one toast: "Started 12 clips · Activity".
- **Default error handling.**
  - A mutation with no error display of its own gets an error toast from `MutationCache`.
  - A query that fails shows an `ErrorState`, with the message and **Retry**, where its content would be.
  - All 17 "Press Refresh" texts go, 8 of them in the labs.
- **Errors on the item.** An action on a row shows its failure on that row, with an icon, one line and Retry. It does not show at the top of the panel.
- **Loading.**
  - A first load shows a skeleton shaped like the content: rows, cards, a media frame.
  - Reloads in the background show nothing but "updated n s ago".
  - A button shows its own spinner while it works.
- **Live updates (D-10).**
  - When the project's activity revision changes, the project's **mounted** queries reload. TanStack's `invalidateQueries` reloads only active queries by default, and every project query is keyed under `["projects", id, …]`.
  - Only the activity query is left out: it is what tells that something changed, so reloading it would loop. The board is reloaded like every other project query (`useProjectLiveUpdates`, UX-002).
  - When a job started in this tab ends, its toast can say so ("Graphics for scene 3 are ready · Open"). UX-005 decided against it for now (see its Completion notes).
- **Confirmations** (`@mantine/modals`, one helper):

  ```ts
  await confirmAction({
    title: "Regenerate 5 graphics?",
    body: "Each one gets a new try with your note. The tries already made stay.",
    cost: { paidCalls: 5 },            // or { remoteJobs: 12, minutes: 9 } or { dollars: 0.42 }
    confirmLabel: "Regenerate 5",
    destructive: false,                // true: red, and the label names what is destroyed
  });
  ```

  - **The cost line** names the count and kind: "Starts 5 paid model calls", or "Starts 12 clips on the remote server, about 9 min". It shows money when the app knows the price, as Seedream's does today.
  - **A paid button carries the coin icon** (and a remote-server one the server icon), with the cost in its tooltip. The confirmation states it again in words.
  - **A destructive action names its object:** "Delete 3 files", never "OK".
  - **Undo replaces confirmation** for quick, reversible decisions: accept, reject, mark reviewed, use this.
- **As built (UX-005).**
  - `notify.success / started / error / progress / hide` (`ui/notify.tsx`).
  - Mutations: `meta: { errorTitle, errorShownInline?, retryable? }` on every `useMutation`; `MutationCache.onError` shows one toast per mutation with **Retry** (`mutation.execute`) unless `errorShownInline`. Hooks used both ways take a `feedback` argument.
  - `confirmAction(options)` and `confirmThen(options, action)`; `Cost` also has `paidJobs` (a job of several calls), `remoteUnit` / `remoteUnitPlural` and `upTo`.
  - `PaidButton` has `askInstead` for a caller whose own dialog states the cost (`ReplaceManualModal`, which, like `FeedbackModal`, takes a `cost`).
  - A job ending does not toast (decided in UX-005); `ErrorState`, `QueryState` and the skeletons are in `ui/`.

### 4.13 Media kit

All in `frontend/src/ui/media/`. Every picture, video and sound in the app goes through these components.

| Component | What it does | Replaces |
|---|---|---|
| `MediaStage` | A dark, neutral frame with the item's aspect ratio (16:9, 9:16, 1:1). Content uses `contain`, never `cover`, so nothing being judged is cropped. | the ten style constants and the 320/420/480/640 px players |
| `VideoPlayer` | Poster; its own controls (play, timecode, frame step with ← and →, speed, loop, mute, full screen); a marker track for beats, cuts and scenes; overlays for the safe area and the caption area; keys when focused. | native `<video>` (17) |
| `AudioPlayer` | Waveform drawn on a canvas, with peaks worked out once per URL; click to seek; a word track when timings exist; play/pause and timecode. | native `<audio>` (29) |
| media coordinator | **Only one thing plays at a time** across the app. Starting a player pauses the others. | today several play together |
| `ImageThumb` | Lazy, the right aspect, and a zoom affordance that opens the Lightbox. | the copied `Thumbnail` components |
| `Lightbox` | Full screen; zoom and pan with the wheel, + and −, and dragging; previous and next; an overlay for highlight boxes (evidence); a caption; Esc closes. | "open the raw file in a new tab", the "Show context" modal |
| `ComparePlayer` | Two to four videos or sounds on **one transport**, built from `graphicsLab/useSyncedVideos.ts` and `GraphicsPlaybackBar.tsx`. Labels, and **Use this** under each. | swapping tries in place; the unsynced video-lab and audio-video-test pairs |
| `RangeTrimmer` | A frame strip or waveform with draggable in and out handles, a playhead, nudge keys (, and . for one frame, Shift for 0.5 s) and one save when the drag ends. | the six nudge buttons, the 0.1 s and 0.001 s number boxes, and the four sound-bite buttons |
| `Filmstrip` | A row of versions, takes or pieces with thumbnails and status; keys 1–9 pick one. | the "v3·2" buttons and the take rows |
| `Recorder` | A level meter, a countdown, elapsed time, and Pause. Closing while it records or holds an unsent take asks first. | `VoiceRecorder` and its three windows |

**Poster frames.** The storyboard, review queues, render history and the projects page need a still for every video. The backend gets a poster endpoint (§4.18): one frame from early in the clip, cached on disk. Until it exists, `VideoPlayer` falls back to `preload="metadata"` with `#t=0.1`.

*As built in UX-008:* every component above except `Recorder` (UX-021) is in `ui/media/` and on `/dev/ui` ("Media kit"). Additions: `AudioPlayer` has `compact` and `button` variants; the coordinator also offers `claimPlayback(stop)` for Web Audio players; `ComparePlayer` is built from `CompareTransport`, `SyncedVideo`, `SyncedVoice` and `useSyncedVideos`; `MediaStage` comes with `HighlightBoxes`, `SafeAreaOverlay` and `CaptionAreaOverlay`. Waveform peaks are decoded in the browser at 8 kHz once per URL, only when the player is in view, two at a time; files over 200 MB show a plain progress track (a 15-minute recording decodes in under 0.4 s without freezing the page). `VideoPlayer` shows `poster_url` and keeps the `#t=0.1` fallback for a poster that fails. `RangeTrimmer` and `Filmstrip` are built but adopted from UX-017 on.

### 4.14 Review workspace

One full-width screen for every kind of review (D-9). It is opened from a step's **Open review**, from "Needs you", or from the palette, at `/projects/:id/review/:kind?item=…`. The step rail is hidden there, and the project bar stays.

```
Review · Graphics            14 to review · 2 changed · 48 decided       [Auto-advance ✓]  [Exit ⎋]
┌ Queue (320 px) ─────────────────┬ Focus ─────────────────────────────────────────────┬ Details (360 px, toggle D) ┐
│ [Search the spoken words  /]    │                                                    │ Words in their sentence    │
│ (To review 14)(Changed 2)       │   ┌──────────────────── stage ─────────────────┐   │ Scene 3 · shot 4           │
│ (Failed 1)(Decided 48)(All 64)  │   │                                            │   │ Brief v3 · your note       │
│ SCENE 3 · Meet Gemma 4          │   │            video at full width             │   │ Tries  [v3·1] [v3·2]       │
│ ☐ [thumb] "Yet on the referee…  │   │                                            │   │ Checks ✓ all passed        │
│ ☑ [thumb] "Same knowledge…  ↻   │   └────────────────────────────────────────────┘   │ ▸ Technical                │
│ ☐ [thumb] "The model now…   ✓   │   ▶ 0:03.12 / 0:05.00   ‹ › frame   « » beat        │                            │
│ SCENE 4 · Names, Engines…       │   "…the same model scores 4."  (beat words lit)     │                            │
│ ☐ [thumb] …                     │ ┌ decision bar ─────────────────────────────────────┐ │                            │
│                                 │ │ [✓ Mark reviewed ↵] [↻ Regenerate N] [✎ Note ⇧N] │ │                            │
│                                 │ │ [Edit brief E]                       [‹ K] [J ›] │ │                            │
│                                 │ └───────────────────────────────────────────────────┘ │                            │
└─────────────────────────────────┴────────────────────────────────────────────────────┴────────────────────────────┘
                     [ 3 selected · Mark reviewed · Regenerate with one note… (3 paid calls) · Clear ⎋ ]
```

**Behaviour.**
- **Deciding:**
  - A decision applies at once, shows an undo toast, and moves to the next item when auto-advance is on (the default).
  - Pending state and errors sit on the item in the queue and in the focus view.
  - Focus never jumps to the top of the page.
- **Settings and loading:**
  - Overlay toggles, With sounds, auto-advance and the details panel are remembered.
  - The next item's media loads ahead.
- **The queue:**
  - It is grouped by scene, filtered by chips, searched by the spoken words (today's `SpokenSearch`, with `/` to focus) and supports selection (§4.10).
  - Filters and the current item are in the address.
- **The end:** when the queue is empty, a summary ("14 reviewed, 2 regenerated, 1 failed") and the step's finishing action (**Review done** for evidence and footage) appear on the same screen.
- **One progress model:** `ReviewProgress` and `FoldedRow` replace the two fold kits (`GraphicReview.tsx`, `DecisionReview.tsx` and `decisionGroups.ts`). It reads "14 to review · 2 changed · 48 decided".

**Keys.**

| Keys | Does |
|---|---|
| J / K (or ↓ / ↑) | next / previous item |
| Space | play or pause |
| ← / → | one frame back or forward; Shift moves one beat or 1 s |
| Enter | the kind's main decision (mark reviewed, accept), then next |
| A / R | accept / reject the focused piece |
| Shift+A / X | accept every supporting piece / reject the rest (evidence) |
| 1–9 | focus piece, take or try n |
| N / Shift+N | regenerate / regenerate with a note |
| E | edit (the brief, the cut) |
| P | "No proof on screen" / "No footage here" |
| C | compare tries or takes side by side |
| U or ⌘Z | undo the last decision |
| D | show or hide details |
| / | search the queue |
| Esc | close the topmost thing, then exit review |

**Adapters.** Each kind plugs in through one interface. The phases that build each kind settle the exact types.

```ts
type ReviewAdapter<Item> = {
  kind: "graphics" | "evidence" | "footage" | "clips" | "music" | "sounds";
  useItems(projectId: number): { items: Item[]; isLoading: boolean; error: unknown };
  key(item: Item): string;                          // stable; used in ?item=
  group(item: Item): { id: string; label: string };    // the scene
  words(item: Item): string;                        // search and the queue row
  thumbnail(item: Item): string | null;
  state(item: Item): "to_review" | "changed" | "decided" | "failed" | "working";
  decisions: Decision<Item>[];                      // label, verb, key, icon, cost, run, inverse
  Focus: ComponentType<{ item: Item }>;
  Details?: ComponentType<{ item: Item }>;
};
```

**As built (UX-017).** The adapter above became `ReviewAdapter<Item>` in `ui/review/types.ts`, with more members: `title`, `noun`, `stepKey`, `label`, `rowDetail`, `searchText`, `bulk`, `prefetch`, `canCompare`, `useFinish` (**Review done**) and `headerExtra`; `Focus` and `Details` get `{item, context}` (decide, availability, pending, error, compare, the player the keys drive, remembered settings); `useItems` also returns `refetch` and an empty state. Decisions carry `main`, `numbered` (1–9), `cost`, `confirm`, `unavailable`, `inMenu`, `run` or a `Dialog`, `inverse` (undo), `decides` and `advances`. The UX-017 Completion notes describe the contract. Differences from the sketch above: previous and next, with "n of m", sit in the header rather than the decision bar; the details dock at 1600 px and wider and sit under the decision bar below that; X is Select (as in every list, §4.10) unless a kind's decision claims it (evidence's "Reject the rest"); Esc clears a selection first, then leaves; callout graphics stay out of the review until they have a reviewed mark and a pick.

**As built (UX-022).** Four optional, additive members serve the listening kinds: a decision's `local(item, n)` changes only what the focus shows (music's 1–9 focus take n: no request, toast or undo; the bar is drawn again); a `main` decision whose `shortcut` is not Enter keeps that key too (music: S and Enter); the adapter's `noThumbnails` drops the still from the queue rows (the checkbox takes its place) and `searchLabel` names the queue's search ("Search the cues").

**The kinds, and what undo means for each.**

| Kind | Focus view | Main decisions | Undo |
|---|---|---|---|
| Graphics (UX-017) | the video with the voice, the playback bar docked, beats lit in the words; Compare tries (C) | Mark reviewed; Regenerate; Regenerate with a note; Edit the brief; Use this try | Unmark; use the earlier try |
| Evidence (UX-018) | the claim's words and sentence; a filmstrip of its pieces (1–9); the screenshot large with its highlight boxes, zoomable, with a context toggle | Accept, Reject, Accept all supporting, Reject the rest, No proof on screen, order of what is shown, Review done | verdict back to undecided |
| Footage (UX-018) | the video large with `RangeTrimmer`; the frame strip as a scrubber | Accept, Reject, No footage here, the cut, order, Review done | verdict back to undecided |
| Clips (UX-019) | the shot's takes side by side on one transport, the heard words against the line | Use this take, Use anyway, Regenerate (new seed), Regenerate with a note, Edit the prompt | use the previous take |
| Music and sounds (UX-022) | the cue's takes on one transport, its place in the story, a waveform | Use this, Lock, Reject (with a note) | unlock; use the previous take |

### 4.15 Forms and editors

- **`FormShell`:**
  - sections with headings, and fields with a label and at most one line of description; longer help goes behind ⓘ;
  - a **sticky save bar** appears at the bottom of the viewport as soon as something changed: "Unsaved changes · [Discard] [Save]";
  - **when Save cannot be pressed, it says why**, in a tooltip and a list of what is missing;
  - errors appear at the field when the check runs in the browser, or when the server's `detail` names a field.
- **Leave guard** (`useUnsavedChanges(dirty)`, `hooks/useUnsavedChanges.ts`, since UX-001): React Router's `useBlocker` plus `beforeunload`. A router has only one blocker, so editors register in a small store and one `UnsavedChangesGuard` in the layout does the asking; a part that closes on its own (a scene, a window) provides a scope, and closing it asks only about what is inside. It covers:
  - changing step, collapsing a scene, and closing a drawer or modal with changes;
  - a recorder holding a take.
- **View, then edit.**
  - A section shows its content and an **Edit** button. Editing happens in place, or in the inspector for long forms.
  - Only one editor is open per panel, which ends today's shared save state.
- **Versions.**
  - A `VersionMenu` ("v3 · newest ▾") lists the versions with their date and source (AI or by hand) and lets the owner open one.
  - Text artifacts (the Story Bible, briefs, prompts) can be compared with the previous version as a diff.
- **Readable artifacts.** Structured results show as readable sections, not raw JSON: the Story Bible, prompts, cues, "what was sent". Raw JSON stays available under **Technical**.
- **Reordering:** Alt+↑/↓ on the focused item, plus small up and down icon buttons, in one `SortableList`. Dragging is added only if the owner agrees to a drag-and-drop package (D-1); the first phase that builds `SortableList` (UX-018) asks.

### 4.16 The labs

**The Lab page groups its tabs.**
- **Libraries:** Characters, Environments, Voices (a new tab for saved voices), Sound kit.
- **Playgrounds:** Image, Video, Voice, Music, Graphics, Text.

Every tab's state lives in the address (the open item, the run, the sub-tab, the filters), and switching tabs keeps it. Only the visible tab is mounted, so hidden labs stop polling.

**The playground skeleton:**

```
Image                     Try an image model by hand.  ⓘ  [Seedream ≈ $0.035 / picture]
┌ Form (400 px, sticky) ────────┬ Runs ──────────────────────────────────────────────────────┐
│ Model  [Qwen-Image] [Seedream] │ [Search prompts…] (Status ▾)(Model ▾)(Verdict ▾)  [▦|☰] [Select] │
│ Prompt [                    ]  │ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                    │
│ Shape  [9:16 ▾]                │ │ img  │ │ img  │ │ ▶ 2:3│ │ ⟳ 2nd│ │ img  │                    │
│ ▸ Advanced                     │ │ Good │ │      │ │      │ │ queue│ │ Bad  │                    │
│ Presets [Portrait ▾]           │ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘                    │
│ 1 picture · about $0.035       │ [Load more]                                                     │
│ [▶ Run]                        │                                                                 │
└────────────────────────────────┴─────────────────────────────────────────────────────────────────┘
       run detail: a drawer at ?run= with the full-size viewer or player, "What was sent",
       Load into the form / Use as… / verdict / Delete, and Compare (2 to 4, synced)
```

- **Form:**
  - Basic fields come first. Protocol and debugging fields go under **Advanced**: Seed, Steps, Guidance, Extra JSON, the image field shape, watermark.
  - **Presets**, and values remembered in the browser.
  - A **summary line** gives the jobs, cost and time ("3 jobs · about $0.10 · about 8 min"), and the run button confirms paid work.
- **Runs:**
  - one gallery of identical media cards: preview, status with queue position, verdict and quick actions;
  - search, filters and sort;
  - selection with bulk Delete, Set verdict, Compare and Download.
- **One verdict control** (Good / Usable / Bad, plus a note that shows it saved) for every playground and the graphics lab. It replaces `MusicRunRating` and `GraphicsRenderVerdict`.
- *Built (UX-029):* the skeleton is `components/lab/playground/` (`LabShell`, `RunForm`, `RunGallery`, `MediaCard`, `RunDrawer`, `VerdictControl`, `RunCompare`). The verdict is shown where the backend stores one (Music, Graphics); Image, Video and Voice runs need a `verdict`/`note` column first. Until UX-030's Voices tab, saved voices are the Voice playground's "Saved voices" sub-tab.

**The library skeleton:**
- **A library grid** with search, an archived filter and Select. Bulk archive or delete goes through one delete dialog, replacing the four delete modals.
- **An item page** with a header of actions and tabs.
  - A character's tabs: Overview, Looks and outfits, Takes, Audio–video tests, Usage and versions.
  - Environments use the same template.
- **A candidate picker:** a grid of options with **Use this**, the Lightbox and Compare. It is shared by looks, references and voice auditions.
- **Takes and kit takes:** shown in the shared gallery, with verdicts, delete and bulk Keep / Drop. The sound kit's Drop keeps the confirmation it gets in UX-001; UX-030 makes it undoable only if the backend can keep a dropped take for a while (Planning decides).

### 4.17 Activity, Settings and System

- **Activity:**
  - The jobs list comes first.
  - Status tabs with counts: Running, Queued, Failed, All.
  - Filter chips for project and job type, kept in the address. Times are relative. *As built in UX-027:* the chips are the shared `ui/FilterMenu` (a chip such as "Project: AI Simplified ×" that opens a searchable list, single or multiple choice), with **Clear filters**; the address is `?status=running|queued|failed&project=<id>|lab&type=…&group=project&page=`.
  - Rows can be grouped by project.
  - Selecting jobs allows bulk **Cancel**, **Resubmit** and **Purge on the remote server**, looping over today's per-job endpoints.
  - The job detail opens in the inspector drawer.
- **System (new page):**
  - the pool capacity panels;
  - "Scheduler health";
  - the detail behind the status dot (backend, files folder, FFmpeg, snapshots);
  - the remote server connection test;
  - the API contract with its fingerprints and approval.

  All of these move here from Activity and Settings.

  *As built in UX-027:* the page is `/system` (`pages/SystemPage.tsx`, a 960 px reading page with **Check now**), with five sections, each with an anchor the links use: **Status** (`#status`), **Job capacity** (`#capacity`), **Scheduler health** (`#scheduler`), **Remote server connection** (`#remote-server`) and **Remote server API** (`#remote-server-api`); `systemStatus.ts` names them (`SYSTEM_PAGE`, `SYSTEM_REMOTE_SERVER`, `SYSTEM_REMOTE_SERVER_API`). Activity's header has a **System** button, and the status popover's header **Open System**.
- **Settings:**
  - A left navigation with groups: Story and speech, Shots and clips, Music, Graphics, Language models, Image model, Limits, YouTube, Secrets, Backups.
  - A search over setting names and descriptions.
  - Each setting shows "Changed" with its default when it differs, and **Reset**. The bubbles on tabs become "n changed" in the navigation, explained by their tooltip.
  - Technical settings fold under **Advanced** in their group.

### 4.18 Backend changes

The revamp needs few backend changes. Each follows `Implementation_phases.md` §3.4: a migration only if a table changes, `DATABASE_STRUCTURE.md` updated, and `npm run gen:api` after an API change.

| # | Change | Phase | Notes |
|---|---|---|---|
| B-1 | **Projects list summary:** `kind`, last activity time, a picture URL, the newest render's length, and step counts (done, total, needs you, problems, out of date, running) | UX-011 | Must keep the list fast (under 300 ms for 50 projects). Planning decides how: from stored state, from a cached board summary, or one cheap call per visible card. *Built (UX-011):* the cheap facts from stored state in six queries, and the step counts (`?steps=true` only) from the board cached under the activity revision, made in the background (`services/project_summaries.py`). |
| B-2 | **Poster frames** for clips, renders, previews and footage videos | UX-008 | One frame from early in the video, made by FFmpeg on first request and cached on disk beside the media (files-folder rules apply). A read-only endpoint, with the URL added to the payloads that list videos. *Built:* `GET /api/media/poster/{folder}/{name}` (the stored path), a frame at 0.5 s up to 640 px wide, cached as `<folder>/posters/<stem>.<size>-<mtime>.jpg`, ETag and 304, `poster_url` (or `*_poster_url`) on 16 payload models. |
| B-3 | **Review points:** a note on a rejection, and a preview URL on each target | UX-016 | `RejectedTarget` gains an optional `note`, which reaches the regenerated item like the feedback notes do today. Targets carry a picture or video URL when they have one. |
| B-4 | **Per-scene step states** for the Overview's scenes matrix | UX-014 | Read-only. Built from the step adapters' targets. If it is too slow, the matrix is left out and the phase says so. *Built (UX-014):* `pipeline_board.build` counts each step's targets scene by scene as it counts the step (`scene_cells`, `board_scenes`; the step's own status rules, a target reading several scenes counts in each) and keeps the newest board per project (`kept`). The matrix is served by the new read-only `GET /api/projects/{id}/overview` (`api/project_overview.py`, `services/project_overview.py`), which also gives the newest render with its out-of-date reasons, the run's review point and scenes waiting for review with item counts, the targets the last run needed consent for, the undecided suggestions and the recent activity; the answer is kept in memory under the project's activity revision. The board's own payload is unchanged. |
| B-5 | **Batch decision endpoints** (optional) | UX-017 to UX-022 | Only if the browser loop proves slow or needs to be all-or-nothing (D-8). |
| B-6 | **Smaller pictures** for galleries (optional) | UX-031 | Resized copies cached on disk, if galleries prove heavy. |
| B-7 | **What saving the story would make out of date** (optional) | UX-024 | A read-only preview, so "Save story" can warn before saving instead of after. |
| B-8 | **Delete a saved voice** | UX-030 | The voice library has no delete today. It is refused while a character uses the voice, which the deletion preview says. |

### 4.19 Conventions and checks for every phase

- **Standard checks:**
  - `cd frontend && npm run lint && npm run typecheck`;
  - when the backend changed: `cd backend && uv run ruff check . && uv run ruff format --check .`, the migration applies on start, and `npm run gen:api` was run;
  - `docker compose up --build -d` leaves every service healthy.
- **The screenshot set** (`tools/ui-screens/`, made in UX-003):
  - It captures a fixed list of pages (Appendix B): every main page and every step of projects 94 and 98, plus the review screens once they exist.
  - Sizes: 1440 × 900 and 1100 × 800, in light and dark.
  - It **only navigates and reads**: it never clicks, types or submits.
  - It also writes the page height and the counts of buttons, alerts and media per page, so density can be compared.
  - With `--contrast` it also lists text below 3:1 contrast with the background behind it (built in UX-003; see `tools/ui-screens/README.md`).
  - Each phase takes "before" and "after" sets of the pages it touches and names their folders in its Completion notes.
  - The screenshots for this document were taken the same way: a read-only Playwright script run with the Python of `tools/evidence-capture/.venv`, where Chromium is already installed. Until UX-003 builds the tool, any script that follows these rules will do.
- **Paid work:** none without the owner's go-ahead. Reversible decisions on a real project are undone after the check.
- **Words:** every line a phase writes follows §4.11.
- **Gallery:** every new shared component gets an entry on `/dev/ui`, in both themes and in its loading, empty, error and disabled states.
- **No backend changes** outside the ones a phase names.
- **Kept working:** the classic view keeps compiling and opening until UX-033, and the labs and the Character Lab keep working unless the phase changes them.
- **Never** `docker compose down -v`.

---

## 5. Phase overview

**Progress snapshot:** UX-001 to UX-031 and UX-033 completed; UX-032 deferred by the owner. Ready now: UX-034 (owner review).

| Phase | Title | Kind | Who | Depends on | Status |
|---|---|---|---|---|---|
| UX-001 | Stop losing work | frontend | builder | none | Completed |
| UX-002 | Live updates and page titles | frontend | builder | none | Completed |
| UX-003 | Theme, type and dark mode | frontend + tool | builder; **owner approves the look** | none | Completed |
| UX-004 | Icons and the UI kit | frontend | builder | UX-003 | Completed |
| UX-005 | Feedback, confirmations and costs | frontend | builder | UX-004 | Completed |
| UX-006 | One vocabulary | frontend | builder | UX-005 | Completed |
| UX-007 | Selection and bulk actions | frontend | builder | UX-005 | Completed |
| UX-008 | Media kit and poster frames | frontend + backend | builder | UX-004 | Completed |
| UX-009 | App shell | frontend | builder | UX-002, UX-005 | Completed |
| UX-010 | Command palette and keyboard map | frontend | builder | UX-009 | Completed |
| UX-011 | Projects home | frontend + backend | builder | UX-006, UX-007, UX-008 | Completed |
| UX-012 | New project and project settings | frontend | builder | UX-001, UX-006 | Completed |
| UX-013 | Project bar and step rail | frontend | builder | UX-006, UX-009 | Completed |
| UX-014 | Overview and "Needs you" | frontend + backend | builder | UX-008, UX-013 | Completed |
| UX-015 | Step anatomy on every step | frontend | builder | UX-013 | Completed |
| UX-016 | Run, review points and out of date | frontend + backend | builder | UX-007, UX-008, UX-015 | Completed |
| UX-017 | The review screen, with graphics | frontend | builder; **owner checkpoint** | UX-007, UX-008, UX-015 | Completed |
| UX-018 | Evidence and footage review | frontend | builder | UX-017 | Completed |
| UX-019 | Shots: storyboard and takes | frontend | builder | UX-017 | Completed |
| UX-020 | Shots: one inspector | frontend | builder | UX-012, UX-019 | Completed |
| UX-021 | Speech and recording | frontend | builder | UX-007, UX-008, UX-015 | Completed |
| UX-022 | Music and sound | frontend | builder | UX-017 | Completed |
| UX-023 | Render, thumbnail and publish | frontend | builder | UX-008, UX-012, UX-015 | Completed |
| UX-024 | Story text and mark-up | frontend (+ optional backend) | builder | UX-007, UX-012, UX-015 | Completed |
| UX-025 | Characters and environments | frontend | builder | UX-007, UX-008, UX-015 | Completed |
| UX-026 | Scenes | frontend | builder | UX-012, UX-019 | Completed |
| UX-027 | Activity and System | frontend | builder | UX-007, UX-009 | Completed |
| UX-028 | Settings | frontend | builder | UX-009, UX-012 | Completed |
| UX-029 | Lab frame and playgrounds | frontend | builder | UX-007, UX-008, UX-009 | Completed |
| UX-030 | Lab libraries | frontend + backend | builder | UX-012, UX-029 | Completed |
| UX-031 | Performance | frontend (+ optional backend) | builder; **owner agrees to any new package** | UX-016 to UX-030 | Completed |
| UX-032 | Accessibility and keyboard | frontend | builder | UX-016 to UX-030 | Deferred (owner decides later) |
| UX-033 | Classic view and final sweep | frontend | builder; **owner decides the classic view** | UX-031 (UX-032 deferred) | Completed |
| UX-034 | Owner review | **Owner** | owner; builder prepares | UX-033 | Not Started |

**Milestones.** The app is complete and usable after every phase (D-16). The milestones say what the owner notices.

| Milestone | Phases | After it, the owner notices |
|---|---|---|
| M1 Fix what hurts | UX-001, UX-002 | Nothing is lost or deleted by accident. Open steps update during a run. Each browser tab has its own title. |
| M2 Look and kit | UX-003 to UX-008 | The new look in light and dark, icons, toasts, confirmations that state the cost, the same words everywhere, multi-select where lists already had it, and new players with posters. |
| M3 Frame | UX-009 to UX-016 | The new shell, ⌘K, project cards, the new-project steps, the project bar and step rail, the Overview with "Needs you", one header per step, and clear run, review-point and out-of-date screens. |
| M4 Review at speed | UX-017 to UX-023 | One review screen, driven by the keyboard, for graphics, evidence, footage, clips and music; the storyboard; the shot inspector; speech; render and publish. |
| M5 Pre-production and app areas | UX-024 to UX-030 | Mark-up, characters, environments and scenes as workspaces; Activity, System and Settings; the labs. |
| M6 Finish | UX-031 to UX-034 | Smooth long lists, full keyboard and screen-reader use, the classic view settled, and the owner's sign-off. |

**Dependencies.** Numbers in brackets are further dependencies.

```
M1   UX-001   UX-002                       (no dependencies)

M2   UX-003 ── UX-004 ──┬── UX-005 ──┬── UX-006
                        │            └── UX-007
                        └── UX-008

M3   UX-009 (002, 005) ── UX-010
     UX-011 (006, 007, 008)            UX-012 (001, 006)
     UX-013 (006, 009) ──┬── UX-014 (008)
                         └── UX-015 ── UX-016 (007, 008)

M4   UX-017 (007, 008, 015) ──┬── UX-018
                              ├── UX-019 ── UX-020 (012)
                              └── UX-022
     UX-021 (007, 008, 015)            UX-023 (008, 012, 015)

M5   UX-024 (007, 012, 015)   UX-025 (007, 008, 015)   UX-026 (012, 019)
     UX-027 (007, 009)        UX-028 (009, 012)        UX-029 (007, 008, 009) ── UX-030 (012)

M6   UX-031, UX-032 (after M4 and M5) ── UX-033 ── UX-034
```

**Building at the same time.** These can run side by side:
- UX-001, UX-002 and UX-003;
- UX-006, UX-007 and UX-008;
- UX-011 and UX-012, next to UX-013 to UX-016;
- UX-018, UX-019 and UX-022 after UX-017, and UX-021 and UX-023 any time after UX-015;
- each M5 phase.

The exception is UX-015, which touches every step panel. While it is in progress, no other phase edits a step panel.

---

## 6. Phases

Paths start at `frontend/src/`. Component folders (`story/`, `board/`, `music/`, `common/`, `jobs/`, `settings/`, `projects/`, `bulk/`, `soundKit/` and the lab folders such as `graphicsLab/`) are in `frontend/src/components/`. Backend paths start with `backend/`.

### UX-001 — Stop losing work

**Status:** Completed (2026-12-17)

**Objective.** Fix what loses the owner's work or deletes things without asking, before anything changes how the app looks. These are small fixes in today's components. Nothing is restyled.

**Starting points.**
- **Recording:**
  - `components/common/FloatingWindow.tsx:121-132`: Escape closes the recording windows (`story/FullRecordingModal.tsx`, `story/SceneRecordingModal.tsx`).
  - `story/VoiceRecorder.tsx:68-88`: when the recorder unmounts, the recording is dropped.
  - `story/VoiceRecorder.tsx:182-188`: **Record again** throws away a take that was not sent.
- **Review points:** `story/ReviewPointPanel.tsx:50-57`. The choices live in component state. `showStep` opens another step, and on the board that unmounts the panel (`board/BoardStepDetail.tsx`, `openPanel`).
- **YouTube:**
  - `story/YouTubePublishPanel.tsx:59-67, 123-133`: the two declarations go back to their defaults when the draft gets a new version.
  - `:397`: the draft editor is keyed by the draft version, so **Draft again** wipes unsaved edits.
- **Editors:**
  - `story/SceneSection.tsx:90-94`: collapsing a scene unmounts an open editor.
  - `story/BriefEditorModal.tsx:118`: X and Escape discard the draft.
  - `story/StoryEditor.tsx`: the draft is lost when another step opens.
- **Deleting:**
  - `story/FootageReview.tsx:703-710, 828-835`: **Remove** deletes the owner's file on their own piece, but only rejects an agent's piece.
  - `story/FootageFilesSection.tsx:232`: **Remove** with no confirmation.
  - `soundKit/SoundKitRolePage.tsx:333-342`: **Drop** deletes a take and its file in one click.
- **Small bugs:**
  - `story/CharacterImagesPanel.tsx:306` and `story/LookStateImagesPanel.tsx:313`: one `redoingAngle` for every row.
  - `music/MusicTakesPanel.tsx:582-592`: Reject has `variant="default"`, so it never shows red.
  - The second **Copy** on the evidence step is clipped (`story/EvidencePanel.tsx`).
  - `board/BoardHeader.tsx:55, 83, 96, 118, 130` and the Run panel: **Stop** cancels the run without asking.
  - Players play over each other.

**Scope.**
- **Recording.**
  - While recording, or while a take waits to be sent, Escape does not close the window.
  - Closing then asks "Discard this recording?", with **Keep recording** and **Discard** (red).
  - **Record again** asks before it throws away an unsent take.
- **Review points.** The Approve and Reject choices survive opening another step and coming back. Planning decides where they live. The default is a small store keyed by project and review point, cleared when the run continues.
- **YouTube.**
  - The declarations are kept per render, not per draft version. When the render changes, a one-line notice says they were reset.
  - **Draft again** asks first when the draft editor has unsaved edits.
- **Unsaved drafts.** Build a minimal `useUnsavedChanges(dirty)`: React Router's `useBlocker` plus `beforeunload`. Apply it to:
  - the story editor;
  - the brief editor (X and Escape ask when something changed);
  - open editors inside `SceneSection`, where collapsing a scene with a changed editor asks first;
  - the YouTube draft editor.

  UX-012 later builds `FormShell` on this hook.
- **Deleting.**
  - Footage review: the owner's own piece gets **Delete file…** (red), with a confirmation that names the file. An agent's piece gets **Reject**. No label covers both.
  - The owner's footage file list: **Remove** asks first and names the file.
  - Sound kit: **Drop** asks: "Delete this take and its file? This cannot be undone."
- **Small bugs.**
  - The redo spinner shows only on the row and angle being redone.
  - Music Reject is red.
  - The Copy button is not clipped.
- **One player at a time.** A small media coordinator: a document-level `play` listener pauses every other audio and video element. Members of one synced group, such as the graphics lab's `useSyncedVideos`, carry the same `data-media-group` attribute and are not paused. UX-008 later moves the coordinator into the media kit.
- **Stop asks.** "Stop the run?", with one line on what stops and what is kept. Planning words it from what the cancel endpoint does.

**Out of scope.** Restyling, new screens, moving any of these controls.

**Depends on.** None.

**Done when.**
- **Each bug** is shown happening before the fix and gone after it, on project 98 or a small test project. The Completion notes say how each was checked.
- **Recording:** Escape during a recording does not lose it, and closing asks. The check uses Chromium's fake microphone (`--use-fake-device-for-media-stream`) on a test project.
- **Review points:** opening a target and coming back keeps the choices. If no run waits at a review point, Planning finds a free way to reach one on a test project. Otherwise the check waits for the owner's next real run, and the notes say so.
- **Editors:** leaving the story, brief or scene editor with changes asks first. Leaving without changes does not.
- **Deleting:** no file or take is deleted without a confirmation that names it. Every check presses **Cancel**, and nothing real is deleted.
- **Players:** starting a second player pauses the first on Music takes and on Speech. The graphics lab's synced players still play together.
- The standard checks pass.

**Completion checklist.**
- [x] Recording: the Escape guard, the close confirmation, the Record again confirmation
- [x] Review-point choices kept
- [x] YouTube declarations per render; the Draft again guard
- [x] `useUnsavedChanges` on the story, brief, scene and YouTube draft editors
- [x] Footage Delete file… and Reject; the files-list confirmation; the sound kit Drop confirmation
- [x] `redoingAngle`, Music Reject colour, the Copy button
- [x] One player at a time
- [x] Stop asks first
- [x] Standard checks; how each fix was checked

**Completion notes.**

*What was built (all frontend, no backend change, no new package).*
- **Confirmations, plain Mantine for now.** `components/common/confirm.ts` (`askConfirm(options): Promise<boolean>`, `ConfirmOptions` with `title`, `body`, `confirmLabel`, `cancelLabel`, `destructive`) and `components/common/ConfirmDialogHost.tsx`, mounted once in `main.tsx` (z-index 1000, above the floating recording windows). A red question starts with focus on the safe button. UX-005 replaces it with `confirmAction` on `@mantine/modals`.
- **Leave guard.** `hooks/useUnsavedChanges.ts`: `useUnsavedChanges(dirty, prompt?)`, `useUnsavedDraft(draft)` (dirty while the draft differs from its first value), scopes (`UnsavedScopeContext`, `useNewUnsavedScope(kind)`, `useScopeHasUnsavedChanges`, `hasUnsavedChanges(within)`, `hasUnsavedChangesInSiblings`, `confirmDiscardChanges(within)`), `DISCARD_CHANGES`. A router allows only one blocker (react-router warns "A router only supports one blocker at a time"), so editors only register in a small store and one `components/common/UnsavedChangesGuard.tsx` in `AppLayout` runs `useBlocker` (blocks a change of path or search, Back included) and `beforeunload`. Applied to `StoryEditor` (`StoryDraft`), `BriefEditorModal` (X and Escape ask; Cancel discards on purpose), `YouTubeDraftEditor`, and the editors that open inside a scene: `ShotDefinitionEditor`, `ShotPromptEditor` (shot prompts and takes), `ShotReferencesEditor`, plus `ShotPlanEditor` (same family, its row has its own toggle).
- **Scenes.** `SceneSection` gives its content a `"scene"` scope: hiding a scene with a changed editor asks, and so does opening another scene of the same list (one scene open at a time closes it). `CollapsiblePanel` (classic view) gives each panel its own scope, so scenes of different panels do not count as siblings, and its Close asks too.
- **Recording.** `VoiceRecorder` registers "recording or holding an unsent take" with the guard (prompt `DISCARD_RECORDING` in `story/recordingPrompts.ts`); **Record again** asks with `RECORD_AGAIN` when a take waits. `FloatingWindow` gained `confirmClose`: while something inside its scope is unsaved, Escape does nothing and the close button asks "Discard this recording?" (**Keep recording** / **Discard**, red). Used by `FullRecordingModal` and `SceneRecordingModal`; `PatchRecordingModal` (a Mantine Modal) does the same with `closeOnEscape`/`closeOnClickOutside` off while it holds a take.
- **Review points.** `story/reviewChoices.ts`: a module store keyed by `reviewChoicesKey(projectId, runJobId, reviewKey, sceneId)`; `ReviewPointPanel` takes `choicesKey`, and `onContinue(rejected, done)` clears the entry once the continue (or scene answer) succeeds. The choices live for the tab (a reload starts from "everything approved").
- **YouTube.** The declarations are kept per render (`renderKey`: `render-N`, or `rendering-<job id>` for the render being made); another render starts at the defaults and shows "Your answers were for another render, so they are back to the defaults for this one." **Draft again** with unsaved edits asks ("Discard your edits and draft again?"); switching the render with edits asks; the editor is keyed by render and version; `YouTubeDraftEditor` reports "not dirty" when it unmounts (a stale `dirty` could block Upload).
- **Deleting.** `story/footageDelete.ts` `confirmDeleteOwnFootage({kind, credit, markText})`. Footage review, "Shown on video": the owner's file has **Delete file…** (light red) with "Delete your video? Your video, credited to "…", comes off the mark "…" and out of the video…"; an agent's piece has **Reject**. The owner's file list (`FootageFilesSection`, inside `FootageMarkCard`, now given `markText`) has the same **Delete file…** and question. Sound kit **Drop** asks "Delete take 40 and its file? … This cannot be undone." (**Delete take**, red).
- **Small bugs.** `CharacterImagesPanel` and `LookStateImagesPanel` pass `redoingAngle` only to the row whose look is being redone. Music **Reject** is `variant="light" color="red"`. `CopyLine` in `EvidencePanel` and `FootagePanel` (same bug) gives the text `flex: 1` and the button `flexShrink: 0`.
- **One player at a time.** `src/mediaCoordinator.ts` (`installMediaCoordinator()` in `main.tsx`, `MEDIA_GROUP_ATTRIBUTE`): a capturing document `play` listener pauses every other playing `audio`/`video` unless both carry the same `data-media-group`. `graphicsLab/useSyncedVideos.ts` tags its videos and voice with a `useId()` group, so the graphics lab and the project graphics step keep playing together.
- **Stop asks.** `story/stopRun.ts` `STOP_RUN`: "Stop the run? The run ends here and the jobs it queued that have not started are cancelled. A job already working finishes, and everything made so far is kept." (**Keep running** / **Stop the run**, red), from what `POST /api/jobs/{id}/cancel` does for a pipeline run (`cancel_queued_children`). Used by the four Stop buttons of `BoardHeader` and the one in `StoryPipelinePanel`.

*Planning decides, settled.*
- Review-point choices: the default, a small store keyed by project, run and review point (and scene), cleared when the run continues.
- Stop wording: from the cancel endpoint, as above. Stop is red because it ends the run and cancels queued work.
- Owner delegated: decided the footage files list's **Remove** becomes **Delete file…** (red) like the review's, because it is the same endpoint and the same loss; one label for one action (§4.11 "Delete…").
- Owner delegated: decided the confirmations go through one small imperative helper now (`askConfirm`) rather than per-panel Modals, so UX-005 swaps one implementation.
- Owner delegated: decided the review-point check reaches a review point for free by faking the two GET responses in the browser (below), instead of waiting for a real run.

*Done differently.*
- The plan says the footage **Remove** "deletes the owner's file". The backend (`footage_files.remove_file` → `footage_decisions.remove_item`) rejects the file and takes it off the mark; the stored file stays on disk. The app offers no way back, so the UI treats it as a delete; the question says the file "comes off the mark and out of the video. To use it again, add the file again", not that it is erased.
- Audio made with `new Audio()` outside the page (`VoicePreviewButton`) is not seen by the coordinator; UX-008's media kit covers it.
- Also guarded (same mechanism, small): the YouTube render switch, the classic view's panel Close, `ShotPlanEditor`.

*How each fix was checked* (Playwright, Chromium, project 98 unless named; scripts and logs in `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-001/` — `check_record.py`, `check_editors.py`, `check_rest.py`, `checks/*_log.txt`). In `check_rest.py` every non-GET API request is aborted in the browser, so nothing reached the server; the other two scripts made no write (logged). Before the fixes, each bug was confirmed from the code at the lines the plan names and, for the Copy button, in the "before" screenshot (`before/evidence.png`, "Co|").
- Recording, with `--use-fake-device-for-media-stream` on project 98's "Record the whole video" window (its reading texts were already made; no job started): Escape while recording and with an unsent take leaves the window open; the close button asks; **Keep recording** keeps it; **Record again** asks and **Keep this take** keeps it; opening another step asks and **Keep recording** stays; **Discard** closes; with nothing recorded Escape still closes at once. Nothing was sent.
- Editors: the story (Write tab), a graphic brief (graphic briefs step) and a shot definition inside a scene: with no change, leaving/Escape/hiding does not ask; with a change, opening another step, Back, Escape, X, hiding the scene and opening another scene all ask; **Keep editing** keeps the text; **Discard changes** goes on. Nothing was saved.
- Review points: the board and story-pipeline GETs were faked in the browser to show a run waiting at "images" with two targets; Reject on one, **Show** opened Draw the characters, coming back kept Reject and "Remake 1 rejected and review again".
- Stop: on the same faked run, both Stop buttons (board header and run panel) ask; **Keep running** sends no cancel.
- YouTube, project 91 (three renders): Made for kids Yes on render 3, render 2 shows No and the reset line, back on render 3 Yes is kept; **Draft again** with an edited title asks and **Keep editing** keeps it; leaving the step asks; after **Undo changes** leaving does not ask. Nothing was saved or started.
- Deleting, project 92 (the only project with an owner file): footage review and the mark's file list both show **Delete file…** and a question naming the video, its credit and the mark; Cancel pressed. Sound kit Drop asks, naming take 40; Cancel pressed. Nothing was deleted.
- Redo: project 100's look-and-state images, with its one look duplicated in the browser into two rows: pressing one Redo (request held, then aborted in the browser) spins exactly one button (before: both rows' same angle).
- Music Reject computes red (`rgb(201, 42, 42)` on light red). Both evidence Copy buttons are 60 px wide and not clipped.
- Players: on Music takes (48 players) and Speech (16), starting a second player pauses the first. On the graphics step, a running unrelated voice is paused when a graphic's Play starts, and that graphic's video and voice (one `data-media-group`) both play.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, every service healthy; no console errors on the touched pages; the classic view, Projects, Activity, Settings and the Lab open.

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-001/before/`. After: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-001/after/`. Checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-001/checks/`.

---

### UX-002 — Live updates and page titles

**Status:** Completed (2026-12-17)

**Objective.** The open step follows a run without anyone pressing Refresh, and every browser tab says where it is.

**Starting points.**
- `api/pipelineBoard.ts:98-101`: a change of the activity revision reloads only the board.
- `queryClient.ts` (`staleTime: 20_000`, `refetchOnWindowFocus: false`) and `api/polling.ts`.
- `hooks/useRefreshAll.ts` and the header's **Refresh** in `components/AppLayout.tsx`.
- The 17 "Press Refresh" texts. Nine are outside the labs: `pages/PipelineBoardPage.tsx`, `pages/ProjectPage.tsx`, `pages/ProjectsPage.tsx`, `pages/ProjectSettingsPage.tsx`, `pages/ActivityPage.tsx`, `pages/SettingsPage.tsx`, `components/settings/`, `components/jobs/`. Eight are in the labs.
- Every page has the same tab title.

**Scope.**
- **Project live updates.**
  - `useProjectLiveUpdates(projectId)` is mounted once by the project page, both the board and the classic view.
  - When the revision changes, it invalidates the queries under `["projects", id]`, apart from the activity query itself. TanStack reloads only mounted queries.
  - It replaces the board-only reload in `usePipelineBoard`.
- **Measure the cost** on the heaviest open step (Clips on project 94). Trigger one invalidation by hand in the browser and count the requests. Planning sets a limit; the default is at most 10 requests per revision change. Above the limit, the hook narrows what it reloads.
- **No "Press Refresh."** Each of the 17 places shows the error and a **Try again** button that refetches the query that failed. UX-005 restyles these as `ErrorState`. The header's Refresh stays until UX-009 moves it into the help menu.
- **Page titles.** `usePageTitle(...parts)` gives `Step · Project — Vision AI STD`. It applies to Projects, the project (Overview or the step's label), Project settings, Activity, Lab (the tab), Settings (the tab) and Not found.

**Out of scope.** Any visual change. Toasts when a job finishes (UX-005 decides).

**Depends on.** None.

**Done when.**
- A free change made in a second tab appears in the first tab's open step within one poll, with nothing pressed. Planning picks a change that moves the activity revision on a test project.
- `grep -ri "press refresh"` finds nothing in `frontend/src`.
- A revision change reloads only mounted queries. The Completion notes give the request counts measured.
- Every page has its own tab title.
- The standard checks pass.

**Completion checklist.**
- [x] `useProjectLiveUpdates` on the board and the classic view
- [x] Request counts measured and within the limit
- [x] The 17 "Press Refresh" texts replaced by Try again (labelled **Retry**, see below)
- [x] `usePageTitle` on every page
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).*
- **Live updates.** `hooks/useProjectLiveUpdates.ts`: `useProjectLiveUpdates(projectId)` uses `useProjectActivity` (unchanged: every 3 s while a job is queued, running or paused or a run is active, every 30 s otherwise). When the activity revision differs from the one it saw last, it calls `invalidateQueries` with the predicate `isLiveProjectQuery(query, projectId)` (every key under `["projects", id, …]`, the project itself included, apart from `["projects", id, "activity"]`) and `cancelRefetch: false`, so a request already on its way is not started over. TanStack refetches only the mounted queries and marks the others stale. The first revision a mount sees is only remembered. Mounted once in `pages/PipelineBoardPage.tsx` and once in `pages/ProjectPage.tsx` (classic view). `usePipelineBoard` (`api/pipelineBoard.ts`) is now a plain query: its own revision-compare reload is gone, the hook reloads the board with the rest. §4.12 updated (only the activity query is left out).
- **No "Press Refresh."** `components/common/LoadError.tsx` (`LoadError({ title, error, onRetry, retrying, extra })`): the red Alert with the readable message and a **Retry** button that calls the failed query's `refetch` and spins while it runs. It replaces all 17 texts: `PipelineBoardPage` (project, and the board with "You can also use the classic view."), `ProjectPage`, `ProjectsPage`, `ProjectSettingsPage`, `ActivityPage`, `SettingsPage`, `settings/ContractSection`, `jobs/JobDetailDrawer`, and in the labs `lab/ImageLabPanel`, `lab/LabLibraryDrawer` (its local `LoadError`, used five times, is replaced by the shared one), `musicLab/MusicTrialsPanel`, `musicLab/MusicLabRunList`, `videoLab/VideoLabRunList`, `imageLab/ReferenceTray` (two), `imageLab/LabHistory`. UX-005 swaps `LoadError` for `ErrorState`. The header's **Refresh** stays (UX-009).
- **Page titles.** `hooks/usePageTitle.ts`: `usePageTitle(...parts)` and `pageTitle(...parts)` give `Part · Part — Vision AI STD`; parts not known yet are left out, and leaving a page puts back "Vision AI STD". Titles: "Projects", "Overview · {project}" (board with no step open), "{step label} · {project}" (board step labels, or the workspace item's label: "Story text", "Cast"…), "Classic view · {project}", "Project settings · {project}", "Project not found" (the three project pages), "Activity", "{tab} · Lab", "{tab} · Settings", "Not found", and "Unexpected error" (`RouteError`).

*Planning decides, settled.*
- Request limit: the default, at most 10 requests per revision change. Measured (below) at 2 to 8, so the hook does not narrow what it reloads.
- The second-tab change: a throwaway test project ("UX-002 live check", id 101) with its Story text step open in tab 1; tab 2 saved a new story text (`PATCH /api/projects/101`, a free write that moves the revision). The project was deleted afterwards (`POST /api/projects/101/delete`, 204).
- Owner delegated: decided the button says **Retry**, not "Try again", because §4.11 and Appendix C make **Retry** the one word for "run again after a failure" and UX-005's `ErrorState` uses it.
- Owner delegated: decided the board is not excluded from the invalidation (§4.12 said "activity and board are left out, so they do not loop"): the trigger is only the activity revision, so reloading the board cannot loop, and the phase says the hook replaces the board's own reload. §4.12 updated.
- Owner delegated: decided the titles for pages the plan did not word: "Classic view · {project}", "Project not found", "Unexpected error".

*Request counts* (one revision change, made by changing the activity answer's revision in the browser; every non-GET aborted; the activity request itself not counted; `measure.py`, `measure_1.json`, `measure_2.txt`):
- Clips (`/projects/94/pipeline/shot_generation`, the heaviest step): **7**: the project, the board, `shot-takes`, `scene-renders`, `shot-definitions`, `shot-prompts`, `story-pipeline`. Server time about 2.6 s in all, most of it the board (about 1 s, which already reloaded on every change before) and `scene-renders` (0.7 s).
- Board with no step open (94): 2. Classic view (94, default panels): 8. On 98: graphics 4, evidence 4, footage 4, music takes 5, speech 5, run 4.

*How it was checked.*
- Live update: tab 1 showed the new text **27.1 s** after tab 2 saved it (within one 30 s idle poll), with nothing pressed (`check_live.py`, `checks/check_live_log.txt`, `checks/live_before.png`, `checks/live_after.png`).
- Retry: the projects list, the board, the jobs list, the settings and the Video lab runs were made to fail in the browser (500 with a detail); each showed the message and one **Retry**; with the request let through, Retry cleared the error (`check_retry.py`, `checks/check_retry_log.txt`, `checks/error_*.png`).
- `grep -ri "press refresh" frontend/src` finds nothing.
- Titles read from 12 pages in the after set (`after/report.json`); before, every page said "Vision AI STD".
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, every service healthy; no new console errors (the 5 on `/projects/999999` are the expected 404s, the same before).

*Done differently / for later phases.*
- An editor keyed by its saved data (the story editor's `key={saved}`, the settings form's `settingsKey`) now remounts when that data changes elsewhere during a session, as it already did after Refresh. Jobs do not write those fields, so it only matters when the same text is changed in two tabs. UX-012's `FormShell` should keep an unsaved draft over a remote change.

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-002/before/`. After: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-002/after/`. Checks and scripts: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-002/` and its `checks/`.

---

### UX-003 — Theme, type and dark mode

**Status:** Completed

**Objective.** The visual language of §4.1 and the component defaults of §4.2, as one Mantine theme in light and dark. This phase adds the font, the stage colour, a gallery page where the owner approves the look, and the screenshot tool every later phase uses.

**Starting points.**
- `main.tsx` renders a bare `<MantineProvider>`.
- `index.html`.
- The 8 hard-coded hex colours (`grep -rnE "#[0-9a-fA-F]{3,8}\b" frontend/src --include='*.tsx'`).
- Fixed light colours in props: `bg="gray.0"`, `c="black"`, `"white"`.
- `frontend/package.json`.
- `tools/evidence-capture/.venv` (Playwright and Chromium, for the screenshot tool).

**Scope.**
- **Packages:** `@fontsource-variable/inter` (D-3).
- **Theme** (`frontend/src/ui/theme/`):
  - `createTheme` with `primaryColor: "iris"`, the iris and dark ramps, the fonts, `headings`, `fontSizes`, `lineHeights`, `spacing`, `radius` (`defaultRadius: "md"`) and `shadows`;
  - the `components` defaults of §4.2, with sentence-case badges;
  - CSS variables for canvas, surface, raised, hover, border, muted, faint and stage in both schemes, through `cssVariablesResolver`.
- **Light and dark:**
  - `defaultColorScheme="auto"`, with `ColorSchemeScript` in `index.html` so the page never flashes the wrong theme;
  - a temporary theme switch in today's header (UX-009 moves it).
- **Global CSS:** the canvas background, the `:focus-visible` ring, a `tabular-nums` class, and reduced motion.
- **Dark mode on every page:** replace the hard-coded colours and fixed light props with tokens. Open every page of Appendix B in dark mode and fix what is unreadable.
- **`/dev/ui` gallery:** a route that is not in the sidebar. It shows the colour ramps, surfaces, type scale, spacing, radius and every Mantine component the app uses, in light and dark. Later phases add their components to it.
- **Screenshot tool** (`tools/ui-screens/`):
  - The rules are those of §4.19. Read-only navigation over the page list of Appendix B, at 1440 × 900 and 1100 × 800, in light and dark (through `color_scheme` emulation).
  - Output goes to `tools/ui-screens/out/<date>-<label>/`, which is git-ignored, with a `metrics.json` (page height, and counts of buttons, alerts, badges, media and characters).
  - A README says how to run it.

**Owner checkpoint.** The owner looks at `/dev/ui`, and at the after screenshots of Projects, the board with Graphics open, Music takes, Activity and Settings, in both themes. They approve or adjust the brand colour, the body size and the density. Any change is made before the phase completes.

**Out of scope.** Icons (UX-004). Layout changes. Panel changes beyond what dark mode needs.

**Depends on.** None.

**Done when.**
- The app follows the system theme. The switch works, is remembered, and causes no flash on load.
- No hard-coded colour remains outside `ui/theme/`, except computed geometry (grep in the notes).
- Every page in Appendix B reads well in dark mode, as the screenshot set shows.
- No badge is in capitals.
- The owner approved the look.
- `tools/ui-screens` makes a full set in both themes and both sizes.
- The standard checks pass.

**Completion checklist.**
- [x] Font package; theme with tokens, ramps and component defaults
- [x] Light, dark and auto; no flash; temporary switch
- [x] Global CSS
- [x] Hard-coded colours replaced; dark-mode pass over every page
- [x] `/dev/ui` gallery
- [x] `tools/ui-screens` with README; first full set taken
- [x] Owner checkpoint answered
- [x] Standard checks

**Completion notes.**

*What was built.*
- **Package:** `@fontsource-variable/inter` (D-3), imported in `main.tsx`; the font is bundled (no CDN).
- **Theme** in `frontend/src/ui/theme/`: `theme.ts` (`createTheme`: `primaryColor: "iris"`, `primaryShade` 6 in both schemes, the `iris`, `gray` and `dark` ramps of `colors.ts`, Inter and the system monospace, headings h2 24/32 page title, h4 18/26 section, h5 15/22 card, all 600; `fontSizes` 12/13/14/16/18; `lineHeights`; `spacing` 8/12/16/24/32; `radius` 4/6/8/12/16 with `defaultRadius: "md"`; light `shadows`; `respectReducedMotion`; `autoContrast`; the §4.2 `components` defaults), `cssVariables.ts` (`cssVariablesResolver`: the `--app-*` tokens in both schemes, Mantine's body, text, dimmed, placeholder, default and border variables pointed at them, readable `-text` and `-light` variants per colour, dark outlines), `components.module.css` (what props cannot set: 32 px controls, sentence-case 12 px badges, the raised surface for menus, popovers, modals and drawers, table header and tabular numbers, 32 px nav rows, 12 px input descriptions, the dark segmented control), `tokens.ts` (`tokens.canvas … tokens.stage`, `tokens.brand`, and `tint(color, percent)` for overlays), `global.css` (the canvas, the `:focus-visible` ring for every element including Mantine's, a `tabular-nums` class, an `app-stage` class, reduced motion, sticky table headers inside scroll containers) and `index.ts`. Mantine's CSS is now loaded as `@mantine/core/styles.layer.css`, so the theme's CSS overrides it without specificity fights.
- **Light, dark, auto:** `MantineProvider` with `defaultColorScheme="auto"`; Mantine's colour-scheme script is inlined in `index.html` (same key, default `auto`) with `<meta name="color-scheme">`; `ui/ColorSchemeSwitch.tsx` (System / Light / Dark, a `SegmentedControl`) in today's header, left of Refresh (UX-009 moves it).
- **Dark-mode pass:** every hard-coded colour in `frontend/src` became a token or a theme colour: picture and video backgrounds → `tokens.stage` (29 places); `c="yellow.8"`, `orange.8`, `red.8`, `blue.7/8` → the plain colour, whose `-text` variable is readable in both schemes; selection borders → `tokens.brand`; wells (`bg` gray 0) → `tokens.canvas`; highlights (`AvMarkedText`, `SoundbiteClipPanel`, `EvidenceReview`) → `-light` variants or `tint()`; timelines and tracks (`FootageReview` on the stage, `SoundbitePlayer`, `MixBar`) → tokens; the `BoundaryCutModal` waveform canvas reads `--mantine-color-blue-light` and `--app-faint` and redraws when the scheme changes; `CalloutGraphicsCard`'s mid-gray → `tokens.stageNeutral`. 190 explicit `radius="md"` on `Paper` were dropped so cards take the theme's `lg`.
- **Gallery:** `/dev/ui` (lazy route in `router.tsx`, not in the sidebar): `ui/gallery/DevUiPage.tsx` with `GallerySection`/`Specimen` (`GallerySection.tsx`), `ThemeSections.tsx` (ramps, surface tokens with both values, meaning colours, type roles, sizes, spacing, radius, shadow, the stage) and `ComponentSections.tsx` (buttons with loading and disabled, action icons, badges, every input with description, error and disabled, checkbox, radio, switch, slider, segmented control, tabs, table, nav rows, list, stepper, pagination, cards, accordion, collapse, alerts, loaders, skeleton, progress, an empty state, tooltip, menu, popover, hover card, modal, drawer, kbd, code, avatar, scroll area). Its own theme switch at the top; the screenshot set shows it in both themes.
- **Screenshot tool:** `tools/ui-screens/shoot.py` + `README.md` + `.gitignore` (`out/`). Read-only: every non-GET request is aborted in the browser. Pages: Projects, Activity, Settings, `/dev/ui`, not found, the nine Lab tabs, and for projects 94 and 98 the board, settings, classic view, six project items and every step (read from `GET /api/projects/{id}/pipeline-board`): 126 pages. 1440 × 900 and 1100 × 800, light and dark through `color_scheme` emulation, the four variants side by side. `metrics.json`: height, buttons, alerts, badges, media, characters, title, scheme, console errors, and with `--contrast` the text under 3:1 against its background.

*Grep for hard-coded colours* (`grep -rnE "#[0-9a-fA-F]{3,8}\b|rgba?\(|\"(white|black)\"" frontend/src --include='*.ts*'`, outside `ui/theme/` and `schema.d.ts`): only `story/calloutPlanView.ts` (`#FFB300`, `#E5484D`, `#2FB344`: the fixed role colours drawn into the rendered video, E-18, which must match the renderer; content, not UI) and a comment in `GraphicsMotionEvents.tsx` (`pop #17`). `index.html` holds no colour.

*Planning decides and the owner checkpoint, settled.*
- Owner delegated: decided the look is approved after judging `/dev/ui` and the after set of Projects, the board with Graphics open, Music takes, Activity and Settings in both themes and both sizes, with these adjustments to the §4.1 starting values (§4.1 and §4.2 updated):
  - brand: kept `#5B5BD6`; in dark, filled buttons also use shade 6 (shade 5 `#7477E4` gave white text 3.9:1), and links and the focus ring use shade 4 `#8C90EE`;
  - body size: kept 14 px; input descriptions raised from Mantine's 11 px to 12 px;
  - density: kept 32 px controls; table rows 40 px with `verticalSpacing` 10 px (the plan's `sm` would be 46 px with this spacing scale);
  - badges and alerts: pale shade-0 fills with dark text in light, 14 % tints with shade-3 text in dark (Mantine 9's defaults gave saturated light fills and near-white text in dark, which lost the meaning colour);
  - card radius 12 px (`lg`), as planned.
- Owner delegated: decided the theme switch is a three-way **System / Light / Dark** text control, because icons arrive in UX-004 and Unicode stand-ins are not allowed (D-2).
- Owner delegated: decided `Paper` gets only `radius="lg"` from the theme, not `withBorder` and `p`, because Modal and Drawer draw their content with Paper (a default padding and border reached every dialog). Every card already passes both.
- Owner delegated: decided sticky table headers sit below the app header (`--app-shell-header-offset`) and at the top of a scroll container (`Table.ScrollContainer`, `ScrollArea`); without the second rule the Activity jobs header covered its first row.
- Owner delegated: decided pictures in the labs and steps (2:3 and 16:9 frames that were gray 1) sit on the stage (D-4), and the callout graphics preview keeps a mid-gray `--app-stage-neutral`, so both light and dark marks of a transparent graphic show.

*Done differently.*
- The screenshot tool also has `--contrast`, `--only`, `--full` and `--base` (a dev server), beyond the plan; the README lists them.
- The step rail and a few panel section labels still use `tt="uppercase"` with weight 700 (Label role is 600, 0.04 em): left to UX-013 and UX-015, which rebuild them. No badge is in capitals (the theme sets `text-transform: none`).

*How it was checked.*
- Theme switch (`checks/check_scheme_log.txt`, only the switch was clicked): with the system light, then dark, the first scheme attribute already matches the system; choosing the other theme changes it and stores it; after a reload the attribute and the html background at the first animation frame are the chosen theme (no flash; the script runs in `<head>` before the render-blocking CSS); **System** returns to `auto`.
- Overlays on `/dev/ui` (menu, popover, tooltip, modal, drawer, keyboard focus ring) in both themes: `checks/*.png`.
- Contrast: `--contrast` over all 126 pages (full height) in both themes found no text under 3:1 (the detector was first checked against injected low-contrast text).
- The final after set on the production build: 504 pictures (126 pages × 2 themes × 2 sizes), no failed page, no console error, every dark picture drawn in the dark scheme, and no text under 3:1.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, every service healthy. Console errors on the production build: none new (the dev server showed React duplicate-key warnings on render, scene render, out of date and YouTube, which exist before this phase and do not appear in production).

*Screenshots.* Before (light, 1440 × 900, all 126 pages): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-003/before/`. After (full set, both themes, both sizes, with `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-003/after/`. Iterations and checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-003/iter*/`, `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-003/checks/`.

---

### UX-004 — Icons and the UI kit

**Status:** Completed

**Objective.** Tabler icons replace every Unicode stand-in, and the small shared parts that later phases build with exist in `frontend/src/ui/`, each one shown on `/dev/ui`.

**Starting points.**
- The 19 places that use ← ↗ ⚠ ✓ ▶ × as icons.
- `components/common/`.
- The copied helpers, each written three times: seconds and humanised times, recording file types, and the `Thumbnail` components in the shot panels.
- `format.ts`.

**Scope.**
- **Icons:** `@tabler/icons-react` (D-2), and `ui/icons.ts`, which names one icon per concept from §4.3 (`Icons.generate`, `Icons.paid`…). Changing a concept's icon is then one edit. The 19 Unicode icons are replaced.
- **Kit**, in `ui/`. Each part is on `/dev/ui` with its states:
  - `PageHeader` (title, one-line description, actions, back link) and `SectionHeader`;
  - `InfoHint`: ⓘ with a Markdown popover;
  - `EmptyState`: icon, sentence, action;
  - `IconAction`: an ActionIcon with its tooltip and `aria-label` in one part;
  - `Disclosure`: one expander, with a count, to replace the five styles over time;
  - `KeyValueList` for technical facts;
  - `CopyField`: a path or prompt with a copy icon, never clipped;
  - `SplitButton`;
  - `ShortcutHint` (Kbd);
  - `TimeAgo`;
  - `FilterChips` with counts;
  - `useUrlState`, typed search parameters for filters, the open item and tabs.
- **Helpers:** the time formats of §4.11 in `format.ts`. The copied helpers are merged into one each.

**Out of scope.** Using the kit inside panels, beyond the icons and helpers. Later phases adopt it.

**Depends on.** UX-003.

**Done when.**
- No Unicode character serves as an icon (grep).
- Every kit part is on `/dev/ui`, in both themes and in the states that apply.
- The copied helpers exist once.
- The standard checks pass.

**Completion checklist.**
- [x] Icon package, `ui/icons.ts`, 19 replacements
- [x] Kit parts on `/dev/ui`
- [x] `format.ts` time helpers; copied helpers merged
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change).*
- **Package:** `@tabler/icons-react` ^3.59 (D-2). Named imports only, so only the icons used are bundled.
- **Icons** (`ui/icons.ts`): `Icons` maps one Tabler icon to each concept of §4.3, plus the §4.11 status icons by key (`Icons.done`, `Icons.needsYou`…) and the concepts the app already showed (`info`, `back`, `external`, `previous`/`next`, `collapsed`/`expanded`, `menu`, `remove`, `moveUp`…; §4.3 updated). `ICON_SIZE` (`badge` 12, `inline` 14, `button` 16, `nav` 18, `header` 20), `AppIcon`, `IconConcept`. The 1.75 stroke is set once in `ui/theme/global.css` (`.tabler-icon`), with `.app-spin` for the running icon.
- **Unicode icons replaced** (all of them, 29 spots in 24 files, the plan's 19 plus the ASCII and escaped ones found by the grep): `AppLayout` Demo (external icon), `BackendStatus` and `JobStatusBadge` (warning icon), six back links (`ProjectPage`, `PipelineBoardPage`, `ProjectSettingsPage`, `SoundKitRolePage`, `GraphicsRunPage`, `GraphicsTrialSummary` now use `BackLink`), `GraphicsPlaybackBar` (Play/Pause, frame and beat with chevrons), `GraphicsMotionEvents` (chevron, `aria-expanded`), `ChatList` (dots), the four "✓ Reviewed / Decided" badges (`GraphicBriefsPanel`, `GraphicsPanel`, `GraphicReview`, `DecisionReview`: badge icon), `ThumbnailStudio` ("4 new ideas" menu chevron), `BriefEditorModal` (move up/down), `ShotReferencesEditor` (move earlier/later, written as `\u2190`/`\u2192` escapes), `LooksAndStatesPanel` (`&rarr;`), `ThumbnailIdeaEditor` (×) and `ReferenceTray` ("x") as `IconAction` with `Icons.remove`, `SettingRow` ("i" in a serif font) as the info icon; the gallery's "···". The grep `[←→↗↑↓⚠✓✔✕✖▶►▸▾◀⋯ⓘ]`, `&rarr;` and friends and `\u219x` over `frontend/src` now finds only the arrow legends of keys in `ui/shortcuts.ts` (key caps, not icons); `×` remains only as text ("1920 × 1080", "tick ×6").
- **Kit** in `ui/` (all exported from `ui/index.ts`, styles in `ui/kit.module.css`, tokens only):
  - `PageHeader` (back, icon, title, badge, `info`, one-line description, actions, `loading` skeleton) and `SectionHeader` (`level` section 18/26 or card 15/22, count, badge, info, actions); `BackLink` (a link with `to` or a button with `onClick`).
  - `InfoHint`: the info mark (an `ActionIcon` with tooltip) opening a Markdown popover; `MarkdownText` moved here from `chatLab/` with a `compact` variant.
  - `EmptyState` (icon in a soft circle, sentence, description, action; `size` sm/md; `framed` dashed on the canvas).
  - `IconAction`: ActionIcon + Tooltip + `aria-label` from one `label`; gray unless a colour is given; `disabledReason` (disabled is marked with `data-disabled`, so the tooltip still shows); works as a `Menu.Target`.
  - `Disclosure`: chevron, label, count pill; 180 ms; controlled or not; disabled at count 0; `aria-expanded`/`aria-controls`.
  - `KeyValueList` (`<dl>` grid, mono values, faint "None", `loading` skeleton rows); `CopyField` (wraps with `overflow-wrap: anywhere`, never clipped; copy icon turns to a check; `maxHeight` scroll for prompts; empty text).
  - `SplitButton` (Button.Group, menu items with icon, description, disabled; loading and disabled lock the menu).
  - `ShortcutHint` with `ui/shortcuts.ts` (`shortcutKeys`, `shortcutText`, `keyName`: "mod+k", "shift+?", sequences "g p"; ⌘ on a Mac, Ctrl elsewhere).
  - `TimeAgo` (relative, exact time in a tooltip, `<time dateTime>`, `prefix`, `fallback`) on `useNow` (one shared 5 s timer through `useSyncExternalStore`).
  - `FilterChips` (single as a radiogroup or `multiple` with `aria-pressed`; counts; `hideEmpty`, `loading`, `disabled`).
  - `useUrlState(schema, {history})` and `useUrlParam(name, codec)` with `urlParam.string/oneOf/listOf/id/page/flag`: values equal to the default leave the address, unknown values give the default, other parameters are kept; `replace` by default, `push` per call.
- **Gallery:** `ui/gallery/KitSections.tsx` adds Icons (every concept, sizes, in use), Headers, Hints and disclosure, Empty states, Icon actions, Facts and times (with the `format.ts` outputs) and Filters (bound to the address with `useUrlState`) to `/dev/ui`; the old action-icon and empty specimens use the kit.
- **`format.ts`** (§4.11): `formatClock` (m:ss, h:mm:ss from an hour), `formatClockTenths` (m:ss.s), `formatClockRange` (0:12–0:17), `formatSeconds(value, digits)` ("2.33 s"), `formatDuration` ("1 min 20 s"), `formatRelative` ("just now", "40 s ago", "12 min ago", "3 h ago", "yesterday", "4 days ago", then "7 Nov"; a time up to a minute ahead is "just now"), and `formatBytes` now goes up to GB.
- **Copied helpers merged:**
  - m:ss: `musicPlanView.formatSeconds` (7 importers), `calloutPlanView.formatClock`, `CalloutGraphicsCard.formatClock`, `FullRecordingPanel.formatLength`, `VoiceRecorder.formatTime` → `formatClock`.
  - seconds: `seconds()` in `SceneTimelineView`, `SoundbiteClipPanel`, `GenerationRequestsPanel`, `shotPlanFormat` (and `ShotPlanView`), `secondsText` in `avLabView` and `musicEditView` → `formatSeconds`; `graphicsTrialView`, `SchedulerHealthPanel`, `soundKitView` and `graphicsLabView.secondsAt` keep their small null or frame wrappers but call it.
  - spans: `jobFormat.formatElapsed` and `storyLength.formatDuration` → `formatDuration`; `DatabaseSnapshotsSection.formatAge`/`formatSize` → `formatRelative`/`formatBytes`; `graphicsLabView.formatBytes` → `formatBytes`.
  - recording file types: the three `RECORDING_ACCEPT` and `VoiceRecorder`'s MIME list → `story/recordingFiles.ts` (`RECORDING_ACCEPT`, `RECORDER_MIME_TYPES`).
  - shot-panel thumbnails: `ShotReferencesPanel.Thumbnail`, `GenerationRequestsPanel.Thumbnail` and `ShotReferencesEditor.PictureCard` → `story/ReferencePictureCard.tsx`; `GenerationRequestsPanel`'s own `pictureLabel`/`humanize` and `PromptLegend`'s `humanize` → `referencePictureFormat`.

*Planning decides, settled.*
- Icon names: every §4.3 default kept; additions listed in §4.3.
- Owner delegated: decided the back links become one `BackLink` (muted, arrow icon) instead of keeping the subtle buttons in the labs, so every way back looks the same; it is the part `PageHeader` uses.
- Owner delegated: decided `IconAction` is gray by default, and the two "remove" icons (thumbnail idea person, Image lab reference) are no longer red: they remove from a list and destroy nothing (§4.11 "Remove … never red").
- Owner delegated: decided `InfoHint` opens on click (and Enter), not on hover, so it works by keyboard and can hold links; its icon has a tooltip as §4.2 asks.
- Owner delegated: decided the merged thumbnail is a domain part in `components/story/` for now, since UX-008's `ImageThumb` will draw the picture inside it.
- Owner delegated: decided to keep ⌘ ⇧ ⌥ and arrow legends inside `Kbd` keys: they are what is printed on the keys, not icons.

*Done differently.*
- `useUrlState` is used only by the gallery; the existing address hooks (`useActivityFilters`, `useOpenCharacter`…) are left for the phases that rebuild those pages (out of scope: adopting the kit in panels).
- `GenerationRequestsPanel` now names a place's other views as the references step does ("place, front view"), through the shared `pictureLabel`.
- The `CopyLine` helpers in `EvidencePanel` and `FootagePanel` are left for UX-018, which replaces them with `CopyField`.

*How it was checked.*
- Gallery interactions (`/private/tmp/claude-501/s/529532476948/scratchpad/ux004/interact.py`, gallery only, non-GET aborted): chips write `?chips=failed&kinds=running&kinds=failed` with no history entries, survive a reload, and a bogus value falls back to All; Disclosure toggles and is disabled at 0; InfoHint opens on click and Escape closes it; an `IconAction` opens a menu; a disabled `IconAction` shows its reason; the split menu opens; `CopyField` copies the path and shows "Copied". No console errors.
- Each kit section in light and dark: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-004/sections/`.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, every service healthy; no console errors on the after set or the extra lab pages.

*Screenshots.* Before (touched pages, light and dark, 1440 × 900): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-004/before/`. After (same pages, both themes and both sizes, with `metrics.json`; plus the graphics run and sound kit role pages in `after/extra/`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-004/after/`. Checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-004/checks/`.

---

### UX-005 — Feedback, confirmations and costs

**Status:** Completed

**Objective.** One way to say what happened, what failed, what is loading, and what an action will cost or destroy (§4.12), used across the whole app, labs included.

**Starting points.**
- 522 Alerts, 396 of them red. Most are mutation errors and "it worked" messages.
- `api/errors.ts` (`describeError`) and `queryClient.ts`.
- **Models to copy:**
  - `story/RunSceneButton.tsx:114-135`;
  - `story/RedoModal.tsx` with `story/redo.ts`;
  - the YouTube upload confirmation (`story/YouTubePublishPanel.tsx:531-573`);
  - the sound kit's "Make {calls}?" (`soundKit/SoundKitRolePage.tsx:200-243`).
- **The paid one-click buttons** listed in §2.10 and §2.14.
- **Red confirmations that lose nothing:** `ReplaceManualModal` and "Derive a voice" (`story/NarratorVoicePanel.tsx`).

**Scope.**
- **Packages:** `@mantine/notifications` and `@mantine/modals` (D-1).
- **Toasts:** `notify.success`, `notify.error` (sticky, with Retry) and `notify.progress` (one toast that updates).
- **Default error handling:**
  - Every mutation error shows once: as a toast, unless the caller shows it on the item.
  - Planning decides the mechanism, for example `MutationCache.onError` with a `meta` flag.
- **Error, loading and empty states:**
  - `ErrorState` (message and **Retry**);
  - `QueryState` (skeleton, error, empty or content);
  - skeleton shapes: rows, cards, a media frame.

  They are used on the main pages: Projects, the board, Activity, Settings and the lab tabs.
- **Confirmations:** `confirmAction` with `CostLine` (§4.12), and `PaidButton`, which carries the coin or server icon, puts the cost in its tooltip and confirms before it starts.
- **Apply to every paid or remote-server action in the app.** Planning lists them from the mutations that start jobs or model calls, and the Completion notes give the list. Each states its count, and its price when the app knows it.
- **Destructive actions** name what they destroy and are red. Confirmations that lose nothing are not red.
- **Alerts become toasts.**
  - Messages about what just happened ("Saved", "Started…", "You can leave this page") become toasts.
  - The stacks of mutation errors at the top of panels become error toasts.
  - Alerts remain only for states that block work (§4.2).
- **Planning decides** whether a job started in this tab shows a toast when it ends.

**Out of scope.** Errors on the item and per-item pending state: the phases that rebuild each panel add them. Restyling panels.

**Depends on.** UX-004.

**Done when.**
- Every paid or remote-server action asks once, with its count and its price when known. The list is in the Completion notes, and none of them was run.
- Every delete is red and names what it deletes. No other confirmation is red.
- A failed mutation always shows its message exactly once, with Retry where the action can be repeated.
- No "worked" or "started" Alert is left; those are toasts.
- The main pages show skeletons on first load.
- The standard checks pass.

**Completion checklist.**
- [x] Packages; `notify` helpers; default mutation errors
- [x] `ErrorState`, `QueryState`, skeletons on the main pages
- [x] `confirmAction`, `CostLine`, `PaidButton`
- [x] Every paid and remote-server action confirmed (list in the notes)
- [x] Destructive and non-destructive confirmations corrected
- [x] Alerts that report events turned into toasts
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change).*
- **Packages:** `@mantine/notifications` and `@mantine/modals` ^9.7.0, at the core's version (D-1). `main.tsx` mounts `ModalsProvider` and `Notifications` (top right, three at most, 4 s, z-index 1100) inside the query client; `AppLayout` gives toasts the router's `navigate` (`setToastNavigator`).
- **Toasts** (`ui/notify.tsx`, body in `ui/ToastBody.tsx`): `notify.success(message, {title, undo, action, id})` (teal, 4 s, **Undo**), `notify.started(what, {detail})` ("Started 12 clips", with an **Activity** link), `notify.error({title, message, onRetry})` (red, stays until closed, **Retry**), `notify.progress({title, message})` returning `{update, success, error}` for one toast that changes, and `notify.hide`. A toast with an id that is still shown is updated, not repeated.
- **Default mutation errors** (`queryClient.ts`): every `useMutation` in `api/` (273 in 69 files) has `meta: { errorTitle }`; `MutationCache.onError` shows one error toast per mutation (id `mutation-error-<mutationId>`) with the backend message and **Retry**, which runs the same mutation with the same variables (`mutation.execute`). `meta.errorShownInline: true` skips the toast where the caller shows the error itself (form and editor saves, settings rows, item-level errors such as Run scene and adopt version); `meta.retryable: false` hides Retry. Shared hooks used both ways take a `feedback?: MutationFeedbackMeta` argument (`useEditCharacter`, `useEditEnvironment`, the two recording uploads). The type is registered on TanStack's `Register.mutationMeta`.
- **Alerts:** 151 single mutation-error Alerts and every stack of them at the top of panels were removed (the toast says it once); the green "Started" Alerts (sound kit role, Video, Voice, Music, Character create, Music edit) and the "Saved." / "copied" / "Google accepted the sign-in" messages became toasts. Alerts went from 522 (396 red) to 231 (118 red); what is left is blocking or needs-action states, validation next to a form, and the per-item errors the panels show on purpose.
- **States:** `ErrorState` (icon, title, readable message, **Retry** that spins; `sm` inside panels, `md` for pages; `role="alert"`) replaces `LoadError` in its 17 places and the query-error Alerts in 90 more (110 in all); `QueryState` (skeleton → error → empty → content, a failed reload keeps the content); `SkeletonRows`, `SkeletonCards`, `SkeletonMedia`. First loads show skeletons on Projects (`QueryState` with an empty state), the board (header, band, steps and cards), Activity, Settings, Project settings, the project page and the lab tabs (characters, environments, image history, video, voice, music, graphics, sound kit, chat).
- **Confirmations** (`ui/confirmAction.tsx`, `ui/ConfirmBody.tsx`, `ui/cost.ts`, `ui/CostLine.tsx`, `ui/PaidButton.tsx`): `confirmAction(options): Promise<boolean>` and `confirmThen(options, action)` on `@mantine/modals` (one question at a time, z-index 1000 above the floating windows); `Cost` with `paidCalls`, `paidJobs` (a job of several calls whose number is not known ahead), `remoteJobs` + `remoteUnit`/`remoteUnitPlural`, `minutes`, `dollars`, `upTo`; `costText` ("Starts 5 paid model calls", "Starts 1 paid model call and 4 pictures on the remote server", "Costs up to about $0.14"); `CostLine` and `CostIcon` (coin for paid, server for remote only); `PaidButton` (icon at the right, cost in the tooltip, `confirm`, `onConfirm`, `askInstead` when the caller's own dialog states the cost, `disabledReason`). `askConfirm` in `components/common/confirm.ts` now calls `confirmAction`; `ConfirmDialogHost` and `LoadError` are deleted. `ReplaceManualModal` and `FeedbackModal` take a `cost` and show the cost line, so the action asks once.
- **Gallery:** `ui/gallery/FeedbackKitSections.tsx` adds "Toasts and confirmations" (live toasts, a failing mutation sent nowhere, static toasts, cost lines, paid buttons in normal, loading and disabled states, a paid and a destructive question drawn in place and opened for real) and "Loading, errors and empty" (`QueryState` switched between its four states, `ErrorState` sm/md/retrying, the three skeletons) to `/dev/ui`.

*Paid and remote-server actions, each asking once (none was run).* About 150 buttons in 66 files: 54 `PaidButton`s and 59 `confirmThen` calls, plus the dialogs that already asked (`ReplaceManualModal`, `FeedbackModal`, `RedoModal`, `RunSceneButton`, shot generation, YouTube upload). The cost each states, by area (N is the count the panel knows: scenes, shots, items still to do):
- **Story:** Story bible, Scenes, Discovery, Callout plan, Character relations, Story bible / Scenes Run - 1 paid model call or job; Scene definitions, Scene events, Scene staging, Character definitions - all: N calls, one: 1; Environment definitions - all: 2N calls and N pictures, one: 2 calls and 1 picture, picture retry/replace: 1 call and 1 picture; Environment views - plan all N calls, plan one 1, make pictures 1 call and 1 picture per missing view, make again 1 + 1; Character images - all N calls and 5N pictures, one 1 + 5, angle redo 1 picture; Character voices - N calls and N samples ("up to" with the narrator), one 1 + 1; Narrator voice derive - 1 call and 1 sample; Looks and states resolve - 1 call; Look and state pictures - look 1 call + 5 pictures, state 1 + 1, summed for all, angle redo 1 picture; Reading text retry - 1 call; mark-up "Ask GLM" (claims, graphics, footage) - 1 call each.
- **Shots:** Shot definitions - all N calls, scene N, one 1, continuity all N jobs, scene 1 job, fix cut 1 job, feedback 1 call; Shot plans - all N jobs, one and feedback 1; Prompts - all N, scene N, one and feedback 1 call; References - up to N, scene, one ("the rule chooses for free when the model is off"); Takes - all N clips, scene N clips, one 1 clip, silent-speech check N transcriptions, prompt feedback 1 call; Speech - all N units or scene takes, one 1; Run scene / make again from a step - 1 paid model job (count unknown ahead, said in words); Story pipeline Run / Regenerate - words, no count (the backend has none ahead); review answer that remakes rejected items - asks with the number.
- **Graphics:** Graphic theme and Callout look - 1 call (feedback through the note form); Graphic briefs - 1 call each; Graphics make - up to N calls (engines), new try 1, redo 2 or 1; Callout graphics - up to N calls, make/ask again 1.
- **Music and sound:** Music bible run 3 calls, choose direction 1; Music plan 1 job; Placement 1 call; Cues audit 1 call, detail N jobs, one 1 job; Themes N calls and N × candidates recordings ("up to"), regenerate version 1 recording; Takes N sets of takes, reject 1 call + 1 take; Sound effects N, one 1, reject 1 call + 1 take; Sound kit role "Make" - N calls on the remote server.
- **Publish:** Thumbnail idea up to 3 calls, idea and draw up to 3 calls + 1 picture, 4 ideas up to 6 calls (+4 pictures); Write prompt 1 call; Draw / Make again 1 picture; YouTube draft 1 call, or up to 7 calls and 4 pictures without a thumbnail; Full recording retry and part retry - 1 transcription.
- **Labs:** Image lab Seedream - "about $0.035" per image, "up to" the set's maximum (the one price the app knows); Image lab Qwen 1 picture; Video lab N clips (one per model) or 1 reference clip; Voice lab 1 speech; Music lab N runs, write fields N calls; Music edit N edits; Character create 1 call + the jobs the form makes; Fill from photo 1 call; Looks 1 call + 8 pictures, angle redo 1; Outfits 5 pictures; Takes run again/continue 1 step (1 call for the prompts step); Voice audition write a line 1 call, audition 3 samples; Environment reference 1 call + 4 pictures, view remake 1 picture; Graphics lab brief/ask again 1 call, make all up to 3, trial from the server's cost figures, run 1 speech when a voice is chosen; AV test 1 speech + 1 clip per part; Prompt helper 1 call; Chat - asks once per visit ("1 paid model call per message"); Jobs Resubmit - 1 remote job.

*Planning decides, settled.*
- Mechanism: per-hook `meta` (`errorTitle`, `errorShownInline`, `retryable`) read by `MutationCache.onError`; per call through `feedback` for shared hooks.
- Owner delegated: decided a job started in this tab does **not** toast when it ends in this phase: the Started toast links to Activity, open steps already update live (UX-002), and UX-009's shell is the place for a finished-jobs signal.
- Owner delegated: decided language-model work is called "paid model calls" whatever provider the settings choose, and remote-server work names its unit (clips, pictures, samples, transcriptions).
- Owner delegated: decided `paidJobs` ("1 paid model job") for steps whose number of calls depends on critics and retries, and words instead of a number where the backend cannot know (pipeline run, run scene).
- Owner delegated: decided Continue / Approve on a paused or waiting run (board header and run panel) do not ask again: the run asked when it started.
- Owner delegated: decided the chat asks once per visit, not per message.
- Owner delegated: decided the bulk delete result list stays in its dialog (a toast cannot list every item and reason), and the small "Saved" marks next to the story and project settings Save buttons stay as form state.
- Owner delegated: decided overwrite questions that keep the old version (`ReplaceManualModal`, the music replace-owner dialogs, "Define and overwrite", "Make images", "Make voice", "Allow overwrite and run", "Derive a voice", sound and take reject, "Yes, accept" on a sound bite) are not red; delete buttons now name their object ("Delete chat", "Delete image run", "Delete 3 speeches", "Purge 2 jobs", "Delete outfit").

*Done differently.*
- Beyond the main pages, query errors inside step panels and lab drawers also became `ErrorState`, so no red Alert says "Could not load".
- A note form (`FeedbackModal`) is itself the confirmation when it shows the cost, instead of a second question after it.
- "GPU server" became "remote server" in every text this phase touched (purge, sound kit, run scene); the rest is UX-006's.
- The "Not started / skipped" lists after a bulk start stay inline: they are results to read, not events.

*How it was checked.*
- Interaction check (`/private/tmp/claude-501/s/529532476948/scratchpad/ux005/interact.py`, non-GET requests aborted, none happened): toasts show; the paid button's tooltip says "Starts 3 paid model calls"; its question has the cost line; a destructive question starts on Cancel; `QueryState` in all four states; the story bible Re-run asks "Starts 1 paid model job" and Cancel leaves it; a failing mutation (sent nowhere) shows exactly one error toast and Retry runs it again in the same toast. No console errors, in light and dark.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, healthy.

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-005/before/`. After (light and dark, 1440 × 900, with `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-005/after/`. Checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-005/checks/`.

---

### UX-006 — One vocabulary

**Status:** Completed

**Objective.** The status dictionary and verb list of §4.11, everywhere: one `StatusBadge`, one word for each meaning, one "regenerate with a note" dialog, and no model names in everyday words.

**Starting points.**
- About 50 status maps (grep for `const` names with `STATUS` or `STATE`). Among them are `board/boardSteps.ts` `STATUS_DISPLAY` and `jobs/JobStatusBadge.tsx`.
- Appendix C.
- **Three note dialogs:** `story/FeedbackModal.tsx`, `story/RedoModal.tsx` and the music reject dialog in `music/MusicTakesPanel.tsx`.
- "Character Lab" on environment panels: `story/EnvironmentLinksPanel.tsx:127, 149, 228` and `story/EnvironmentDefinitionsPanel.tsx:197, 319, 376, 435`.

**Scope.**
- **Status:**
  - `ui/status.ts` with `StatusBadge`, `StatusDot` and `StatusIcon`.
  - Every map is mapped onto it and then deleted.
  - The board's `attention` and `owner` become `problem` and `needs_you`.
  - Job statuses map too, and keep the "not answering" mark and the upload line.
- **Verbs:** buttons and menu items renamed by Appendix C.
- **One `RegenerateDialog`:** what it regenerates, a note (required or optional, by caller), the cost line, and overwrite consent where needed. It replaces the three dialogs.
- **Names:**
  - "Ask GLM…" becomes **Suggest…**, and the model is named in the tooltip;
  - "GLM proposals" becomes **Suggestions**;
  - "H3 prompts" becomes **Prompts**;
  - "Character Lab" on environment panels becomes **Environment library**.
- **The visuals pass:** it says what it is waiting for. The command `/vision-visuals {id}` moves behind "How to run it", with a copy button.
- **Times:** one format, `format.ts`, everywhere.

**Out of scope.** Moving help paragraphs (UX-015). Layout.

**Depends on.** UX-005.

**Done when.**
- No status map remains outside `ui/status.ts`. The grep is in the notes.
- None of the "today" words of Appendix C remains as a button or status label. The grep list is in the notes.
- One note dialog remains.
- Before-and-after screenshots of the step list and three panels.
- The standard checks pass.

**Completion checklist.**
- [x] `ui/status.ts`; all maps replaced
- [x] Verbs renamed (Appendix C)
- [x] `RegenerateDialog` replaces three dialogs
- [x] Model and internal names removed; the visuals pass wording
- [x] One time format
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change).*
- **Status dictionary** (`ui/status.ts`): `STATUS` (the 19 keys of §4.11 plus `paused` and `cancelled`; §4.11 updated), `StatusKey`, `statusLabel`, and `toStatus(word)` / `toStatus(word, context)`, the only place the API's words become keys. Unambiguous words are in one table (`defined`, `planned`, `compiled`, `extracted`, `staged`, `generated`, `selected`, `current`, `succeeded`… → `done`; `none`, `not_defined`, `not_planned`… → `not_started`; `in_progress`, `generating`, `writing`… → `running`); words that change meaning have a context: `board`, `job`, `jobStage`, `trial`, `soundSource`, `avTest`, `lane`, `round`, `footageMark`, `recording`. Both forms are typed, so an unknown word fails the type check. `researchOutcome(word)` keeps the research agents' own words (Found, Partly found, Nothing found, Contradicted, Blocked, No result, Unusable result) on the key of the same meaning.
- **`StatusBadge`, `StatusDot`, `StatusIcon`** (`ui/StatusBadge.tsx`, styles in `kit.module.css`): the key's colour, icon (turning for `running`) and word; `detail` for the tooltip (what exactly, when, why it failed); `label` only for more exact words of the same meaning; `withIcon`; the dot and the icon carry their words in the tooltip and `aria-label`. `Icons.cancelled` (`IconBan`) added (§4.3).
- **Every status map replaced and deleted**, about 60 in 105 files (263 `StatusBadge`/`StatusDot`/`StatusIcon` call sites): the board (`STATUS_DISPLAY` gone: `attention` → Problem, `owner` → Needs you; "Next" is now a small iris marker on the row, not a badge; the header says "n steps with a problem", "Needs you: <step>", "paused"); jobs (`JobStatusBadge` shows the key, with the stage's own words and the phase as dimmed text next to it, and keeps the not-answering mark and the upload and download lines; `jobFormat`'s `STATUS_COLORS`/`STAGE_COLORS` gone, `JOB_STATUSES` labels come from the dictionary, so the Activity filter says Done for succeeded); every step panel's `STATUS` map (definitions, staging, events, plans, prompts, references, takes, speech units and takes, voices, images, looks and states, views, generation requests, renders, thumbnails, YouTube upload, pipeline steps and lanes, continuity, timing); evidence and footage (`evidenceLabels.ts` deleted, round and mark maps gone); music and sound (`statusBadge`/`takeBadge` functions, `musicTrialsView` `STATUS_LABELS`/`STATUS_COLORS`, `soundKitView` `SOURCE_STATUS`/`stateBadge`); the labs (`TakeCard`, `avLabView`, `EnvironmentViewCard`, `graphicsLabView` `STATE_TEXT`/`renderState`, `graphicsTrialView` outcomes, image lab `runStatusColor`); settings (contract source, YouTube channel, key set). "Selected / Chosen by you / Canonical / Used in the video" are now In use, "Undecided / To decide / Needs a choice" To review, stale is always yellow.
- **One note dialog** (`ui/RegenerateDialog.tsx`): title, what it regenerates, a note (`required` or `optional`, up to `NOTE_MAX_CHARS` 2,000 or the caller's limit, with a counter), optional choices above the note (children), a yellow notice, **overwrite consent** (a box to tick when the newest version is the owner's own, `OVERWRITE_OWN_VERSION`), the cost line (it is the confirmation; nothing asks again), `busyReason`, ⌘/Ctrl + Enter to send, and a promise from `onSubmit` keeps it open with a spinner until it resolves. `story/FeedbackModal.tsx` and `story/RedoModal.tsx` are deleted and the two `RejectModal`s (music takes, sound effects) now render it; the graphic card's choice of "new brief" or "new graphic" is `story/RegenerateGraphicDialog.tsx`, a wrapper that puts its radio group inside `RegenerateDialog`. Used at 10 call sites: shot definitions, shot plans, shot prompts, the takes' prompt, graphic briefs, graphics (with a note, and Regenerate…), graphics look, callout look, music takes, sound effects.
- **Verbs** (Appendix C.2) on buttons, menu items, confirmation titles and labels, tooltips and toasts: Define / Plan / Compile / Extract / Stage / Make / Draw / Write / a step's own Run → **Generate**; Re-run, Re-define, Compile again, Make again, Redo, Remake, Redraw, Write again, Ask again, New try… → **Regenerate**; the note forms → **Regenerate with a note…**; Try again → **Retry** (only after a failure); bulk buttons → **Generate all** / **Generate missing (n)** (`story/bulkGenerate.ts`), the run panel's **Regenerate n out of date**; Choose / Select / Use this one / Use this look → **Use this**; Keep / Drop → **Keep / Dismiss**; Mark as reviewed → **Mark reviewed** (the button that only folds a reviewed card is **Close**); Draft again → **Regenerate the draft…**; Choose this direction → **Use this direction…**; Older runs → **Load more**; Load into form → **Load into the form**; Save as a new idea → **Save as new**; the sound kit's Drop (deletes the file) → **Delete…**; What was sent / Show the code → inside a `Disclosure` labelled **Technical**. Editors: `EditorActions` (`story/editorParts.tsx`) takes `dirty` and says **Discard changes** instead of Cancel once something changed, through the new `useDraftChanged` hook (`hooks/useUnsavedChanges.ts`, which `useUnsavedDraft` now uses); the 15 editors, the thumbnail idea and prompt editors, relations and the YouTube draft ("Undo changes") follow it.
- **Names:** "Ask GLM…" → **Suggest claims… / Suggest graphics… / Suggest footage…**, with GLM named in the tooltip; "GLM proposals" → **Suggestions**; GLM as an author → "Suggestion"; "H3 prompts" → **Prompts**; "Character Lab" on the environment panels → **Environment library**; "GPU server" / GPUs → **remote server** in every user-facing text (api error titles included; `jobFormat` queue reason "the remote server is full"); the callout type `emphasis` is **Key idea** everywhere (`CalloutGraphicsCard`'s copy of the labels now imports `calloutPlanView.TYPE_LABELS`); the image lab's History heading → **Runs**; "Made with your feedback" → "With your note".
- **The visuals pass** (`story/VisualsPassStatus.tsx`): it says which layers it waits for ("The run waits for the visuals pass to decide the evidence and footage…"), each layer is a `StatusBadge` (Waiting, Done with its count, or Off "None for this video"), and `/vision-visuals {id}` moved into a **How to run it** popover with a `CopyField`.
- **Times** through `format.ts` only: every `toLocaleString()` date and `formatDateTime` in a page (Projects, Activity, the job drawer, renders, contract, channels, snapshots, connection test, the remote-server banner, the graphics and music lab lists) is a `TimeAgo` (relative, exact on hover); "a s to b s" ranges are `formatClockRange`; positions `formatClock` / `formatClockTenths` (the graphics playback bar and beat times now read `0:02.6`); measured lengths `formatSeconds`. Exact times remain only inside tooltips and the trial Markdown export.
- **Gallery:** `ui/gallery/VocabularySections.tsx` adds **Status** (every key as badge, dot and icon with its meaning; sizes; detail on hover; the board's words; research outcomes; dots in a list; without icon) and **Regenerate with a note** (required, optional with a choice, overwrite consent, busy; opened for real, nothing sent) to `/dev/ui`.

*The Done-when greps.*
- Status maps: `grep -rnE "const [A-Z_]*(STATUS|STATE)[A-Z_]*\b" frontend/src` finds only `ui/status.ts`, `JOB_STATUSES` (the filter's list of values, labels from the dictionary), the gallery's `STATUS_FILTERS` and `ShotDefinitionEditor`'s `STATE_KEY`/`MAX_STATE_KEYS` (character state keys, not statuses); `grep -rnE "label: string; ?color: string"` finds nothing. Non-status constants were renamed so the grep stays meaningful (`BACKGROUND_POLL_MS`, `GPU_HEALTH_KEY`, `JOB_FILTER_URL_KEY`, `QUEUE_REASONS`, `STAGE_WORDS`). Kind maps (shot types, event types, how a look was settled) stay, typed `MantineColor`.
- Words: the list of Appendix C "today" words (`/private/tmp/claude-501/s/529532476948/scratchpad/ux006/words.txt`: New try, Redo, Make again, Re-run, Re-define, Re-plan, Re-extract, Re-stage, Remake, Redraw, Draw again, Write again, Find again, Resolve again, Detail again, Ask again, Regenerate out-of-date, Rewrite with a note, Write with feedback, Regenerate with feedback, Reject and rewrite, Try again, Use this one, Use this look, Choose this one, Select again, Draft again, Choose this direction, Drop, Ask GLM, GLM proposals, Mark as reviewed, Fold, Make the graphics, Define all, Make images/voices/pictures for all, Plan all, Preview again, Import again, Load into form, Older runs, Save as a new idea, Show the code, What was sent, H3 prompts, Character Lab, Needs attention, Waiting for you, Nothing made yet, Nothing yet, No brief yet, Not recorded, Not made, Not detailed, Undecided, Not decided, Needs a choice, To decide, Used in the video, Chosen by you, Canonical, GPU server) finds none as a button or status label. What it still finds: code comments and identifiers (`useRemakeProjectView`, `onFold`, `Menu.Dropdown`, "Drop images here" in the image lab's drop zone), "Character Lab" on character panels and the new-project dialog (C.3 names only the environment panels), the confirmation "Retry the picture of X?" (shown only after a failure), "Redraws the mouth" in a lab description, and "What was sent" as the first words inside a Technical disclosure.

*Planning decides, settled.*
- Emphasis or Key idea: **Key idea** (it says what the callout is for; Emphasis stays only as a field of the callout look, a different thing).
- Owner delegated: decided the dictionary gains `paused` (yellow, outlined, the pause icon; Appendix C.1 maps "held back, paused" to it) and `cancelled` (gray, faint, `IconBan`; jobs need it), and §4.11 lists both.
- Owner delegated: decided `StatusBadge` takes a `label` for more exact words of the same meaning (research outcomes, "Dismissed", "Retired", "None for this video", "Did not pass"), never a synonym of another key; everything else that says what is happening goes in `detail`.
- Owner delegated: decided a job's badge shows the dictionary key, with the stage's words ("Uploading", "On the server, waiting to start") and the phase as dimmed text beside it, instead of a badge per stage.
- Owner delegated: decided overwrite consent in `RegenerateDialog` is a box to tick, shown only where the newest version is the owner's own; the music and sound "Reject and rewrite" dialogs keep their required note and their 1,000-character limit, titled "Reject this take and regenerate", button **Regenerate**.
- Owner delegated: decided "Ask GLM…" becomes **Suggest claims… / graphics… / footage…** (the object named, the model in the tooltip), and dismissed suggestions show Off "Dismissed".
- Owner delegated: decided the graphics lab's free "Render again" is **Repeat render**, not Regenerate, because it sits next to the paid Regenerate and makes no new code; character definitions keep **Regenerate all (n)** because that endpoint redoes every definition.
- Owner delegated: decided the visuals pass's per-layer **Done** button is **Use these** (it keeps the marks set and lets the run go on).

*Done differently.*
- The work was split across five parallel builders by folder, each on its own files, with one shared conventions sheet; the core (`ui/status.ts`, the badges, the dialog), the board, jobs, the visuals pass and the gallery were built first.
- "Backend OK · FFmpeg …" and the "Generation size 1920 × 1088…" line (Appendix C.3) are left to UX-009 (the status dot in the shell) and UX-012 (project settings chip): they are layout, not words, and the Scope's Names list does not name them.
- "Character Lab" stays on the character panels and in the new-project dialog (C.3 names only the environment panels).

*How it was checked.*
- Interaction check (`/private/tmp/claude-501/s/529532476948/scratchpad/ux006/interact.py`, non-GET requests aborted, none happened), light and dark: a badge's detail shows on hover; the required-note dialog is disabled until a note is written and ⌘ + Enter sends it; the overwrite dialog stays disabled until the box is ticked; the graphics step's **Regenerate…** opens the one dialog with its choice, note and "Starts 1 paid model call", and Cancel leaves it; no console errors.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, every service healthy.

*Screenshots.* Before (light, 1440 × 900, every page of projects 94 and 98, the labs and the main pages): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-006/before/`. After (light and dark, 1440 × 900, same pages, with `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-006/after/`. Checks (gallery status section, the dialog states, the graphics dialog, board, Activity): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-006/checks/`.

---

### UX-007 — Selection and bulk actions

**Status:** Completed

**Objective.** The selection model, bulk bar and runner of §4.10 replace today's delete-only kit wherever it is used. From then on there is one selection system, and the first real bulk decisions (Cancel and Resubmit jobs) use it.

**Starting points.**
- `hooks/useSelection.ts` (number keys only), `components/bulk/BulkSelectionBar.tsx` and `components/bulk/BulkResultList.tsx`.
- Every place that uses them: projects, lab samples, library items, and the purge on Activity. Planning lists them all.
- The four delete modals.
- `story/FullRecordingPanel.tsx:442-453` ("Keep all as is"), the model for a bulk decision.
- `jobs/JobActions.tsx:36-47`: Cancel with no confirmation.

**Scope.**
- **`ui/selection/`:**
  - `useSelection<K>`: string or number keys, order, ranges, the hidden count;
  - `SelectionCheckbox` and `SelectableRow`;
  - `SelectAllHeader`, with "Select all n in this list";
  - `BulkActionBar`: an actions prop, reasons when disabled, paid markers;
  - `runBulk`: three at a time, a progress toast with Cancel, an outcome per item, Retry failed, and Undo when an inverse exists;
  - `BulkResultDialog`, which generalises `BulkResultList`;
  - one `DeleteDialog` for bulk deletes, replacing the four modals.
- **Keys:** X, Shift-click, ⌘A and Esc. A `useListKeyboard` hook gives J/K and Enter (§4.5).
- **Everywhere selection exists today**, it moves to the new kit with no behaviour lost. The old hook and bar are deleted.
- **Activity:** bulk **Cancel** and **Resubmit** of the selected jobs, by looping over `/api/jobs/{id}/cancel` and `/api/jobs/{id}/resubmit`. Cancel confirms, and so does Resubmit, since it starts remote-server work.

**Out of scope.** Selection on review and step lists (from UX-016 on).

**Depends on.** UX-005.

**Done when.**
- The old `useSelection` and `BulkSelectionBar` are gone. Every former use works: select, range, select all and delete, with outcomes. Deletes are checked only up to the dialog, or on throwaway items made for the check.
- On Activity, bulk Cancel works on jobs made for the check on a test project, or that the owner agrees to cancel. Resubmit is checked as far as its confirmation, unless the owner agrees.
- A selection survives a filter change, and the bar shows the hidden count.
- The standard checks pass.

**Completion checklist.**
- [x] `ui/selection/` kit and `runBulk`
- [x] Keys and `useListKeyboard`
- [x] Every existing selection moved; old kit deleted; one `DeleteDialog`
- [x] Activity bulk Cancel and Resubmit
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change).*
- **`ui/selection/`** (exported from `ui/selection/index.ts` and `ui/index.ts`, styles in `selection.module.css`, tokens only):
  - `useSelection<K, T>({ orderedKeys, knownKeys?, items?, keyOf? })`: string or number keys; `keys` in the order selected, `count`, `shownKeys`, `hiddenCount`, `active`, `allShownSelected` / `someShownSelected`; `has`, `toggle(key, on?)`, `selectRange(key)` (from the anchor, in the order shown), `click(key, modifiers)`, `set`, `add(keys, items?)`, `remove`, `selectAllShown`, `clearShown`, `clear`. With `items` + `keyOf` it keeps the last version of every selected item, so `selection.items` still names and describes what is hidden by a filter or on another page; `knownKeys` forgets keys that no longer exist (lists that load everything). `SelectionOf<K>` is the item-free type the parts take.
  - `SelectionCheckbox` (shown on hover, focus, and on every row once anything is selected; Shift-click range; its click never opens the row; `overlay` over a card's picture or `overlay="corner"` on a card's corner), `SelectableRow` (a `div`) and `selectableRowProps(selection, key, { variant, focused })` for a `Table.Tr` or `Paper`: selected tint (card: brand border), keyboard ring, `data-item-key`, and the clicks of §4.10 (⌘/Ctrl-click toggles, Shift-click selects a range; links and form fields keep their own clicks).
  - `SelectAllHeader` (`compact` for a table header; with text "n selected" and "Select all n in this list"; disabled).
  - `BulkActionBar`: floats at the bottom centre of the content area (portal, right of the navbar through `--app-shell-navbar-offset`, slide-up), "12 selected · 3 hidden" (tooltip says why they are hidden), "Select all n in this list", the actions (`BulkAction`: `label`, `icon`, `applies` with `skipReason` / `noneReason` — "2 of 8 cannot be cancelled now" in the tooltip and "Cancel (6)" on the button — `disabledReason`, `cost` with the coin or server icon and the cost in the tooltip, `destructive`, `loading`, `inMenu` for the ⋯ menu), **Clear** with Esc. A spacer keeps the list's end clear of it.
  - `runQueue` (the engine: n at a time, an outcome per item, `QueueStop`), `runBulk({ verb, noun, items, keyOf, labelOf, run, concurrency = 3, undo?, onSettled })`: one progress toast ("Cancelling 12 jobs", "7 of 12…", **Cancel**), then "12 jobs cancelled" with **Undo** when an inverse is given, or `openBulkResultDialog` listing the failures with their reasons and **Retry failed**. `BulkResultList` / `BulkResultDialog` generalise the old `BulkResultList` (failures first, then not done, then done folded in a `Disclosure`); `outcomeSummary`, `countOf`.
  - `DeleteDialog`: the one dialog for bulk deletes. It names what goes and what is kept (with the reason and where it is used), offers `choices` (boxes such as the remote-server cleanup; `children` can draw one next to what it is about), asks once in red, deletes one item at a time with "Deleting 2 of 5…" and **Stop** (or one request with `deleteAll`, for the purge), then shows every outcome with **Retry failed**; `onRunStart` stops the previews, `onFinished` gets the deleted keys.
  - `useListKeyboard({ keys, containerRef, selection, onOpen })`: J/K (↓/↑ once a row is chosen) move with a ring and scroll, X selects (Shift+X a range), ⌘A selects what is shown, Enter opens; ignored while typing (`isTypingTarget`), while a dialog or menu is open (`overlayIsOpen`) and while the list is not on screen (tabs kept mounted). Esc is the bar's.
  - `notify.progress` gained `actions` (the runner's **Cancel**).
- **Every former selection moved** (10 lists; behaviour kept: select, select all shown, delete with outcomes): Projects (`pages/ProjectsPage.tsx`), Activity, the character and environment libraries (`CharacterLibrary`, `EnvironmentLibrary`, through `library/LibraryBulkActions.tsx`), and the lab lists through `lab/LabSampleBulkActions.tsx`: image runs (`LabHistory`), video, voice and music runs, Audio video tests (`AudioVideoPanel` / `AvTestCard`) and Graphics runs. The "Select" mode button is gone: the checkbox shows on hover and the header box selects. Each list has J/K/X/⌘A, and Enter opens where the list opens items (projects, jobs, library cards, image and Graphics runs). What was deleted leaves the selection; what was kept stays selected.
- **Deleted:** `hooks/useSelection.ts`, `components/bulk/` (`BulkSelectionBar`, `BulkResultList`), `lab/LabSampleBulkBar.tsx`, and the four bulk modals (`BulkDeleteProjectsModal`, `BulkDeleteLibraryItemsModal`, `BulkDeleteLabSamplesModal`, `jobs/PurgeJobsModal`), plus `useBulkDelete` / `BulkJob` / `BulkOutcome` in `api/deletion.ts`. Their per-kind content became hooks that return `DeleteDialog` props: `projects/useProjectsDeletion.tsx`, `library/useLibraryItemsDeletion.tsx`, `lab/useLabSamplesDeletion.tsx` (`LAB_SAMPLE_NOUNS`), `jobs/useJobsPurge.ts`. The remote-server cleanup box's words are `library/serverCleanup.ts` `SERVER_CLEANUP_CHOICE` (the single-item dialogs' `ServerCleanupCheckbox` uses them too); `refreshAfterDeletion` is exported.
- **Activity** (`jobs/JobBulkActions.tsx`): any job can be selected (before, only purgeable ones), the selection survives filter and page changes, and the bar offers **Cancel** (confirms in red, "Keep them"), **Resubmit** (confirms with "Starts n jobs on the remote server") and **Purge on the remote server…** (the `DeleteDialog`, through `POST /api/jobs/purge` in batches of 100, `MAX_PURGE_JOBS`), each on the jobs it applies to. Cancel and Resubmit loop over `POST /api/jobs/{id}/cancel` and `/resubmit` with `runBulk` (`requestCancelJob`, `requestResubmitJob` in `api/jobs.ts`, which the hooks now use too); "Select all n in this list" loads every job of the filter (`loadAllJobs`, 500 at a time). The single **Cancel** in `JobActions` now asks too (`jobs/jobWords.ts` `CANCEL_JOB_BODY`).
- **Projects:** the selection survives a page change ("3 hidden"; "Select all n in this list" through `loadAllProjects`).
- **Gallery:** `ui/gallery/SelectionSections.tsx` adds "Selection and bulk actions" to `/dev/ui`: a filtered list in rows or cards with every key, the bar with an undoable action, a paid action that asks and skips some, a disabled one and a delete in the ⋯ menu, the runner with a failure (sent nowhere), the result list and dialog, the disabled header and the loading rows.

*Planning decides, settled.*
- Which lists: the ten above (the "four delete modals" are the three bulk delete modals and the purge modal; the single-item dialogs stay).
- Owner delegated: decided deletes run one at a time, not three: the database is SQLite and a delete removes files and many rows, as the old kit did on purpose; Cancel and Resubmit run three at a time (D-8).
- Owner delegated: decided Cancel on jobs confirms in red ("Cancel 6 jobs" / "Keep them") and offers no Undo: Resubmit is not its inverse (it applies only to a job the server lost). Resubmit confirms with its remote-server count.
- Owner delegated: decided the bar's hidden count reads "· 3 hidden", with the reason in its tooltip (filter, other page, archived), rather than a longer sentence on the bar.
- Owner delegated: decided Select mode is gone everywhere: the checkbox on hover plus the header box replace the "Select" button, as §4.10 says; a plain click still opens.
- Owner delegated: decided cards without a picture carry the checkbox on their top-left corner (out of the flow), picture cards over the picture, tables in their own column.
- Owner delegated: decided a bulk action keeps the selection after it runs (except deleted items), so actions can be chained (cancel, then purge).

*Done differently.*
- Bulk Cancel and Resubmit were checked end to end with the browser answering for the server (the jobs list was altered in the browser to make six jobs cancellable, two resubmittable and three purgeable, and the cancel, resubmit and purge requests were answered there): no job was queued or running to cancel, and making jobs for the check would have started remote or paid work. Nothing reached the server.
- `SelectableRow` is joined by `selectableRowProps` for table rows and Papers, so Mantine's own row and card styles are kept.

*How it was checked.*
- Interaction check (`/private/tmp/claude-501/s/529532476948/scratchpad/ux007/interact.py`, light and dark; every non-GET request answered in the browser or aborted, none reached the server): gallery range (5 selected), ⌘-click (6), filter change ("6 selected · 5 hidden"), Esc clears, J J X, ⌘A (12), the paid action's tooltip ("Starts 9 paid model calls · 3 of 12 are done and have nothing to regenerate") and its question, the progress toast with Cancel, the result dialog with the failure and Retry failed, "11 pieces accepted · Undo", the delete dialog with kept items, Stop and the result; Projects selection and its delete dialog (Cancel pressed); Activity: tooltips, the Resubmit and Cancel questions, "6 jobs cancelled", the selection surviving a status filter ("8 selected · 8 hidden"), the purge dialog (Cancel pressed); voice runs and the character library select and open their delete dialog (Cancel pressed). No console errors.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, every service healthy.

*Screenshots.* Before (light and dark, 1440 × 900): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-007/before/`. After (light and dark, both sizes, with `metrics.json`; full-page lab lists in `after/full/`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-007/after/`. Checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-007/checks/`.

---

### UX-008 — Media kit and poster frames

**Status:** Completed

**Objective.** The players and viewers of §4.13 replace every native player and raw picture link. Every video gets a poster frame from the backend (B-2).

**Starting points.**
- `story/BoundaryCutModal.tsx` (waveform 136-170, keyboard slider 260-286).
- `graphicsLab/useSyncedVideos.ts` and `graphicsLab/GraphicsPlaybackBar.tsx`.
- `story/SoundbitePlayer.tsx:90-137`.
- 29 `<audio>` and 17 `<video>`, and about ten media style constants in the labs.
- The media coordinator from UX-001.
- **Backend:** the routes that serve clips, renders, scene renders, previews, graphics tries and footage. Planning lists them. The README's files-folder rules apply.

**Scope.**
- **`ui/media/`:**
  - `MediaStage`, `VideoPlayer`, `AudioPlayer` and the coordinator (moved in from UX-001);
  - `ImageThumb` and `Lightbox` (zoom, pan, previous and next, highlight boxes);
  - `ComparePlayer`, moved out of `graphicsLab`;
  - `RangeTrimmer` and `Filmstrip`.
- **The waveform:**
  - Peaks are worked out once per URL in the browser and cached.
  - Planning measures a 15-minute recording. If decoding it is too heavy, long files show a plain progress bar instead.
- **Backend (B-2), poster frames:**
  - A read-only route; Planning decides its shape.
  - FFmpeg takes one frame from early in the video, scaled to 640 px wide, and caches it on disk beside the media. The cache key includes the source's size and modification time.
  - `poster_url` is added to every payload that lists videos.
  - Run `npm run gen:api`.
- **Adopt:**
  - Every native `<audio>` and `<video>` becomes `AudioPlayer` or `VideoPlayer` on a `MediaStage`. Each panel keeps its layout.
  - Every picture that opens a raw file in a new tab, or the "Show context" modal, opens the `Lightbox` instead.

**Out of scope.** Review layouts (UX-017 on). `Recorder` (UX-021).

**Depends on.** UX-004.

**Done when.**
- No native `<audio controls>` or `<video controls>` remains outside `ui/media/` (grep).
- Only one thing plays at a time, except members of a compare group.
- Every video shows a poster before it plays. The second load of a poster comes from the cache.
- Pictures open in the Lightbox, and evidence highlight boxes show there when the capture has them.
- The waveform of a 15-minute recording does not freeze the page.
- The standard checks pass, backend and frontend, and `gen:api` was run.

**Completion checklist.**
- [x] `ui/media/` parts on `/dev/ui`
- [x] Poster route, cache, `poster_url` in payloads, `gen:api`
- [x] Every native player replaced; Lightbox for every picture
- [x] Waveform measured on a long file
- [x] Standard checks

**Completion notes.**

*What was built, backend (B-2).*
- `backend/app/services/posters.py` and `backend/app/api/media.py`: **`GET /api/media/poster/{folder}/{name}`**, where `{folder}/{name}` is the video's stored relative path (`98/<32 hex>.mp4`). It answers a JPEG with an `ETag` and `Cache-Control: private, max-age=86400`, **304** when `If-None-Match` matches (Starlette's `FileResponse` does not do this itself), 404 for a path that is not a stored video or a video FFmpeg cannot read, and 503 when the files folder is missing. Read-only: it never touches the database.
- FFmpeg (through `services/ffmpeg.run_tool`, local, niced, with a time limit) takes one frame at 0.5 s (0 s if the video is shorter), scaled to 640 px wide and never upscaled (`scale='min(640,iw)':-2`). It writes to the temp folder and moves into place beside the media: `<files folder>/<folder>/posters/<stem>.<size>-<mtime_ns>.jpg`, so a replaced source gets a new poster and the old one is removed. A video FFmpeg cannot read gets a `.none` marker and is not tried again until it changes. One lock per poster and at most two FFmpeg runs at a time. `storage.delete_media` now also removes a video's posters (`POSTER_FOLDER`).
- `services/posters.poster_url(path)` gives the URL for video files only (mp4, webm, mov, m4v, mkv), else `null`. **`poster_url` was added** (required, nullable) to: `StoryRenderOut`, `SceneRenderOut`, `ShotTakeOut`, `ShotGraphicAttemptOut`, `CalloutGraphicAttemptOut`, `LabVideoRunOut`, `GraphicTestCardResultOut`, `GraphicRenderOut`, `TakeMediaOut` (character-lab takes), evidence `PreviewOut` and `SoundbiteOut`, `FootagePreviewOut`, `FootageFileOut` and `FootageReviewPieceOut`; the audio-video tests have `SegmentOut.clip_poster_url`, `TestOut.mixed_poster_url` and `tts_only_poster_url`. `npm run gen:api` was run. No table changed, so no migration and no `DATABASE_STRUCTURE.md` change.
- `backend/tests/test_posters.py` (6 tests): URL only for videos; made once, then read from disk; 1280 px becomes 640 × 360 and 320 px stays 320; an unreadable file is marked and not retried; bad paths refused; `delete_media` removes posters.

*What was built, frontend (`frontend/src/ui/media/`, exported through `ui/index.ts`, styles token-only in `media.module.css`).*
- `coordinator.ts`: the UX-001 coordinator moved in (`src/mediaCoordinator.ts` deleted; `main.tsx` imports it from here), plus `claimPlayback(stop)` so Web Audio players (the boundary-cut preview, and any later one) join "one thing at a time".
- `MediaStage` (ratio, max height/width, neutral frame, empty text), `ContentFrame`, `HighlightBoxes`, `SafeAreaOverlay`, `CaptionAreaOverlay`; `ratio.ts` (`MediaRatio`, `containRect`).
- `VideoPlayer`: the poster until the first play (on a poster error it falls back to `preload="metadata"` and `#t=0.1`), its own controls (play, timecode, frame step, speed and loop menu, mute, full screen), a `SeekTrack` with markers and spans, overlays, a `range` it plays within, `group` for compare groups, `handleRef` (play, pause, seek, playRange), compact below 380 px, an error state. Keys when focused: Space/K, ←/→ one frame (25 fps; Shift 1 s), M, F, Home, End.
- `AudioPlayer`: variants `full`, `compact` (one line, for lists) and `button`; a canvas waveform with click to seek, a word track when timings exist, a "Could not be played" state. Keys: Space/K, ←/→ 1 s (Shift 5 s).
- `waveform.ts`: peaks are worked out once per URL and cached for the tab (`loadPeaks`, `peaksOf`, `drawWaveform`; 1000 peaks). Loading starts only when the player is in view, two at a time.
- `ImageThumb` (lazy, ratio or natural shape, highlight `rects`, a zoom affordance, a gallery it steps through) and `Lightbox` (full screen, wheel/+/−/0/drag/double-click zoom and pan, ←/→, highlight boxes, caption, "2 of 3", Esc, focus returned).
- `ComparePlayer` with `CompareTransport`, `SyncedVideo`, `SyncedVoice` and `useSyncedVideos` (moved from `graphicsLab/`): two to four items on one transport, labels and an action (such as **Use this**) under each, one `data-media-group`.
- `RangeTrimmer` (frame strip or waveform, drag handles, playhead, `,` / `.` one frame and Shift 0.5 s, one commit at drag end or 600 ms after the last nudge) and `Filmstrip` (thumbnails with a status dot, keys 1–9 and ←/→).
- New icons in `ui/icons.ts`: `play`, `volume`, `muted`, `loop`, `fullscreen`, `exitFullscreen`, `zoomIn`, `zoomOut`, `zoomReset`, `close` (§4.3).
- Gallery: `ui/gallery/MediaSections.tsx` ("Media kit" on `/dev/ui`), with real renders and recordings from the first projects, a generated tone, drawn pictures, broken files, a Web Audio specimen, the compare player, trimmer and filmstrip.

*Adopted.*
- **Videos → `VideoPlayer`**: `StoryRenderPanel`, `SceneRenderList`, `ShotTakesPanel`, `FootagePreview`, `FootageFilesSection` and `FootageReview` (with their range), `EvidencePreview` (caption area), `CalloutGraphicsCard`, `SoundbitePlayer` (rebuilt on `VideoPlayer` with spans and `playRange`), `GraphicsTestCardPanel`, `LabLibraryDrawer`, `TakeCard`, `VideoLabRunList`; the graphics lab's and story `GraphicsPanel`'s synced players use `SyncedVideo` / `SyncedVoice` with posters (`GraphicsVideoFrame` and `GraphicsPlaybackBar` are now thin glue).
- **Sounds → `AudioPlayer`**: full in `SpeechUnitsPanel`, `SpeechUnitsView`, `CharacterVoicesPanel`, `NarratorVoicePanel`, `FullRecordingPanel`, `VoiceRecorder` (the take preview), `GenerationRequestsPanel`, `MusicPreviewPlayer`, `GraphicsVoicePanel`, `VoiceLabRunList`, `VoiceLibrary`, `VoiceAudition`; compact in `SoundKitRolePage`, `SoundEffectsPanel`, `MusicTakesPanel`, `MusicThemesPanel`, `LabLibraryDrawer`, `MusicTrialsPanel`, `MusicLabRunList`, `MusicEditPanel`, `AudioReferencePicker`; `VoicePreviewButton` is the `button` variant. `AvTestCard`'s Mixed / Speech-only pair is one `ComparePlayer` with a "Hear mixed / Hear speech only" switch.
- **Pictures → `ImageThumb` + `Lightbox`**: `EvidenceReview` (`HighlightedImage` deleted; "Show context" is a two-picture Lightbox, context then screenshot, with the highlight boxes), `FootageReview`, `LabRunView` ("Open them full screen"), `ReferencePictureCard`, `ThumbnailCard`, `EnvironmentDefinitionsPanel`, `EnvironmentViewsPanel`, `LookStateImagesPanel`.
- `BoundaryCutModal` draws with `peaksOf` / `drawWaveform` and calls `claimPlayback`.
- `grep -rn "<video\|<audio" frontend/src | grep -v src/ui/media/` finds nothing.

*Planning decides, settled.*
- Owner delegated: decided the route is `GET /api/media/poster/{folder}/{name}` (the stored path, so every payload builds it the same way and no id lookup is needed), with `poster_url` beside each video URL in the payloads.
- Owner delegated: decided the frame is taken at 0.5 s (past a black first frame), never upscaled, JPEG quality 4.
- Owner delegated: decided the browser keeps a poster for a day, then checks it with the `ETag` (304); the disk cache is the real cache.
- Owner delegated: decided the waveform is decoded in the browser at 8 kHz mono through `OfflineAudioContext`, loads only when in view, two at a time, and files over 200 MB (`MAX_WAVEFORM_BYTES`) show a plain progress track. Measured (`checks/waveform_measure.txt`, Chromium): a 21.8-minute 63 MB recording of project 94 took 348 ms to fetch, 167 ms to decode and 110 ms for peaks; a 13.5-minute one similar; a 15-minute 48 kHz stereo 172 MB file 358 ms decode and 158 ms peaks. No long task, worst frame gap 30 ms: the page does not freeze, so long files keep their waveform.
- Owner delegated: decided `AvTestCard`'s pair is a `ComparePlayer` with a sound switch, since the two are the same picture with different sound.
- Owner delegated: decided `ImageThumb` also replaces the picture links in the environment, look-state and thumbnail panels (they opened raw files too).
- Owner delegated: decided `RangeTrimmer` and `Filmstrip` are built and on `/dev/ui` but not yet adopted: the boundary cut, sound-bite buttons and take rows they replace belong to the review and step phases (UX-017 on, UX-019, UX-021).
- Owner delegated: decided `VoicePreviewButton` loses its own grape colour and uses the kit's button.

*Done differently.*
- An over-long docstring line already in `services/lab_deletion.py` was rewrapped so `ruff check` passes.
- `FootageFilesSection`'s player is 260 px wide, not 240, so its controls fit.
- `<audio>` remains only inside `ui/media/` (`SyncedVoice` and `AudioPlayer`); `<video>` only in `VideoPlayer` and `SyncedVideo`.
- The browser cache was checked in a Playwright context without request routing, since routing turns the HTTP cache off.

*How it was checked.*
- Backend: `uv run ruff check .` and `ruff format --check .`, `pytest tests/test_posters.py` (6 passed), `docker compose up --build -d backend` healthy. Poster by curl: first request 366 ms (FFmpeg), second 5 ms from disk, `If-None-Match` 304, traversal and a `.png` 404; the file is 640 × 360 in `~/VisionAIStdData/media/98/posters/`. In the browser, the render page's 15 posters were 413 KB on the first visit and all from the browser cache on the second.
- Interaction (`/private/tmp/claude-501/s/529532476948/scratchpad/ux008/interact.py` and `gallery_interact.py`, light and dark; non-GET requests aborted, none sent; log in `checks/interact_log.txt`): 15 videos with posters on the render page, frame step, one at a time (video and sound, 48 music players, Web Audio against an element both ways); the graphics compare group plays together; evidence thumbs with a highlight box in the Lightbox, Esc, and "Show context" as "1 of 2"; Lightbox zoom and stepping; filmstrip key 1; trimmer Shift+. moves 0.5 s; footage previews. No console errors.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d backend frontend`, every service healthy. No paid call, remote job or generation was started.

*Screenshots.* Before (light, 1440 × 900): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-008/before/`. After (light and dark, 1440 × 900, with `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-008/after/`. Full-height pages while building: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-008/iter1/`. Checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-008/checks/`.

---

### UX-009 — App shell

**Status:** Completed

**Objective.** The shell of §4.4: a sidebar with icons and recent projects, and a top bar with breadcrumbs, search, jobs, system status, theme and help. Banners appear only when work is blocked.

**Starting points.**
- `components/AppLayout.tsx`, `components/BackendStatus.tsx`, `components/GpuBanner.tsx`, `hooks/useRefreshAll.ts`, `router.tsx`, `components/RouteError.tsx`, `pages/NotFoundPage.tsx`.
- `/api/health`, `/api/jobs/capacity`, `/api/jobs/diagnostics`, and the jobs list for the running and queued counts.

**Scope.**
- **Sidebar:**
  - 232 px wide, collapsing to 64 px; the state is remembered;
  - **Recent** (the last five projects opened, kept in the browser);
  - **Tools**, with the Demo lab link (keep `DEMO_LAB_PORT`).
- **Top bar:**
  - **Breadcrumbs** built from route `handle`s with `useMatches`. The project and step crumbs have menus.
  - **Jobs** count and popover.
  - **System status** dot and popover. It replaces the "Backend OK · FFmpeg" text and the banners that do not block work.
  - **Theme switch**, moved from UX-003.
  - **Help menu:** Keyboard shortcuts (filled in by UX-010), About, and **Refresh all**.
- **One blocking banner:** one line, with **Details** and an action. It can be dismissed until the state changes.
- **Error pages:** `RouteError` and Not found use `EmptyState`, with a way back.
- **Content width:** the project, review and lab pages use the full width. Reading pages (Settings, project settings, forms) are capped at 960 px and centred.

**Out of scope.** The command palette (UX-010). The project's own bar (UX-013).

**Depends on.** UX-002, UX-005.

**Done when.**
- Every page renders in the new shell in both themes and at 1100 px.
- The status dot shows each state the health endpoint can report. Planning decides how to reach each one safely, and the notes say how.
- Breadcrumbs and Recent work. The Demo lab link still opens the Demo lab.
- The standard checks pass.

**Completion checklist.**
- [x] Sidebar with Recent and Tools
- [x] Top bar: breadcrumbs, jobs, status, theme, help
- [x] Blocking banner; `BackendStatus` and `GpuBanner` retired
- [x] Error pages; content widths
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).* The shell lives in `frontend/src/components/shell/` (it knows projects and steps, so it is not in `ui/`), drawn by `components/AppLayout.tsx` with Mantine's `AppShell` in `layout="alt"` (the sidebar is full height, the top bar sits beside it).
- **Sidebar** (`Sidebar.tsx`): the brand row (`AppLogo.tsx`, the favicon's mark in iris; `public/favicon.svg` redrawn in iris too) at the top bar's 52 px height, then Projects, Activity, Lab and Settings with their §4.3 icons, **Recent** and **Tools** (Demo lab, `DEMO_LAB_PORT` 5490 kept, opens in a new tab), and **Collapse** at the bottom. 232 px, or 64 px collapsed (icons with tooltips on the right, group labels become short rules, recent projects become their first letter in a small tile); the state is `visionaistd.sidebarCollapsed` in local storage. Rows are 32 px, the open place uses the iris light fill, the open project in Recent is marked more quietly.
- **Recent** (`recentProjects.ts`, `useRecentProjects`, `useTrackRecentProject.ts`): `visionaistd.recentProjects` in local storage, at most five `{id, name}`, newest first. A project is put first when any of its pages has loaded it (the page's own `useProject` query, so no extra request), and taken out when its address answers 404. Names show at once from storage and are checked against `GET /api/projects` (`useProjects`): a deleted project drops out, a renamed one shows its new name.
- **Breadcrumbs** (`Breadcrumbs.tsx`, `routeHandle.ts`): `router.tsx` is now nested (`projects` › `:projectId` › index / `pipeline/:stepKey` / `classic` / `settings`; `lab` › `:tab`) and each route has a `handle` `{ crumb, width }`; the top bar walks `useMatches()`. Crumb kinds: `page` (a link to the route), `project` (the name, with a menu of the current project, the other recent projects and **All projects**), `step` ("Overview" or the open step, with a menu of Overview, the project items and every step grouped as on the board with its `StatusIcon`, scrolling), `labTab`. The Lab tabs moved to `components/lab/labTabs.ts` (`LAB_TABS`, `labTabLabel`) so the crumb does not load the Lab page. The "All projects" and "Back to the project" `BackLink`s on the board, the classic view and project settings are gone: the crumbs replace them.
- **Jobs** (`JobsIndicator.tsx`, `useActiveJobs` and `ACTIVE_JOBS_KEY` in `api/jobs.ts`): `GET /api/jobs?status=running&status=queued&limit=200` (with `X-Total-Count`), polled every 3 s while any job is active and every 30 s otherwise; `MutationCache.onSuccess` in `queryClient.ts` asks again after any action, so a job started here shows at once. The button reads "2 running · 1 queued" (a spinning running icon) and is hidden when nothing is active. Its popover (`ActiveJobsList`) lists the newest eight with the job's `StatusIcon` (stage words in the tooltip), what it makes (`jobTypeLabel`), the project or "Lab", and how long it has waited or run; a row opens the project or the lab tab; **Open in Activity** goes to `/activity?status=running&status=queued`.
- **System status** (`systemStatus.ts` `summarizeSystem`, `useSystemStatus.ts`, `SystemStatusButton.tsx` with `SystemDot` and `SystemStatusPanel`): one dot from `GET /api/health` and `GET /api/gpu/status` (both already polled every 30 s). The popover has a row per check, each with its dictionary key (`done`, `warning`, `problem`, `off`, `not_started`; no local status map), a few words, one detail line, a relative time where there is one, and a link: Backend (answering / not responding, with the last known rows kept), Database, Files folder (own folder or inside the volume), FFmpeg (with ffprobe), Database snapshot (OK / over 3 days old / none yet / off → **Backups**), Remote server (answering / busy / not answering / not tested yet → **Test**) and Remote server API (approved / changed / not approved / could not be checked / not checked yet → **Review**); **Check now** asks both again. The dot is the worst row: red for a problem, amber for a warning, green otherwise, a gray ring before the first answer. The links use the new `/settings?tab=` address: `SettingsPage` keeps its tab in the address with `useUrlState` (`tab`), and Google's `?youtube=` return now becomes `?tab=YouTube`.
- **Blocking banner** (`BlockingBanner.tsx`): one line under the top bar, full width of the content, in a pale red: the title, the message, **Details** (opens the status popover), the action (**Review in Settings**, or **Retry** when the backend does not answer) and a close button. It shows only while work is blocked, the most important first ("And 1 more." when two are): the backend not responding; the backend degraded (database, files folder, FFmpeg); the remote server not answering; remote server jobs waiting for the API (`waiting_jobs` > 0 with the API changed, not approved, unreadable or unchecked). Dismissing stores the state's signature in session storage, so it stays away in this tab, across reloads, until the state changes or clears. Busy, an old snapshot and an API waiting with no job waiting show only on the dot.
- **Theme** (`ThemeMenu.tsx`): an icon (system, sun or moon, the choice) opening System / Light / Dark with a check on the chosen one. `ui/ColorSchemeSwitch.tsx` stays only on `/dev/ui`.
- **Help** (`HelpMenu.tsx`): **Keyboard shortcuts** (a dialog from `keyboardMap.ts`: the keys that work today, for lists, video, sound and full-screen pictures, drawn with `ShortcutHint`; UX-010 adds the global keys), **About Vision AI STD** (when this copy was built, from `__APP_BUILT_AT__` set by `define` in `vite.config.ts` and declared in `src/globals.d.ts`; the database revision and FFmpeg version from the health answer; a link to `/api/docs`) and **Refresh all** (`useRefreshAll`, then a toast "Every page's data was loaded again.").
- **Error pages**: `RouteError` now sits on a pathless layout route inside the shell (sidebar and top bar keep working), with `EmptyState` ("This page stopped working", the message in monospace, **Reload the page** and **Go to Projects**); a `standalone` copy stays on the root for a shell that fails. `NotFoundPage` and `ProjectNotFound` use `EmptyState` too ("This page does not exist" with the address, **Go back** when there is history, **Go to Projects**).
- **Content width**: the route `handle.width`; `reading` (Settings, project settings, the classic view) is 960 px and centred, everything else full width. The pages' own `maw` (820 and 1000) were removed. The page padding is now 24 px (`lg`); the board's sticky step list uses `--app-shell-header-offset` instead of a fixed 76 px.
- **Retired:** `components/BackendStatus.tsx` and `components/GpuBanner.tsx` are deleted; the header's Refresh button and its theme control are gone.
- **Icons** (`ui/icons.ts`): `collapseSidebar`, `expandSidebar`, `themeSystem`, `themeLight`, `themeDark`, `reload`, `notFound`, `chosen`, `crumbSeparator` (§4.3 updated).
- **Gallery**: "App shell" on `/dev/ui` (`ui/gallery/ShellSections.tsx`): the dot and panel in six states from made-up answers (all good, caveats, remote server blocked, backend degraded, backend not responding, checking), every banner, and the jobs popover with jobs and empty.

*Planning decides, settled.*
- How each status state is reached safely: the pure `summarizeSystem` is drawn on `/dev/ui` from made-up answers, and the interaction check (`/private/tmp/claude-501/s/529532476948/scratchpad/ux009/interact.py`) answers `/api/health` and `/api/gpu/status` **in the browser** (`page.route`) with made-up bodies for busy, old snapshot, remote server unreachable, API changed with 3 jobs waiting, not approved, degraded (503, files folder), nothing tested, and backend down (the requests aborted). Nothing on the server was changed or stopped.
- Owner delegated: decided the banner also covers a backend that does not answer or is degraded (database, files folder, FFmpeg): they block every save, and the header's red "Backend unreachable" text it replaces was the only other sign.
- Owner delegated: decided an API change blocks (red, banner) only while remote server jobs wait for it; with none waiting it is amber on the dot. "Not tested yet" and "Off" rows are gray and do not change the dot.
- Owner delegated: decided the classic view is a reading page (960 px), like project settings and Settings; Projects, Activity, the board, the Lab and the gallery use the full width.
- Owner delegated: decided the Keyboard shortcuts item already opens a real dialog with the keys that exist (lists, players, lightbox) rather than waiting for UX-010, so nothing in the menu is empty.
- Owner delegated: decided About shows the build time of the frontend (there is no version number: `package.json` is 0.0.0), the database revision and the FFmpeg version.
- Owner delegated: decided Recent keeps names in the browser and checks them against the projects list, and that a recent project in the collapsed sidebar shows as its first letter with the name in the tooltip.

*Done differently.*
- The board, classic view and project settings lost their back links (the crumbs do the same); UX-013's project bar builds on the crumbs.
- `SettingsPage` gained `?tab=` in the address so the status links open the right tab (a small change outside the listed files, needed for "a link to fix it").
- The favicon was redrawn in the brand colour to match the sidebar's mark.

*How it was checked.*
- Interaction check (`interact.py`, light and dark, every non-GET request aborted; none was made): Recent lists the projects opened, newest first; the tab title and crumbs ("Projects | Gema4VsQwen4 | Make the graphics"); the step crumb's menu opens Story Bible; the theme menu switches and **System** restores `auto`; Keyboard shortcuts, About and Refresh all; Collapse, its tooltip, collapsed after a reload, expand; the Demo lab link is `http://127.0.0.1:5490` (and answers 200); `/settings?tab=Backups` opens Backups; each made-up status state gives the expected dot and banner (busy, old snapshot, not approved and nothing tested: no banner; unreachable, API changed with jobs, degraded and backend down: banner); Dismiss hides the banner and it stays hidden after a reload; Details opens the popover; made-up active jobs show "2 running · 1 queued" and the popover; a page whose code fails to load (its chunk refused) shows the error page inside the shell. No console errors.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend`, every service healthy.

*Screenshots.* Before (main pages, the Lab, projects 94 and 98, both themes and sizes): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-009/before/`. After (the full set, 126 pages, both themes and sizes, with `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-009/after/`; two pages that logged a browser-side `ERR_NETWORK_IO_SUSPENDED` while the computer slept were taken again with no error: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-009/after-recheck/`. Checks (menus, popovers, dialogs, each status state, jobs, the error page, collapsed at 1100 px): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-009/checks/`.

---

### UX-010 — Command palette and keyboard map

**Status:** Completed

**Objective.** ⌘K reaches every project, step, scene, lab tab, setting and common action. `?` lists every shortcut, and the global keys of §4.5 work.

**Starting points.**
- `router.tsx` and `board/boardSteps.ts`.
- The settings groups and lab tabs.
- The two places with shortcuts today: `story/SelectionToolbar.tsx:104-150, 218-293` and `story/BoundaryCutModal.tsx:260-286`.

**Scope.**
- **Palette:** `@mantine/spotlight` (D-1), with the sources and actions of §4.5. Recently used entries come first, remembered in the browser. Scenes come from the cheapest existing query, which Planning finds.
- **Shortcut registry:**
  - `useShortcut(keys, handler, { scope, description })` on `@mantine/hooks`' `useHotkeys`, with the guard for text fields;
  - the `?` dialog lists the registry by scope;
  - `G` then a letter; `[` and `]` for the previous and next step; `/` focuses the page's search.
- **Existing shortcuts** (mark-up, the boundary slider) are registered, so they appear in the map.

**Out of scope.** Review keys (UX-017 registers them).

**Depends on.** UX-009.

**Done when.**
- ⌘K opens on every page and finds each kind of entry, with the recent ones first.
- `?` lists every shortcut in the app.
- No shortcut fires while typing in a field.
- The standard checks pass.

**Completion checklist.**
- [x] Spotlight with every source and action
- [x] Shortcut registry and the `?` dialog
- [x] Global keys; existing shortcuts registered
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change).* `@mantine/spotlight` 9.7.0 added (D-1), its styles in `main.tsx`.
- **Palette** (`components/shell/palette/`): `CommandPalette` (Spotlight compound API with its own store in `paletteStore.ts`: `openCommandPalette`, `closeCommandPalette`, `commandPaletteOpened`), mounted once by `AppLayout`; the top bar's **Search…** field (`SearchButton.tsx`, with ⌘K drawn) opens it. `usePaletteEntries` builds the entries and is mounted only while the palette is open; `paletteSearch.ts` (`paletteSections`) ranks them; `paletteRecent.ts` keeps the last twelve used ids in `visionaistd.paletteRecent`. Sources: **Actions** (New project, which opens `CreateProjectModal` in place on any page; Run only what is out of date; Open review: graphics, evidence, footage, only when the step exists and is not switched off, each with its status; Show failed jobs → `/activity?status=failed`; Switch theme; Use the system theme; Keyboard shortcuts), **This project** (Overview, the six project items, every step grouped as on the board with its `StatusIcon` and group, Project settings, Classic view), **Scenes** ("Scene 4 · Names, Engines and Luggage" with its description), **Projects**, **Pages** (Projects, Activity, Lab, Settings with their G-keys drawn, and System status, which opens the status popover), **Lab** (the nine tabs from `LAB_TABS`) and **Settings** (each group of `GET /api/settings`, then Secrets and Backups, as `/settings?tab=`). Rows are 40 px with the concept icon, a one-line description ending in an ellipsis, and the chosen row in the quiet iris fill; the footer shows the keys.
- **Shortcut registry** (`ui/keyboard/`, exported from `ui/index.ts`): `useShortcut(keys, handler, { scope, description, enabled, within, inFields, whileOverlay })` over `registerShortcut` in `registry.ts`, one document listener, keys matched with `@mantine/hooks`' `getHotkeyHandler`, sequences ("g p", 1.5 s), symbols matched as typed, newest registration first; `useRegisteredShortcuts` for the dialog; `PAGE_SEARCH_PROPS` and `focusPageSearch` for `/`.
- **`?` dialog** (`KeyboardShortcutsDialog.tsx`, open state in `keyboardDialog.ts`): `keyboardMap.ts` (now with a `scope` per group: Everywhere, In a project, Lists, Mark-up, Cut point, Video, Sound, Pictures) merged with every registered shortcut by scope, so a key a component registers appears even if the map lacks it (UX-013's step-rail keys already show this way). The help menu item opens the same dialog and shows `?`.
- **Global keys** (`GlobalShortcuts.tsx`, mounted by `AppLayout`): ⌘K, `?`, G then P / A / L / S, `/`, and `[` / `]` (`projectSteps.ts`: the board's order, Overview first, switched-off steps skipped, only on the board's pages). Esc stays with Mantine (dialogs, drawers, menus) and the bulk bar (selection), as listed.
- **Existing shortcuts registered**: the mark-up keys of `SelectionToolbar` (E, G, B, F, Esc; scope `markup`) and the cut-point slider of `BoundaryCutModal` (←/→ 5 ms, with Shift 50 ms; `within` the slider) now use `useShortcut`; their own `keydown` code is gone.
- **Small supporting changes**: `StoryPipelinePanel` keeps its scope in the address (`?scope=out_of_date`, `useUrlParam`); `ScenesPanel` scrolls to and tints the scene named by `?scene=`; `SpokenSearch` is marked as the page search; `ui/selection/keys.ts` `overlayIsOpen` counts only overlays on screen (a closed, kept-mounted popover blocked every key on `/dev/ui`) and gains `modalIsOpen`; icon `systemStatus` (`IconHeartbeat`, §4.3).
- **Gallery**: "Command palette and keys" on `/dev/ui` (`ui/gallery/KeyboardSections.tsx`): the search field, open buttons, a live `useShortcut` (Shift+D, with a switch for the disabled state) and a page-search field showing the typing guard.

*Planning decides, settled.*
- Scenes come from `useScenes` (`GET /api/projects/{id}/scenes`): the query the Scenes step and the Run panel already share, no model call, and it is asked only while the palette is open on a project. The pipeline board, the projects list and the settings usually come from the cache.
- Owner delegated: decided "Run only what is out of date" never starts a run from the palette: it opens Run the whole story with "Only what is out of date" chosen (its description says how many steps have out-of-date work), and the run's own Regenerate button and confirmation start it. No palette entry starts paid, remote-server or destructive work.
- Owner delegated: decided "Open review" opens the graphics, evidence or footage step until UX-017's review screen exists, and a scene opens the Scenes step at that scene (`?scene=`) until UX-026's scene workspace exists.
- Owner delegated: decided ⌘K also works while typing in a field (it types nothing) and over a popover or menu, but does nothing over another modal so no question is left open behind it; every other key is ignored in fields and over any open overlay.
- Owner delegated: decided `/` focuses the marked page search, else a search input or a field whose placeholder starts with "Search" (so the Projects and step-rail searches work without edits), and opens the palette on a page with none.
- Owner delegated: decided "Recent" shows five of the last twelve used entries, the matching ones first when searching; with nothing typed the palette shows Recent, Actions and Pages, and typing searches everything, the group with the best match first, eight rows per group.
- Owner delegated: decided Switch theme toggles light and dark from what is shown, with a separate "Use the system theme".

*Done differently.*
- `useShortcut` is built on `@mantine/hooks`' hotkey matcher (`getHotkeyHandler`) with one shared listener rather than one `useHotkeys` per hook: `useHotkeys` has no sequences and no precedence, and G for Graphic in mark-up must win over G then P.
- The `?` dialog does not mark which groups work on the open page: the list and player keys are bound to their elements, not registered, so the mark would be wrong for them.
- The New project action renders `CreateProjectModal` (UX-012's dialog, `opened` / `onClose`) from the palette, so it opens on any page without leaving it.

*How it was checked.* `/private/tmp/claude-501/s/529532476948/scratchpad/ux010/interact.py`, light and dark, against a Vite dev server (every non-GET request aborted; none was made): ⌘K opens with the first row chosen; Enter opens the best match; Recent comes first after use; steps with status icons, scenes, Open review, a Lab tab, a Settings group and a project are found; "Nothing matches"; a scene opens the Scenes step tinted; Run only what is out of date opens the run with that scope chosen and sends nothing; `]` then `[`; `?` lists all eight groups; G then A / S / L / P; `/` focuses the spoken-words search and the Projects search and opens the palette on Activity; `?`, G and A typed in a field do nothing; the gallery's Shift+D counts outside the field only; New project opens the dialog (closed, not submitted); System status opens the popover; Switch theme and back to the system theme; Show failed jobs. 42 checks pass in each theme; no console errors. Standard checks: `npm run lint`, `npm run typecheck` and `npm run build` pass on the whole frontend. Built in a parallel round: the checks ran on a Vite dev server (port 5510) proxied to the running app; the frontend container is rebuilt by the orchestrator.

*Screenshots.* Before (Projects, Activity, Settings, Lab, project 98's board, Scenes and speech, both themes and sizes): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-010/before/`. After (the same pages with the graphics step and `/dev/ui`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-010/after/`. Checks (palette states, the keyboard map, the pointed scene, the run with its scope, New project, System status, the gallery, both themes): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-010/checks/`.

---

### UX-011 — Projects home

**Status:** Completed (2026-12-17)

**Objective.** The projects page of §4.6. Cards show a picture, the kind, progress, the "needs you" count and the last activity. The page has search, filters and sort, and keeps the table as an option.

**Starting points.**
- `pages/ProjectsPage.tsx`.
- The projects list endpoint in `backend/app/api/`, which Planning finds. It has no `kind`.
- The board endpoint (`/api/projects/{id}/pipeline-board`).
- `thumbnail_url` from publishing, and the renders.

**Scope.**
- **Backend (B-1):** the list summary of §4.18. Planning decides how to keep it fast. Run `npm run gen:api`.
- **Page:**
  - card and table views;
  - search, a kind filter, a state filter and sort, all kept in the address;
  - a ⋯ menu on each project;
  - select mode with the UX-007 kit, so bulk delete uses `DeleteDialog`;
  - an empty state, and skeleton cards.
- **The picture** falls back in the order given in §4.6.

**Out of scope.** New project (UX-012).

**Depends on.** UX-006, UX-007, UX-008.

**Done when.**
- All 9 projects show with their kind, progress and last activity.
- The list request takes under 300 ms, and the notes estimate the time for 50 projects.
- Search, filters and sort work and survive a reload.
- Delete works: checked on a test project made for the check.
- The standard checks pass, and `gen:api` was run.

**Completion checklist.**
- [x] B-1 summary, `gen:api`
- [x] Cards, table, search, filters, sort in the address
- [x] ⋯ menu; bulk delete on the new kit
- [x] Empty state; skeletons
- [x] Standard checks

**Completion notes.**

*What was built, backend (B-1).*
- `GET /api/projects` (`backend/app/api/projects.py`) now gives each `ProjectSummary` its `kind`, `last_activity_at`, `picture_url` with `picture_source` (`thumbnail`, `render` or `presenter`), `render_seconds` (the newest render's length), its jobs now (`queued` with the paused ones, `running`, `pipeline_active`) and, only when asked with **`?steps=true`**, `steps` (`ProjectStepsOut`: `done`, `total`, `needs_you`, `problems`, `out_of_date`, `running`) with `steps_current`. The sidebar, the Lab and Activity keep calling it without `steps`, so they never start any counting. No table changed, so no migration and no `DATABASE_STRUCTURE.md` entry.
- `backend/app/services/project_summaries.py`:
  - `facts(session, projects)` makes the cheap facts in six queries, whatever the number of projects: the activity of every project (`services/activity.snapshots`, a batched form of `snapshot` that gives the very same revision), the newest job times, the chosen thumbnail (`thumbnails.chosen`), the newest `story_render` (its poster through `posters.poster_url`, and `duration_s`), and an explainer's presenter (the first cast character's current look, `face` angle, else `front`).
  - The picture falls back as §4.6 says: chosen thumbnail, newest render's poster, presenter, then nothing (the page draws the kind's icon).
  - Last activity is the newest of: the project's creation, its jobs' created / started / finished times, and its last saved change in this backend process (`db/activity.written_at`, kept beside the write counter; lost on a restart, when the job times still count).
  - Step counts (`tally(board)`) come from the pipeline board and are cached in memory under the project's activity revision. The board endpoint stores the counts of every board it makes (`remember`), and the list answers from the cache, saying whether the counts are current. A project whose counts are missing or old is queued, and one background task (`project-step-counts`, stopped at shutdown in `main.py`) counts the queued projects one at a time, each in its own read-only session with the state memo on. It waits 0.5 s before starting, so the answer that queued them goes out first, and a project is counted again at most every 15 s (`MIN_RECOUNT_S`).
  - `needs_you` counts the steps with the board status `owner`, plus one while a run waits at a review point or is paused; `problems` counts `attention`; `total` leaves out the steps that are off.
- `backend/tests/test_project_summaries.py` (5 tests): the batched revisions equal `snapshot`; the picture fallback (a story's cast is not its picture), the render length and the last activity; the tally without the off steps; counts current only at their revision, the 15 s limit, and `forget_others`. All 364 backend tests pass.
- `npm run gen:api` was run (`ProjectStepsOut` and the new `ProjectSummary` fields in `frontend/src/api/schema.d.ts`).

*What was built, frontend.*
- `api/projects.ts`: `useProjectsOverview()` (key `["projects", "overview"]`, `?steps=true`) asks again every 5 s while any project's counts are not current or it has jobs going on, and stops otherwise. The paged `useProjectsPage` and `loadAllProjects` are gone (every project is loaded, and filtered and sorted in the browser).
- `pages/ProjectsPage.tsx` with `components/projects/home/`:
  - `ProjectCard`: the picture on the stage at 16:9 with the newest render's length over its corner (`ProjectPicture`, falling back to `Icons.explainerKind` / `Icons.storyKind` when there is no picture or it does not load), the name (a link) and the ⋯ menu, "Explainer · 16:9" and "Updated 2 h ago" (`TimeAgo`), the steps bar with one part per status (`ProjectProgress`: done, out of date, needs you, problems, running, in the dictionary's colours; "41 of 46 steps" or "Done"; a skeleton while the counts are first made), and the status words with their dots (`ProjectSignals`: Running, "1 needs you", "2 problems", "5 out of date"). A click on the card opens the project; ⌘-click and Shift-click select (`cardClick.ts` keeps links, buttons, the checkbox and menu items to their own clicks).
  - `ProjectsTable`: a thumbnail, name, kind and shape, progress, status, video length, last activity, created and the ⋯ menu; it scrolls sideways below about 1300 px.
  - `ProjectMenu`: Open, Settings, Delete… (red, at the bottom of the menu, behind a divider). Delete… opens the existing `DeleteProjectModal`; the red **Delete** on every row is gone.
  - The toolbar: search by name (with a clear button), the kind (`Select`: All kinds, Story, Explainer), the state chips with counts (`FilterChips`: All, Needs you, Running, Done), the sort (Last activity, Name, Created) and the cards-or-table switch. Search, kind, state and sort are in the address (`useUrlState`, `PROJECTS_URL` in `projectsFilter.ts`: `?q=`, `?kind=`, `?state=`, `?sort=`); the switch is remembered in the browser (`visionaistd.projectsLayout`).
  - Selection on the UX-007 kit: the checkbox on hover (over the picture on a card, its own column in the table), J/K/X/⌘A and Enter, the `BulkActionBar` with **Delete…** into `DeleteDialog` through `useProjectsDeletion`. What the search or a filter hides stays selected and is counted as hidden.
  - Empty states: "No projects yet" with **New project**; "No projects match" with **Clear the search and filters**. Skeleton cards (`SkeletonCards` with a 16:9 frame) or rows on the first load.
  - **New project** opens `CreateProjectModal` (`opened`, `onClose`), which UX-012 rebuilt as the five-step dialog in the same file.
- Icons (`ui/icons.ts`, §4.3): `open` (`IconArrowUpRight`), `viewCards` (`IconLayoutCards`), `viewTable` (`IconTable`). The kind icons are UX-012's `storyKind` / `explainerKind`.

*Planning decides, settled.*
- Owner delegated: decided how the list stays fast: the cheap facts from stored state in a fixed number of queries, and the step counts from the board cached under the activity revision and made in the background, with `steps` asked for only by the projects home. Building every board in the request was measured at 0.2 to 1.8 s per project (about 10 s for nine).
- Owner delegated: decided "Needs you" on the cards shows the owner's steps and review points ("1 needs you", orange) and problems ("2 problems", red) as two words, and the **Needs you** filter takes both, as the Overview's "Needs you" does (§4.8).
- Owner delegated: decided the presenter's picture is the `face` angle of the current look (else `front`), and only for an explainer.
- Owner delegated: decided the list is loaded whole and filtered, sorted and selected in the browser (no pages): nine projects today, 50 in the target.
- Owner delegated: decided the single delete keeps the full `DeleteProjectModal` (it lists the characters and environments the project made), and the bulk delete keeps `DeleteDialog`.

*Timing.* Measured on the running app (curl through nginx): `GET /api/projects?steps=true` takes 70 to 110 ms for the nine projects once the counts are current (90 ms before this phase without any of the new fields). Inside the backend, `facts` takes about 55 to 65 ms for nine projects and the same for 54 (the nine repeated six times), since its six queries do not grow with the count; for 50 projects the list should stay near 100 ms. After a change (a restart, or any write that is not a project's, which changes every revision), the counts are made again in the background at about 1 s per project (about 50 s for 50), and while that runs a list request can take 0.3 to 0.9 s, because the board's work shares the backend's event loop. The page shows the cached cards meanwhile.

*Done differently.*
- The card shows the length of the newest render over the picture, not on its own line, and the relative time on the kind line ("Updated 2 h ago"), so every card has the same five lines.
- `db/activity.py` gained `written_at` (the last counted commit's time per project), outside the files listed, for "last activity".

*How it was checked.*
- Views (`/private/tmp/claude-501/s/529532476948/scratchpad/ux011/views.py`, read-only, every non-GET request aborted): cards, `?state=needs_you`, `?q=qwen&sort=name`, `?q=zzzz&kind=story` (no match) and the table, in both themes at 1440 × 900 and 1100 × 800, loaded from the address (so they survive a reload). No console errors.
- Delete (`delete_check.py`): three projects made for the check ("ZZ UX-011 check A/B/C", stories, through the API); A deleted through its ⋯ menu and `DeleteProjectModal`, B and C selected and deleted through the bar's `DeleteDialog` ("Delete 2 projects"); none is left. Only those three delete requests were let through.
- Standard checks: `uv run ruff check .`, `ruff format --check .`, `pytest` (364 passed); `docker compose up --build -d backend`, healthy, `npm run gen:api`; `npm run lint`, `npm run typecheck`, `npm run build` pass. The page was checked on a Vite dev server (port 5511) against the running backend, as the parallel round asks. No paid call, remote job or generation was started.

*Screenshots.* Before (1440 × 900 and 1100 × 800, light and dark): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-011/before/`. After: the screenshot set `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-011/after/set/` and the views `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-011/after/views/`. While building: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-011/iter1/`. Delete check: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-011/checks/`.

---

### UX-012 — New project and project settings

**Status:** Completed

**Objective.** New project becomes the five-step dialog of §4.6. Project settings are rebuilt on `FormShell`, with the sticky save bar and the leave guard (§4.15).

**Starting points.**
- `projects/CreateProjectModal.tsx` (665 lines), `projects/ProjectSettingsForm.tsx`, `pages/ProjectSettingsPage.tsx` and `projects/lastProjectSettings.ts`.
- `useUnsavedChanges` from UX-001.

**Scope.**
- **`ui/forms/`:**
  - `FormShell`, `FormSection` and `SaveBar`, which is sticky and says why Save is disabled;
  - field errors taken from the server's `detail`;
  - `useUnsavedChanges`, moved here and extended to drawers and modals.
- **New project:**
  - five steps: Format → Kind → Speech and voice → Visuals → Review;
  - visual cards for the orientation, kind and speech;
  - a lock icon on the choices that cannot be changed later;
  - defaults from the last project, and Enter for **Next**.
  - Every field of today's dialog is kept. Planning maps each one to a step, and the notes give the map.
- **Project settings:** the same sections as the wizard, with the locked choices shown as read-only. It has the save bar and the leave guard.

**Out of scope.** Review-point settings, which stay in the run (UX-016; §7.1). The settings page of the app (UX-028).

**Depends on.** UX-001, UX-006.

**Done when.**
- Two test projects, one from the old dialog before the change and one from the wizard with the same choices, have the same settings, compared through the API.
- Project settings shows "Unsaved changes", **Discard** and **Save**. Leaving with changes asks.
- The standard checks pass.

**Completion checklist.**
- [x] `ui/forms/`: FormShell, SaveBar, field errors, leave guard
- [x] Five-step new project, every field mapped
- [x] Project settings on FormShell
- [x] Old and new projects compared
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).*
- **`ui/forms/`** (exported from `ui/index.ts`):
  - `FormShell` (`FormShell.tsx`): a `<form>` of sections with the leave guard (`useUnsavedChanges(dirty, leavePrompt)`), Enter in a field saves when nothing stops it, `problems` (why Save cannot be pressed), `error` (a failed save that names no field), and `onLoadNewer` (the yellow "Changed somewhere else" alert with **Load the newer version**). `FormSection` (heading, one line, ⓘ), `SaveBar` (sticky at the bottom of the viewport inside the form's column while something changed: "● Unsaved changes · [Discard changes] [Save]"; when Save is disabled it says why in its tooltip and as a list on the bar; "Not saved: …" for a failed save; `inline` for the gallery), `LockMark` (the lock with its reason on hover), `FieldLabel` (label + lock + ⓘ), `LockedValue` (a choice made at creation, read-only with the lock), `LOCKED_LATER`.
  - `ChoiceCards` + `ShapeFrame` (`ChoiceCards.tsx`): a radio group drawn as cards, each with a picture, a name, one line and an optional "what you get" list; 1, 2 or 3 columns; lock, ⓘ, error, disabled options.
  - `useFormDraft(saved)` (`useFormDraft.ts`): the draft over saved values. A clean draft follows newer saved values quietly; a dirty one is kept and `hasNewer` / `loadNewer()` offer the newer version (the UX-002 risk); `acceptSaved(values)` after a save; the diff is taken against `base` (what the draft started from), so a change saved elsewhere is not sent back.
  - `serverError(error, labels)` / `errorFor(error, field)` (`fieldErrors.ts`): the server's `detail` is matched to fields by the label it starts with (longest wins; one label may name two fields, "Generation size …"); a message that names no field stays with the form.
  - The leave guard moved here: `ui/forms/useUnsavedChanges.ts` (same API; `confirmAction` directly). The 22 importers now import it from `ui/forms`; `hooks/useUnsavedChanges.ts` is a one-line re-export kept because `PipelineBoardPage` (UX-013, built in parallel) still imports the old path. Extended to modals and drawers: `GuardedModal` / `GuardedDrawer` (`guardedOverlays.tsx`) are their own unsaved scope, so the X, Escape and a click outside ask before the changes inside are lost; `useGuardedClose(scope, onClose, prompt?)` and `useRequestClose()` (`guardedClose.ts`) give a **Cancel** button the same question.
- **New project** (`components/projects/CreateProjectModal.tsx`, same export and props, so the projects page and the command palette open it unchanged): a `GuardedModal` (720 px) with a Mantine `Stepper` of five steps, Format → Kind → Speech and voice → Visuals → Review (`newProject/NewProjectSteps.tsx`), state and rules in `newProject/newProjectForm.ts` (`FIELD_STEP`, `stepProblems`, `createBody`, `rememberedSettings`, `CREATE_FIELD_LABELS`), presenter and set in `newProject/PresenterFields.tsx`. Cards: the orientation as frames of the video's shape (`16:9`, `9:16`, with the size and what it is for), the kind with its icon (`Icons.storyKind`, `Icons.explainerKind`, new in `ui/icons.ts`) and a three-line "what you get", the speech with a narrator and a characters icon (the silent one faint), and the voice, voice source, captions and callout style as cards. The lock (tooltip "It cannot be changed after the project is created.") marks Orientation, Kind, Presenter, Set, Speech, Voice and Graphics. Defaults come from the last project (`lastProjectSettings.ts`, unchanged; AI suggestions still start off); **Reset to defaults** stays. **Enter is Next** (and Create project on Review) from a field, a switch or a card, never in a text area or an open list; each new step takes the focus and scrolls to the top. Next is disabled with the reason in its tooltip and beside it ("Give the project a name.", "Choose landscape or portrait.", "Choose a presenter for the explainer."); a step header opens any step already reached. Review lists every choice by step with the locks and an **Edit** per step. Closing with changes asks "Discard this new project?" (**Keep editing** / **Discard**); after **Create project** the new project opens without asking. A failed create shows inline (`errorShownInline` on `useCreateProject`): a message naming a field opens that step and shows at the field, others in a red Alert above the buttons. Shared card lists in `projectChoices.ts`, pictures in `projectVisuals.tsx`, words in `projectWords.ts` (`SWITCH_HELP`, `aspectText`, `videoFormatText`).
- **Project settings** (`ProjectSettingsForm.tsx`, `pages/ProjectSettingsPage.tsx`): `PageHeader` "Project settings" and a `FormShell` with the wizard's sections: **Format** (name; the orientation, locked; the **video format chip** "16:9 · 24 fps" with the sizes in its popover, `VideoFormatChip.tsx`, Appendix C.3; the five numbers under a **Sizes and frame rate** disclosure that opens by itself on an error), **Kind** (kind, presenter and set, locked, from the cast), **Speech and voice** (speech or voice, locked; voice source cards; delivery), **Visuals** (presenter on camera: staging and outfit; on screen: graphics as a disabled switch with the lock and "On"/"Off" in its line, evidence, footage, sound effects, AI suggestions; captions and callouts), and **Music** (music, ambience). Each field has one line; the longer help moved behind ⓘ, and once a field is changed its line says what saving does ("Saving makes every presenter shot out of date."). The browser checks the name, the sizes (range, multiple of 64, even, the orientation's shape) and the frame rate with the server's words (`checkDraft` in `settingsDraft.ts`), at the field and in the save bar; the server's errors go to their fields through `SETTINGS_FIELD_LABELS`. `changedFields(base, draft)` sends only what the owner changed; a save shows the toast "Settings saved." The form is no longer keyed by `settingsKey` (removed), so a draft survives a change saved elsewhere.
- **Gallery:** "Forms" on `/dev/ui` (`ui/gallery/FormSections.tsx`): a working `FormShell` (change, empty name, save, change the saved values elsewhere), `SaveBar` ready / saving / disabled with reasons / failed, `ChoiceCards` with a disabled option and an error, `LockedValue`, and a `GuardedModal` that asks on Escape.

*Field map (old dialog → step).* 1 Orientation → Format; 2 Name → Format; 3 Kind → Kind; 4 Speech (story) → Speech and voice; 4 Presenter, 5 Set → Kind; Presenter staging, Presenter outfit → Visuals; 6 Voice, Voice source, Presenter delivery → Speech and voice; Graphics, Evidence, Footage, Sound effects, AI suggestions → Visuals; 7 Captions, Callouts, Callout style → Visuals; Reset to defaults → the dialog's footer. Nothing was dropped; the request is built exactly as before (`createBody`).

*Planning decides, settled.*
- The field map above. Owner delegated: decided the presenter and the set belong to **Kind** (they are what makes an explainer and are locked), and staging and outfit to **Visuals** (how the presenter looks on camera).
- Owner delegated: decided a story's Visuals step says in one line that it has no visual choices to make now, rather than skipping a step, so both kinds see the same five steps.
- Owner delegated: decided project settings adds a **Music** section after the wizard's four (the wizard never asked about music; both switches can change at any time), and shows no Visuals section for a story.
- Owner delegated: decided the dialog's **Cancel** keeps its name and asks "Discard this new project?" when something was chosen (a new project has no saved state to "discard changes" to); the settings use **Discard changes** (§4.11).
- Owner delegated: decided the Generation size line becomes the chip on project settings now; the board's header line belongs to UX-013's project bar, which can reuse `VideoFormatChip`.
- Owner delegated: decided `hooks/useUnsavedChanges.ts` stays as a re-export while a parallel phase still imports it; the next phase that touches `PipelineBoardPage` should import from `ui/forms` and delete it.
- Owner delegated: decided a character that cannot present and an environment without a picture are listed as "Mike (not ready to present)" / "… (no picture yet)" instead of only greyed, so the reason is visible.

*Done differently.*
- `§4.3` gains `storyKind` (`IconMasksTheater`) and `explainerKind` (`IconChalkboard`); per the parallel-build rules §4 itself was not edited, so the icon table should list them.
- "Load more characters / environments" → **Load more** (§4.11).

*How it was checked.*
- **Old and new projects compared through the API.** Before any change, the old dialog (Playwright, `ux012/old_dialog.py`) created "UX-012 old explainer" (101: landscape, explainer, presenter Mike, set Studio 01, staging and delivery text, footage off, AI suggestions on, YouTube caption file, motion callouts) and "UX-012 old story" (102: landscape, story, no dialogue); their `GET /api/projects/{id}` and `/cast` were saved and the projects deleted (`POST /api/projects/{id}/delete`, nothing else deleted). The wizard (`ux012/wizard.py --create`, through the keyboard: Enter for Next and for **Create project**) made "UX-012 new explainer" and "UX-012 new story" with the same choices: all 33 fields of the project payload apart from id, name and created time are equal, and so is the cast (Mike and Studio 01 as `as_is`; none for the story) (`ux012/compare.txt`). After creating, the new project opened without the leave question. All four projects were deleted afterwards (204, nothing else deleted; Mike and Studio 01 still in the libraries).
- Wizard (read-only run, non-GET aborted, light and dark): Next disabled with its reason at the start; Enter moves on; Escape on Review asks and **Keep editing** keeps everything; **Edit** opens a step; Enter four times from Format reaches Review with the focus on **Create project**; no console errors.
- Settings (`ux012/settings.py`, project 98, every non-GET aborted, light and dark): no bar at first; a change shows the bar; an empty name disables Save with "Name cannot be empty." at the field and on the bar; Generation width 1000 shows "must be a multiple of 64" at the field; a changed staging says "Saving makes every presenter shot out of date."; leaving for Activity asks and **Keep editing** stays; Save (aborted) shows "Not saved: …" on the bar, with no toast; a newer version (music off, answered in the browser) while dirty keeps the draft and offers it, and **Load the newer version** loads it and clears the bar; **Discard changes** restores; a clean form follows a newer version quietly and leaves without asking; no console errors.
- Gallery (`ux012/gallery.py`): the Forms section in both themes; the guarded modal asks on Escape.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass; `docker compose up --build -d frontend` (once, under the docker lock, before the parallel rules moved checks to a private Vite server) left every service healthy. The after set and the later checks ran on a private Vite dev server on port 5512 against the running backend.

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-012/before/` (Projects, project settings of 94 and 98; the old dialog in `/private/tmp/claude-501/s/529532476948/scratchpad/ux012/old_dialog_*.png`). After: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-012/after/`. Checks (every wizard step in both themes, the settings states, a story's settings, the gallery): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-012/checks/`.

---

### UX-013 — Project bar and step rail

**Status:** Completed

**Objective.** The project page frame of §4.7. It has:
- a sticky project bar with the run state and the run actions;
- a step rail whose steps are grouped and filterable;
- a drawer for the rail below 1200 px;
- the inspector drawer that later phases fill.

**Starting points.**
- `pages/PipelineBoardPage.tsx`, including the sticky offsets at 95-101.
- `board/BoardHeader.tsx` (its modes), `board/BoardStepList.tsx` and `board/BoardStepDetail.tsx`.
- `board/boardSteps.ts` (`WORKSPACE_ITEMS`, `GROUP_ORDER`).
- The run's scopes in `story/StoryPipelinePanel.tsx:106-117, 275-293`: "all", "Only what is out of date", and chosen scenes.

**Scope.**
- **Project bar:**
  - the name and chips;
  - the run state, from BoardHeader's modes, with "n of m" and the current step;
  - **Continue** and **Stop** (Stop asks, from UX-001);
  - **Run ▾** with Run everything, Run only what is out of date, and Choose scenes…. Each confirms what it starts (UX-005), using the run's existing scopes;
  - **⋯** with Project settings, Classic view and Delete project….
- **Step rail:**
  - groups with "done of total" and the worst status;
  - groups with work open themselves;
  - filter chips with counts, and search;
  - the project items with a live status, and Thumbnail and YouTube in a **Publish** group at the end;
  - an Overview entry (a placeholder until UX-014);
  - J/K and Enter in the rail, and `[` and `]` everywhere.
- **Layout:**
  - The rail is docked at 1200 px and wider, and can collapse to icons.
  - Below 1200 px it is a drawer.
  - No hard-coded sticky offsets; the shell provides CSS variables.
- **Inspector:** a right drawer with `?item=` and `?tab=` in the address, docked at 1440 px and wider. Its first use: "n of m" in the project bar opens the running job's details.

**Out of scope.** What each step shows (UX-015). The Overview's content (UX-014).

**Depends on.** UX-006, UX-009.

**Done when.**
- On project 94, the Graphics and Render groups open by themselves, and the "Out of date" chip shows exactly 5 steps.
- At 1100 px, the step's content starts at the top of the page (screenshot).
- Every step and project item in Appendix B opens as before.
- The standard checks pass.

**Completion checklist.**
- [x] Project bar with run state and Run menu
- [x] Step rail: groups, rollups, filters, search, Publish group, keys
- [x] Docked, collapsed and drawer layouts; no fixed offsets
- [x] Inspector drawer with the job as its first use
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).*
- **Layout without fixed offsets.** The project's two routes carry `handle.width: "workspace"` (`routeHandle.ts`, `router.tsx`): the content area is filled edge to edge (`.content[data-width="workspace"]` cancels `--app-shell-padding`; under a blocking banner it starts below it). The shell now gives `--app-sticky-top` on `.main` (the top bar's offset); the workspace sets it to the top bar plus the 56 px project bar, and Mantine's sticky table headers (`theme.ts`) and `CompareTransport` stop there. The workspace (`components/board/workspace.module.css`) is a sticky project bar, then the rail (280 px, sticky, own scroll), the step content (fluid, 24 px padding) and the inspector (440 px). The old Grid with its sticky offsets is gone.
- **Project bar** (`board/ProjectBar.tsx`): the name (one line, cut with an ellipsis), the kind chip and UX-012's `VideoFormatChip` ("16:9 · 24 fps", its popover gives the sizes; it replaces the old header's generation-size line). The kind chip took the same pill shape. The run state from the board's mode: Running (with the step it is on, or the scenes), Paused after a step, Needs you (the step it waits for), Needs your review, Working (jobs started by hand), Idle, or Done; then "41 of 46 done" (steps done of the steps that are on), and "n needs you", "n out of date" (idle only) and "n problems" when there are any. While a run goes on, "n of m" is a link that opens the run's job in the inspector. Actions: **Stop** (asks, `STOP_RUN`) in every run mode; **Continue** when paused or waiting; **Open step** when waiting; **Open review** at a review point; otherwise the **Run ▾** split button (`SplitButton`): Run everything, Run only what is out of date (with "n steps are out of date"), Choose scenes…. **⋯** holds Project settings, Classic view and Delete project… (`DeleteProjectModal`, then Projects). Below 1200 px a Steps button opens the rail's drawer. The bar is a CSS container: when it is narrow the kind chip and the out-of-date count go first (under 1040 px), then the format chip (under 900 px); the state's "what" is cut before anything else.
- **Starting a run** (`board/StartRunDialog.tsx`): one dialog per menu choice, using the run's existing scopes (`all`, `out_of_date`, scenes with "Regenerate from"). It loads what the run would do (`useStoryPipelinePreview`, new in `api/storyPipeline.ts`: the pipeline query for that choice, only while the dialog is open, without refreshing the project), the out-of-date count when needed, and says what the run does (`story/runText.ts`, now shared with `StoryPipelinePanel`'s own question), why it cannot start (a run going on, `start_block`, nothing out of date, no scene chosen), what it would replace with a **Let the run replace them** box (the overwrite consent), and the cost line. **Start the run** is the confirmation; a toast says it started. Pause points and review points stay on the Run item (UX-016 moves them into its drawer).
- **Step rail** (`board/StepRail.tsx`, rules in `board/railModel.ts`, state in `board/useRailState.ts`): a search box ("Search steps…", every word anywhere; ↓ moves into the list, Enter opens the first match, Esc clears) and filter chips with counts (Needs you, Problems, Running, Out of date, All; `FilterChips` gained `size="xs"`). Then the Overview (with "41/46"), **Project** (Story text with its word count, Cast with its member count from `GET /cast`, Run with the run's state, Out of date with the number of steps), the stage groups and **Publish** (Thumbnail, YouTube) at the end. A group header shows "done/total" and the icon of its worst status (problem > needs you > running > out of date > ready > waiting > done > off). Rows are one line (status icon, label, a count on done steps, the iris "Next" marker); a second line only on rows that are not done ("62 of 64 · 1 out of date", "after Story Bible", or the reason of a problem in red / of a "needs you" in orange), and "Unsaved changes" on the open row while its editor holds changes (the page gives the step an `UnsavedScope` and reads `useScopeHasUnsavedChanges`, both from `ui/forms`; the page no longer uses the `hooks/useUnsavedChanges.ts` re-export). While a filter or search is on, every group with a match is open and the project items hide unless they match. J/K and ↓/↑ move the focus between rows (`useShortcut` with `within` the list), Enter opens a row or toggles a group. Folded (the rail's own toggle, remembered for every project as `visionaistd.railCollapsed`) it is 56 px of icons: Overview, the project items, one icon per stage with a small worst-status mark and a menu of its steps, and Publish.
- **Groups open themselves** when they hold a problem, something that needs the owner, a running job, out-of-date work or the next step, and always when they hold the open step. A group opened or closed by hand is remembered per project (`visionaistd.railGroups.<id>`) together with its worst status then; when that status changes the choice lapses and the rule decides again, so a new problem is never hidden. Opening a step in a group closed by hand opens it. The filter and the search are kept per tab (session storage).
- **Responsive.** Docked at 1200 px and wider; below that the rail is a left drawer (300 px) from the bar's Steps button, and closes when a row is chosen. The step content starts right under the project bar at every width.
- **Inspector** (`board/Inspector.tsx`, address in `board/useInspector.ts`): `?item=<kind>:<id>&tab=<tab>`; opening and closing push a history entry, so Back closes it. Docked at 1440 px and wider (a sticky 440 px column with its own scroll), a right drawer over the content below. A kind gives a title, tabs and a body (`INSPECTOR_KINDS`); the first is `job` (`jobItem(id)`), with **Details** (status, actions, times, error: `JobSummary`) and **Input and output** (`JobData`), split out of `jobs/JobDetailDrawer.tsx`, whose drawer is unchanged. An unknown item shows an empty state.
- **Overview** (`board/OverviewPlaceholder.tsx`, until UX-014): "41 of 46 steps done · 5 out of date", and a card per stage with its icon, "done of total", a bar with one segment per step in its status colour and a line of what is not done; a card opens the stage's first step that is not done.
- **Shared parts.** `board/boardSteps.ts`: `WORKSPACE_ITEMS` now carry an icon and a place (`PROJECT_ITEMS`, `PUBLISH_ITEMS`, `PUBLISH_LABEL`), `GROUP_ICONS`, `groupSteps`, `workspaceOrder` (the rail's order), `workspaceLabel`, `overviewPath`. Labels: "Run the whole story" → **Run**, "What is out of date" → **Out of date**, "Publish to YouTube" → **YouTube** (under Publish). The breadcrumb's step menu lists Publish last; `[` and `]` (UX-010's `GlobalShortcuts`, `projectSteps.stepSequence`) walk `workspaceOrder`, so they follow the rail; the keyboard map lists the rail keys under "In a project". Icons `overview` (`IconLayoutDashboard`), `steps` (`IconListDetails`), `classicView` (`IconLayoutRows`) (§4.3 updated). Deleted: `board/BoardHeader.tsx`, `board/BoardStepList.tsx`; `BoardStepDetail` lost its "Choose a step on the left" text.

*Planning decides, settled.*
- Owner delegated: decided "groups with work open themselves" means a problem, needs you, running or out of date, plus the group of the next step and of the open step; so on project 94 exactly Graphics and Render open, and a new project opens its first stage.
- Owner delegated: decided the Run item stays (labelled **Run**, with the run's state) because it holds the review-point screen, the review points and the pause points until UX-016 rebuilds it; the bar's **Run ▾** starts runs, and its dialogs do not repeat the pause points.
- Owner delegated: decided the overwrite consent is asked inside the run dialog (a box listing up to eight items), so a run never fails on a 409 after the owner said yes.
- Owner delegated: decided the rail's "Out of date" item counts steps (the board's own number, the same as the chip), not items (`/staleness` is slow and is left to the item's page).
- Owner delegated: decided idle shows "Idle" with no icon (there is no dictionary key for it), and "Done" with its icon when every step is done.
- Owner delegated: decided the Overview placeholder shows stage cards rather than an empty page, since UX-014 replaces it.
- Owner delegated: decided no gallery entry: the new parts know projects and boards, so they live in `components/board/`, not `ui/`; `FilterChips` only gained a size.

*Done differently.*
- `[` and `]` were built by UX-010 in the shell at the same time; instead of a second registration, UX-013 made UX-010's version follow the rail's order (Publish last) and removed its own.
- The palette's "Run only what is out of date" still opens the Run item with `?scope=out_of_date` (UX-010); its description now says "Opens the run".

*How it was checked.*
- Interaction check (`/private/tmp/claude-501/s/529532476948/scratchpad/ux013/interact.py`, every non-GET request aborted; none was made): on project 94 the groups Graphics and Render are open and the others closed; the **Out of date** chip shows exactly 5 steps (Write the graphic briefs, Make the graphics, Draw the footage, Render the scenes, Render the video); search "music" finds the five music steps; `]` and `[` move to Cast and back; J and K move the focus, Enter opens; a group closed by hand stays so after a reload; the Run menu, the three run dialogs (checked up to the confirmation and cancelled), ⋯, the format popover, the folded rail and a stage menu; the inspector at 1600 px (docked) and 1300 px (drawer) in both themes, with the tab in the address; the drawer at 1100 px in both themes, closing on a row.
- Run states (`states.py`, made-up board answers in the browser): running, paused, waiting, review, jobs by hand and problems, at 1440 and 1100 px, light and dark; "41 of 46 done" opens the run's job in the inspector; the Problems chip; typing in Story text shows "Unsaved changes" on its row and `]` asks before leaving (the draft was thrown away).
- At 1100 px the step's content starts right under the project bar (`after/light-narrow/p94_graphics.png`).
- Every step and project item of projects 94 and 98 opens (the after set). The only console errors are React duplicate-key warnings, which development builds show and which were there before this phase: `story/StoryRenderPanel.tsx` keys render warnings by `shot_id/code` (a warning with no shot repeats `null/split_small_text`), and the render reasons on Render, Render the scenes, Out of date and YouTube are keyed by their text, which repeats ("The footage for f41 in scene 2 has no current clip now." twice). UX-015, which rebuilds the steps, should key them by index.
- Standard checks: `npm run lint` and `npm run typecheck` pass; `npm run build` passes (once the parallel settings phase's files compiled). The frontend was checked on its own Vite dev server (port 5513) against the running backend, with no Docker rebuild (the round's parallel rule).

*Screenshots.* Before (the board, story text, run, graphics, takes, render and story bible of 94 and 98, both themes and sizes): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-013/before/`. After (every page of projects 94 and 98, both themes and sizes, with `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-013/after/`. Checks (dialogs, menus, folded rail, drawers, inspector): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-013/checks-dev/`; run states: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-013/states-dev/`.

---

### UX-014 — Overview and "Needs you"

**Status:** Completed

**Objective.** The Overview of §4.8 becomes what a project opens on. It shows progress by stage, "Needs you", the newest video, the scenes matrix and recent activity.

**Starting points.**
- **What "Needs you" gathers:**
  - the board payload: steps, statuses, counts and notes;
  - BoardHeader's waiting and review modes;
  - the review points and scene lanes in `story/StoryPipelinePanel.tsx`;
  - the suggestions to decide in `story/StoryMarkup.tsx`;
  - `story/StalenessPanel.tsx`.
- **For the other cards:** the renders (`story/StoryRenderPanel.tsx`) and the jobs list filtered by project.

**Scope.**
- **The route:** `/projects/:id` with no step shows the Overview, replacing "Choose a step on the left to open it."
- **The parts** of §4.8:
  - the progress strip;
  - "Needs you";
  - the video card with its poster;
  - recent activity.

  Every row and segment opens the right place.
- **Backend (B-4):** per-scene step states for the scenes matrix, read-only. If they are too slow, the matrix is left out and the notes say why.
- **Live:** everything follows the revision (UX-002).

**Out of scope.** The review screens that "Needs you" rows will open (UX-016 to UX-022). Until those exist, a row opens the step.

**Depends on.** UX-008, UX-013.

**Done when.**
- Project 94 opens on "41 of 47 done · 5 out of date", with **Run only what is out of date**. Project 98 opens on "done", with its video.
- Every "Needs you" row opens the right place.
- The Overview makes at most 4 requests, each under 300 ms. Planning may change the limit, and the notes give the numbers.
- The standard checks pass, and `gen:api` was run if B-4 was built.

**Completion checklist.**
- [x] Overview route
- [x] Progress strip, "Needs you", video card, recent activity
- [x] Scenes matrix with B-4, or left out with a reason
- [x] Standard checks

**Completion notes.**

*What was built, backend (B-4).*
- `services/pipeline_board.py`: while it counts a step's targets, `build` also counts them scene by scene (`scene_cells`: targets grouped by `story_pipeline.target_scenes`, so a target that reads several scenes counts in each; the step's own `count_targets` and `step_status` rules) and `board_scenes` lays them out per scene in story order (`SceneCell`, `BoardScene`, `Board.scenes`). The newest board of each project is kept in memory (`kept(project_id, revision)`). `PipelineBoardOut` is unchanged (19.7 KB for project 94): putting the matrix in it would have made every step page's board 47 KB.
- New read-only **`GET /api/projects/{id}/overview`** (`api/project_overview.py`, `services/project_overview.py`, `ProjectOverviewOut`): `scenes` (the matrix, `OverviewSceneOut` / `OverviewCellOut`: step key, board status, done, total, reason), `render` (the newest full render: url, `poster_url`, length, time, `out_of_date` and its reasons, each said once, from `story_renders.state`), `review` (the review point the run waits at, with the number of items to approve from `story_pipeline_targets.review_targets`), `scene_reviews` (scenes waiting at their own review point, SCN-010, with item counts), `consent` / `consent_total` (the newest run's problems that are consent requests: `story_pipeline.is_consent_message`, built on the message `consent_message` writes), `suggestions` (the model's evidence claims, footage marks and graphic proposals neither kept nor dropped, for the kinds the project uses) and `activity` (the newest 400 succeeded or failed jobs put together while their type stays the same, at most ten groups: type, succeeded, failed, newest job id and time). The scenes come from the board kept at the same revision (built here only when it is missing), and the whole answer is kept in memory under the project's activity revision.
- `backend/tests/test_project_overview.py` (7 tests): cells per scene (a target in two scenes, a story-wide one in none, failure, out of date, running), waiting vs ready, story and step order, the job grouping, recent activity from the database (no running or cancelled jobs, other projects left out), undecided suggestions, consent problems. All 379 backend tests pass. No table changed: no migration, no `DATABASE_STRUCTURE.md` change. `npm run gen:api` was run.

*What was built, frontend.*
- `components/board/overview/` replaces `board/OverviewPlaceholder.tsx` (deleted, with its `stage*` styles in `workspace.module.css`); `PipelineBoardPage` renders `Overview` at `/projects/:id`. Rules in `overviewModel.ts` (no React), styles in `overview.module.css` (tokens only; a container query stacks the two columns below 720 px).
- `api/projectOverview.ts`: `useProjectOverview(projectId, revision)`, key `["project-overview", id, revision]`, outside the project's keys on purpose: when the project changes the board is asked first, and the overview follows with the board's new revision, so the server reads the matrix from the board it just made instead of reading every stage again. The same project's last answer stays on screen meanwhile.
- **Progress** (`Overview.tsx`): a segment per stage (stages whose steps are all off are left out), as wide as its steps and never narrower than its name, with a tick per step in its status colour, the stage's worst status as an icon when it is not done, ready or waiting, and "Done" or "3 of 6"; a tooltip says what is not done; a segment opens the stage's first step that is not done. Under it: "41 of 46 done · 5 out of date · nothing running" (or "the run is going", "the run waits for you", "n jobs going on"). The card's action, only while idle: **Run only what is out of date** when steps are out of date, else **Run everything** when something can start; both open UX-013's `StartRunDialog`.
- **Needs you** (`NeedsYouCard.tsx`, `needsYouItems`): the run's review point ("Review point · after shot planning", "14 items to approve", **Review**), up to three scenes waiting for review and then "n more scenes wait for review", the run waiting for the owner (**Open** the step) or paused, every problem step ("2 of 64 failed: <reason>") and every step waiting for the owner's part (its reason), "The last run left n things as they are" with what needs the owner's OK (**Run…** opens the run dialog, where that consent is given; only for steps that are still not done), and "n evidence / footage / graphic suggestions to decide" (opening the mark-up step). Review rows open the Run item until UX-016 builds the review queue; the rest open their step. Empty: "Nothing waits for you. Reviews, problems and decisions will show here."
- **Video** (`VideoCard.tsx`): `VideoPlayer` (poster, in the project's shape, at most 360 px high, compact) that plays in place, "21:52 · Video 1, made Dec 8", an **Out of date** badge with the first two reasons and "and n more reasons" (opens Render), **Open render** and **Publish**. Without a render: "No video yet" on the stage and **Open render**.
- **Scenes** (`ScenesMatrix.tsx`): a row per scene (number and title, sticky when the table scrolls sideways), a column group per stage and a dot per step with work in some scene, coloured from the status dictionary (a waiting step is hollow; a step with nothing for that scene is a small grey point). Each dot has a tooltip (step, status, "n of m done", reason) and an `aria-label`, and opens the step with `?scene=<id>`. The matrix is one Tab stop: arrow keys, Home and End move between dots, Enter opens. A legend lists only the statuses shown. Before the scenes are found it says so.
- **Recent activity** (`RecentActivity.tsx`): ten rows ("6 days ago · Graphic trace · 8 finished", failures in red), each opening its newest job in the inspector (`?item=job:<id>`), and **All of this project's jobs** (`/activity?project=<id>`).
- "Updated 4 s ago" (the newer of the board's and the overview's load times) beside the title.
- Housekeeping: the command palette has a **System** page entry (`/system`) beside "System status" (`components/shell/palette/usePaletteEntries.tsx`); `hooks/useUnsavedChanges.ts` (a re-export nobody imported any more) is deleted; §4.3 lists UX-012's `storyKind` / `explainerKind`, §4.4 and §4.17 describe UX-027's System page, its anchors, **Open System** and the `FilterMenu` chips; §4.7, §4.8 and B-4 in §4.18 describe this phase.

*Planning decides, settled.*
- Owner delegated: decided the matrix is served by its own Overview request, from the board kept at the same revision, rather than inside the board's payload (which every step page loads).
- Owner delegated: decided the rest of the Overview (video, reasons, review counts, consent, suggestions, recent activity) comes in that same request, so the Overview makes two requests of its own (the board, shared with the rail, and the overview) plus the poster, instead of five or six existing ones (story renders alone is 58 KB and 0.5 s).
- Owner delegated: decided the request limit: at most 4 requests (it makes 2); the overview answer from memory is under 100 ms (13 to 106 ms measured, warm and cold browser); the first answer at a new revision takes 0.45 to 0.6 s, almost all of it the render's out-of-date reasons (the same work as the render page). The board itself (0.5 to 1.3 s when the backend is quiet, longer under the parallel round's load) was not changed by this phase and stays above 300 ms; UX-031 (performance) is where it can be made faster.
- Owner delegated: decided the matrix's columns are every step that has work in some scene (19 on project 94), grouped under their stage with one dot each, rather than the plan's nine hand-picked columns, so no step is hidden and the dots follow the rail's order.
- Owner delegated: decided "grouped by step" in Recent activity means jobs of one type that ended one after another, on one row with its counts, and a row opens the newest job in the inspector.
- Owner delegated: decided "proposals to decide and items waiting for review" are the mark-up's undecided suggestions (what `StoryMarkup` counts as "Suggestions to review"); graphics review marks (REV-003) are a note only and are not listed.
- Owner delegated: decided "overwrite-consent requests" are the newest run's problems that asked for consent, shown while their step is not done and the project is idle, with **Run…** opening the run dialog where the consent box is.
- Owner delegated: decided Needs you and Recent activity share the left column beside the video, so the page has no empty half under a short "Needs you"; the scenes matrix goes full width below.

*Done differently.*
- Project 94 opens on "41 of 46 done · 5 out of date · nothing running" with **Run only what is out of date** (the plan's "47" counted a step that is off). Project 98 opens on "Everything is done" with its video.
- Step panels cannot filter by scene yet: a dot opens the step with `?scene=<id>`, which only Find the scenes reads today. UX-015 (and the step phases after it) should read `?scene=` in the scene-level panels so the dot lands on its scene.
- The overview answer is cached by revision on the server (a process-local dict), as UX-011's step counts are.

*How it was checked.*
- `/private/tmp/claude-501/s/529532476948/scratchpad/ux014/check.py` (every non-GET request aborted; none was made), log in `checks/check_log.txt`: the requests of `/projects/94` and `/projects/98` on a cold and a warm load (board, overview, poster; no console errors); made-up board and overview answers in the browser for a review point with five scenes waiting, the run waiting for the footage, paused, problems with consent and suggestions, running, and a new project (no render, no scenes), at 1440 light and 1100 dark; the Graphics segment opens Write the graphic briefs; a dot's label; Right, Down, End then Enter in the matrix opens `scene_render?scene=…` with one tabbable dot; a Recent activity row opens `?item=job:44386`; **Run only what is out of date** opens the run dialog (closed without starting).
- Standard checks: `uv run ruff check .`, `ruff format --check .`, `pytest` (379 passed); `docker compose up --build -d backend` (under the round's lock) healthy; `npm run gen:api`; `npm run lint`, `npm run typecheck`, `npm run build` pass. The frontend was checked on its own Vite server (port 5514). `--contrast`: only the top bar's "Search…" placeholder (not this phase's) is below 3:1. No paid call, remote job or generation was started.

*Screenshots.* Before: this round's own before set came out blank (a parallel phase's file broke the dev server at that moment), so the UX-013 after shots of the same pages stand in: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-014/before-from-UX-013/`. After (projects 94 and 98, both themes and sizes, full page, with `metrics.json` and `--contrast`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-014/after/`. States and checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-014/checks/`. While building: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-014/iter1/`, `iter2/`.

---

### UX-015 — Step anatomy on every step

**Status:** Completed

**Objective.** Every step gets the `StepHeader` and toolbar of §4.9, and its help moves to the registry. Notes and warnings fold, and panels stop repeating their titles and paragraphs, so the work starts on the first screen.

**Starting points.**
- `board/BoardStepDetail.tsx:51-63` and every panel in `board/StepPanel.tsx`.
- **The longest paragraphs:**
  - `story/SpeechUnitsPanel.tsx:688-704`;
  - `story/ShotTakesPanel.tsx:1254-1266`;
  - `story/ShotDefinitionsPanel.tsx:646-658`;
  - `story/StoryPipelinePanel.tsx:188-200`;
  - `story/GraphicsPanel.tsx:196-201`.
- **The error stacks:** `story/ShotTakesPanel.tsx:1325-1348` and `story/StoryMarkup.tsx:1372-1475`.
- **Repeated notices:** 8 out-of-date copies and 6 music-off copies.

**Scope.**
- **New parts:**
  - `StepHeader`;
  - `StepNotes` (folded notes and warnings, with counts and links);
  - `StepToolbar` (search, filters, view, Select);
  - one `OutOfDateNotice` and one `OffNotice`, replacing the 8 and 6 copies.
- **The help registry** (`help/steps.ts` and `help/panels.ts`):
  - Every step has a summary and an "About" text.
  - Each is rewritten for the board, with no "above", "below" or "classic page".
- **Every panel:**
  - drops its own title and opening paragraph;
  - hands its actions to the header: one primary, up to two secondary, the rest in ⋯;
  - keeps its content.
- **Panels shared by several steps** show the part for the open step. For example, the mark-up opens filtered to the step's layer. Planning decides each case and lists it in the notes.
- **"Updated n s ago"** comes from the panel's main query, through a small context that the header reads.
- **Steps with no view** show an `EmptyState` that explains why, instead of "Open the classic page".

**Out of scope.** Per-item pending state, errors on the item, and new layouts inside panels. The phases that rebuild each panel do those.

**Depends on.** UX-013.

**Done when.**
- On every step in Appendix B, for projects 94 and 98, the first screen at 1440 × 900 shows the step's title once, its status, its primary action and the start of its work. The screenshot set shows it, and the notes list any exception with its reason.
- No panel has more than two lines of text above its content.
- The out-of-date and music-off copies are gone (grep).
- The standard checks pass.

**Completion checklist.**
- [x] `StepHeader`, `StepNotes`, `StepToolbar`, `OutOfDateNotice`, `OffNotice`
- [x] Help registry for every step
- [x] Every panel converted (list in the notes)
- [x] Shared panels show the open step's part
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).*
- **`ui/step/`** (exported from `ui/index.ts`, styles in `step.module.css`, tokens only):
  - `StepHeader`: line 1 the step's icon (its stage's `GROUP_ICONS`, or the project item's icon), its one name (the board's label), `StatusBadge`, progress (`railModel.stepDetail`: "62 of 64 · 1 out of date", "after Story Bible"), "updated n s ago" (`TimeAgo`) and the actions; line 2 the summary and **ⓘ About this step** (`AboutThisStep`: a popover, or a right-hand drawer for texts over 900 characters); line 3 the notes; then, never folded, the blocking reason as one gray Alert with **Open <step>** when the step waits for another.
  - `StepNotes` / `StepNote` (`{ tone: "note" | "warning", text, action: { label, to | onClick } }`): one toggle per kind with its count ("▸ 12 notes ▸ 4 warnings"); opened, a short list with an icon per line and the link. The board's `notes` and the panel's own notes are drawn together, so each kind has one count.
  - `StepToolbar`: search (`/` focuses it, Escape clears, "n of m"), `FilterChips` with counts, grid/list view (`STEP_VIEW_PARAM` for the address), a slot for the selection header, and extra controls.
  - `OutOfDateNotice` (`message`, `hint`, `reasons` folded under "What changed (n)", `size="step" | "item"`) and `OffNotice` (`what`, `plural`, `settingsTo`, `purpose`: an `EmptyState` "Music is off for this project" with **Project settings**).
  - `PanelHeader`: the panel's half of the anatomy. Every step panel renders one first (`title`, `help`, `primary`, `secondary`, `more` as `Menu.Item`s behind ⋯, `notes`, `blocked`, `updatedAt` = its main query's `dataUpdatedAt`). Inside the board's open step it draws nothing in place: through `StepChromeContext` (provided by `BoardStepDetail`) it portals its actions and notes into the header and reports its "updated" time and blocking reason. Elsewhere (the classic view, or `StepSection`, one of two panels in a step) it is a `SectionHeader` with the summary, ⓘ and its actions.
  - Gallery: "Step anatomy" on `/dev/ui` (`ui/gallery/StepSections.tsx`): the header with notes and ⋯, blocked and disabled, loading, the toolbar, both notices, and a `PanelHeader` as a section.
- **Help registry** (`frontend/src/help/`): `steps.ts` (`STEP_KEYS`, the 53 keys of Appendix B.2 and B.3, and `STEP_HELP: Record<StepKey, PanelHelp>`, so a missing key fails the type check; every entry has a summary of at most 100 characters and an About text rewritten for the board), `panels.ts` (`PANEL_HELP`: `character_links`, `environment_links`, `character_voices`, `narrator_voice`, `callout_look`, `callout_graphics_list`, `story_markup`, `run_review_points`), `index.ts` (`stepHelp`, `panelHelp`, and `warnMissingStepHelp`, which in development names once in the console a step the board serves without help). No panel paragraph remains above its content.
- **`board/BoardStepDetail.tsx`** builds the header from the board row (no new request: it reads the cached `usePipelineBoard`) and the registry; the panel loads under it with a skeleton. **`board/StepPanel.tsx`**: two-panel steps wrap each panel in `StepSection`; "Voices and narrator" with one kind of voice shows that panel alone, with none an `EmptyState`; an unknown step shows an `EmptyState` ("This step has no page of its own", why) instead of "Open the classic page".
- **Every panel converted** (title and opening paragraph removed, actions in the header, notices shared, first loads as skeletons, lists keyed by position where texts repeat): StoryEditor (primary **Save story**), CastPanel, ExplainerCastPanel, StoryBiblePanel, DiscoveryPanel, ScenesPanel, CharacterLinksPanel, EnvironmentLinksPanel, CharacterRelationsPanel, CharacterDefinitionsPanel, CharacterImagesPanel, CharacterVoicesPanel, NarratorVoicePanel, EnvironmentDefinitionsPanel, EnvironmentViewsPanel, SceneDefinitionsPanel, SceneEventsPanel, LooksAndStatesPanel, SceneStagingPanel, LookStateImagesPanel, SpeechUnitsPanel, CalloutPlanPanel, StoryPipelinePanel (Run: primary **Run everything** / Stop; its 45 warnings folded; problems in a "Problems (n)" disclosure), StalenessPanel (primary **Run only what is out of date**), MusicBiblePanel, MusicThemesPanel, SoundEffectsPanel, MusicPlanPanel, MusicCuesPanel, MusicTakesPanel, MusicPlacementPanel, ShotPlansPanel, ShotDefinitionsPanel, ShotReferencesPanel, GenerationRequestsPanel, ShotPromptsPanel, ShotTakesPanel (the alert stack folded into notes; **Check takes** and **Score dialogue again** secondary, the rest in ⋯), GraphicThemePanel, CalloutLookCard, CalloutGraphicsCard, GraphicBriefsPanel and GraphicsPanel (primary **Next to review · n**; search and the review filter in `StepToolbar`, filter in the address as `?filter=to_review`; `GraphicReview.tsx` `ReviewSummary` → `ReviewToolbar` + `NextToReviewButton`), StoryMarkup (failed suggestion jobs and failed loads folded into warnings with Retry), EvidencePanel and FootagePanel (Import primary once results can come in, else Write the brief; the round folds once imported), StoryRenderPanel, YouTubePublishPanel (primary **Regenerate the draft…**), ThumbnailsPanel (title only, see below). New shared helper `story/VersionSelect.tsx` (the version picker of Story Bible, discovery and scenes).
- **Notices:** the 16 out-of-date Alerts (step-level and per item, incl. YouTube's two) are `OutOfDateNotice`; the six music/sound-effects "switched off" Alerts, plus graphics, callouts, evidence and footage off, are `OffNotice`. `grep -rn 'title="Out of date"\|is switched off\|are switched off' frontend/src/components` finds only code comments (and the outside thumbnail work's `YouTubeThumbnailsSection`).
- **Duplicate React keys fixed:** `StoryRenderPanel` (render warnings, keyed by position), `SceneRenderList`, the render reasons on Render, Render the scenes, Out of date and YouTube, and every other list keyed by its text in the converted panels.

*Shared panels: the open step's part (Planning decides, settled).*
- Propose the evidence claims / graphics / footage → `StoryMarkup layer="evidence" | "graphic" | "footage"`: opens filtered to that layer, and that layer's **Suggest…** is the primary (the others secondary). Without a layer (Story text's Mark up tab) it adds nothing to the Story text header.
- Plan the speech / Speak the lines / Time the words → `SpeechUnitsPanel part="units" | "synthesis" | "timings"`: units leads with planning (**Generate missing** primary); synthesis leads with the speech (its button primary, the whole-video recording first); timings like synthesis, plus a warning per take or unit whose word timing failed, was estimated or matched poorly. Each shows its own help.
- Plan the shots / Draw the evidence shots / Draw the footage → `ShotPlansPanel part="plans" | "evidence" | "footage"`: the last two open on the scenes whose plan holds evidence or sound bites / covered shots, with chips "With evidence (n) / All scenes (n)" in the address (`?scenes=focus|all`) and an empty state with **Show all scenes**.
- Define the shots / Check shot continuity → `ShotDefinitionsPanel part="definitions" | "continuity"`: continuity leads with **Check all continuity** and chips "Do not line up" (default), "Not checked", "All scenes".
- Render the scenes / Render the video → `StoryRenderPanel part="scenes" | "video"`: the scene renders only (with **Open Generate the clips**), or the video with **Render** primary and **Publish to YouTube**, warnings folded.
- Plan the callouts no longer repeats the callout look and graphics cards on the board (they are Make the callout graphics); `CalloutGraphicsCard whenOff="notice"` shows an `OffNotice` there for a project without motion callouts.
- The classic view passes no part and shows each panel as before, titled by its `PanelHeader` (owner's decision: no dedicated classic-view work; `pages/ProjectPage.tsx` untouched).

*Other decisions.*
- Owner delegated: decided the header's actions read primary, secondary, ⋯ from left to right, as the §4.9 sketch.
- Owner delegated: decided panel-level warnings ("Not started", "Left alone", objections, the reports after a button press) become header notes/warnings, and a failed job stays a red Alert in the content (it is a problem, not a note).
- Owner delegated: decided "Next to review · n" is the primary on both graphics steps (no step-wide generate action there).
- Owner delegated: decided `?scene=` from UX-014's scene matrix is not honoured yet: the per-scene panels have different structures, and their rebuilding phases (UX-019/020/021/023/026) own scrolling or filtering to a scene.

*Done differently.*
- The small yellow per-item "out of date" reason lines in the shot panels stay as text, so every shot does not get its own alert.
- `ThumbnailsPanel.tsx` belongs to the outside thumbnail work: its title and paragraph only became a `PanelHeader` (and `dataUpdatedAt` is read); its actions stay in `ThumbnailStudio`. `YouTubeThumbnailsSection.tsx` keeps its own out-of-date Alert.
- The panel migration was split across six parallel builders by folder; the core, the board wiring and the checks were done once.

*How it was checked.*
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass. Checked on a private Vite dev server (port 5515) against the running backend; no Docker rebuild (parallel round).
- Every step of projects 94 and 98 at 1440 × 900 shows the title once, its status, its primary action and the start of its work; no panel has more than two lines of text above its content (the after set). The classic view of 94 opens.

*Screenshots.* Before (light, 1440 × 900, every step of 94 and 98): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-015/before/`. After (both themes and sizes, with `metrics.json`, plus `/dev/ui`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-015/after/`. Pages retaken after a backend restart by a parallel phase (502s), and the classic view of 94: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-015/after-retake/`. The only console errors left are 404s that the before set has too (pictures that do not exist), and none is a React key warning. Per-folder builder checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-015/{f1-story,f2-scenes,f3-music,f4-shots,f5-graphics,f6}/`.

---

### UX-016 — Run, review points and out of date

**Status:** Completed

**Objective.** Starting a run, deciding a review point and bringing a project up to date become clear, safe and quick.

**Starting points.**
- `story/StoryPipelinePanel.tsx` (602 lines):
  - run whole pipeline: 203-222;
  - pause-after checkboxes: 372-382;
  - overwrite consent: 423-441.
- `story/ReviewPointPanel.tsx:123-133`.
- `story/StalenessPanel.tsx` ("Accept as is" makes no job and calls no model).
- `story/RunSceneButton.tsx:114-135`.
- **Backend:** `RejectedTarget` (B-3).

**Scope.**
- **Start a run:**
  - A drawer opened from the project bar's **Run ▾**. It replaces the "Run the whole story" item, which becomes a link to it.
  - It holds the scope, the scenes, and "make again from".
  - Pause points are grouped by stage, with "all" per group, instead of about 45 checkboxes.
  - Overwrite consent is a clear choice.
  - The cost and remote-server summary sits above **Start the run**.
- **The run monitor:**
  - one line per stage, with progress;
  - the current job;
  - the scene lanes as a compact matrix;
  - **Stop**, which asks.
- **Review points:**
  - Targets appear with previews (B-3), selection, and bulk Approve and Reject.
  - A rejection carries a note, for one target or for the selection (B-3).
  - **Show** opens the target in the inspector, so no choice is lost.
  - **Continue** sums up first: "11 approved, 3 rejected with notes".
- **Out of date:**
  - Items are grouped by step, with what changed and why.
  - Selection, with **Accept as is** and **Regenerate selected** (paid, with its count).
  - Links to each step, and pending state per item.
  - Planning checks whether "Accept as is" can be undone. If not, it asks first.
- **Backend (B-3):** run `npm run gen:api`.

**Out of scope.** The run's job logic. Review-point settings move to project settings only if the owner says so (§7.1).

**Depends on.** UX-007, UX-008, UX-015.

**Done when.**
- On project 94, out of date lists the 5 steps' items by group. "Accept as is" is checked up to its confirmation, unless the owner agrees to accept items there.
- Starting a run shows what it starts and asks once. It is checked up to the confirmation, and no run is started.
- Review points are checked when a run reaches one, by the same rule as UX-001. The notes say how.
- The standard checks pass, and `gen:api` was run.

**Completion checklist.**
- [x] Start-a-run drawer; grouped pause points; cost summary
- [x] Run monitor; Stop asks
- [x] Review-point screen: previews, bulk, notes, Show in the inspector (B-3)
- [x] Out-of-date groups with selection and bulk
- [x] `gen:api`; standard checks

**Completion notes.**

*What was built.*
- **Backend (B-3).** A rejection can carry a note: `RejectedTarget.note` (optional, cleaned by `user_feedback.clean`, 422 when too long) on both the run's review (`POST …/story-pipeline/continue`) and a scene's review. The run keeps the notes in its output as `rejected_notes[step][target]` (`DATABASE_STRUCTURE.md` §5); `plan_step` hands a remade target its note (`Target.note`), and **Plan the shots** passes it to `shot_plans.start_run(feedback=…)`, the step's existing feedback path. A rejection without a note forgets an old one. `ReviewTargetOut` gains `scene_id`, `picture_url`, `video_url`, `poster_url` and `note`: previews are read at review time (`services/review_previews.py`: character pictures, environment pictures and views, the chosen take of a generated shot with its poster), cached by project and step under the activity revision. Tests: `backend/tests/test_review_notes.py` (8). `npm run gen:api` run.
- **Start a run** (`components/run/StartRunDrawer.tsx`, `RunDrawerProvider.tsx`, `runDrawer.ts`): a right-hand drawer opened from the project bar's **Run ▾** (Run everything / Run only what is out of date / Choose scenes…), the Run step's **Start a run…**, Out of date, the Overview and the palette. It is in the address (`?start=everything|out_of_date|scenes&startScene=…&startFrom=…&startStale=1`), so it survives a reload and Back closes it. Inside: "What to run" as `ChoiceCards`; scenes, "Make again from" and "Only what is out of date in these scenes"; "What it does" with the board's steps it works on and their counts; overwrite consent as a radio choice (Replace them / Keep them: the run does not start); **Pause after** grouped by stage (`PausePoints.tsx`: a box per stage that ticks all its steps, half-ticked when some are, the steps folded under it); the review points (saved with the project). A sticky footer holds the cost and remote-server summary, what it pauses and stops for, the reason it cannot start, and **Start the run**. The old `StartRunDialog` and the Run item's own start form are gone.
- **The run monitor** (`RunMonitor.tsx`, `runStages.ts`): the run's scope, scenes, "made again from", start time and jobs made; "Now:" with the job going on (Open the job / The run's job, in the inspector); one line per stage with its icon, progress bar, n/m and the step going on, opening to its steps; the scene lanes as a compact numbered matrix (colour per state, tooltip, click opens the step at that scene with `?scene=`, legend with counts); problems folded. **Stop** asks ("Keep running" / "Stop the run").
- **Review points** (`ReviewPointScreen.tsx`, `reviewItem.ts`, `ReviewTargetInspector.tsx`, `story/reviewChoices.ts`): one screen for the run's review and each scene's review. Targets by step with a preview (picture, or the clip's poster), selection with Approve / Reject… in the bulk bar, Approve/Reject per row, a note for one or for the selection (`RegenerateDialog`, saying honestly which step reads notes), the note under the label, and "Made again with your note: …" on a remade target. **Show** opens the target in the inspector (new kind `review:<scene>|<step>|<target>`: the video or picture, the decision and the note); choices live in a store keyed by run and review point, so nothing is lost. **Continue…** sums up first ("11 approved, 3 rejected with notes", with the cost when something is made again).
- **Out of date** (`story/StalenessPanel.tsx`, `run/outOfDateModel.ts`): items grouped by step in the board's order, each with what changed and why (two reasons, then "and n more reasons"); the staleness list covers briefs, graphics and the video, and the board's other out-of-date steps are filled in from the scene renders (Render the scenes) and the Overview's cells (Draw the footage). Selection per item, per group and in all; **Accept as is…** per item and for the selection (asks first: it cannot be undone; then one at a time, with "Accepting…" per item); **Regenerate selected (n)…** opens the start drawer with those scenes and "only what is out of date"; **Open** per item (`?scene=`) and **Open the step** per group; the list waits for all its sources.
- Help: `run_pause_points` and `run_review` in `help/panels.ts`; the Run and Out of date texts in `help/steps.ts`. Removed: `story/ReviewPointPanel.tsx`, `story/PipelineLaneList.tsx`, `board/StartRunDialog.tsx`, `runQuestion` in `runText.ts`.

*Decisions.*
- Owner delegated: decided starting moves to the drawer and the Run step becomes the monitor and the review screen, with **Start a run…** as its primary.
- Owner delegated: decided a note reaches the model only where the step already reads feedback (Plan the shots); for the other review-point steps the note is kept with the run and shown at the next review, and the reject dialog says so.
- Owner delegated: decided previews are read when the review is shown (cached by activity revision) instead of being stored with each target.
- Owner delegated: decided "Accept as is" cannot be undone (it records a new version), so it asks first, once for the selection; the bulk runs one item at a time in list order.
- Owner delegated: decided **Regenerate selected** goes through the run (the drawer, preset to those scenes and "only what is out of date", or the whole story's out-of-date work), because there is no per-item regenerate endpoint; the drawer shows what it will do before anything starts.
- Owner delegated: decided overwrite consent is a radio choice, and "Keep them" blocks **Start the run** with its reason; the drawer asks once (its own button is the confirmation).
- Owner delegated: decided the review points stay in the drawer, saved with the project (Q-U10 unchanged), and the scene choice stays in the drawer (the address keeps the preset it opened with; unknown scenes in a preset are dropped).
- Owner delegated: decided no gallery entry: the new parts are domain components in `components/run/`, built from the kit.

*Done differently.*
- Pause points and the monitor's stages come from the board's step groups; while the board loads they show a placeholder instead of guessing.
- `RunSceneButton` is unchanged (its "Regenerate from…" already confirms with the count).

*How it was checked.*
- Backend: `ruff check`, `ruff format --check`, `pytest tests/test_review_notes.py` (8 passed); rebuilt under the lock; previews checked read-only in the container (94: character and environment pictures; 91: shot clips with posters). `pytest` on the tests touching the run (27 passed). Frontend: `npm run lint`, `npm run typecheck` and `npm run build` pass; `gen:api` re-run at the end (no change: the B-3 fields were already in `schema.d.ts`).
- In a browser on a private Vite server (port 5516), every non-GET request aborted (none was attempted): the drawer from **Run ▾** for all three kinds, scenes and "Make again from" chosen, up to **Start the run** (not pressed); on 94 Out of date lists the 5 steps' items by group (briefs 1, graphics 1, footage 3, scene renders 19, video 1); no real item is acceptable now, so two acceptable items were faked in the response and **Accept as is…** was checked up to its confirmation, for one and for the selection; **Regenerate selected** opens the drawer preset; review points with a faked `story-pipeline` response (UX-001 rule): previews, bulk Reject with a note, **Show** in the inspector and back with choices kept, **Continue…** summary ("0 approved, 3 rejected with notes"), **Stop** asks (all cancelled). No console errors.

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-016/before/`. After (both themes and sizes, `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-016/after/`. Project 98 retaken light/wide after the backend ran out of database connections under the parallel load (500/504 in the first set): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-016/after-p98/`. Interaction checks (drawer, out of date, accept confirmation, review point, inspector, summary, stop): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-016/checks/`.

---

### UX-017 — The review screen, with graphics

**Status:** Completed

**Objective.** Build the review screen of §4.14 once, with graphics as its first kind. The owner reviews 30 graphics with the keyboard, compares tries side by side, and decides many at once.

**Starting points.**
- `story/GraphicsPanel.tsx` (1,191 lines):
  - intro: 196-201;
  - alerts: 203-232;
  - card header: 578-678;
  - out-of-date alert: 713-729;
  - "Used in the video": 746-768;
  - the version block: 985;
  - tries: 1113-1130 and 1146-1187;
  - the shared busy flag: 181-189.
- `story/GraphicReview.tsx`, with its filters at 24-32.
- `story/DecisionReview.tsx` and `story/decisionGroups.ts`.
- `common/SpokenSearch.tsx`.
- `graphicsLab/GraphicsPlaybackBar.tsx`, and `ComparePlayer` (UX-008).
- `story/RedoModal.tsx` and `story/redo.ts`, and the `RegenerateDialog` (UX-006).
- `story/BriefEditorModal.tsx` and `story/GraphicBriefsPanel.tsx` (the tables at 508-593).
- Callouts: `story/CalloutGraphicsCard.tsx` (107-117), `story/CalloutLookCard.tsx` and `story/CalloutPlanPanel.tsx` (170-171).
- The API: `api/shotGraphics.ts:322-353`.

**Scope.**
- **`ui/review/`:**
  - `ReviewWorkspace`: the queue, focus, details and decision bar, plus keys, auto-advance, prefetch, the undo toast and the end summary;
  - `ReviewQueue`: groups, chips, search and selection;
  - `ReviewProgress` and `FoldedRow`, which replace the graphics fold kit now and the evidence and footage kit in UX-018;
  - the adapter type of §4.14.
- **The route** is `/projects/:id/review/:kind`, with `?item=` and the filters in the address.
- **The graphics adapter:**
  - **Focus:** the video, the docked playback bar driven by keys, and the beats lit in the words. **C** compares tries in sync.
  - **Decisions** (paid ones confirm):

    | Key | Decision |
    |---|---|
    | Enter | Mark reviewed |
    | N | Regenerate |
    | Shift+N | Regenerate with a note |
    | E | Edit the brief, with the leave guard |
    | 1–9 | Use this try |

  - **Details:** the brief, readable; checks, folded unless one failed; and **Technical** (render numbers, the model call, the code).
- **Bulk:** Mark reviewed; Regenerate with one note (paid, with its count); Use the newest try.
- **Callout graphics** join the same adapter under a "Callouts" filter, unless Planning finds that they need their own adapter.
- **The steps:**
  - The graphics step becomes a compact list (poster, words, status, scene) with filters, selection and **Open review**.
  - The graphic briefs step becomes a compact list with editing. The brief also shows in the review's details.
- **Per item:** pending state and errors on the item, with no shared busy flag.

**Owner checkpoint.** Once the review works on project 98, the owner reviews ten graphics with it and says what to change. The changes are made before UX-018, UX-019 and UX-022 reuse the pattern.

**Out of scope.** Other kinds (UX-018 to UX-022). The graphics lab (UX-029).

**Depends on.** UX-007, UX-008, UX-015.

**Done when.**
- On project 98, the queue shows the 42 graphics, grouped by the 14 scenes.
- J/K, Space, ←/→, Shift+←/→, Enter, U and `/` work.
- Mark reviewed followed by undo restores the state. The check leaves every graphic as it was.
- Compare plays two tries in sync.
- Regenerate is checked only as far as its confirmation.
- The graphics step's first screen shows the list and **Open review**.
- The owner's checkpoint is answered and applied.
- The standard checks pass.

**Completion checklist.**
- [x] `ui/review/` kit and route
- [x] Graphics adapter: focus, decisions, details, compare
- [x] Bulk decisions with paid counts
- [x] Callouts in the adapter, or their own (notes say which)
- [x] Graphics and graphic briefs steps as compact lists
- [x] Owner checkpoint
- [x] Standard checks

**Completion notes.** Completed 2026-12-17.

- **What was built.**
  - `ui/review/` (exported from `ui/review/index.ts`): `ReviewWorkspace` (queue, focus, details, the sticky decision bar, keys, auto-advance, prefetch, undo toasts with an undo stack for **U**/⌘Z, the end summary), `ReviewQueue` (scene groups with sticky headers, `FilterChips`, the spoken-word search on `/`, selection), `ReviewProgress`, `FoldedRow`, `DecisionBar`, `EndSummary`, `useReviewBulk` (confirm, the one-note dialog with its count and cost, `runBulk` with undo), `prefetchMedia`/`addCosts`, and `reviewModel.ts` (`REVIEW_URL`, `REVIEW_FILTERS`, `reviewPath`, `countStates`, `progressParts`, `nextOpenKey`). On `/dev/ui` under "Review screen" (`ui/gallery/ReviewSections.tsx`).
  - The route `/projects/:id/review/:kind` (`pages/ReviewPage.tsx`: the project bar without the rail, live updates, `RunDrawerProvider` so the bar's Run works there). The address holds `?item=`, `?filter=` (default `to_review`) and `?q=`. Kinds are listed in `components/review/reviewKinds.ts` and mounted by `components/review/ReviewOfKind.tsx`.
  - The graphics adapter, `components/review/graphics/`: `graphicItems.ts` (`useGraphicItems` joins `useShotGraphics` and `useGraphicBriefs`), `GraphicFocus` (the words with beat phrases lit and clickable above the stage, the video with the voice, `CompareTransport` with Safe area / Caption area / With sounds, a compact tries switch (1–9 use a try), problems on the item), `GraphicDetails` (the words in their sentence, the brief readable through the new `story/BriefDetails.tsx` with "Edit · E", tries, Checks folded unless one failed, Technical: render numbers, the error, the code, motion events), `graphicsAdapter.ts` (decisions and `GRAPHICS_BULK`), `graphicDialogs.tsx` (Regenerate with a note, Edit the brief through `BriefEditing` with its leave guard), and `GraphicList` (the steps' compact list).
  - The graphics step (`GraphicsPanel.tsx`) is the compact list: poster, name and try, words, status, scene groups, filter chips, search, `?scene=` highlight, selection with the bulk bar, and **Open review · n** as the panel's primary action; a row opens the review at that graphic. The graphic briefs step (`GraphicBriefsPanel.tsx`) is the same list with Edit, Regenerate (asks, paid) and ⋯ Regenerate with a note… per row, and a row unfolds the brief (`BriefDetails`). Both keep pending and errors per item; the shared busy flag is gone.
  - `api/shotGraphics.ts`: the eight mutation hooks became plain requests (`requestSetGraphicReviewed`, `requestSetGraphicChoice`, `requestAskGraphicAgain`, `requestMakeGraphic`, `refreshGraphics`) so the review and the bulk runner can call them per item; `api/graphicBriefs.ts` gained `requestRunGraphicBrief`. `notify.info` was added for "Not now" answers.
  - Removed: `story/GraphicReview.tsx`, `story/graphicReviewParams.ts`, `story/BriefHoverCard.tsx`, `REDO_HOVER`, `briefEditOptions`, and the graphics parts of `reviewMarks.ts` (the evidence and footage parts stay until UX-018).
  - The command palette's "Open review: graphics" opens the review; the `?` dialog has a "Review" group (`keyboardMap.ts`, scope `review`); `tools/ui-screens/shoot.py` shoots `p<id>_review_<kind>` for the kinds in `REVIEW_KINDS`.

- **The adapter contract** (`ui/review/types.ts`; UX-018, UX-019 and UX-022 add a kind by writing one `ReviewAdapter<Item>` and a line in `reviewKinds.ts` and `ReviewOfKind.tsx`; nothing in `ui/review/` should need to change):
  - `ReviewAdapter<Item>`: `kind`, `title`, `noun` (["graphic", "graphics"]), `stepKey` (Exit and Esc go there); `useItems(projectId)` → `{items, isLoading, error, refetch, empty?}`; `key` (the `?item=` value, stable), `group` (`{id, label}`, the scene), `words`, `searchText?`, `label`, `thumbnail`, `thumbnailRatio?`, `rowDetail?`; `state(item)` → `to_review | changed | decided | failed | working`; `decisions`; `bulk?`; `prefetch?(item)` → URLs; `canCompare?`; `Focus` and `Details?` (both get `{item, context}`); `useFinish?(projectId)` → `{label, unavailable, run}` for **Review done**; `headerExtra?`.
  - `ReviewDecision<Item>`: `id`, `label`, `labelFor?`, `verb` (`{label, doing, done}` for pending, toasts and the summary), `shortcut?`, `icon`, `main?` (Enter, filled, one per kind), `numbered?` (`{count, label}`: keys 1–9, kept off the bar), `cost?` (paid: the coin, and it asks first), `confirm?`, `unavailable?(item, arg)` (a reason disables it and the key answers "Not now"), `hidden?`, `inMenu?` (behind ⋯), `run?(item, ctx, arg)` or `Dialog` (gets `{item, projectId, onClose, onRun(request)}`), `inverse?(before, ctx, arg)` (makes the toast's Undo and **U**), `decides?` (the item counts as decided at once), `advances?` (moves on without deciding). A decision whose `shortcut` is C, D, X or Shift+X takes that key from the workspace (evidence's X "Reject the rest").
  - `ReviewItemContext<Item>` (for `Focus`/`Details`): `projectId`, `decide(id, arg?)`, `available(id, arg?)`, `pending`, `error`, `compare`/`setCompare`, `setPlayer(player)` (`{toggle, step(±1), jump(±1), seekFrame?}`: Space, ←/→ and Shift+←/→ drive it), `seekFrame`, and `setting(name, fallback)` (remembered per kind in `localStorage` `visionaistd.review.<kind>`).
  - `ReviewBulkAction<Item>`: `id`, `label`, `icon`, `verb`, `applies`, `skipReason`, `cost?`, `note?` (one note for all, with the count and cost), `run(item, ctx, note?)`, `inverse?` (the bulk Undo), `confirm?(count)`.
  - Requests take `ReviewRunContext` (`{projectId, queryClient}`) and refresh what they change themselves; the workspace keeps pending, errors and overrides per item key.

- **Owner delegated: decided …**
  - Callouts do not join the graphics adapter: callout graphics have no reviewed mark and no pick (no endpoint), and a second record is ruled out (D-17). The callout step stays as it is; a "Callouts" kind needs those endpoints first.
  - Filters: **To review** = to review + changed + failed (the default on the review); Changed, Failed and Being made show only when they have items; Decided; All (the default on the steps' lists).
  - Items decided during a visit stay in the queue until the filter or the search changes, so the list never jumps under the reviewer.
  - Auto-advance (on by default, remembered) goes to the next item that waits, then to the end summary.
  - The details panel docks beside the focus at 1600 px and wider; narrower, it sits under the decision bar (D toggles it either way). At 1440 a third column left the video too small.
  - 1–9 use a try everywhere in the review; the tries are a one-line switch above the video (each with its number, a pin on the one in use, and **Use this try** beside it), not a filmstrip.
  - Enter and Space keep their meaning on a focused button or player control; the decision buttons give the focus back after a click.
  - Esc clears a selection first, then leaves the review for the step.
  - The words with the lit beats sit above the video, not under the transport, so they are on the first screen at 1440 × 900.
  - The focus head shows the review state (To review, Reviewed, Changed since review) and the graphic's own status only when it is not simply made.
  - Mark reviewed keeps its label on a changed graphic (the Changed badge is beside the name). Previous and next, with "n of m", sit in the review's header, so the decision bar stays on one row at 1440 (`DecisionBar` still takes them as optional props).
  - **U** pressed while the decision is still being saved queues its undo ("Undoing: it is undone as soon as it is saved").
  - A reviewed mark is shown from the server's answer at once (the graphics cache is patched) and the reload follows in the background, so a slow server never holds the next decision or its undo.
  - Keys an adapter claims win over the workspace's C, D, X and Shift+X.

- **Owner checkpoint (delegated).** Judged on project 98 at 1440 × 900 and 1100 × 800, light and dark, keys first. Applied from it: the words with the beats moved above the stage and the beats became a dotted underline (the filled phrase is the current beat), not a row of tinted chips; the review-state badge replaced "Done"; previous/next moved to the header so the bar is one row; the queue's search keeps what is typed and writes the address 150 ms later (fast typing lost letters, because the box was fed from the address); the tries strip under the bar (half hidden at 900 px) became a one-line tries switch above the stage; the Auto-advance switch drops its words under 1280 px so the header stays one line; U works while a decision is still saving and goes back to the item at once; Esc now clears a selection itself (the review's own Esc key kept it from the bulk bar); the steps' list shows "Select all" in words instead of a lone checkbox. Also fixed on the way: the review page now has the `RunDrawerProvider` the project bar needs since UX-016.

- **Done differently.**
  - Undo of Mark reviewed on a *changed* graphic unmarks it, and it comes back as "To review", not "Changed": unmarking deletes the mark and its old fingerprint (backend), so the lapsed state cannot be restored. Both are "waiting"; a backend change (keep the lapsed mark on unmark) would make it exact. The check marked and undid a graphic that was "to review", which comes back exactly.
  - Regenerate with a note uses the existing `RegenerateGraphicDialog` (brief and graphic again, or the graphic only) rather than the plain `RegenerateDialog`, because a graphic's note can go to the brief.
  - The overview's "Needs you" still links the graphics step, whose first screen now has **Open review**; ProjectBar's review point is UX-016's.

- **Checks.**
  - `npm run lint`, `npm run typecheck` and the build (`tsc -b` and `vite build`, written to a scratch folder) pass.
  - On project 98 (Playwright on a Vite dev server, every write blocked but one): the queue shows the 3 that wait by default and the 42 graphics in their 13 scenes under All (project 98 has graphics in 13 of its 14 scenes); J/K, Space, ←/→ (one frame), Shift+←/→ (to the next or previous beat), `/` with Esc (clears, then leaves the box), C (two tries play together, 0.0001 s apart), N (the confirmation with "1 paid model call", cancelled), Shift+N and E (dialogs, closed), Enter (marks reviewed and moves on) and U (pressed while saving: undone, back on the item), X with the bulk bar (Mark reviewed, Regenerate with one note…, Use the newest try) and Esc (clears, then leaves for the step), and **Open review** from the step all work. The only requests sent were the one `PUT …/reviewed` and its undo; afterwards all 42 graphics match the snapshot taken before (39 reviewed, 2 to review, 1 changed, with the same picks and videos). No console errors.
  - Screenshots: before `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-017/before/`, after `…/shots/UX-017/after/` (the two steps, both review screens, the board and `/dev/ui`, in light and dark at 1440 × 900 and 1100 × 800, 0 errors), and the checks `…/shots/UX-017/check/`. The graphics step on project 94 went from 74,394 px to 3,862 px tall.

---

### UX-018 — Evidence and footage review

**Status:** Completed

**Objective.** Evidence and footage are reviewed in the review screen. The research round's plumbing moves out of the way, and trimming footage becomes one drag.

**Starting points.**
- **Evidence:**
  - `story/EvidencePanel.tsx`: everything above the review sits at 177-272.
  - `story/EvidenceReview.tsx`: decisions at 294-324, order at 605-634, "Review done" at 801-807.
  - `story/EvidenceClaimCard.tsx`.
- **Footage:**
  - `story/FootagePanel.tsx`: the marks are listed at 271-297, and the import report at 119-140 and 337.
  - `story/FootageReview.tsx` (1,032 lines), with the nudges at 279-295.
  - `story/FootageMarkCard.tsx` and `story/FootageFilesSection.tsx`.
- **Shared:** `story/DecisionReview.tsx` and `story/decisionGroups.ts`.
- **The API:**
  - `api/evidence.ts:227-249`: each click saves the whole claim.
  - `api/footageReview.ts:86-114`.

**Scope.**
- **Evidence adapter:**
  - **Focus:**
    - the claim's words and its sentence;
    - a filmstrip of its pieces (1–9);
    - the screenshot in the Lightbox viewer, with its highlight boxes and a context toggle.
  - **Decisions:**

    | Key | Decision |
    |---|---|
    | A / R | Accept / Reject |
    | Shift+A | Accept all supporting |
    | X | Reject the rest |
    | P | No proof on screen |
    | Alt+↑ / Alt+↓ | Order of what is shown |

    **Review done** comes at the end of the queue.
  - **Details:** the source, quote, summary, the agent's notes, warnings and readability.
- **Footage adapter:**
  - **Focus:** the video, large, with `RangeTrimmer` (one save after a drag or a burst of nudges), and the frame strip as a scrubber.
  - **Decisions:**
    - Accept and Reject;
    - **P** for no footage here;
    - **Accept anyway** for file footage;
    - order;
    - **Delete file…** on the owner's pieces, kept apart.
- **`SortableList`** (§4.15) is built here for the order of pieces. Planning asks the owner about a drag-and-drop package.
- **The steps** show a compact status ("33 claims · 12 to decide") with **Open review**. The research round (folder, prompt, import, report) moves into a **Research round** section after it, with the report folded and the `CopyField`s from UX-004.
- **Bulk:**
  - Accept or Reject the selected pieces;
  - No proof on screen for the selected claims;
  - Accept all supporting for the selected claims.

  The runner does one claim at a time, because each save writes the whole claim.
- **Retire** `DecisionReview` and `decisionGroups`. The review kit keeps what they did well: still-to-decide counts, the next item, and the "moved to Decided" note.
- **Per item:** pending state and errors on the item, with no shared saving flag.

**Out of scope.** The research agents and the import itself.

**Depends on.** UX-017.

**Done when.**
- On project 98, the queue counts match today's panels.
- Accept followed by undo leaves each claim and piece as it was. Every decision made during the check is undone.
- The first screen of the evidence step shows the review status and **Open review**, with the research round folded.
- Dragging a footage cut makes one request.
- The standard checks pass.

**Completion checklist.**
- [x] Evidence adapter
- [x] Footage adapter with `RangeTrimmer`
- [x] `SortableList`; drag-and-drop question asked
- [x] Steps: compact status; research round folded
- [x] Bulk decisions, one claim at a time
- [x] `DecisionReview` and `decisionGroups` retired
- [x] Standard checks

**Completion notes.** Completed 2026-12-17.

- **What was built.**
  - `components/review/evidence/`: `evidenceItems.ts` (one item per claim of the newest round, sorted by scene, then start), `claimDecision.ts` (the claim's whole decision built from the cached review, so each save is one `PUT` of the claim; `restored()` puts back only the pieces a decision touched), `evidenceAdapter.ts`, `EvidenceFocus` (words, sentence, note, a contradiction alert, a `Filmstrip` of the pieces, the open piece with Quote/Context, "Show on video", the picture in `ImageThumb`/Lightbox, the sound-bite cut panel, the preview, and the order of what is shown in a `SortableList`) and `EvidenceDetails`.
  - `components/review/footage/`: `footageItems.ts` (one item per mark; the agent's pieces plus the owner's and older shown ones), `footageRequests.ts` (plain requests for verdict, use, no footage, framing, order, remove own file, finish), `footageAdapter.ts`, `FootageFocus` (the video with Space and ←/→ by frame, `RangeTrimmer` with the sprite frames drawn behind its handles as the scrubber, one `PUT …/use` when a drag ends, 2 to 15 s; pictures in `ImageThumb`; the file-footage warning; the preview; order; portrait framing), `FootageDetails` and `DeleteOwnFile`.
  - `components/review/research/`: `pieceFocus.ts` (the piece open in an item, and a stash for values a number cannot carry: a cut, a range), `sceneGroups.ts` (`useSceneFinder`: a claim's or mark's scene from its start, else its sentence, else "Not in a scene"), `ResearchStepParts.tsx` (`OpenReviewButton`, `ReviewStatusLine`, `RoundBadge`, `ResearchRoundSection`).
  - The steps: `EvidencePanel` and `FootagePanel` show "33 claims", `ReviewProgress` and Review done / not done, with **Open review · n** as the primary action, Import again and Write a new round beside it, and a folded **Research round N** section (round text, folder and prompt as `CopyField`s, the import note, the import report folded). The footage marks list stays below. `CopyLine` is gone.
  - `ui/SortableList` (§4.15, on `/dev/ui`): a list of focusable rows, Alt+↑/↓ and small up and down buttons, a reason when it is disabled.
  - Additive kit fields: `ReviewDecision.decidesWhen(item, arg)` (decides only for some arguments), `asks(item, arg)` (confirm without a cost), `offBar` (key- or focus-only decisions), `ReviewBulkAction.concurrency`; `RangeTrimmer` takes `background`. Icons `acceptAll`, `nothingShown`.
  - Backend: a footage verdict may be `null` (undecided) so Undo is exact (`api/footage_review.py`, `services/footage_review.py`, `services/footage_decisions.py`; `schema.d.ts` regenerated).
  - Removed: `story/EvidenceReview.tsx`, `story/FootageReview.tsx`, `story/DecisionReview.tsx`, `story/decisionGroups.ts`; `reviewMarks.ts` keeps only `reviewKey`. Evidence and footage are in `reviewKinds.ts`, `ReviewOfKind.tsx`, the palette and `shoot.py`.

- **Owner delegated: decided …**
  - No drag-and-drop package (Q-U11): order is Alt+↑/↓ and buttons.
  - An item is a claim or a mark; its pieces open with 1–9 or the filmstrip, and A/R decide the open piece.
  - Evidence keys: A, R, Shift+A, X, Alt+↑/↓; **P** (No proof on screen) sits in ⋯ with its key, so the bar stays one row at 1440.
  - Footage marks whose words changed since the round count as decided ("Words changed since the round").
  - Accept on file footage says "Accept anyway…" and asks. The owner's own files are read-only here apart from order and **Delete file…** (in ⋯, no undo).
  - Undo of an evidence decision puts **Review done** back if it had been done.
  - While reviewing, "Continue without footage" moves to the step's ⋯.

- **Done differently.**
  - Bulk works per claim or mark, not per selected piece: Accept all supporting, Reject the rest and No proof on screen (evidence); No footage here and Reject the rest (footage). The queue selects items, not pieces. They run one at a time (`concurrency: 1`).
  - The screenshot opens in `ImageThumb`'s Lightbox; the highlight boxes are the ones already in the capture.
  - `EvidenceClaimCard` and `FootageMarkCard` did not exist; `FootageFilesSection` stays for the mark inspector.

- **Checks.**
  - `npm run lint`, `npm run typecheck` and `vite build` (to a scratch folder) pass; `ruff check` and `ruff format --check` pass on the three backend files.
  - On project 98 (Playwright on a Vite dev server, every write logged): evidence shows 0 to review · 33 decided, footage 5 to review · 16 decided, as the old panels did. R then U on claim c35 sent one `PUT` and then one `PUT` with the Review done `POST`, and the claim came back as it was. R then U on mark f13 sent one `PUT` each. Dragging f21's out point sent exactly one `PUT …/use`, and U one more. After the check, the evidence and footage reviews matched the snapshots taken before. With writes blocked: Alt+↓ on the last shown piece answers "Not now", and P sends one request. No console errors.
  - Screenshots: before `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-018/before/`, after `…/shots/UX-018/after/` (both review screens at 1440 light, evidence dark, footage at 1024, both steps, the trimmer).

---

### UX-019 — Shots: storyboard and takes

**Status:** Completed

**Objective.** Clips are judged by watching them. Every shot appears in a storyboard with its poster, and every take can be played and compared before it is chosen.

**Starting points.**
- `story/ShotTakesPanel.tsx` (1,471 lines):
  - `TakeRow`: 366-513;
  - only the selected take has a player: 868-876;
  - selecting a take stops its automatic retries: 413, 756-757;
  - regenerate choices: 800-830;
  - counts: 1040-1066;
  - the shared busy flag: 1179-1191;
  - errors: 1325-1348;
  - paid buttons: 812, 852-863, 1110, 1302.
- `story/SceneSection.tsx`.
- `Performance_and_Pipeline_Board_analysis.md` §5.6, the storyboard idea.
- Poster frames (UX-008).

**Scope.**
- **Split `ShotTakesPanel`:**
  - `takeRules.ts`, the pure rules;
  - `useShotTakesActions`, with pending state and errors per shot;
  - `ShotCard`, the storyboard tile: poster, shot number, words, status, the number of takes, and flags;
  - `SceneStrip`, one scene's shots in order, under a scene header whose ⋯ menu holds Run this scene and Regenerate failed shots.
- **Views:**
  - The storyboard is the default view; a list view is the alternative.
  - Filters, from the counts at 1040-1066: Needs a choice, Failed, Out of date, Heard text differs, Has warnings.
  - Search by the words.
- **Selection with bulk actions.** Planning lists the bulk actions that today's endpoints allow. At least **Regenerate**, which is paid and shows its count.
- **The clips adapter for the review screen:**
  - takes compared on one transport;
  - the heard words set against the line, marked with an icon and an underline, not by colour alone;
  - **Use this take** (1–9), whose tooltip says that it stops automatic retries;
  - **Use anyway**, **Regenerate** and **Regenerate with a note**.
- **Every take plays** in the queue, the storyboard and the review, without being selected first.

**Out of scope.** The shot's other steps (UX-020). The rules for retries.

**Depends on.** UX-017.

**Done when.**
- On project 98 (51 shots), the storyboard's first screen shows posters.
- Any take plays without being selected, and compare plays two takes in sync.
- **Use this take** followed by undo restores the earlier take. It is checked once on project 98 and undone.
- Paid buttons ask, with their count.
- The standard checks pass.

**Completion checklist.**
- [x] `ShotTakesPanel` split into rules, actions, `ShotCard`, `SceneStrip`
- [x] Storyboard and list views; filters; search
- [x] Selection and bulk Regenerate
- [x] Clips adapter
- [x] Standard checks

**Completion notes.** Completed 2026-12-17.

- **What was built.**
  - `ShotTakesPanel` (1,434 lines) is split into `components/story/takes/`: `takeRules.ts` (the pure rules: `canSelect`, `selectRefusal`, `takeChoice`, `failedACheck`, `takeWarnings`, `failureLines`, `clipState` (the review state), `needsChoice`, `heardDiffers`, `hasWarnings`, `nextGoodTake`, `anywayTake`, `generateRefusal`, the storyboard filters `SHOT_FILTERS`/`inShotFilter`, and `heardDiff`, a word-level longest-common-run diff of the line against the heard words), `shotItems.ts` (`useShotItems`: every shot with its scene, key `scene_id/shot_n`, shared by the step and the review), `useShotTakesActions.ts` (pending state and errors per shot; Generate/Regenerate asks with its cost; **Use this take** with an Undo toast that uses the earlier take again; voice source; prompt rewrite; `generateMany` for a scene's failed shots through `runBulk`), `ShotCard.tsx` (the storyboard tile), `SceneStrip.tsx` (one scene's shots under its header with counts, the scene video unfolding under it, and a ⋯ menu: Run this scene, Regenerate failed shots (n), Generate missing (n), Push to the front / Stop pushing, Render scene, Check silent takes (n), Regenerate the scene from… (sub-menu)), `ShotListRow.tsx` (the list view: one `FoldedRow` per shot that unfolds every take, the voice, notes and the prompt tools), `TakeRow.tsx`, `TakePlayer.tsx` (a poster with a play button that becomes the app's `VideoPlayer` and starts: fifty posters load and no video until one is played), `TakeBadges.tsx` (the check badges), `HeardWords.tsx`, `ShotPromptTools.tsx` + `useShotPrompt.ts` (newer prompt to read, hand editor with Save and generate, "Regenerate the prompt with a note"), `shotFlags.ts`, `takes.module.css`. `RunSceneButton`'s flow moved into `story/sceneRun.tsx` (`useSceneRun`) so the strip's ⋯ menu can run it; the button is unchanged.
  - **The step** is the storyboard by default (`?view=list` for the list; `STEP_VIEW_PARAM`): every shot's tile shows its poster, number, length, number of takes, words (the line; the description in italics for a silent shot), status and flag icons (Needs a choice, Failed, Out of date, Heard text differs, Used with a warning, Continues), each icon with its words. A tile with more than one take has a take switch (1, 2, 3, the one in use pinned) that shows and plays another take without using it, and **Use this take** / **Use anyway**. Toolbar: search of the words (`/`), filter chips with counts in `?filter=` (All, Needs a choice, Failed, Out of date, Heard text differs, Has warnings, Being made, Not made yet; empty ones hidden), the grid/list switch and Select all; selection with the bulk bar (**Regenerate**, paid, asks with the count; **Use the newest good take**, with Undo). Header: **Open review · n** (primary when nothing is missing), Generate all / Generate missing (paid), Check takes; Score dialogue again and Check silent takes moved to ⋯. The shared busy flag is gone: each request is pending and fails on its shot or its scene.
  - **`?scene=`** is honoured: the strip is scrolled to and tinted, and kept visible under any filter. `SceneRenderStrip`'s tiles and the Overview's matrix already link here with `?scene=`.
  - **The clips adapter**, `components/review/clips/` (`clipsAdapter.ts`, `ClipFocus.tsx`, `ClipDetails.tsx`, `clipDialogs.tsx`, `clipsReview.module.css`), registered in `reviewKinds.ts` and `ReviewOfKind.tsx` (`/projects/:id/review/clips`), in the palette ("Open review: clips") and in `shoot.py`'s `REVIEW_KINDS`. Focus: the line and the heard words (each word with no partner marked with an icon and a wavy underline, plus "n words of the line not heard · n heard that the line does not have · 84.6% match, 80% wanted"), the takes switch, the clip with its own sound on the docked `CompareTransport` the keys drive (Shift+← → move a second); **C** puts up to four takes side by side on one transport, each with its checks, its heard words and **Use this take**. Decisions: Enter **Use take n** (the newest take that passed and is not in use), **A** Use take n anyway (only when no good take waits), **1–9** use take n (oldest first; tooltip says it stops automatic retries), **N** Regenerate (new seed, paid, asks), **Shift+N** Regenerate with a note (rewrites the prompt, one paid call; the new prompt is then read in the details with **Generate with this prompt**), **E** Edit the prompt (`GuardedModal` with the hand editor). Undo of a take = the earlier take is used again. Details: the shot, the voice in the video, the prompt (who wrote it, folded text, a newer prompt to read), every take with its checks and problems.
  - API: `useAllShotTakes` (`GET /shot-takes` with every scene's shots; ~0.4 s, 100–220 KB on projects 98/94) replaces the one-open-scene `useShotTakes`; `useGenerateOneShot`, `useSelectTake` and `useSetVoiceSource` became plain requests (`requestGenerateOneShot`, `requestSelectTake`, `requestSetVoiceSource`, `refreshShotTakes`); `requestCompileOnePrompt` added beside `useCompileOnePrompt`. No backend change.
- **Owner delegated: decided …**
  - Review states: working (a take being made or checked), failed (the newest take failed a check, or the last try failed with no clip), changed (out of date), to review (no take in use, two takes heard the same words, or not checked), decided (a take in use). Clips have no reviewed mark (no endpoint), so "Heard text differs" and "Has warnings" are storyboard filters and tile flags, not "to review" (they would never leave it); a tile opens the review at that shot with `filter=all`.
  - Shots with nothing made and no job stay out of the review (nothing to watch); their tile has no open link, and **Generate** is in its ⋯.
  - Bulk actions from today's endpoints: Regenerate (paid, count) and Use the newest good take (Undo). Push, render and silent checks stay per scene in the strip's ⋯.
  - The kind is `clips` and its folder `components/review/clips/` (after the kind's name, like graphics), not `review/shots/`.
  - Regenerate with a note in the review rewrites the prompt only (the endpoint makes no clip); the owner reads the new prompt and generates from the details.
  - `SceneSection` is untouched: the other four shot steps still use it (UX-020 owns them).
- **Done differently.** Undo of **Use anyway** uses the earlier take again, but the failed take keeps its "used anyway" mark (backend `accepted_at` is not cleared), and automatic retries stopped by a choice do not restart. Project 98 has no shot with two takes that have clips (its one two-take shot has a failed take 1), so the use-and-undo check ran on project 94 (scene 12, shot 8).
- **Seams for UX-020 and UX-026.** `ShotCard` and `ShotListRow` take `onOpen(item)` (today the review; UX-020 can point it at `?item=shot:…`) and `ShotCard` takes `menuExtra`. `SceneStrip` takes any children, so UX-026's scene workspace can show one scene's strip with `useShotItems` filtered by scene. `takeRules.ts`, `HeardWords`, `TakeRow`, `ShotPromptTools`/`useShotPrompt` and `useShotTakesActions` are ready for the inspector's Takes and Prompt tabs.
- **Checks.** `npm run lint`, `npm run typecheck` and the build (`tsc -b`, `vite build` to a scratch folder) pass. On the dev server (Playwright, every write blocked but one): project 98's storyboard shows 51 tiles with posters on the first screen; on project 94 `?scene=` scrolls to and tints scene 12; a tile plays take 1 of a shot whose take 2 is in use with no request sent; the list view unfolds a shot's two takes with players; two selected tiles → bulk Regenerate asks "Regenerate 2 shots? · Starts 2 clips on the remote server" (cancelled); the review at scene 12 shot 8: C plays two takes in sync (2.00 s / 2.01 s), N asks with "1 clip" (cancelled), 1 used take 1 and U restored take 2 (the only two requests sent; the shot is as it was before). No console errors. Screenshots (few, by the owner's rule): before `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-019/before/`, after `…/shots/UX-019/after/` (storyboard light, dark and 1024 wide; `?scene=`; list view open; bulk confirmation; review single and compare).


---

### UX-020 — Shots: one inspector

**Status:** Completed

**Objective.** A shot is understood and changed in one place: an inspector with its plan, definition, references, request, prompt, takes and checks, instead of six steps.

**Starting points.** The shot steps in `board/StepPanel.tsx`:

| Step | Panel | Notes |
|---|---|---|
| `shot_plans`, `evidence_clips`, `footage_clips` | `story/ShotPlansPanel.tsx` | `story/ShotPlanEditor.tsx`: Save is disabled with no reason at 110-115 and 248 |
| `shot_definitions`, `shot_continuity` | `story/ShotDefinitionsPanel.tsx` | continuity at 371-409; `story/ShotDefinitionEditor.tsx`, whose Save is disabled with no reason at 621 |
| `references` | `story/ShotReferencesPanel.tsx` | |
| `generation_requests` | `story/GenerationRequestsPanel.tsx` | |
| `prompts` | `story/ShotPromptsPanel.tsx` | `story/ShotPromptReview.tsx` |
| `shot_generation` | `story/ShotTakesPanel.tsx` | |

**Scope.**
- **`ShotInspector`** opens in the inspector drawer (UX-013). Its tabs:
  - **Overview:** the plan and the definition in short, with the scene, the words, and the characters with pictures.
  - **Definition:** a sectioned form on `FormShell` that says why Save is disabled.
  - **References:** pictures in the Lightbox, with **Use this**.
  - **Request.**
  - **Prompt:** readable, with a diff against the version before.
  - **Takes:** compare, and **Use this take**.
  - **Checks:** continuity, with "Fix this cut", and "Fix all" where the endpoint allows.
- **Each shot step** keeps its list but opens the inspector at its own tab (`?item=shot:12&tab=prompt`).
- **Adding, removing or splitting shots** in the plan editor is added only if an endpoint for it already exists. Planning checks.

**Out of scope.** New shot logic in the backend.

**Depends on.** UX-012, UX-019.

**Done when.**
- Everything about a shot that can be seen or changed in the six steps can be seen or changed in the inspector.
- The six steps still work.
- Save always says why it is disabled.
- The standard checks pass.

**Completion checklist.**
- [x] `ShotInspector` with seven tabs
- [x] Steps open the inspector at their tab
- [x] Definition on `FormShell`; prompt diff; checks with fixes
- [x] Standard checks

**Completion notes.** Completed 2026-12-17.

- **What was built.**
  - **The `shot:` inspector kind** (`components/story/shot/`): `?item=shot:<scene id>/<shot id>&tab=<tab>` (a shot id such as `shot_4` is unique only inside its scene, so the item names both, like the clips review's key). `shotItem.ts` (`SHOT_TABS`, `shotInspectorItem`, `parseShotRef`, `useShotOpener` with `inWorkspace`/`open`/`isOpen`), `shotInspectorKind.tsx` (title "Shot 4 · scene 3"), `ShotInspector.tsx` (lazy body: a head with the scene, type, length, "4 of 9" and the shot before/after, which keep the tab), `useShotData.ts` (each step's list asked for the shot's scene only, `?scene_id=`, the same queries the steps use, so they share the cache), `parts.tsx` (`PartSection`, `ActionButton` and `RegenerateButtons` that say why they are disabled, `VersionBadge`, `PartNotes`, `PartMissing`), `shot.module.css`. Registered in `board/Inspector.tsx` (one block + one line). Tabs:
    - **Overview** (`ShotOverviewTab`): the words (or "No words: …"), "where it stands" (Definition, References, Request, Prompt, Takes, Checks, each a row with its status that opens its tab; Checks counts only this shot's two cuts), the **Plan** in short (description, type, length, time in the scene, cut, events shown, speech heard) with **Edit** (the plan editor showing this shot only: `ShotPlanEditor` gained `onlyShotId`; the whole scene's plan is saved, as the endpoint wants), the definition in short, and the characters on screen with their reference picture (Lightbox) and a link to their `character:` card.
    - **Definition** (`ShotDefinitionTab`): status, version, Regenerate / With a note… (paid, asks; `ReplaceManualModal` over a hand-written one), and `ShotDefinitionEditor` now on `FormShell` with `FormSection`s (What it shows, Characters on screen, Composition and camera, Action, Environment state, Continuity, Audio intent) and `useFormDraft` (keeps a dirty draft, "Load the newer version").
    - **References** (`ShotReferencesTab`): the chosen pictures in send order (Lightbox through them, with the model's reason; earlier/later/remove), the other pictures the shot can use with **Use this** on the card and in the Lightbox caption; a change shows Save / Discard changes with its reasons.
    - **Request** (`ShotRequestTab`): length, size, model, route, continuation, cuts, notes, pictures and speech (players); Generate is free (code). The request parts moved to `story/requestParts.tsx` (shared with the step).
    - **Prompt** (`ShotPromptTab`): readable (body font, lines kept, `PromptLegend`) or **Changes**: a word-level diff (`promptDiff.ts`, added words underlined, dropped words struck through, counts) against the prompt an earlier take was made from (read back from that take's job, `GET /api/jobs/{id}/prompt`; a Select when several versions were used). Regenerate / With a note…, Edit by hand (`ShotPromptEditor`), and "No take was made from this version yet · Generate a take".
    - **Takes** (`ShotTakesTab`): every `TakeRow` (stacked: `TakeRow` gained `stacked`), **Compare** (checkboxes, two to four takes on one `ComparePlayer` transport, Use this take under each), New take (paid, asks), the voice source, notes, **Open in the review**. Uses `useShotTakesActions` (Undo of Use this take as in UX-019).
    - **Checks** (`ShotChecksTab`): the scene's continuity status, the cut into the shot and the cut out of it ("Lines up" / "Does not line up" / "Not checked"), **Fix this cut** (paid, asks; `ReplaceManualModal` when a hand-written definition would change), **Fix all (n)** (the scene check, which repairs every cut that does not line up in rounds: the only endpoint that fixes more than one cut), "Repaired for continuity", look changes since the scene before, and the in-use take's checks.
  - **The steps open it at their tab** in the workspace (classic view: rows unfold as before, `useShotOpener().inWorkspace` is false): Plan the shots / evidence / footage → Overview (an **Open** button per shot in `ShotPlanView`), Define the shots → Definition and Check shot continuity → Checks (`ShotDefinitionsPanel`), references → References, generation requests → Request, prompts → Prompt (each shot row's Show/Edit/With a note buttons become **Open**; Generate/Regenerate stay in the list), Generate the clips → Takes (storyboard tiles and list rows: `ShotCard`/`ShotListRow` gained `openIcon`, `ShotListRow` gained `menuExtra`; "Open in the review" moved to the ⋯ menu; the open shot's tile is highlighted).
  - **Save always says why it is disabled.** `EditorActions` gained `problems` (tooltip on Save + a list under the buttons); `ShotPlanEditor` ("Shot 4: write a description.", target length, events), `ShotReferencesEditor` (`referenceProblems` in `referencePictureFormat.ts`), `ShotPromptEditor` (empty pieces) and `ShotDefinitionEditor` (every empty field by name, characters, view, environment keys) use them; the definition's sticky save bar lists them.
  - **Inspector tabs.** A kind with more than five tabs gets compact tabs on one line (`data-compact` in `Inspector.tsx`, CSS in `workspace.module.css`): the shot's seven tabs fit 440 px; UX-026's six scene tabs get the same.
- **Owner delegated: decided …**
  - The item is `shot:<scene id>/<shot id>` (the plan's `shot:12` cannot name a shot: ids repeat per scene).
  - The plan is edited from the Overview's Plan section, one shot at a time, saving the whole scene's plan; adding, removing or splitting shots is **not** added: the save endpoint refuses a different number of shots ("An edit keeps the number of shots… plan the scene again"), and no other endpoint exists.
  - "Prompt with a diff against the version before": there is no prompt-versions endpoint and no backend change in scope, so the base is the prompt an earlier take was made from (`take.prompt_version` + its job's stored prompt). With no such take the Changes view is disabled and says why.
  - "Fix all" is the scene's continuity check (it repairs every mismatched cut, a few rounds at most); it shows only when the scene has mismatches ("Check the scene" otherwise).
  - In the workspace the step rows keep Generate/Regenerate and drop the inline Show/Edit/With a note (they live in the inspector), so rows stay readable beside the docked inspector.
  - Regenerate of references and requests stays disabled while they are up to date (as in the steps), now with the reason in a tooltip.
- **Done differently.** The References tab edits the choice in place (no separate edit mode); the classic view keeps `ShotReferencesEditor` (its Add is now **Use this**). `§4.7` is not edited (parallel round: own section only); the compact-tabs rule is recorded here.
- **Checks.** `npm run lint`, `npm run typecheck` and the build (`tsc -b`, `vite build` to a scratch folder) pass. On the dev server (port 5520, Playwright, every non-GET request aborted; none was sent): all seven tabs load on project 94 with no console errors; the definition save bar says "Visual story cannot be empty." with Save disabled; the plan editor shows one shot and "Shot 4: write a description."; **Use this** in the Lightbox adds a picture (3 → 4 of 9), Discard changes returns to 3; the prompt diff on project 96 (version 2 against version 1 of take 1); Compare plays two takes; Fix this cut / Fix all shown on scene 1's mismatched cut (not pressed); the continuity step opens `tab=checks`, a storyboard tile opens `tab=takes`, the next-shot arrow keeps the tab; the classic view opens. No write was made on real data. Screenshots (few): before `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-020/before/`, after `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-020/after/` (overview light and dark, definition with save bar, references, Lightbox Use this, prompt changes, storyboard with Compare, checks, prompts step with the inspector, 1024 drawer).

---

### UX-021 — Speech and recording

**Status:** Completed

**Objective.** Speech is reviewed scene by scene, with real players and quick switches between the recorded and generated takes. Recording is safe and pleasant.

**Starting points.**
- **`story/SpeechUnitsPanel.tsx`**, which serves three steps (`board/StepPanel.tsx:217-219`):
  - the intro: 688-704;
  - errors: 738-783;
  - only the take in use can be played: 273-280;
  - paid batches: 716-734;
  - its editor allows text the server refuses: 108-129 against 43-48.
- **`story/FullRecordingPanel.tsx`:** the same part twice, at 220-227 and 479-506; "Keep all as is" at 442-453.
- **The recorder and its windows:** `story/VoiceRecorder.tsx`, `story/FullRecordingModal.tsx`, `story/SceneRecordingModal.tsx`, `common/FloatingWindow.tsx`, and `story/BoundaryCutModal.tsx`.
- **Sound bites:** `story/SoundbiteClipPanel.tsx` (decisions near 444-465, four nudge buttons near 347-395), `story/SoundbiteControls.tsx` and `story/SoundbitePlayer.tsx:90-137`.
- **Narrator voices:** `story/NarratorVoicePanel.tsx:194-218`, where saved voices show only their names.

**Scope.**
- **One view per step:**
  - Plan the speech: the units and their splits.
  - Speak the lines: per unit, the recorded and generated takes, **both playable** for A/B. A switch per unit, and one for the selection or a whole scene.
  - Time the words: the word track on the `AudioPlayer`.
- **`Recorder`** in `ui/media/`: a level meter, countdown, elapsed time and Pause, plus the guards from UX-001. One window type for every recording, including the patch recording, which is a Modal today.
- **Sound bites:**
  - `RangeTrimmer` replaces the four nudge buttons, and the player can be seeked.
  - Accept and Reject work with the keys, and in bulk.
- **Voices:** saved voices play a sample.
- **Checks:** the editor's checks match the server's.

**Out of scope.** Speech synthesis itself.

**Depends on.** UX-007, UX-008, UX-015.

**Done when.**
- On project 98, the speech step's first screen shows scene 1's units with players. A/B plays both takes.
- On a test project, with the fake microphone, a recording survives Escape and can be sent.
- A sound-bite cut is one drag and one save.
- The standard checks pass.

**Completion checklist.**
- [x] Three step views; A/B; switches per unit and in bulk
- [x] `Recorder`; one recording window type
- [x] Sound bites with `RangeTrimmer` and keys
- [x] Voice samples; matching checks
- [x] Standard checks

**Completion notes.**

*What was built.*
- **Backend (read-only, small).** `GET /projects/{id}/speech-audio/{scene_id}/words` (`api/speech_audio.py`): the scene's take and other take with their words (`source` "timed" or "estimated"), each unit's span inside the take (`take_timings.unit_spans`), and per-unit words for unit-by-unit projects; 404 for an unknown scene. Tests: `tests/test_speech_words.py`.
- **One view per step** (`story/SpeechUnitsPanel.tsx` + `story/speech/`): search, All / Needs a look, a scene list (`SceneList`: status, title, length, selection) and the open scene (`SceneSpeech`, in the address as `?scene=`, J/K and ‹ › move scenes). *Plan the speech*: the units with speaker, emotion, part n of m and estimated vs measured length, each unit playable as its span of the take, **Edit the cuts** inline and Regenerate. *Speak the lines*: the recorded and generated takes as two cards (`SceneTakes`), **both playable** (one player at a time), **Use this** per take, Record again / Upload / Generate, and the units under them. *Time the words*: the take on `AudioPlayer` with its word track and a transcript by unit (current word lit, click seeks), Recorded/Generated switch, "What was heard". Bulk on the selection: Regenerate units (n), Use recorded (n) / Use generated (n) with Undo, Generate (n) (paid, asks once with the cost).
- **`Recorder`** (`ui/media/Recorder.tsx`): countdown with a live level meter (too loud / no sound), elapsed time without pauses, Pause/Resume, Stop, the take with Record again (asks) and Send; holds the leave guard while anything is recorded. **`RecordingWindow`** (`ui/media/RecordingWindow.tsx`, replaces `common/FloatingWindow.tsx`): one floating, draggable window for the whole video, a scene and a part (the patch recording was a Modal); Escape closes it only when nothing is held, Close asks, a failed send keeps the take. Both on `/dev/ui` (Media kit). `AudioPlayer`'s word track draws ticks and the current word when words are too dense to read.
- **Whole-video recording** (`FullRecordingPanel.tsx`): a section header with the state and actions; tight scene changes folded ("n to decide"/"All decided"); each change's "Or record it again: part" leads to the one **Parts to record again** list (the part was offered twice); "Keep all as is" kept.
- **Sound bites** (`SoundbiteClipPanel.tsx`, `SoundbitePlayer.tsx`, `soundbiteCut.ts`, `EvidenceReview.tsx`): `RangeTrimmer` on the clip's waveform with a new `snap` prop (handles stop at word edges; , and . move a word) replaces the four nudge buttons; one drag and Save; the player seeks; A/R accept/reject the clip under the pointer or focus; Accept/Reject on the selection in the bulk bar with Undo.
- **Voices:** the picked saved voice plays its sample in `NarratorVoicePanel` (options show their length). **Checks:** `SpeechUnitsEditor` refuses what the server refuses (the words must stay the same, in order): the line turns red, says which word, offers "Undo changes to this line", and Save is off.
- Help: `full_recording` in `help/panels.ts`. Removed: `SpeechUnitsView.tsx`, `VoiceRecorder.tsx`, `FullRecordingModal.tsx`, `SceneRecordingModal.tsx`, `PatchRecordingModal.tsx`, `recordingPrompts.ts`, `common/FloatingWindow.tsx`.

*Decisions.*
- Owner delegated: decided to add the read-only words endpoint, since no endpoint served a take's timed words or the units' spans.
- Owner delegated: decided the recorded/generated switch is per scene take (the server keeps one take source per scene, and every recorded explainer speaks a scene as one take); "per unit" is the unit's span inside that take, playable on its own.
- Owner delegated: decided the whole-video recording sits above the scenes on Speak the lines and below them on the other two steps.
- Owner delegated: decided a sound-bite bulk decision saves one clip at a time from the newest data, failures only in the result dialog; the A/R keys use the existing list scope.

*Done differently.*
- Project 98 has no generated take; A/B was checked with a generated take faked into the speech-audio answer.

*How it was checked.*
- Backend: `ruff check`, `ruff format --check`, `pytest tests/test_speech_words.py` (4 passed); rebuilt under the lock; the endpoint read on 98. Frontend: `eslint` and `tsc` clean in this phase's files (other phases' files had errors at the time); `npm run gen:api`.
- In Chromium with the fake microphone on a private Vite server (5521), every non-GET aborted: 98's first screen shows scene 1's ten units with players; a unit plays its span; A/B plays both takes, one at a time; Use this sends the PUT; `?scene=` and J/K; countdown, Cancel, meter, Pause, Escape while recording and with a take (window stays), Record again asks, Send posts the take (86 KB, aborted) and the take stays with the error, Close asks; the whole-video and part windows; the editor check; transcript click seeks. 30/30 passed. Sound bites on 94 (two clips, decisions faked undecided): drag, keys, bulk bar and result.

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-021/before/`. After (both themes and sizes): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-021/after/`. Checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-021/checks/`, sound bites and voices: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-021/fork-soundbites/`.

---

### UX-022 — Music and sound

**Status:** Completed

**Objective.** Music and sound effects are chosen by listening: takes on one transport, waveforms, the place in the story, and quick decisions. Music takes shrinks from 16,100 px to a few screens.

**Starting points.**
- `music/MusicTakesPanel.tsx` (the music reject dialog is here).
- `music/SoundEffectsPanel.tsx`, a near copy of the takes panel.
- `music/MusicBiblePanel.tsx`: **Choose this direction** at 303-310.
- `music/MusicThemesPanel.tsx`.
- `music/MusicPlanPanel.tsx` with `music/MusicPlanStrip.tsx` and `music/MusicPlanEditor.tsx`, the anchor editor.
- `music/MusicCuesPanel.tsx`.
- `music/MusicPlacementPanel.tsx` with `music/MusicPlacementStrip.tsx` and `music/MusicPreviewPlayer.tsx`.

**Scope.**
- **Music and sound-effect adapters for the review screen.** In listening mode the takes share one transport.

  | Key | Decision |
  |---|---|
  | 1–n | Focus a take |
  | S | Use this |
  | L | Lock |
  | R | Reject, with a note |

  "Hear it in the story" is kept.
- **The steps** show a compact cue list with a "Needs a choice" filter and **Open review**.
- **Bulk:** Lock the selected; Use the newest take.
- **The plan and placement strips** become a timeline with a playhead: click a cue to hear it.
- **Asking first:**
  - **Choose this direction** asks, because it rewrites the Music Bible, and states its cost if it has one.
  - Removing an anchor asks.
  - Cards do not move while being edited.
- **Themes** use `AudioPlayer` cards and the canonical verbs.
- **Technical details** and "What was sent" are readable, behind **Details**.

**Out of scope.** Music generation logic.

**Depends on.** UX-017.

**Done when.**
- On project 98, the music takes step at 1440 × 900 is under three screens tall.
- Every take plays from the review screen, one at a time or on one transport in compare.
- **Use this** followed by undo restores the earlier take: checked once and undone.
- The standard checks pass.

**Completion checklist.**
- [x] Music and sound-effect adapters; listening mode
- [x] Compact cue lists; bulk
- [x] Timeline strips with a playhead
- [x] Confirmations for the Bible and anchors
- [x] Standard checks

**Completion notes.** Completed 2026-12-17.

- **What was built.**
  - The listening kinds, `components/review/music/`: `listenItems.ts` (the shared `ListenItem` / `ListenTake` model, `listenState`, `makeTakeFocus` — the focused take per item, kept outside React so S/L/R act on it — and `MUSIC_TAKE_FOCUS` / `SOUND_TAKE_FOCUS`), `listenAdapter.tsx` (`makeListenAdapter`: decisions and bulk for both kinds, the Reject dialog through `RegenerateDialog`), `ListenFocus.tsx` (the cue, its place in the story as a bar with the first line it plays under, one transport — the focused take's `AudioPlayer` with its waveform — and the takes as rows; switching keeps the second and the play state; "Hear it in the story" through `MusicPreviewPlayer`), `ListenDetails.tsx` (Plays under, the take's check and measurements, **What was sent** readable as `SentFields`), `ListenViews.tsx`, `ListenList.tsx` (the steps' compact list), `musicAdapter.ts` (`useMusicItems`: `GET /music-takes` placed by `GET /music-plan`, grouped by the scene the cue starts in, story order) and `components/review/sfx/sfxAdapter.ts` (`useSoundItems`, `GET /sound-effects`). Kinds `music` (step `music_generation`) and `sounds` (step `sound_effects`) are in `reviewKinds.ts` and `ReviewOfKind.tsx`, the palette ("Open review: music / sounds"), the `?` dialog (S, L, R) and `shoot.py` `REVIEW_KINDS`.
  - Keys: 1–9 focus a take (`local` decision), S and Enter **Use this** (the focused take; auto-advance), L **Lock** / Unlock (the take in use; decides when locking), R **Reject…** (paid: a note, a rewritten prompt, a new take on the remote server), ⋯ **Generate / Regenerate takes** (remote, asks). Space plays, ← → one second, Shift five. Undo: Use this → the take in use before (`…/select`); Lock ↔ Unlock.
  - Bulk (review and steps): **Lock the take in use** (Undo: unlock) and **Use the newest take** (Undo: the earlier take).
  - Requests as plain functions: `api/musicTakes.ts` `requestRunMusicTakes`, `requestSelectMusicTake`, `requestRejectMusicTake`, `requestLockMusicTake`; `api/soundEffects.ts` the same four. The old per-card mutation hooks went with the cards.
  - Steps: `MusicTakesPanel` and `SoundEffectsPanel` are `ListenList`s (state, name, what it should sound like, the take in use, **Play**, per-row Generate/Retry/Regenerate with its cost; filters All / Needs a choice / Changed / Failed / Being made / Chosen; search; `?scene=` scrolls and tints; selection and the bulk bar) with **Open review · n** as the primary action and Generate missing as the secondary.
  - Timelines: `music/MusicTimeline.tsx` (+ `musicTimeline.module.css`, `musicHearing.ts`): lanes with a playhead; a cue with a take is a button that plays it from where the story uses it (plan: from the cue's start to its end; placement: the take's in and out samples at its exact second); a second click pauses. `MusicPlanStrip` and `MusicPlacementStrip` build their lanes on it.
  - Asking first: **Use this direction…** says it rewrites the Music Bible (and that the owner's edited version stays when it is newest) with its cost; the plan editor's **Remove** (a cue with its anchors and joins) and **Clear the rises** ask; the editor's cards keep their order while editing (time order is applied on save).
  - Readable details: cue details and prompts behind "Details and prompts" (with a warnings count), the audit's fixes folded; the plan's critics folded; placement's "How it was placed", Joins, fallbacks, the model's choices and the mix folded; themes' "Technical" became **What was sent** (`SentFields`); kind badges no longer truncate.
  - `ui/review/` (additive, §4.14 "As built (UX-022)"): `ReviewDecision.local`, a main decision's own non-Enter key, `ReviewAdapter.noThumbnails` and `searchLabel` (`ReviewQueue` props `thumbnails`, `searchLabel`).
- **Owner delegated: decided …**
  - The review is always in listening mode: the takes share one transport and switch at the same second, so C (compare) is not used for music; playing takes at once would be noise.
  - A cue counts as decided when the owner picked its take or locked it; the take the checks picked waits "to review" until heard (all 16 on project 98). Enter and S both mean **Use this**; on the take the checks picked it confirms it as the owner's pick.
  - Lock acts on the take in use, not the focused take (the backend locks only the selected take); it does not auto-advance.
  - Items group by the scene the cue starts in; the sound effects are one group. Queue rows have no still (`noThumbnails`).
  - The step lists default to All (like graphics); "Needs a choice" = to review + changed + failed.
  - Sound effects keep "Regenerate" on a made sound (a new round), as before.
  - "Removing an anchor asks" was read as removing a cue (its anchors go with it) and clearing its rises; anchors themselves are fields that are changed, not removed.
- **Done differently.**
  - Undo of **Use this** selects the earlier take again, so that take becomes "picked by you" (the backend has no way back to "picked by the checks"). The check restored the database rows exactly afterwards.
  - No audio prefetch for the next item (music takes are 5–15 MB FLAC files); the waveform loads when the take is shown.
- **Checks.**
  - `npm run lint`, `npm run typecheck`, and the build (`tsc -b`, `vite build` to a scratch folder) pass.
  - Project 98 at 1440 × 900: the Music takes step is 1,549 px tall (13,992 before), Detail the music cues 2,093 px (8,178), Plan the music 2,842 px (3,823).
  - On the review (Playwright, every other write aborted): 2 focuses take 2; R opens the Reject dialog (closed); S sent `POST …/music-takes/278/select` and moved on to cue 3; U sent `POST …/277/select` and came back to cue 1. Takes 277–279 were then restored in the database to their exact `selected_at` / `selected_by` (277 auto). Clicking cue 4 on the plan and on the placement timeline played its take (from 1:28) with the playhead moving. The graphics review still shows its 42 stills and its bar. No console errors.
  - Screenshots (few, per the owner): before `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-022/before/` (seven music steps, light 1440), after `…/shots/UX-022/after/` (the steps, the review in light, dark and 1024 wide, the timelines while playing).

---

### UX-023 — Render, thumbnail and publish

**Status:** Completed

**Objective.** The end of the pipeline feels like a finish line: the video large, its history compact, thumbnails as a gallery, and publishing as a guided flow with a checklist.

**Starting points.**
- **`story/StoryRenderPanel.tsx`:**
  - the final video is 640 px wide;
  - older renders: 221-233;
  - scene renders: 254-261;
  - the scroll workaround for Publish: 280-287.
- **`story/ThumbnailsPanel.tsx` and `story/ThumbnailStudio.tsx`:** four paid pictures in one click at 161-163; a good empty state at 197-201.
- **`story/YouTubePublishPanel.tsx`:**
  - "Draft again" also starts four thumbnails: 228-233 and 369-372;
  - the blockers: 494-508;
  - the upload confirmation: 531-573;
  - the progress: 839-848.
- `story/YouTubeDraftEditor.tsx:91-157`.

**Scope.**
- **Render:**
  - The newest render plays at the full content width, with scene markers.
  - Warnings fold into "n notes". The one that matters, out of date, is a single notice.
  - Older renders form a compact list with posters, length, date and download.
  - Scene renders become a strip that links to the storyboard, with no second set of players.
- **Thumbnails:**
  - a gallery of ideas and pictures, with the Lightbox, compare and **Use this**;
  - a preview at the sizes YouTube shows;
  - "4 ideas…" asks, with its count.
- **Publish:**
  - Steps: Render → Text → Thumbnail → Settings and upload. Planning decides between a wizard and two columns with a sticky summary; the default is the steps on the left and the summary on the right.
  - A checklist of what blocks the upload.
  - The declarations are kept per render (UX-001).
  - **Draft again** says that it also starts four pictures, and asks.
  - Earlier uploads move to their own tab.
  - Tags and hashtags use the same input.

**Out of scope.** The render and upload logic.

**Depends on.** UX-008, UX-012, UX-015.

**Done when.**
- On project 98, the render step's first screen shows the video.
- Publish shows a checklist of what blocks the upload.
- Nothing is uploaded, and no paid work starts, during the check.
- The standard checks pass.

**Completion checklist.**
- [x] Render: stage, notes, history, scene strip
- [x] Thumbnail gallery with YouTube-size preview
- [x] Publish flow with checklist and uploads tab
- [x] Standard checks

**Completion notes.**

*What was built.*
- **Render the video** (`story/StoryRenderPanel.tsx`, `RenderHistory.tsx`, `renderModel.ts`, `finish.module.css`): the shown render plays at the full content width (`VideoPlayer`, at most 560 px tall) with a marker at each scene's start (`sceneMarkers`, from the takes' frame counts); a facts line (Render n, status, length, size, file size, made n ago, Download ▾ for the MP4, YTT and SRT). Failed job, plan warnings, render warnings, master and caption notes and changed scenes fold into the header's "n notes"; out of date is one `OutOfDateNotice`. "What it was made from" is behind a `Disclosure`. Earlier renders are a compact list (poster, number, status with reasons, length, size, date, download); a poster puts that render on the stage, with "Show the newest". The Publish scroll workaround is gone: **Publish to YouTube** is a header link to the step.
- **Render the scenes** (`SceneRenderStrip.tsx`): a strip of scene tiles (poster, length, status dot, "render 1 of n") with a summary line; each tile opens Generate the clips at `?scene=` (no second set of players); the strip honours `?scene=`. `SceneRenderList.tsx` keeps only `SceneRenderStatus` and `SceneVideo` for the clips step.
- **Thumbnail** (`ThumbnailsPanel.tsx`, `ThumbnailGallery.tsx`, `ThumbnailIdeaCard.tsx`, `ThumbnailSizes.tsx`, `thumbnailModel.ts`, `useThumbnailChoice.ts`, `useOwnPicture.tsx`, `ThumbnailOwnPicture.tsx`): "In use" with a preview at YouTube's sizes (Home and search 320, Up next 168, Playlists 120; Shorts 180 and 108) with the draft's title and the render's length; "Pictures", a gallery (chosen first) with the Lightbox, **Use this** with Undo, selection and **Compare** (2–4, at the same three sizes), and ⋯ Edit the headline… / Regenerate the picture… (asks, 1 remote job) / Adjust the crop… / Download / Stop using this; "Ideas", slim cards with the prompt and its versions behind a `Disclosure`. **New idea…** and ⋯ **4 ideas…** open a `RegenerateDialog` with the hint as the note, the presenter choice, "Draw the picture(s) too" and the cost (2 + n paid calls, n remote jobs). The owner's own picture (880a70b) is a gallery tile (choose, drop, paste anywhere) and a header button, through the same crop window.
- **YouTube** (`YouTubePublishPanel.tsx`, `publishModel.ts`, `publish.module.css`, `YouTubeDraftEditor.tsx`, `YouTubeThumbnailsSection.tsx`, `YouTubeUploads.tsx`): tabs Publish | Uploads (`?publish=uploads`). Publish is four numbered steps on the left (1 Render, 2 Text, 3 Thumbnail, 4 Settings and upload) and a sticky summary on the right (thumbnail, title, facts, the checklist of what blocks the upload with links to its step, **Upload…**); stacked below 760 px. The checklist has the old blockers plus warnings for an out-of-date render or thumbnail. **Generate/Regenerate the draft…** asks first (unsaved edits ask before that), says it also writes four thumbnail ideas and draws them, and shows its cost. The editor is a `FormShell` with the sticky save bar; tags and hashtags are both `TagsInput`. **Upload…** confirms with every value (video, title, channel, visibility, subscribers, captions, both declarations) and then opens Uploads. The declarations stay per render (UX-001).
- Help: the `render`, `scene_render`, `thumbnail` and `youtube` texts in `help/steps.ts`. Removed: `ThumbnailStudio.tsx`, `ThumbnailCard.tsx`, the old `SceneRenderList`/`SceneRenderRow`.

*Decisions.*
- Owner delegated: decided two columns with a sticky summary (the default), not a wizard: every step stays visible and editable.
- Owner delegated: decided the Publish step's header has no primary; **Upload…** lives in the summary, under its checklist.
- Owner delegated: decided the scene strip links to Generate the clips at `?scene=` until the storyboard (UX-019) exists; the clips step does not yet scroll to that scene.
- Owner delegated: decided the address parameter is `?publish=uploads` (the inspector already uses `?tab=`).
- Owner delegated: decided the preview sizes: 320, 168 and 120 px wide (Shorts 180 and 108).
- Owner delegated: decided an idea's pictures live in the gallery, labelled "Idea n", and the idea card says how many it has there.
- Owner delegated: decided **Use this** does not ask and gives Undo.

*Done differently.*
- Publish step 1 shows the render's facts and a link to Render the video instead of a poster: `YouTubeRenderOut` has no poster.
- **Render** is unchanged (local, not paid; no confirmation added).

*How it was checked.*
- `eslint .` and `tsc -b` clean (whole frontend at the end); `npm run build` passes.
- In a browser on a private Vite server (port 5523), every non-GET request aborted: render history and "Show the newest", the download menu; on 98 the video is on the first screen (880 × 495 at y 254); a scene tile opens the clips at its scene; on 94 the Lightbox, Compare 2, the headline window, New idea… and 4 ideas… with their counts (cancelled), own picture → crop window → **Use this thumbnail** (the upload was aborted); on 91 the checklist, **Upload…** confirmation (cancelled), declarations per render across a render switch, unsaved edits block Upload and Regenerate asks first, Enter in Tags adds a tag without a request. Nothing was rendered, generated or uploaded. Console errors in the screenshot set are the backend's connection pool running out under the parallel phases' load (500s) and other phases' hot reloads, not this phase.

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-023/before/`. After (both themes and sizes, `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-023/after/`. Interaction checks: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-023/checks/`. The backend's connection pool ran out while the set was taken, so some of project 94's render and scene-render shots show the loading state; `checks/p94_render_light_wide.png` and `checks/p94_youtube_light_wide.png` were taken once it answered.

---

### UX-024 — Story text and mark-up

**Status:** Completed

**Objective.** Writing and marking up the story is calm and safe. Saving warns before it breaks things, and the mark-up is split into the text, a list and an inspector, with bulk decisions.

**Starting points.**
- **`story/StoryEditor.tsx`:** it warns only after saving, at 111-120 and 163-170.
- **`story/StoryMarkup.tsx`** (1,501 lines):
  - Keep and Drop: 483-523 and 575-608;
  - one running job locks all marking: 687-699;
  - "Ask GLM…": 1079, 1098 and 1119;
  - errors: 1372-1475.
- **`story/SelectionToolbar.tsx`:** 104-150 and 218-293.
- `story/VisualsPassStatus.tsx` and `story/MixBar.tsx`.

**Scope.**
- **The story editor:**
  - a full-height editor with a word count, **Save**, **Revert** and the leave guard;
  - before saving, a confirmation says what will go out of date and which graphic suggestions will be dropped.
  - Planning decides whether this needs B-7 or can use what the frontend already knows.
- **The mark-up**, split into:
  - `StoryCanvas`: the text with its marks. Marks can take focus.
  - `MarkList`: filters by layer and by decision, selection, and bulk **Keep**, **Dismiss** and **Remove**.
  - `MarkInspector`: a mark's details, in the inspector.
  - **Suggest…**: a split button that confirms the cost.
  - `useStoryMarks`.

  The three mark-up steps open it filtered to their own layer.
- **While a suggestion job runs**, only the layer being written is locked, if the backend allows it. Planning checks.
- **Keys:** the selection bar's keys are kept and registered (UX-010).

**Out of scope.** What the suggestion jobs do.

**Depends on.** UX-007, UX-012, UX-015.

**Done when.**
- Leaving the story editor with changes asks first. Saving states its effects before it saves.
- On project 98, the mark-up shows the text and the list side by side on the first screen at 1440 × 900.
- Keep and Dismiss work on a selection, with undo, on a test project.
- The standard checks pass.

**Completion checklist.**
- [x] Story editor: Save, Revert, guard, effects before saving (B-7 or not, in the notes)
- [x] `StoryCanvas`, `MarkList`, `MarkInspector`, Suggest…, `useStoryMarks`
- [x] Bulk Keep, Dismiss, Remove
- [x] Layer-only lock, if the backend allows
- [x] Standard checks

**Completion notes.**

*What was built.*
- **Story editor** (`story/StoryEditor.tsx`): `useFormDraft` + `useUnsavedChanges`, so a draft survives a refetch and leaving with changes asks first; a full-height textarea; tabs **Write** / **Mark up** in `?mode=` ("Write ●" while changed); **Save story** (also ⌘S through `useShortcut`) and **Discard changes** (the plan's "Revert", asks first); a footer with words, length and the limit. Before saving, the story is sent to B-7 and, when anything would change, `confirmAction` "Save the story?" lists (`StorySaveEffects.tsx`, logic in `storyEffects.ts`) the steps that go out of date (Story Bible and its downstream steps with work, from the board's `needs`), the graphics removed because their words are gone (with their notes) and the marks that lose their words. "Load the newer version" when the story was saved elsewhere.
- **B-7, built**: `POST /projects/{id}/story-preview` (`services/story_preview.py`), read-only: `changed`, `graphics_dropped`, `graphics_kept`, `claims_lost`, `footage_lost`, `proposals_lost`. Tests in `tests/test_story_preview.py`.
- **Undo for Keep and Dismiss** (done differently: the API had no way back): `PATCH` of a claim, a footage mark or a graphic suggestion now takes `kept: null` to put a suggestion back to undecided; undoing a kept graphic suggestion takes its graphic out again. Your own marks refuse it.
- **Mark-up** (`story/markup/`): `useStoryMarks` (the three layers, owner graphics, jobs, per-layer lock, pending marks, every request), `StoryCanvas` (marks are focusable buttons; Enter opens; a click cycles through marks on the same words; `SelectionToolbar` keeps E/G/B/F), `MarkList` (layer and decision filters in `?layer=` / `?decision=`, selection, J/K/X, inline Keep/Dismiss, `BulkActionBar` with **Keep**, **Dismiss** — both with Undo — and **Remove…**), `MarkInspector` (kind, note, sound bite, footage files, Keep/Dismiss/Remove, the other layers on the same words) as inspector kind `mark` (`?item=mark:<kind>:<id>`), `SuggestButton` (split button per layer and "every layer", asks with the paid-call cost). `StoryMarkup.tsx` composes them; the three mark-up steps open filtered to their layer. `MixBar` and `VisualsPassStatus` are one compact strip each. `EvidenceClaimCard` and `FootageMarkCard` are deleted.
- **Layer-only lock**: the backend refuses a change (409) only to the layer whose suggestion job runs, so only that layer is locked; the others stay markable.
- Help: `story_text`, `evidence_claims` and the `story_markup` panel mention the save question, ⌘S and the bulk actions.

*Owner delegated (decided by the builder).*
- Owner delegated: decided to build B-7 (exact graphics and marks from the backend; the steps from the board).
- Owner delegated: decided undo goes through `kept: null` on the existing PATCH routes, not new endpoints.
- Owner delegated: decided **Remove…** (owner marks only) asks first and has no undo; it is not red (the words stay).
- Owner delegated: decided bulk changes run one mark at a time: each layer is one versioned list, and parallel writes collided (HTTP 500 from a version clash).
- Owner delegated: decided the "All" decision filter includes dismissed marks (shown faded); owner graphics are keyed by their start, as their ids are positional.
- Owner delegated: decided the classic view shows the mark in the pane (no workspace inspector there); `?scene=` does not apply (the mark-up is not per scene).

*Checks.* `npm run lint`, `npm run typecheck` and `npm run build` pass; backend `ruff` clean and 401 tests pass; `gen:api` re-run. Interaction checks on a throwaway project (bulk Keep, Dismiss and their Undo verified through the API; Keep and Undo of a graphic suggestion; the save question; the leave guard; Discard) and read-only on 98 (save question listing Story Bible and 41 steps; text and list side by side at 1440 × 900; a mark opens from the keyboard); no console errors. Screenshots in the scratch folder `shots/UX-024/` (before, after, checks).

*For later phases.* Each mark-up layer is one versioned list on the server: write to it one request at a time. The shared backend's connection pool ran out under the parallel agents' load (a check-time issue, not the app's). `useMarkInspector` shows how a page opens the workspace inspector while keeping its own URL state.

---

### UX-025 — Characters and environments

**Status:** Completed

**Objective.** A character, and likewise a place, is one card in the project instead of five panels. Its link, definition, pictures, looks, voice and relations sit together, and its pictures can be judged.

**Starting points.**
- **Six copies of one row layout:**
  - `story/CharacterDefinitionsPanel.tsx`, `story/CharacterImagesPanel.tsx` and `story/CharacterVoicesPanel.tsx`;
  - `story/EnvironmentDefinitionsPanel.tsx` and `story/EnvironmentViewsPanel.tsx` (which shows a raw status at 78);
  - `story/LookStateImagesPanel.tsx`.
- **Two near copies:** `story/CharacterLinksPanel.tsx` and `story/EnvironmentLinksPanel.tsx`, 385 and 389 lines.
- **The cast:** `story/CharacterRelationsPanel.tsx`, `story/DiscoveryPanel.tsx`, `story/CastPanel.tsx` and `story/ExplainerCastPanel.tsx` (names only, no pictures).
- **The Story Bible:** `story/StoryBiblePanel.tsx:146` and `story/ArtifactViewer.tsx:29-37, 66-70` show raw JSON.
- **Hover cards:** `story/PromptHoverCard.tsx` covers the picture after 250 ms.

**Scope.**
- **`EntityRow`:** one layout for the six lists, with the picture, status, version, actions and failure on the row.
- **Selection** with bulk actions as far as the endpoints allow: define, make pictures, regenerate failed, link.
- **Characters and Environments workspaces** in the project: a list with the inspector, one card per character or place. It holds the link, definition, pictures (angles), looks and states, voice (with a sample) and relations. The per-step views become filtered views of it.
- **Pictures** use `ImageThumb` and the Lightbox with `contain`, so nothing is cropped. The prompt goes in the details, not a hover card.
- **The Story Bible** reads as sections, with versions and a diff.
- **Asking first:** unlinking, changing a pinned version and removing a cast member ask, and say that later work will go out of date.
- **`LinksPanel<kind>`** replaces the two copies. The cast shows pictures.

**Out of scope.** The lab libraries (UX-030).

**Depends on.** UX-007, UX-008, UX-015.

**Done when.**
- On project 98, each character's pictures, voice and link show on one screen.
- No environment picture is cropped.
- The Story Bible has no raw JSON outside **Technical**.
- The standard checks pass.

**Completion checklist.**
- [x] `EntityRow`; six lists converted
- [x] Selection and bulk per the endpoints
- [x] Character and environment workspaces
- [x] Pictures uncropped, with the Lightbox; prompts in the details
- [x] Readable Story Bible with versions
- [x] Confirmations; `LinksPanel<kind>`; cast pictures
- [x] Standard checks

**Completion notes.**

*What was built.*
- **`ui/EntityRow.tsx`** (`EntityRow`, `EntityList`, `entityRow.module.css`): picture (whole, `ImageThumb` with the Lightbox; portrait, landscape or square), name and id, status and version, badges, description, progress, "cannot run" note, out-of-date reasons (first one, "and n more"), the last failure, buttons and ⋯, selection and opening. Gallery entry "Characters and places" at `/dev/ui#entities`.
- **The six lists** (`CharacterDefinitionsPanel`, `CharacterImagesPanel`, `CharacterVoicesPanel`, `EnvironmentDefinitionsPanel`, `EnvironmentViewsPanel`, `LookStateImagesPanel`) are `EntityRow` lists with Select all, J/K/X/Enter and a `BulkActionBar` (Generate / Regenerate, Retry failed, Plan the views, Generate missing pictures), each asking with its cost. Their own modals are gone: the questions live in `entities/characterActions.ts`, `environmentActions.ts` and `lookStateActions.ts`, shared by rows, cards and workspaces. Bulk runs use `errorShownInline` instances; the eight per-item mutations gained a `feedback` argument and an `errorTitle`.
- **Workspaces**: project items **Characters** and **Environments** (`entities/CharactersWorkspace.tsx`, `EnvironmentsWorkspace.tsx`): search, chips All / Needs work / Problems / Out of date (`?show=`), the aspect line (link, definition, pictures, voice / picture, views), ⋯ per-aspect actions, bulk Retry failed, Define, Draw pictures, Make voices, Plan views, Draw missing views, Create in the library. A row opens the card in the inspector (`?item=character:<id>&tab=`, kinds `character` and `environment`): `CharacterCard` (Overview with pictures, link, definition, voice sample and relations; Definition; Looks; Details with prompts and Technical) and `EnvironmentCard` (Overview, Views, States, Definition, Details). The step lists open the same cards.
- **Pictures**: angles in `AngleStrip`, views in `ViewTiles`, all `ImageThumb` + Lightbox, nothing cropped; prompts in `PromptDetails` (Details tab), no hover card on pictures.
- **Links**: `story/LinksPanel.tsx` (`LinksPanel kind="characters" | "environments"`, model in `entities/linkModel.ts`, controls in `LinkControls.tsx`) replaces `CharacterLinksPanel` and `EnvironmentLinksPanel` (deleted; the classic view uses the new panel). Unlink (red) and a pinned-version change ask and say what goes out of date.
- **Cast**: `CastPanel` and `ExplainerCastPanel` show pictures; Remove asks. `DiscoveryPanel` is an `EntityRow` list with pictures once linked; `CharacterRelationsPanel` shows avatars.
- **Story Bible**: `story/StoryBibleView.tsx` — sections with labels, chips for lists, version and author, a switch for the changes since the version before (added in green, removed struck out), the JSON only under **Technical**. `ArtifactViewer` folds any raw JSON under Technical too.

*Owner delegated (decided by the builder).*
- Owner delegated: decided the two workspaces are project items in the rail after Cast (the folded rail's item keys were made unique so they do not clash with the group menus).
- Owner delegated: decided the classic view has no inspector, so a row there unfolds its card under itself.
- Owner delegated: decided bulk actions skip characters and places chosen from the library (their changes ask one at a time), and "Create in the library" runs one at a time.
- Owner delegated: decided changing a cast member's mode does not ask (it is reversible); only Remove asks.

*Checks.* `npm run lint`, `npm run typecheck` and `npm run build` pass; no backend change. Screenshots before (container app) and after (dev server, light and dark, wide and narrow, cards open, Lightbox, bulk bar, Unlink question) in the scratch folder `shots/UX-025/`; no console errors; no write request was sent (writes aborted).

*For later phases.* `tools/ui-screens/shoot.py` lists six project items; `characters` and `environments` are not captured by it yet. UX-026 can reuse `EntityRow`, `useEntityList` (the caller owns the list ref) and the inspector-kind pattern of `entities/entityInspector*.tsx`.

---

### UX-026 — Scenes

**Status:** Completed

**Objective.** A scene is one place: its definition, events, staging, looks, shots and speech together, with names instead of ids.

**Starting points.**
- **Three separate lists:** `story/SceneDefinitionsPanel.tsx`, `story/SceneEventsPanel.tsx` and `story/SceneStagingPanel.tsx`. At 20 scenes they show 60 buttons per step.
- **Raw ids:** `story/SceneDefinitionView.tsx:60-64, 96` and `story/SceneStagingView.tsx:32, 85-91`.
- **`story/SceneDefinitionEditor.tsx`:** about 25 fields, with Save at the bottom.
- **The rest:**
  - `story/ScenesPanel.tsx` and `story/LooksAndStatesPanel.tsx`;
  - the events are reordered with Up and Down buttons;
  - staging's "after event" is free text.

**Scope.**
- **The scene list**, with a state per scene stage (from B-4 if it was built), opens the **scene workspace** in the inspector. Its tabs are Definition, Events, Staging, Looks and states, Shots (the scene's strip from UX-019) and Speech.
- **Names, not ids:** an `EntityChip` shows a name and a picture wherever an id appears today.
- **Editors** use `FormShell`. Events reorder with `SortableList`, and "after event" becomes a picker.
- **Selection**, with bulk regenerate as far as the endpoints allow.
- **The palette:** scene entries (UX-010) open here.

**Out of scope.** Scene logic.

**Depends on.** UX-012, UX-019.

**Done when.**
- On project 98, scene 4 shows its definition, events, staging and shots in one place, with names and no raw ids.
- The standard checks pass.

**Completion checklist.**
- [x] Scene list and workspace
- [x] `EntityChip` replaces ids
- [x] Editors on `FormShell`; events sortable; event picker
- [x] Bulk per the endpoints; palette entries
- [x] Standard checks

**Completion notes.** Completed 2026-12-17.

*What was built (frontend only, no backend change, no new package).*
- **Scene workspace** (`components/scenes/`): the inspector kind `scene:<id>` (`?item=scene:<id>&tab=definition|events|looks|staging|speech|shots`), registered in `board/Inspector.tsx` (one block + one line; six tabs, so UX-020's compact one-line tabs apply). `SceneWorkspace.tsx` (`SceneInspectorBody`; in the classic view the same workspace unfolds under the row with its own tabs, `withTabs`), title "Scene 4 · Names, Engines and Luggage" (`sceneInspectorKind.tsx`). A head with the scene's line and `SceneStageLine` (where the scene stands per tab, from B-4: `sceneStages.ts` → `useSceneStages`, the Overview's cells summed per tab, worst status first; a stage opens its tab). Tabs: **Definition**, **Events**, **Staging** (`stageTabs.tsx`, each a `StageSection`: status, "v3 · written by you / by the model", out-of-date reasons, cannot-run reason, last failure, **Edit** and **Generate / Regenerate** that ask with the cost and, for a version written by hand, say the model adds a version on top), **Looks and states** (`otherTabs.tsx`: each request with its character or place chip → what it became; regenerating is one call for every scene, so the tab links to the step), **Speech** (the scene's lines with the speaker's chip, the scene take or each line's audio on `AudioPlayer` compact, link to the step) and **Shots** (`ShotsTab.tsx`: the scene's `SceneStrip` from UX-019 with its ⋯, the shot tiles, the storyboard's bulk bar; in the workspace a tile opens UX-020's `shot:` inspector at Takes, Back returns to the scene, the review is in the tile's ⋯). The scene's own text is folded under Definition.
- **Names, not ids:** `ui/EntityChip.tsx` (`EntityChip`, `EntityChips`; picture + name pill, opens its card when given `onClick`, dashed when the story no longer has the item; gallery "Characters and places" → "Names, not ids"; exported from `ui/index.ts`). `scenes/storyNames.tsx` (`CharacterChip`, `EnvironmentChip`, `CharacterChips`: the linked library version's picture via `useLinkedPicture`; in the workspace a chip opens `character:` / `environment:` cards) on `storyNamesData.ts` (`useStoryNames`: character and environment links by story id). `scenes/sceneWords.ts`: events by place and words (`eventSummary`, `eventName` → "event 3 (Narration: “…”)", `eventOptions` for the picker, `EVENT_TYPE`), zones by name (`zoneName`). Rewritten views: `SceneDefinitionView` (KeyValueList sections, place/inner places/characters/only-heard as chips), `SceneEventsView` (numbered 1, 2, … instead of `evt_n`, speaker chips), `SceneStagingView` (per character: stands at <zone name>, faces <chip / zone / side>; moves and arrivals "after event 3 (…)"). On project 98 no list or tab shows `naresh_joshi`, `studio_01`, `evt_…` or a zone id (DOM check over the five lists and six tabs).
- **Editors on `FormShell`** (`useFormDraft`: a dirty draft survives live updates, "Load the newer version"; sticky save bar that says why Save is disabled; leave guard, so changing tab or item with changes asks): `SceneDefinitionEditor` (four sections; place and characters chosen by name; "Choose the place of the scene."), `SceneEventsEditor` (events in `ui/SortableList`, Alt+↑/↓ or arrows, remove per row; "Event 2 has no words."), `SceneStagingEditor` (an **after event** picker with the scene's events by place and words instead of free text, faces grouped as side / zone / character; "Move 1: choose the event it follows."). Inside the workspace their sections drop their own frame (`scenes.module.css .editor`). "Close the editor" asks when there are changes.
- **Step lists:** `SceneDefinitionsPanel`, `SceneEventsPanel`, `SceneStagingPanel` are one `SceneStepList` each (`EntityRow` without picture: status, version, reasons, failure, progress, and a line of chips — place and people, "6 events · 1 not covered" with speakers, who stands where); no visible per-row buttons (Open the scene, Generate / Regenerate in ⋯), search, Select all, J/K/X/Enter, `?scene=` scrolls to and marks a row, a row opens the workspace at the step's tab. `ScenesPanel` (Find the scenes) is the **scene list**: each row with its stage line, opens the workspace; an older version's rows unfold their text instead; ⋯ Show the text, Run this scene…. `LooksAndStatesPanel` rows show the requests with chips and open the Looks tab. The old `ReplaceManualModal` use in the three step panels is replaced by the one question in `scenes/stageActions.ts`.
- **Bulk per the endpoints** (`stageActions.ts`: `useDefinitionRunner`, `useEventsRunner`, `useStagingRunner`, each `ask` / `askMany` / `starting`): selected scenes → **Generate / Regenerate n** (one paid call each, asked once with the count, `runBulk` 3 at a time on `errorShownInline` instances; the run-one hooks in `api/sceneDefinitions.ts`, `sceneEvents.ts`, `sceneStaging.ts` gained an optional `feedback` argument). The scene list's selection → **Run these scenes…** opens UX-016's run drawer with those scenes. Looks and states has no per-scene endpoint, so no bulk there.
- **Palette:** a scene entry opens `pipeline/scene_discovery?scene=<id>&item=scene:<id>&tab=definition` (`sceneSearch` in `scenes/sceneOpener.ts`): the scene list with that scene marked and its workspace open.

*Owner delegated (decided by the builder).*
- Owner delegated: decided the scene list is the **Find the scenes** step (no new project item), and the four scene steps stay as lists of the same scenes filtered to their part, each opening the workspace at its tab.
- Owner delegated: decided the stage states come from B-4 (`GET /overview`, cached by revision), summed per tab; a tab with no work in the scene (an explainer's looks) is left out of the line.
- Owner delegated: decided a bulk regenerate includes scenes whose newest version was written by hand (the question says how many; nothing is lost, the model adds a version), and skips scenes that cannot run or are being made.
- Owner delegated: decided the tab order follows the pipeline (Definition, Events, Looks and states, Staging, Speech, Shots) rather than the Scope's listing order.
- Owner delegated: decided shot tiles in the Shots tab open UX-020's shot inspector (as the storyboard does), with the review in ⋯; in the classic view they open the review.

*Done differently.* The scene's text, which had its own button per row, is folded at the bottom of the Definition tab (and in the list's ⋯). Staging's "Comes and goes" (presence) is shown with event names but stays read-only in the editor, as before.

*How it was checked.* `npm run lint`, `npm run typecheck` and the build (`tsc -b`, `vite build` to a scratch folder) pass. On the dev server (port 5526, Playwright, every non-GET request aborted; none was sent): the five lists show 14 scenes each on project 98; scene 4's workspace opens on all six tabs with chips and no raw ids; the Shots tab shows the strip and five tiles, a tile opens `shot:scene_engines_luggage/shot_2` at Takes and Back returns; the events editor has 6 sortable rows, Alt+↓ moves event 1 down and the save bar appears, changing tab asks "Discard your changes?" (Keep editing keeps it), Discard closes the editor; a chip opens the character card; Regenerate asks "Regenerate the staging of scene 4? · Starts 1 paid model call" (cancelled); Select all + Regenerate asks for 14 paid calls (cancelled); the staging editor opens with the picker; the palette's "Names, Engines" opens the scene list with the workspace; the classic view unfolds the workspace with its own tabs. No console errors. Screenshots (few): before `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-026/before/` (three lists), after `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-026/after/` (scene list, definitions list, workspace Definition / Events / Staging / Shots, events editor with save bar, dark, 1024 drawer).

---

### UX-027 — Activity and System

**Status:** Completed

**Objective.** Activity is about jobs. The system's internals move to a System page.

**Starting points.**
- `pages/ActivityPage.tsx`.
- `jobs/PoolCapacityPanel.tsx` and `jobs/SchedulerHealthPanel.tsx`.
- `jobs/JobActions.tsx` and `jobs/JobDetailDrawer.tsx`.
- `jobs/JobStatusBadge.tsx:139` (a raw status).
- `jobs/jobFormat.ts:299-310`: the queue position exists but is never shown.
- `settings/GpuConnectionTest.tsx` and `settings/ContractSection.tsx`.

**Scope.**
- **Activity**, as in §4.17:
  - the jobs list first;
  - status tabs with counts;
  - project and type filters in the address;
  - relative times, and rows grouped by project;
  - the queue position shown;
  - bulk Cancel, Resubmit and Purge (UX-007);
  - the job details in the inspector.
- **System** (`/system`): capacity, scheduler health, the parts behind the status dot, the connection test and the API contract. The status dot's popover links to it. Planning decides whether System has its own sidebar item; the default is one at the bottom, next to Settings.

**Out of scope.** How jobs are scheduled.

**Depends on.** UX-007, UX-009.

**Done when.**
- The jobs list is the first thing on Activity.
- System holds everything that left Activity and Settings.
- The standard checks pass.

**Completion checklist.**
- [x] Activity: tabs, filters, grouping, queue position, inspector
- [x] System page; Settings' remote-server tab moved
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).*
- **Activity** (`pages/ActivityPage.tsx`, styles in `components/jobs/activity.module.css`): a `PageHeader` (with a **System** button), then the status tabs **Running · Queued · Failed · All** with their counts (Failed in red when it has any), a filter row, and the jobs table straight away; the capacity and scheduler panels are gone from the page.
  - Counts: `useJobCounts(scope)` in `api/jobs.ts` asks `GET /api/jobs?status=…&limit=1` once per tab (and once with no status) under the project and type filters and reads `X-Total-Count`; every 5 s while anything runs or waits, every 30 s otherwise, and after any job action (`JOBS_KEY`).
  - Address (`components/jobs/useActivityFilters.ts`, now on `useUrlState`): `?status=running|queued|failed` (none = All; an older address with several statuses opens the first that is a tab), `?project=<id>|lab`, `?type=` (repeated), `?group=project`, `?page=`. A tab or filter change goes back to page 1. The top bar's Jobs popover now opens `?status=running` (or `?status=queued` when nothing runs).
  - Filters: the new shared **`FilterMenu`** (`ui/FilterMenu.tsx`, `ui/filterMenu.module.css`; exported from `ui/index.ts`; gallery "Filter menus" in `ui/gallery/FilterMenuSections.tsx`): a chip ("Project ▾", "Project: AI Simplified ×", "Job type: 2 chosen ×") that opens a Mantine `Combobox` list with a search from eight options, grouped options, an aside per option, single or multiple choice, loading, empty and disabled states. **Clear filters** next to them.
  - Rows: what the job makes in the first line, "Job 46766 · attempt 2" under it, and the first line of the error in red (full line on hover); Project (link to the project or the Lab tab; hidden when grouped or when one project is shown), Status (`JobStatusBadge`, which no longer squeezes the badge, then the place in line and the remote server's priority), Created (relative, `TimeAgo`), Time (waited / ran / took), and the row's Cancel / Resubmit. The row open in the inspector is tinted. "n–m of N jobs" beside the pagination. Empty states per tab ("Nothing is running", "Nothing is waiting", "No failed jobs") or for the filters (with **Clear filters**).
  - **Group by project** (a switch, `?group=project`; disabled with a tooltip when one project is shown): the page's jobs under a heading row per project or "Labs" ("AI Simplified · 2 jobs on this page"), the group of the newest job first. J/K, Shift-click and select-all follow the drawn order.
  - **Queue position** (`components/jobs/queuePosition.ts`): `useQueuedJobs` (in `api/jobs.ts`, every queued job through `loadAllJobs`, loaded only while a waiting job is on screen) and `queuePositions` give each job that waits for a slot its place among the jobs waiting for the same kind of slot (remote server; paid model APIs; each kind of local job), oldest first as the dispatcher starts them: "Next in line", "3rd in line", with the hover "2 jobs waiting for the remote server were queued before it (5 wait in all). A job others wait for … can go first." It shows in the row and in the inspector.
  - **Inspector**: a row click, Enter or J/K + Enter opens the job in UX-013's inspector drawer (`WorkspaceInspector docked={false}`, `useInspector`/`jobItem`), so the job is in the address (`?item=job:46766&tab=data`) and Back closes it. `JobSummary` (in `jobs/JobDetailDrawer.tsx`, the inspector's Details tab) became a `KeyValueList`: Makes, Project or Lab, In line, On the server (priority), Time, Created, Started, Finished, Last checked, Runs on (`providerLabel`: Remote server, Language model, Image model, This computer), Attempt, Job id and server job id, with the error first as "What went wrong". `JobDetailDrawer` itself stays for the story artifact viewer (440 px, skeleton, title "Shot clip · job 123").
  - Bulk **Cancel**, **Resubmit** and **Purge on the remote server…** are UX-007's `JobBulkActions`, unchanged and working on the grouped and tabbed list.
- **System** (`pages/SystemPage.tsx`, route `/system` with the crumb "System" and the 960 px reading width; `components/system/SystemChecks.tsx`, `system.module.css`): a `PageHeader` with **Check now**, then five sections, each with an anchor: **Status** (`#status`: every row of `summarizeSystem` with its icon, state, detail, time and link, and "Technical details" folded: database revision, journal mode, foreign keys, files folder, FFmpeg and ffprobe versions), **Job capacity** (`#capacity`, `PoolCapacityPanel`, with a link to Settings › Limits), **Scheduler health** (`#scheduler`, `SchedulerHealthPanel`), **Remote server connection** (`#remote-server`, `GpuConnectionTest`) and **Remote server API** (`#remote-server-api`, `ContractSection`). An address with an anchor scrolls to it and follows it while the sections above load (stops when the person scrolls).
  - `PoolCapacityPanel` and `SchedulerHealthPanel` got skeletons and `ErrorState` (they were an Alert and nothing); `GpuConnectionTest` and `ContractSection` (still in `components/settings/`; Settings no longer shows them) got a `SectionHeader` with one line and an ⓘ for the longer text, `StatusBadge`/`StatusIcon` instead of coloured text, skeletons, and the API's 49 operations folded under "Operations 49".
- **Links:** `systemStatus.ts` adds `SYSTEM_PAGE`, `SYSTEM_REMOTE_SERVER`, `SYSTEM_REMOTE_SERVER_API`; the status rows' **Test** and **Review** and the banner's action ("Open System" for an unreachable server, "Review the API" while jobs wait for it) now open System; the status popover's header has **Open System**. The sidebar has **System** under Settings (`Icons.systemStatus`, the heartbeat). `tools/ui-screens/shoot.py` captures `/system` as `system`.

*Planning decides, settled.*
- Owner delegated: decided System has its own sidebar item, the last of the main places right under Settings (Q-U12), with the heartbeat icon the status dot already uses (one icon per concept).
- Owner delegated: decided the tabs are exactly Running, Queued, Failed and All (§4.17) with one status per tab in the address; Done and Cancelled jobs are under All. The Jobs popover link and older multi-status addresses map onto a tab.
- Owner delegated: decided the tabs are Mantine underline `Tabs` with the count beside the word (they switch the whole list, like page sections), not a `SegmentedControl`.
- Owner delegated: decided the queue position is worked out in the browser from the queued jobs (no backend change in this phase): place among the jobs waiting for the same pool, oldest first, with the hover saying what can go first. Jobs that are paused or being sent again show no place.
- Owner delegated: decided grouping is within the page (50 jobs), so a project can head a group again on the next page ("n jobs on this page" says so).
- Owner delegated: decided the row's Details button is gone: the row opens the inspector (click, Enter), and the open row is tinted.
- Owner delegated: decided System is a reading page (960 px), like Settings.

*Done differently.*
- The starting point "`jobFormat.ts:299-310`: the queue position exists but is never shown" was the remote server's priority and queue reason, which Activity already showed; the real place in line did not exist, so it was added from the queued jobs (above). The priority stays next to it.
- Settings' remote-server tab: UX-028, built at the same time, already left the connection test and the API out of Settings and links to `SYSTEM_REMOTE_SERVER` / `SYSTEM_REMOTE_SERVER_API`; this phase only built System and the links.
- `GpuConnectionTest.tsx` and `ContractSection.tsx` stay in `components/settings/` (not moved) so a parallel phase importing them would not break.
- §4.4 and §4.17 were not edited (parallel round: only this section, its row and Appendix A). For the orchestrator: the status links now go to `/system#remote-server` and `/system#remote-server-api` (§4.4 says `/settings?tab=Remote+server`), and §4.17's "filter chips" are `FilterMenu`s. UX-010's palette could list the System page.

*How it was checked.*
- Interaction check (`/private/tmp/claude-501/s/529532476948/scratchpad/ux027/interact.py`, light and dark, on the dev server at 5527; every non-GET request aborted, the only two were the aborted connection tests): the tabs and counts; Failed tab → `?status=failed`; the project menu searched ("AI Simp") and chosen → `&project=100`, the chip reads "Project: AI Simplified", the group switch is disabled; the job type menu (multiple, "story" → Story Bible, Story pipeline, Story video) → `&type=write_story_bible`; × and Clear filters; Group by project → `?group=project` with heading rows; a row opens the inspector (`&item=job:46766`), its two tabs, Esc closes; a row's checkbox shows the bulk bar; made-up queued jobs answered in the browser show "Next in line", "2nd in line", "3rd in line" and "Priority 5 · the remote server is full", also in the inspector; `/system#remote-server-api` scrolls there; Test connection's failure shows inline; the popover's **Open System**; a made-up unreachable server shows the banner whose **Open System** opens `/system#remote-server`; the gallery's filter menu opens. No console errors other than the aborted requests.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass. No Docker rebuild (parallel round: the orchestrator rebuilds the frontend).

*Screenshots.* Before (Activity, Settings › Remote server, light and dark, full page): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-027/before/`. After (Activity, System, Settings, `/dev/ui`, both themes and sizes, with `metrics.json` and `--contrast`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-027/after/`. Checks (menus, grouped list, inspector, queue places, bulk bar, System anchors, popover, banner, gallery): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-027/checks/`.

---

### UX-028 — Settings

**Status:** Completed

**Objective.** Settings are easy to find and understand, and safe to change.

**Starting points.** `pages/SettingsPage.tsx` (13 tabs over two rows), `settings/SettingRow.tsx` (Save and Reset on every row), `settings/YouTubeChannelsSection.tsx`, and the Secrets and Backups tabs.

**Scope.**
- **Layout,** as in §4.17:
  - a left navigation by group;
  - a search over names and descriptions;
  - "Changed", with the default shown, and **Reset**;
  - Advanced folds.
- **Saving:** one `FormShell` per group with the sticky save bar, so several changes are saved at once. Planning decides whether any setting must keep saving on its own, such as secrets.
- **Secrets** are never shown in clear.

**Out of scope.** What the settings do.

**Depends on.** UX-009, UX-012.

**Done when.**
- Every setting can be found by search.
- Changing two settings and saving once works. Leaving with changes asks.
- Every setting changed during the check is put back.
- The standard checks pass.

**Completion checklist.**
- [x] Group navigation, search, Changed and Reset, Advanced
- [x] `FormShell` per group
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).*
- **Layout** (`pages/SettingsPage.tsx`, `components/settings/`): `PageHeader` "Settings", then a 220 px left navigation (`SettingsNav.tsx`, sticky) beside the open group. The navigation has the search and the groups under three headings: **Making videos** (Story and speech, Shots and clips, Music, Graphics), **Models and services** (Language models, Image model, Remote server, Limits) and **Accounts and data** (YouTube, Secrets, Backups). A group whose settings differ from their built-in default says "3 changed", with the tooltip "3 settings here differ from the default. Each one shows the default and a Reset."; Secrets says "1 not set" in orange when a key is missing. The open group is a heading, one line, then its sections.
- **Placement** (`settingsLayout.ts`: `SETTINGS_GROUPS`, `buildSettingsGroups`, `groupForTab`): every known key is placed in a group, a section and, for technical ones, **Advanced**; a key the layout does not know still shows, in the group its backend group maps to (in a section named after the backend group), or in a group of its own, so a new backend setting is never hidden. The 11 backend groups map to the new ones; their names stay **aliases** of `?tab=`, so `/settings?tab=Shot+duration`, `?tab=Job+limits`, `?tab=Remote+server`, `?tab=Backups` and the palette's links keep working (any case; an unknown value opens the first group). `?setting=<key>` scrolls to one setting (`/settings?tab=Music&setting=music_crossfade_ms`).
- **One setting** (`SettingField.tsx`, replaces `SettingRow.tsx`, deleted): the name with ⓘ (the whole description, the default, the .env name and the address that will be called), at most two lines of the first sentence, the field on the right (it stacks under the text in a column under 560 px, by a container query), a yellow dot while changed and not saved, and, when the value differs from the default, **Changed** (tooltip with the default) plus "Default: 4 · **Reset**" under the field. Reset puts the default in the field; it is saved with the group. A value from .env says "From .env (NAME)". Whole numbers allow a minus sign only where the range does (the dB settings; the old row refused them). Addresses and model ids are in the monospace font (D-3).
- **Saving** (`SettingsGroupForm.tsx`, `settingsDraft.ts`, `useSaveSettings` in `api/settings.ts`): one `FormShell` per group, over `useFormDraft` (a change saved elsewhere keeps the draft and offers **Load the newer version**), with the sticky save bar, so several changes are saved with one Save, and the leave guard: changing group (the address changes) or leaving the page with changes asks "Discard your changes?". The browser checks whole numbers and their range, blank text where it is not allowed, and the order of the four shot lengths, with the server's words, at the field and as the save bar's reasons. A save sends only the changed settings, one request each (no batch endpoint, D-8): `PUT /api/settings/{key}`, or for a reset `DELETE` (and, when .env then gives another value, a `PUT` of the default, so Reset always means the default). The shot lengths that grow are sent first from the largest down, then the ones that shrink from the smallest up, so each step stays in order; a change the server still refuses with 422 is tried again after the others while something else went through. What was saved becomes the form's new start; what was not stays in the form with the server's message at its field, and the bar says "Not saved: …". Toast "Setting saved." / "2 settings saved." (`meta.errorTitle` with `errorShownInline`). `useSaveSetting` / `useResetSetting` were removed with `SettingRow`.
- **Search** (`settingsSearch.ts`, in `SettingsNav`): a `Combobox` over every setting's name, whole description, section, group, old group name, key and .env name, plus the API key(s), YouTube channels, the database snapshot and the remote server connection test (which leads to the Remote server group and its link to System). Every typed word must appear; names that hold the words come first. Results show the name with the words highlighted, "Group · Section" (or "· Advanced") and one line; Enter opens the first, the arrows move. Choosing one opens its group (asking first if the open group has changes), opens Advanced when needed, scrolls to the setting, tints it for a moment and focuses its field. `/` focuses the search (`data-page-search`, UX-010); Escape clears it.
- **Advanced**: the technical settings of a group (recording pauses, H3 limits, music placement windows, critic rounds, uploads and downloads, poll interval, the LLM URL, the motion service, the transcription URL and partition…) fold under one `Disclosure` "Advanced n" at the end of the group, which opens by itself when something inside it is changed, wrong or searched for.
- **Secrets** (`SecretsSection.tsx`): "API keys", each with its .env name and "Key set" / "Key not set" (`StatusBadge`); no value is ever sent to the browser, and nothing here changes them. **Backups** (`DatabaseSnapshotsSection.tsx`) and **YouTube channels** (`YouTubeChannelsSection.tsx`) moved onto `FormSection` (heading, one line, the longer text behind ⓘ, the action on the right); the snapshot's state is a `StatusBadge` ("Up to date" / "Over a day old" / "No snapshot yet").
- **Remote server**: the address (URL) stays a setting; the connection test and the API contract are on UX-027's System page, so the group shows a short section with **Test the connection** and **Review the API** (`SYSTEM_REMOTE_SERVER`, `SYSTEM_REMOTE_SERVER_API`). `GpuConnectionTest.tsx`, `ContractSection.tsx` and their helpers stay in `components/settings/` and are imported by `pages/SystemPage.tsx`.
- **Palette** (UX-010's `usePaletteEntries.tsx`, a small wiring change): the Settings entries now list the navigation groups (from `buildSettingsGroups`), with the old tab names and the section titles as keywords, so "job limits" finds **Limits**.

*Planning decides, settled.*
- Owner delegated: decided nothing keeps saving on its own. The secrets are read from .env and cannot be changed in the app at all, and the YouTube channel actions (Connect, Check, Reconnect, Disconnect) and **Make a snapshot now** are actions, not settings, so they stay outside the form; every setting is saved with its group.
- Owner delegated: decided a **Remote server** group stays (the §4.17 list has none, but the remote server URL, transcription URL and partition are settings and fit no other group); it sits between Image model and Limits. "Job limits" and "Remote server limits per model" became **Limits**; "Story" and "Speech" became **Story and speech**; "Shot duration" became **Shots and clips**; the two loudness settings of the finished video (backend group Story) are in **Music**, section Finished video. §4.17 itself was not edited (parallel rules).
- Owner delegated: decided "Changed" means the value differs from the built-in default (not "has a saved row"): a saved value equal to the default is not counted, a value from .env that differs is.
- Owner delegated: decided changing group with unsaved changes asks rather than keeping a hidden draft per group, so the one leave question means what it says.
- Owner delegated: decided the search is a list of results that leads to the setting (one group open at a time, one save bar), not a filter of every group at once.

*Done differently.* The help texts still name the old groups in places ("(Shot duration)", "the group Remote server limits per model"); they come from the backend and were left as they are. The search also finds by the old group names.

*How it was checked.*
- Read-only run (`/private/tmp/claude-501/s/529532476948/scratchpad/ux028/interact.py`, light and dark, every non-GET aborted): the old and new `?tab=` names; **every one of the 72 settings found by its name** in the search, and by description words ("queue full"); the API key; "No setting matches"; Enter opens Music at `setting=music_crossfade_ms` with the field focused; an advanced setting opens Advanced; `/` focuses the search; two changes show the bar, Changed with "Default: 3000", Reset puts 3000 back; 999 disables Save with "enter a number from 1 to 5" on the bar; leaving the group and leaving the page ask and **Keep editing** stays; a failed save keeps the changes; Discard restores; the shot-length order is checked in the browser. The only console errors were the aborted requests.
- **Real saves, all put back** (`interact.py --save`): crossfade 3100 and theme candidates 4 saved with **one Save** (checked through the API); a newer version saved through the API while a third field was being edited kept the draft and offered **Load the newer version**; Reset on both and one Save brought both back to the built-in default (source `built_in`); target shortest 12 and longest 13 saved together with no refused request, then 2 and 10 again. Afterwards the minimum's saved row was written back and the full `GET /api/settings` (value and source of every setting) equals the copy taken before (`settings_before_save.json` / `settings_after_save.json`). No API key value was read or logged.
- The palette's "job limits" opens `/settings?tab=Limits`.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass. Checked on the private Vite server on port 5528 against the running backend.

*Screenshots.* Before (every old tab, light and dark, 1440 and 1100): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-028/before/`. After (every group): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-028/after/`. Checks (search, jump, Advanced, problems, leave questions, failed save, shot order, newer version, saved, palette): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-028/checks/`.

---

### UX-029 — Lab frame and playgrounds

**Status:** Completed

**Objective.** The lab page groups its tabs, keeps its state in the address and stops hidden tabs from polling. The six playgrounds share one skeleton.

**Starting points.**
- **`pages/LabPage.tsx`:**
  - the tabs: 33-43;
  - the form state kept here: 70-75;
  - the intro: 114-119;
  - tab switching: 126;
  - every tab stays mounted: 135.
- `lab/LabLibraryDrawer.tsx`.
- **The playgrounds:**
  - `imageLab/`: the History table and the two model forms;
  - `videoLab/`: runs grouped by prompt, not synced;
  - `voiceLab/`;
  - `musicLab/`, with `musicLab/MusicRunRating.tsx`;
  - `graphicsLab/`, with `graphicsLab/GraphicsRenderVerdict.tsx`, the trial batch and the motion test card;
  - `chatLab/`.

**Scope.**
- **The frame:**
  - Libraries and Playgrounds groups;
  - the open item, run, sub-tab and filters kept in the address, and kept across tab switches;
  - only the visible tab mounted;
  - each lab's form values remembered in the browser.
- **The playground skeleton** (§4.16):
  - `LabShell`;
  - `RunForm`: basic fields, Advanced, presets, remembered values, the summary line and `PaidButton`;
  - `RunGallery` and `MediaCard`, with status and queue position;
  - `RunDrawer` at `?run=`: the viewer or player, a readable "What was sent", Load into the form, Use as…, the verdict and Delete;
  - `VerdictControl`, replacing `MusicRunRating` and `GraphicsRenderVerdict`;
  - Compare, for 2 to 4 runs in sync.
- **Per lab:**
  - Image, Video and Voice move onto the skeleton.
  - Music: Generate, Edit and Trials, with a run picker instead of typing run numbers.
  - Graphics: Runs, Trials and Test card.
  - Text: the open chat in the address, full height, search and copy.

**Out of scope.** The libraries (UX-030).

**Depends on.** UX-007, UX-008, UX-009.

**Done when.**
- Switching tabs and coming back keeps the open run. A reload keeps the open run and the filters.
- Hidden labs make no requests, as the browser's network panel shows.
- Each playground's first screen at 1440 × 900 shows the form and the newest results side by side.
- Nothing paid runs during the check.
- The standard checks pass.

**Completion checklist.**
- [x] Frame: groups, address state, one mounted tab, remembered forms
- [x] Skeleton: `LabShell`, `RunForm`, `RunGallery`, `RunDrawer`, `VerdictControl`, Compare
- [x] Image, Video, Voice, Music, Graphics, Text moved
- [x] Standard checks

**Completion notes.**

*What was built (frontend only, no backend change, no new package).*
- **The frame** (`pages/LabPage.tsx`, `components/lab/labTabs.ts`, `components/lab/labTabMemory.ts`):
  - One `PageHeader` ("Lab", one line, the rest behind ⓘ) with **Media library** (the old "Library" drawer, `LabLibraryDrawer`, unchanged).
  - The tab bar has two groups, **Libraries** (Characters, Environments, Sound kit) and **Playgrounds** (Image, Video, Voice, Music, Graphics, Text), with faint group names and a rule between them; below 1200 px the names hide so the bar does not wrap. `LAB_TABS` carries `group`; `LAB_GROUPS`.
  - Only the visible tab is mounted (`Tabs keepMounted={false}`).
  - Each tab's address parameters are remembered per browser tab (`rememberTabSearch` / `labTabAddress`, `sessionStorage` `visionaistd.lab.tabSearch`), and the tab bar and the Media library's "send to a tab" go to the tab's remembered address, so the open run, sub-tab, filters and search come back.
  - Each playground's form is kept in `LabPage` (so the Media library can still fill another tab's form) with `useRememberedForm(lab, DEFAULT_FORM)`: `localStorage` `visionaistd.lab.form.<lab>`, laid over the defaults (`mergeStored`, so an old copy never breaks a form), written 400 ms after the last change and on `pagehide`.
- **The playground skeleton** (`components/lab/playground/`, exported from its `index.ts`, styles token-only in `playground.module.css`):
  - `LabShell`: the header line (sub-tabs as a `SegmentedControl`, one line of description, the help behind ⓘ, a price at the right), then the form in a sticky 400 px column (460 px with `wideForm`) beside the results. The column's height is fitted to the room left in the window (`useFormColumnHeight`, re-measured on scroll, resize and body resize), so the run button is in view on the first screen. Below 1200 px the form comes first.
  - `RunForm`: the basic fields, **Advanced** (a `Disclosure`, open state remembered, "Advanced (2 changed)"), **Presets** (save these settings under a name, load, delete; `usePresets`, `localStorage` `visionaistd.lab.presets.<lab>`), **Reset** (confirms), and a sticky foot with the summary line (`summaryLine`: "2 runs on the remote server · a few minutes each") and the `PaidButton`, which asks once with the cost, and says why it is disabled.
  - `RunGallery` + `MediaCard`: one gallery of identical cards (`ImagePreview`, `VideoPreview` = poster with a play mark and the length, never a video element; `AudioPreview` = the compact player, which keeps its clicks; `PendingPreview`), the title, the prompt in two lines, `RunStatus` (the status badge, the place in line from UX-027's `queuePosition` while waiting, the time), the `VerdictBadge`, a ⋯ menu of quick actions. Search, filter chips (`FilterMenu`) and sort are in the address (`q`, one parameter per filter, `sort`); "12 of the 40 runs loaded · Load more to search older ones"; empty and no-match states; selection with the UX-007 kit (hover checkbox, J/K/X/⌘A/Enter, bulk bar). Bulk actions: Delete (as before, `LabSampleBulkActions`, which gained an optional `actions` prop), and per lab Compare (`compareAction`, 2 to 4 with a result), verdicts (`setVerdictAction`: "Verdict: Good/Usable/Bad", "Clear the verdict", run one by one with **Undo** to each run's own verdict) and Download (`downloadAction`).
  - `RunDrawer` at `?run=` (`useOpenRun`, push history so Back closes it): title and status, **Load into the form**, **Use as…**, **Delete…**, Previous/Next through the gallery as shown, the viewer or player, and `WhatWasSent` (the prompt, the settings as a `KeyValueList`, the exact request and answer folded under Technical).
  - `VerdictControl` (Good / Usable / Bad, pressed again to clear, saved at once; a note saved when the field is left or on Enter; "Saving…" then "Saved"; the error under it; disabled with a reason). It replaces `MusicRunRating`'s `Verdict` and `GraphicsRenderVerdict` (deleted). `verdicts.ts` has `VERDICTS`, `VERDICT_FILTER_OPTIONS`, `matchesVerdict`.
  - `RunCompare` at `?compare=12,15` (`useCompareRuns`, `idListParam`): videos on one `ComparePlayer` transport; pictures in a row that open in one Lightbox; sounds heard in turn at the same place ("Keep the place").
  - `labViews` / `useLabView`: a playground's sub-tab at `?view=`.
- **Per lab:**
  - **Image** (`lab/ImageLabPanel.tsx`, `imageLab/ImageRunForm.tsx`, `imageLab/LabRunView.tsx` now the drawer body): Qwen-Image / Seedream with their basic fields first and Seed, Steps, model name, watermark, image field shape, file field name and Extra JSON under Advanced; the references tray only in the modes that send references. The nine-column History table became the gallery (filters Status, Model); a Seedream call opens its run in the drawer when it answers; Use as… "Reference in the form" and "First frame of a video clip" (through the Lab page's library actions). `LabForm.tsx`, `QwenFields.tsx` and `LabHistory.tsx` are deleted.
  - **Video** (`lab/VideoLabPanel.tsx`, `videoLab/VideoLabForm.tsx`, new `VideoRunView.tsx`, `useVideoRun.ts`, `videoRunText.ts`): the form in the 460 px column (the H3 reference composer needs it), recipe, seed, H3 steps and the negative prompt under Advanced; runs are no longer grouped by prompt: a card's ⋯ and the drawer offer "Compare the n clips of this click" (synced). The drawer loads its run on its own (`useVideoRun`), shows the job's Cancel while active, and Load into the form loads the click's group as before (not for lip-synced clips, which says why). `VideoLabRunList.tsx` deleted.
  - **Voice** (`lab/VoiceLabPanel.tsx`, `voiceLab/VoiceLabForm.tsx`, new `VoiceRunView.tsx`): sub-tabs **Runs** and **Saved voices** (`?view=voices`, `VoiceLibrary` full width until UX-030's Voices tab); filters Status and Mode; Use as… "A saved voice…" (`SaveVoiceModal`); audio Compare. `VoiceLabRunList.tsx` deleted.
  - **Music** (`lab/MusicLabPanel.tsx`, new `musicLab/MusicEditForm.tsx`, `MusicRunDetail.tsx`, `MusicRunPicker.tsx`, `MusicRunVerdict.tsx`, `useMusicRun.ts`): sub-tabs **Generate**, **Edit**, **Trials**. Generate and Edit are `RunForm`s beside the same gallery (filters Status, Model, Kind, Made by, Verdict); **`MusicRunPicker`** (a searchable list of finished runs with model, description and length, and a compact preview of the chosen one) replaces typing run numbers, for the edit's source and both runs of a join (it still stores `runNumber`, so remembered forms stay valid); "Edit this run" switches to Edit with the run chosen in one address change. Bulk verdicts with Undo, audio Compare, Download. `MusicRunRating.tsx` keeps only `Measurements` and `OutsideWindowLine` (the project music panels import them); `MusicEditPanel.tsx` and `MusicLabRunList.tsx` deleted. Trials use `VerdictControl` and an `EmptyState`.
  - **Graphics** (`lab/GraphicsLabPanel.tsx`, `graphicsLab/*`): sub-tabs **Runs**, **Trials**, **Test card** (`?view=`; an old `?trial=` address opens Trials). Runs: the form (a run without a voice costs nothing and starts at once; with a voice it asks) beside the gallery of runs (the line on the stage, filters Status and Orientation). A run still opens as its page at `?run=` (the 2-4 engine comparison with its own synced playback), with a back link "All runs" or "Back to trial set n". `useOpenGraphicsRun` / `useOpenGraphicsTrial` now use `useUrlParam`. `GraphicsRunList.tsx` and `GraphicsRenderVerdict.tsx` deleted.
  - **Text** (`lab/ChatLabPanel.tsx`, `chatLab/*`, new `useFillHeight.ts`): the open chat at `?chat=` (a new chat replaces the address with its id once its first message makes it), the list and thread fill the window (no fixed 55vh/60vh), a search over chat titles (`?q=`), **Copy** on every message (its Markdown), Rename… / Delete… with icons, Enter to send, the ask-once paid approval kept.
- **Gallery:** "Lab playground" on `/dev/ui` (`ui/gallery/PlaygroundSections.tsx`): `VerdictControl` in four states (none, with a note, failing to save, disabled), five `MediaCard`s (picture with a verdict, clip, waiting, failed, selected and open), a `RunForm` with presets, a live `RunGallery` of made-up runs with filters, Compare and verdicts, its loading, error and empty states, the drawer and Compare. Nothing is sent.

*Planning decides, settled.*
- Owner delegated: decided `VerdictControl` is used where the backend stores a verdict (Music runs and trials, Graphics renders). Image, Video and Voice runs have no verdict in the database, and UX-029 has no backend change: adding one is a small backend change for a later phase (a `verdict`/`note` on the three lab run tables), and storing verdicts in the browser would be a second, fragile record.
- Owner delegated: decided the skeleton lives in `components/lab/playground/` (lab-only parts that know lab deletions and jobs), with its gallery entry on `/dev/ui`.
- Owner delegated: decided the Sound kit sits in the Libraries group with Characters and Environments (it keeps kit takes); the Voices library tab is UX-030's, so until then the saved voices are the Voice playground's "Saved voices" sub-tab.
- Owner delegated: decided a tab's address is remembered per browser tab (`sessionStorage`) and restored by the tab bar and the Media library; a link to `/lab/<tab>` opens the tab as linked.
- Owner delegated: decided forms are remembered per lab in `localStorage` with presets beside them; Reset asks first (it clears typed text).
- Owner delegated: decided video cards show the poster, never a player, so a gallery of dozens of clips loads no video; the player is in the drawer and Compare.
- Owner delegated: decided the run drawer stays modal; the Graphics run page, trials and sub-tabs are pages, so the tab bar is used across them directly.
- Owner delegated: decided the gallery's search and filters work on the runs loaded so far (the run APIs page by 20 and have no search), and say so with Load more.
- Owner delegated: decided the §4.16 sketch's grid/list view switch is left out: the runs are one card gallery; the list view of Activity-style tables is not needed for 20-run pages.

*Done differently.*
- "Hidden labs make no requests" is checked with a request recorder rather than the network panel by eye: each tab, from load and for 6 s, asked only its own lab's endpoints besides the shell's (`checks/interact_log.txt`).
- Graphics runs keep their full page at `?run=` instead of the drawer: the engine comparison does not fit in a drawer.
- Video's form uses the 460 px column.
- The classic view was not touched (owner decision).

*How it was checked.*
- Interaction check (`/private/tmp/claude-501/s/529532476948/scratchpad/ux029/interact.py`, every non-GET request aborted, none was made): `/lab/image?run=1423&status=succeeded&q=thumbnail` opens the drawer; Esc closes it and Back reopens it; leaving for Video and pressing the Image tab brings back the run, filter and search; a reload keeps them; Graphics `?run=3` → Text tab → Graphics tab returns to the run page; Music `?view=edit&status=succeeded` survives a switch; a typed prompt survives a reload (then cleared); each tab asks only its own lab API. The forks' own checks (made-up runs answered in the browser for Video, the Music picker and "Edit this run") are in `shots/UX-029/iter-av/`, `iter-music/`, `iter-gt/`. No console errors from the lab code. No run, brief, message or field-writing was started.
- Standard checks: `npm run lint`, `npm run typecheck`, `npm run build` pass. Checked on a Vite dev server (port 5529) against the running app; the orchestrator rebuilds the frontend container.

*Screenshots.* Before (light and dark, 1440 × 900): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-029/before/`. After (every Lab tab and `/dev/ui`, both themes and sizes, with `metrics.json`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-029/after/`. Drawers, Compare, sub-tabs and states while building: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-029/iter/`, `iter-av/`, `iter-music/`, `iter-gt/`. Checks and the gallery section: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-029/checks/`.

---

### UX-030 — Lab libraries

**Status:** Completed

**Objective.** Characters, environments, voices and the sound kit become libraries with one grid, one item page and one candidate picker. Nothing in them is deleted by accident, and anything in them can be deleted on purpose.

**Starting points.**
- **`characterLab/`:**
  - `CharacterPage.tsx`: the left column stacks nine blocks, at 217-323;
  - `CharacterDrawer.tsx`: closing it loses its state, at 23-26;
  - `LookPicker.tsx`, `ProfileForm.tsx` and `CreatePanel.tsx`;
  - `AvTestForm.tsx`: editing the text silently clears the marked parts, at 54-58;
  - `AdoptVersionDialog.tsx`.
- **`environmentLab/`,** with `EnvironmentPage.tsx`, a drifted copy of the character pages.
- **The voice lab's saved voices:** there is no delete in the API.
- **`soundKit/SoundKitRolePage.tsx`:** the confirmation at 200-243, and Drop at 333-342.

**Scope.**
- **The library skeleton** (§4.16):
  - `LibraryGrid`: search, an archived filter, selection, and bulk archive or delete through `DeleteDialog`;
  - `LibraryItemPage`: header actions and tabs, including Usage and versions;
  - `CandidatePicker`, for looks, references and voice auditions.
- **Characters and Environments** use one template.
- **Voices** is a new tab, with samples, rename and delete. Delete needs B-8 in the backend, and is refused while a character uses the voice.
- **Sound kit:**
  - takes in the gallery, with verdicts and bulk Keep and Drop;
  - Drop keeps its confirmation, unless Planning makes it undoable (§4.16).
- **Keeping work:**
  - The character drawer keeps its audition samples and unsaved edits when closed, or asks before dropping them.
  - Editing the audio–video test text warns before it clears the marked parts.

**Out of scope.** The playgrounds (UX-029).

**Depends on.** UX-012, UX-029.

**Done when.**
- Every library has search, selection and bulk actions.
- A saved voice can be deleted: checked on a voice made for the check, and refused while a voice is in use.
- No delete happens without a confirmation that names what goes.
- The standard checks pass, backend and frontend, and `gen:api` was run.

**Completion checklist.**
- [x] `LibraryGrid`, `LibraryItemPage`, `CandidatePicker`
- [x] Characters and Environments on one template
- [x] Voices tab; B-8; `gen:api`
- [x] Sound kit gallery and bulk
- [x] Drawer and audio–video test guards
- [x] Standard checks

**Completion notes.**

*What was built.*
- **Backend B-8** (no migration, no new package): `services/voice_deletion.py` (`preview`, `delete`); `GET /api/voices/{voice_id}/deletion-preview` (`VoiceDeletionPreviewOut`: `used_by`, `shares_file`, `blocked_reason`) and `DELETE /api/voices/{voice_id}` (204; 404; 409 with the reason). Refused while the voice is a character's current voice, any version of another character, a project's narrator, or while speech is being made with it. The recording is deleted unless a Voice playground run made it (the run keeps its file). `tests/test_voice_deletion.py` (5 tests). `DATABASE_STRUCTURE.md` updated (§4.11 and an update entry). `gen:api` run.
- **The library kit** (`components/lab/library/`, reusing UX-029's `MediaCard`, `RunDrawer`, `RunCompare`):
  - `LibraryGrid`: search (`?q=`), the archived filter (`?archived=include|only`, a `FilterMenu`), filter chips, Select all, empty / no-match / loading / error states, Load more, and the `BulkActionBar` (Archive / Unarchive with Undo through `runBulk`, Delete… through `DeleteDialog`).
  - `LibraryItemPage`: back link, picture, title, badges, header actions and a ⋯ menu, a banner, and tabs in `?tab=`.
  - `CandidatePicker`: pictures or sounds side by side, **Use this** (disabled with its reason), "In use", Lightbox, and **Compare** (`RunCompare`, which gained `title`).
  - `useOpenLibraryItem` (push history, clears `?tab=`), `archived.ts`, `archiveActions.ts`.
- **Characters** (`CharacterLibrary`, `CharacterPage`): tabs Overview / Looks and outfits / Takes / Audio–video tests / Usage and versions; header Edit profile, Voice…, ⋯ Archive (with Undo) and Delete…. `LookPicker` and `VoiceAudition` use `CandidatePicker`.
- **Environments** (`EnvironmentLibrary`, `EnvironmentPage`): the same template, tabs Overview / Picture / States and views / Usage and versions; `ReferencePicker` uses `CandidatePicker`.
- **Voices** (new Libraries tab `/lab/voices`, `voiceLab/VoicesLibrary.tsx`, `useVoicesDeletion.tsx`): voice cards with the player and the words, "Made by" filter, Add a voice, Rename…, a drawer at `?voice=` (player, words, Used by, details, up to five speech samples from the Voice playground's loaded runs), single and bulk Delete… naming each voice and, when refused, where it is used. The Voice playground's "Saved voices" sub-tab is gone; `/lab/voice?view=voices` redirects to `/lab/voices`. `VoiceLibrary.tsx` deleted.
- **Sound kit** (`SoundKitRolePage`): takes in a `LibraryGrid` (search, Choice and Checks filters), cards with player and badges, ⋯ Keep / Put back to listen to / Drop…, bulk Keep and Put back with Undo, bulk Drop… through `DeleteDialog`, a take drawer at `?take=` (`RunDrawer` gained `noun` and `deleteLabel`).
- **Keeping work:** `CharacterDrawer` and `EnvironmentDrawer` are `GuardedDrawer`s: unsaved profile or description changes ask before closing or changing step; audition samples are kept per character in `sessionStorage` (`visionaistd.lab.auditions.<id>`) until dismissed. `AvTestForm`: the text is locked while parts are marked; "Change the text…" asks, then clears them.
- **Gallery:** "Lab libraries" on `/dev/ui` (`ui/gallery/LibrarySections.tsx`). Icons `archive`, `unarchive` added to `ui/icons.ts`. `tools/ui-screens/shoot.py` shoots `lab_voices`.
- Deleted: `useOpenCharacter.ts`, `useOpenEnvironment.ts`, `library/DeleteLibraryItemModal.tsx`, `library/LibraryBulkActions.tsx` (single deletes use `DeleteDialog` too).

*Planning decides, settled.*
- Owner delegated: decided the library kit lives in `components/lab/library/` and reuses the playground's card, drawer and Compare.
- Owner delegated: decided the archived filter is a `FilterMenu` chip (hidden by default, "Show archived too", "Only archived") kept in the address.
- Owner delegated: decided the item tabs: characters Overview / Looks and outfits / Takes / Audio–video tests / Usage and versions; environments Overview / Picture / States and views / Usage and versions.
- Owner delegated: decided the drawers ask before dropping unsaved profile or description edits, and keep audition samples in the browser tab per character until dismissed.
- Owner delegated: decided the audio–video test text is locked while parts are marked, with "Change the text…" that asks first.
- Owner delegated: decided Sound kit Drop stays a confirmed delete (the backend deletes the row and file, nothing to undo); Keep and Put back have Undo (Q-U13).
- Owner delegated: decided a voice is refused while a character (current or any version), a project's narrator or a running speech uses it.
- Owner delegated: decided a voice's "samples" are its recording plus speech made with it among the Voice playground's loaded runs (no new endpoint).

*Done differently.*
- Character takes keep their existing cards: they have no verdict or delete endpoint, so they are not in the library gallery.
- §4.3, §4.16 and §4.18 were not edited (parallel round). For the orchestrator: §4.3 gains `archive` / `unarchive`; §4.16 "Built (UX-030)": the kit above and the Voices tab; §4.18 B-8 is built as above.

*How it was checked.*
- Backend: `ruff check`, `ruff format --check`, full `pytest` (392 passed). Backend container rebuilt under the lock.
- Interaction (`/private/tmp/claude-501/s/529532476948/scratchpad/ux030/interact.py`, `bulk.py`, `guard.py`; only the throwaway voice's DELETE was let through): a voice uploaded for the check ("UX030 throwaway voice", a made-up tone) was deleted from its drawer (204, gone from the API); Delete… on Mike's voice is refused, naming "Character 'Mike'"; bulk select on Characters and Environments opens a `DeleteDialog` naming every item and the projects flagged (cancelled); the archived filter; Escape on an edited profile asks "Discard the profile changes?". No console errors. No generation or paid call.
- Frontend: `npm run build` passes; `npm run lint` and `npm run typecheck` pass for every UX-030 file (the only errors were in `story/SoundbiteClipPanel.tsx`, being edited outside this phase). Checked on a Vite dev server (port 5530).

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-030/before/`. While building: `.../shots/UX-030/iter1/`. After (light and dark, the checks and `/dev/ui#library`): `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-030/after/`.

---

### UX-031 — Performance

**Status:** Completed (2026-12-17)

**Objective.** Long pages stay smooth, and the first load is light.

**Starting points.**
- `npm run build` gives a main bundle of 1.2 MB of JavaScript and 248 KB of CSS, with the labs inside it.
- **The longest lists:** music takes, speech units, the review queues, the mark-up list, Activity.
- The sizes of pictures in the galleries.

**Scope.**
- **Code splitting** by route: labs, settings, the review screen and System.
- **Virtualise** lists longer than about 100 rows. This uses `@tanstack/react-virtual` if the owner agrees (D-1); otherwise the lists use "Load more".
- **Lazy media:** posters until play, and lazy pictures.
- **Smaller pictures** (B-6), if galleries prove heavy.
- **Memoisation** where profiling shows wasted renders.
- **Budgets:** Planning sets one for the main bundle and one for the longest list's scroll (no long tasks), and the notes record both.

**Out of scope.** Backend speed, beyond B-6.

**Depends on.** UX-016 to UX-030.

**Done when.**
- The budgets are met, with the measurements in the notes.
- Search in the spoken words still finds items in virtualised lists.
- The standard checks pass.

**Completion checklist.**
- [x] Route splitting
- [x] Virtualisation, or Load more (owner's answer in the notes)
- [x] Lazy media; B-6 if needed
- [x] Budgets measured
- [x] Standard checks

**Completion notes.**

*Budgets (Planning decides) and measurements.* Measured on the production build in the container (`tools/evidence-capture/.venv` Playwright, scripts in `/private/tmp/claude-501/s/529532476948/scratchpad/ux031/`: `measure.py`, `budget.py`, `behave.py`, `load.py`).
- **Main bundle: at most 600 KB of JavaScript (200 KB gzipped) in the entry chunk, and at most 600 KB of JavaScript transferred on the first load of any page.** Before: the entry chunk was 1,043 KB and the first load carried 1,888 KB of JavaScript (577 KB gzipped), served uncompressed, the labs, settings and every page inside it. After: entry chunk 532 KB (168 KB gzipped); the static first load 976 KB raw / 304 KB gzipped; transferred on a first visit: `/projects` 399 KB, `/projects/98` 446 KB, a step 499 KB, the review screen 516 KB, `/lab/characters` 514 KB, `/settings` 369 KB, `/activity` 414 KB. Met.
- **Longest list: no long task (over 50 ms) while it scrolls top to bottom and back.** The 2,000-row list on `/dev/ui#long-lists`: 869 frames, 0 long tasks, worst frame 25 ms, 29 rows in the page. The 143 marks of project 94: 0 long tasks, worst frame 18 ms, 34 rows in the page (all 143 before). Met.
- **Pictures:** the projects home loaded nine full-size thumbnails, 11.2 MB of PNG; now 275 KB of WebP. `/lab/characters` loaded 24 MB of pictures; now 244 KB.
- **Backend (handed-over leftovers):** the board answer again at the same revision 0.5 to 1.4 s → 12 ms (a first board at a new revision is unchanged: 0.6 to 1.3 s); the Overview's first answer after the board 0.43 to 0.69 s → 0.03 s. Read-only load test (`load.py`, board, Overview, project, activity, takes and graphics of six projects plus the projects list): 148 requests 80 at a time 39.5 s → 15.7 s, board median 32.7 s → 0.54 s; 222 requests 150 at a time gave 23 × HTTP 500 (`QueuePool limit of size 20 overflow 20 reached`) → none, 58.4 s → 23.5 s.

*What was built.*
- **Route splitting** (`router.tsx`): every page is a lazy route (`lazyPage`: projects home, board, review, Activity, Lab, Settings, System, project settings, the classic view, `/dev/ui`); the root route shows `AppLoading` (`components/AppLayout.tsx`, a spinner that fades in only after 400 ms) during the very first load. `MarkdownText` loads its renderer (`ui/MarkdownBody.tsx`, react-markdown + remark-gfm, about 150 KB) on demand and prefetches it when the browser is first idle; until then the text shows as written.
- **Virtualisation:** `ui/VirtualRows.tsx` (`@tanstack/react-virtual`): up to `VIRTUAL_THRESHOLD` (100 rows, scene headings counted) it draws every row exactly as before; beyond, only the rows near the screen, measured as drawn, with the heading of the group at the top kept sticky, `activeIndex` kept in view (J/K), and a re-sync once the scrolling element's ref is set. Used by the review queue (`ui/review/ReviewQueue.tsx`, every review kind: graphics, evidence, footage, clips, music, sounds) and the mark-up list (`story/markup/MarkList.tsx`, `gap` 2). Gallery entry "Long lists" (`ui/gallery/VirtualRowsSections.tsx`: 2,000 rows and 40 rows, with search).
- **Search in virtual lists:** the queue's search filters the items themselves, so it finds an item that is not drawn (checked: a word from the last of 87 clips, not in the page, found as the one match). The mark list had no search: it gained "Search the marked words" (words, note and kind; marks matches; `/` focuses it; Esc clears) — checked: a word from the 143rd mark found among 10 matches. J ×120 on the marks leaves the focused row drawn and on screen.
- **Lazy media and smaller pictures (B-6):** backend `services/small_pictures.py` + `GET /api/media/small/{folder}/{name}` (`api/media.py`): a stored picture at most 720 px wide as WebP (keeps transparency), made with Pillow on first request (three at a time, temp file then rename, files-folder rules), kept as `<folder>/posters/<stem>.small-720-<size>-<mtime>.webp`, ETag/304, removed with the picture by `delete_media`. The projects list's `picture_url` gives the small copy for thumbnails and presenters (`project_summaries._small`). Frontend `smallPictureUrl` (`ui/media/smallPictureUrl.ts`) and `SmallPicture` (`ui/media/SmallPicture.tsx`, falls back to the full picture): `ImageThumb` shows the small copy when framed or height-limited (new `full` prop to opt out; the Lightbox always shows the full picture), the queue stills, `Filmstrip`, the lab `MediaCard` pictures, the YouTube summary and `LookPicker`. Poster images in `VideoPlayer`/`SyncedVideo` are now `loading="lazy"`; videos already used `preload="none"` behind a poster.
- **Serving** (`frontend/nginx.conf`): gzip for scripts, styles and the API's JSON (`gzip_proxied any`; media untouched), and `/assets/` (hashed names) cached for a year, immutable.
- **Board and Overview (leftover):** `pipeline_board.current` serves the kept board while the project's activity revision is unchanged and it is younger than `KEPT_MAX_AGE_S` (120 s, for changes on disk outside the app), with one build at a time per project so requests that arrive together share it; the board endpoint, the Overview and the projects list's background counts use it. The board also keeps the newest render (`NewestRender`, read from the state the render step just read), so the Overview no longer reads every stage again for it.
- **Database connections (leftover):** `db/session.py` pool 20 + 20 → 20 + 100 overflow, `pool_timeout` 60 s (a SQLite connection is a file handle and a thread; requests held their connection while waiting for the event loop).
- **StepHeader (leftover):** `BoardStepDetail` shows a skeleton title ("Loading the step") while the board loads, never the raw step key (checked with the board answer held back 2.5 s).
- **Screenshot tool (leftover):** `tools/ui-screens/shoot.py` captures the Characters and Environments project items (`p<id>_characters`, `p<id>_environments`); README updated.
- Tests: `backend/tests/test_small_pictures.py` (small copy made once, transparency kept, not enlarged, replaced when the picture changes, removed with it, errors; the board made once per revision, shared by simultaneous requests, made again after the age limit); `test_project_summaries.py` expects the small addresses. `npm run gen:api` run.

*Owner delegated: decided …*
- Virtualise (D-1: `@tanstack/react-virtual` ^3.15 added, approved), not "Load more"; threshold 100 rows.
- Activity is not virtualised: it is paged by the server, 50 jobs a page (UX-027), so it never draws more than 50 rows.
- Speech units and music takes are not virtualised: their lists are per scene or per cue and stay well under 100 rows in every project (project 94: 19 scenes); their search over the spoken words is unchanged. The music review queue is virtualised through `ReviewQueue`.
- Memoisation: the scroll measurements show no long task, so none was added beyond the queue's entries; the queue and mark list now render only the rows near the screen.
- The board cache's age limit (120 s) and the pool sizes above; gzip and the asset cache in nginx.
- §4 is left as it was (the brief limits this phase's edits to its own section, its §5 row and Appendix A): B-6 is built as described above.

*Done differently.* Backend speed was out of scope except B-6; the board/Overview caching and the pool were handed to this phase as leftovers and are recorded above. No work on the classic view (owner, 2026-12-17: it is removed in UX-033); it is a lazy route and compiles. The "before" screenshots were taken from the committed code (`git archive HEAD`) on a second Vite server after building had started; the before numbers come from a build of the committed code.

*Checks.* `npm run lint`, `npm run typecheck`, `npm run build` pass; `uv run ruff check .`, `ruff format --check .` pass; `uv run pytest` 407 passed; backend and frontend rebuilt and healthy. No console errors on the projects home, a project, a step, the mark-up, the clips review, the Lab, Settings, System, Activity, project settings and `/dev/ui`. Only GET requests and typing in search boxes during the checks; nothing decided on a real project. The small copies made during the checks are cache files beside the pictures (like posters).

*Screenshots.* Before: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-031/before/` (projects home, project 94 mark-up). After: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-031/after/` (projects home light, dark and 1024 px; project 94 mark-up; clips review with every item; the Long lists gallery section; Lab characters).

---

### UX-032 — Accessibility and keyboard

**Status:** Deferred

> **Owner decision (2026-12-17):** skipped for now. The owner will decide later whether to do this phase. UX-033 goes ahead without it.

**Objective.** Everything works with the keyboard and a screen reader, and no state is shown by colour alone.

**Starting points.**
- §2.16.
- The keyboard map from UX-010.
- **Colour-only states:**
  - timeline severity;
  - the heard text;
  - the dashed border on graphics from an earlier brief.

**Scope.**
- **Focus:**
  - Everything clickable is focusable, has a role, and responds to Enter and Space.
  - Focus moves sensibly: after a decided item folds, and after a drawer or dialog closes.
- **Screen readers:**
  - `aria-live` announcements for job status changes and toasts;
  - every icon button has a label.
- **Contrast:** checked against WCAG AA in both themes.
- **Colour:** every colour-only state gets an icon or text.
- **Reduced motion** is respected everywhere.
- **The keyboard map** is complete.
- **An accessibility check** (`axe-core`) is added to `tools/ui-screens`.

**Out of scope.** Phone layouts.

**Depends on.** UX-016 to UX-030.

**Done when.**
- A walk-through with the keyboard alone completes these flows:
  - new project;
  - review graphics;
  - decide evidence;
  - choose a take;
  - Publish, up to the upload confirmation.
- The accessibility check reports no serious issue on the pages in Appendix B.
- The standard checks pass.

**Completion checklist.**
- [ ] Focus and roles; focus after fold and close
- [ ] Live regions; labels
- [ ] Contrast in both themes; no colour-only states
- [ ] `axe-core` in the screenshot tool
- [ ] Standard checks

**Completion notes.** —

---

### UX-033 — Classic view and final sweep

**Status:** Completed

> **Owner decision (2026-12-17, revised the same day):** drop the classic view entirely. This phase removes it (its page, route, toggle and every link to it, plus code only it used), and does the final sweep.

**Objective.** Settle the classic view, and leave the app consistent.

**Starting points.**
- `pages/ProjectPage.tsx` and its `StageList`.
- `board/StepPanel.tsx` (its default case).
- The grep checks of earlier phases.

**Scope.**
- **Coverage:** confirm that the board shows every panel the classic view has, and list any gaps.
- **Owner decides** (§7.1):
  - **Remove the classic view.** The route redirects to the board, and `ProjectPage.tsx`, `StageList` and code used only there are deleted.
  - **Or keep it** as it is.
- **The sweep:** grep checks for the words of §4.11, the status dictionary, inline colours, native players, "Press Refresh", Unicode icons, `Title order={4}` used as section headings, and Alerts that report events.
- **A final screenshot set** in both themes and both sizes.

**Out of scope.** New features.

**Depends on.** UX-031, UX-032.

**Done when.**
- The owner's decision is carried out.
- Every sweep grep comes back empty, or its exceptions are listed with reasons.
- The final screenshot set exists.
- The standard checks pass.

**Completion checklist.**
- [x] Coverage checked
- [x] Owner's decision carried out
- [x] Sweep greps
- [x] Final screenshot set
- [x] Standard checks

**Completion notes.**

*Coverage.* Every panel of the classic view (`ProjectPage.tsx`: 36 collapsible panels) already had a place on the board: each `CollapsiblePanel` maps to a `StepPanel` case (story text, cast, run, out of date, the 46 steps the board lists, thumbnail, YouTube), and every key `GET /api/projects/{id}/pipeline-board` returns has a case (checked against projects 100 and 91). The only thing the classic view had alone was `StageList`, a static "Pipeline / Not available yet" placeholder list from before the stages existed; the rail and the Overview replace it, so it was dropped, not moved. Nothing had to move to the board.

*Classic view removed (owner decision).*
- Deleted: `pages/ProjectPage.tsx`, `components/story/StageList.tsx`, `storyStages.ts`, `CollapsiblePanel.tsx`, `projectPanels.ts` (the open-panels memory and its context), `ShotReferencesEditor.tsx` and `ShotDefinitionView.tsx` (used only by the classic view's unfolded rows); `Icons.classicView`.
- Route: `/projects/:id/classic` is `pages/ClassicViewRedirect.tsx`: it opens the board with the same query (`?scene=`, `?item=`), and an old step anchor (`#pipeline-step-music_plan`) opens that step.
- Gone: the project bar's ⋯ "Classic view" item, the palette's "Classic view" entry, the board's "You can also use the classic view." error text, `tools/ui-screens` page `p<id>_classic`. There was no keyboard key, setting or backend preference for it (backend untouched).
- Code only the classic view used, removed: the inline fallbacks of `useEntityOpener`, `useSceneOpener`, `useShotOpener` and the story-name chips (rows now always open the inspector; `inline`, `setInlineTab`, `inWorkspace` and `SceneWorkspace`'s `withTabs` are gone, and 8 entity panels lost their unfolded card); the shot rows of Prompts, References, Generation planning and Shot definitions lost their inline Show/Edit/"Regenerate with a note…" (the inspector's tabs have them) and their save/feedback wiring; `StoryMarkup`'s own mark inspector and `useHasWorkspaceInspector`; `RunDrawerScope` (the workspace and the review screen have a `RunDrawerProvider`); `part` is required on `SpeechUnitsPanel`, `ShotPlansPanel`, `ShotDefinitionsPanel`, `StoryRenderPanel` (no "both" mode; `SceneRenderStrip` lost `withTitle`); `CalloutPlanPanel`'s look and graphics cards (their own step); `ShotDefinitionEditor`'s `onCancel`; `StoryRenderPanel`'s Publish and "Open Generate the clips" are links to the steps.
- `StepPanel`'s default case: every board step has a case, so it now only catches a step added by a newer backend: "This page does not know this step yet" with **Reload**.
- `grep -rni classic frontend/src tools/ui-screens frontend/src/help` finds only the redirect (`router.tsx`, `ClassicViewRedirect.tsx`).

*The sweep (greps over `frontend/src`).*
- "Press Refresh": none (one comment saying never to).
- Inline colours: fixed `ThumbnailUploadModal`'s crop scrim (`tint("#000")` → `tint(tokens.stage)`). Exceptions: the gallery's canvas fixtures, `waveform.ts` canvas fallbacks behind CSS variables, `calloutPlanView.ts` render role colours (as in UX-003), "`pop #17`" (a sound id in text).
- Native players: none outside `ui/media/`.
- Status maps: only `ui/status.ts` plus kind/filter lists: `JOB_STATUSES`, `JOB_COUNT_STATUSES`, gallery `STATUS_FILTERS`/`STATES`, `STATE_FILTERS`/`STATE_LABELS` (projects filter), `LOOK_STATUSES` and `STEP_STATUS` (typed `StatusKey`), `STATUS_OF` (an accessor), `ShotDefinitionEditor`'s `STATE_KEY`, `LOOK_STATE_KIND_LABELS`, `otherTabs` `HOW` and lab `VERDICTS` (kind/rating maps, §4.16).
- Unicode icons: none. What remains are arrow key names in text and tooltips ("Alt+↑", "Previous (←)") and "⋯" naming the menu in help sentences.
- `Title order={4}` as section headings: 9 turned into `SectionHeader` (Character and Environment pages, Sound kit roles, Graphics run and trial summary, Story Bible versions, `ArtifactViewer`). Left: the gallery's own headings and specimens, and 4 drawer titles (`component="span"`).
- Alerts that report events: none; `BriefEditorModal`'s "Saved as brief vN" stays because it explains a partial failure (the graphic was not started), not an event.
- §4.11 / Appendix C words (the UX-006 list): fixed what later phases brought back: "Make again from" → **Regenerate from** (start drawer), "Needs a choice" → **To review** (clips filter, shot flag, music list), "Not made yet" / "No brief yet" → **Not started**, "Import again" → **Import evidence / Import footage**, "What was sent" → **Technical** (music themes, listen details), "To decide" → the dictionary's **To review**, sound kit "Drop…" → **Delete…** (it deletes the file for good). Left: "Retry the picture…" (only after a failure), "Fold the steps to icons" / "Fold the takes" (folding a list, not the old Fold = Mark reviewed), "Make the graphics" as a step name in the gallery, "Character Lab" in a cast confirmation, two sentences that begin "Not made yet." / "Not recorded yet." as explanations.

*Fixed from the screenshots.* With the inspector open at 1440 the step header squeezed the title to a few letters a line ("Gener / ate the / clips"); `.lineOne` now wraps, the title breaks only between words, and the actions move under it, right-aligned (`ui/step/step.module.css`).

*Owner delegated.*
- Decided `StageList` is dropped, not moved: the rail and the Overview already say what each step is and where it stands.
- Decided the redirect keeps the query and turns an old `#pipeline-step-<key>` anchor into that step's address.
- Decided the shot rows keep only **Open** (to the inspector's tab) and Generate/Regenerate; editing and "Regenerate with a note…" live on the inspector's tabs, as on every other per-shot step since UX-020.
- Decided the final set is 18 shots (owner: lean): light 1440 of projects, Overview, Generate the clips, the clips review, the shot inspector, Settings, Lab (Image), System; dark 1440 of the first five; 1024 × 768 light of projects, Overview, the step, the review and Settings.

*Done differently.* UX-032 (accessibility) was deferred by the owner, so this phase depended only on UX-031. No "before" set: the classic view is gone and the final set is the record; behaviour was checked with DOM scripts instead (redirects, menu and palette, the 31 changed steps open with no console error, rows open `?item=scene:`/`shot:`/`mark:`, Render links to YouTube). The old `visionaistd.project.<id>.openPanels` browser key is no longer read; it is harmless. Appendix B now lists `/projects/:id/classic` as removed (redirects to the board).

*Checks.* `npm run lint`, `npm run typecheck`, `npm run build` (entry chunk 540 KB); backend `ruff check`, `ruff format --check`, `pytest` (407 passed; backend unchanged); `docker compose up --build -d backend frontend`, both healthy. Final set: `/private/tmp/claude-501/s/529532476948/scratchpad/shots/UX-033/final/` (18 PNGs, no console errors on any). Scripts: `/private/tmp/claude-501/s/529532476948/scratchpad/ux033/`.

---

### UX-034 — Owner review (Owner)

**Status:** Not Started

**Objective.** The owner uses the revamped app on a real project from start to finish and says what to change.

**Scope.**
- **The builder prepares:**
  - the final screenshot set;
  - a one-page "what changed" with links;
  - the open items from every phase's Completion notes.
- **The owner** works through a real project: story, review, render and publish, with paid work as they normally would.
- **Their list** becomes follow-up phases (UX-035 onwards), or this document is closed.

**Depends on.** UX-033.

**Done when.** The owner signs off, or the follow-up phases are written.

**Completion checklist.**
- [ ] Builder's preparation
- [ ] Owner's run through a real project
- [ ] Sign-off or follow-up phases

**Completion notes.** —

---

## 7. Open questions and risks

### 7.1 Open questions

| ID | Question | Default until answered |
|---|---|---|
| Q-U1 | Light, dark, or follow the system by default? | Follow the system, with a remembered switch (D-4). |
| Q-U2 | The brand colour | Iris, `#5B5BD6`. The owner decides in UX-003. |
| Q-U3 | Body text: 14 px or 15 px? | 14 px. The owner decides in UX-003. |
| Q-U4 | Remove the classic view once the board covers everything? | **Decided (owner, 2026-12-17):** removed in UX-033; `/projects/:id/classic` redirects to the board. |
| Q-U5 | Bulk decisions: a loop in the browser, or batch endpoints? | The loop (D-8). A batch endpoint (B-5) only where a phase shows the need. |
| Q-U6 | Should the review screen move to the next item after a decision by default? | Yes, remembered per kind. |
| Q-U7 | New project: steps in a dialog, or a full page? | A dialog with steps. |
| Q-U8 | Where the Demo lab link sits | In the sidebar, under Tools. |
| Q-U9 | Does the Demo lab take the new theme? | Not in this plan. Later, by copying `ui/theme/`. |
| Q-U10 | Review points and pause points: in the run drawer, or in project settings? | The run drawer (UX-016). |
| Q-U11 | May a drag-and-drop package and `@tanstack/react-virtual` be added? | Asked in UX-018 and UX-031. Without them: keys and buttons for order, and "Load more" for long lists. |
| Q-U12 | Does System get its own sidebar item? | Yes, at the bottom next to Settings (UX-027). |
| Q-U13 | Sound kit: Drop with a confirmation, or an undoable Drop (needs the backend to keep dropped takes for a while)? | The confirmation (UX-001). UX-030 decides. |

### 7.2 Risks

- **Visual regressions across about 45 panels.** The screenshot set is taken before and after every phase, and the owner checks the look in UX-003 and the review pattern in UX-017.
- **Dark mode against hard-coded colours.** UX-003 replaces them, and the UX-033 sweep catches the rest. Media always sits on the stage.
- **Bulk actions and load.** The browser loop runs three at a time against one SQLite database and one event loop. Evidence saves the whole claim, so its bulk actions run one claim at a time. If loops prove slow, B-5.
- **Live updates reloading too much.** UX-002 measures it against a limit, and only mounted queries reload.
- **Shortcuts firing in text fields.** One registry with one guard (UX-010). Review keys work only inside the review screen.
- **Very large files.** `ShotTakesPanel` (1,471 lines), `StoryMarkup` (1,501), `GraphicsPanel` (1,191) and `FootageReview` (1,032). The phase that rebuilds each one splits out the logic first, checks behaviour, then changes the layout.
- **Virtual lists hide items from the browser's find.** Search by the spoken words covers it, and UX-031 checks it.
- **Paid work started by accident during checks.** The paid-work rule in "How to use": checks stop at confirmations.
- **Scope creep.** A phase changes only what its Scope says. Anything else becomes a note for a later phase, or the phase is marked Blocked.
- **Time.** There are 34 phases. M1 and M2 give the most visible change for their size, and the app is complete after every phase (D-16), so the owner can pause after any milestone.
- **Package versions.** The Mantine packages stay at the version of `@mantine/core` (D-1).

---

## Appendix A: Progress log

| Date | Phase | Event | Notes |
|---|---|---|---|
| 2026-12-17 | — | Document written | From an audit of `frontend/src` and screenshots of every page on projects 94 and 98. |
| 2026-12-17 | UX-001 | Completed | Leave guard (`useUnsavedChanges`), recording guards, kept review-point choices, YouTube answers per render, named delete confirmations, Stop asks, one player at a time, and three small bugs fixed. |
| 2026-12-17 | UX-002 | Completed | `useProjectLiveUpdates` reloads the mounted project queries when the activity revision changes (2 to 8 requests per change, 7 on Clips), the 17 "Press Refresh" texts became an error with **Retry**, and every page has its own tab title (`usePageTitle`). |
| 2026-12-17 | UX-003 | Completed | One Mantine theme in `ui/theme/` (iris, cool neutrals, Inter 14 px, 32 px controls, sentence-case badges) in light, dark and System with no flash, every hard-coded colour turned into a token, the `/dev/ui` gallery, and the read-only screenshot tool `tools/ui-screens/`. |
| 2026-12-17 | UX-004 | Completed | Tabler icons through `ui/icons.ts` replace every Unicode stand-in, the kit (`PageHeader`, `InfoHint`, `EmptyState`, `IconAction`, `Disclosure`, `KeyValueList`, `CopyField`, `SplitButton`, `ShortcutHint`, `TimeAgo`, `FilterChips`, `useUrlState`) is on `/dev/ui`, and the copied time, file-type and thumbnail helpers exist once (`format.ts`, `recordingFiles.ts`, `ReferencePictureCard`). |
| 2026-12-17 | UX-005 | Completed | Toasts (`notify`), one error toast with Retry for every failed mutation (`meta` + `MutationCache`), `ErrorState`, `QueryState` and skeletons, and `confirmAction` / `CostLine` / `PaidButton`: about 150 paid or remote-server actions now ask once with their count (Seedream with its price), deletes name their object, and no other question is red. |
| 2026-12-17 | UX-006 | Completed | One status dictionary (`ui/status.ts`, `toStatus`, `StatusBadge`/`StatusDot`/`StatusIcon`) replaces about 60 status maps, the verbs and names of Appendix C are in place, `RegenerateDialog` is the one note dialog, the visuals pass says what it waits for with its command behind "How to run it", and every date and time goes through `format.ts`. |
| 2026-12-17 | UX-007 | Completed | One selection kit (`ui/selection/`: `useSelection`, row checkboxes, `SelectAllHeader`, the floating `BulkActionBar`, `runBulk` with a progress toast, Cancel, Undo and Retry failed, `DeleteDialog`, `useListKeyboard`) replaces the delete-only kit and the four bulk modals on all ten lists, and Activity gains bulk Cancel, Resubmit and Purge over the per-job endpoints. |
| 2026-12-17 | UX-008 | Completed | The media kit (`ui/media/`: `MediaStage`, `VideoPlayer`, `AudioPlayer` with cached waveforms, the coordinator with `claimPlayback`, `ImageThumb`, `Lightbox`, `ComparePlayer`, `RangeTrimmer`, `Filmstrip`) replaces every native player and raw picture link, and the backend makes poster frames locally with FFmpeg (`/api/media/poster/…`, cached on disk, `poster_url` in every payload that lists videos). |
| 2026-12-17 | UX-009 | Completed | The app shell (`components/shell/`): a 232/64 px sidebar with icons, Recent (five projects, in the browser) and the Demo lab; a top bar with breadcrumbs from route handles (project and step menus), the Jobs count and popover, the system status dot and popover over health and the remote server, a theme menu and help (shortcuts, About, Refresh all); one dismissable blocking banner; error pages in the shell; 960 px reading pages. `BackendStatus` and `GpuBanner` are gone. |
| 2026-12-17 | UX-010 | Completed | The command palette (⌘K and the top bar's Search, on `@mantine/spotlight`) finds projects, the open project's steps with their status and its scenes, pages, Lab tabs and Settings groups, with Recent first and actions that never start paid work; `useShortcut` (`ui/keyboard/`) registers every key for the `?` dialog, and G then P/A/L/S, `[` / `]` and `/` work, never while typing. |
| 2026-12-17 | UX-012 | Completed | `ui/forms/` (`FormShell`, the sticky `SaveBar` that says why Save is disabled, `ChoiceCards`, `LockedValue`, `useFormDraft` that keeps a draft over a change saved elsewhere, server field errors, the leave guard moved here and extended to `GuardedModal`/`GuardedDrawer`), New project as a five-step dialog with picture cards, locks, last-project defaults and Enter for Next (same API result as the old dialog), and project settings rebuilt on `FormShell` with the video format chip. |
| 2026-12-17 | UX-011 | Completed | The projects home: cards (picture, kind and shape, steps bar, needs you, last activity) or a table, search, kind and state filters and sort in the address, a ⋯ menu (Open, Settings, Delete…), bulk delete on the selection kit, empty states and skeletons; the backend list gains B-1 (kind, last activity, picture, render length, jobs, and step counts cached by activity revision and made in the background). |
| 2026-12-17 | UX-013 | Completed | The project workspace frame: a sticky project bar (name, kind and format chips, the run state with "n of m" opening the run's job in the new `?item=`/`?tab=` inspector, Continue/Stop, Run ▾ with three confirming run dialogs, ⋯), a step rail with groups that open themselves, rollups, filter chips, search, Project and Publish items, J/K/Enter and a folded icon mode, a drawer below 1200 px, and `--app-sticky-top` instead of fixed offsets. |
| 2026-12-17 | UX-028 | Completed | Settings get a left navigation of eleven groups under three headings with "n changed", a search over every setting's name and description that leads to the field, "Changed" with the default and Reset on each setting, technical settings under Advanced, and one `FormShell` per group that saves several changes at once (in an order the shot-length checks accept); old `?tab=` names still work and the connection test now links to System. |
| 2026-12-17 | UX-027 | Completed | Activity is the jobs list first: Running / Queued / Failed / All tabs with counts, project and job type filter menus (`FilterMenu`) and grouping by project in the address, each waiting job's place in line, and the job in the `?item=` inspector; the capacity, scheduler health, status checks, connection test and API approval moved to a new System page (`/system`, in the sidebar), which the status popover and banner open.
| 2026-12-17 | UX-029 | Completed | The Lab groups its tabs into Libraries and Playgrounds, mounts only the visible tab, keeps each tab's run, sub-tab and filters in the address across tab switches, and remembers each form in the browser; the six playgrounds share one skeleton (`LabShell`, `RunForm` with Advanced, presets and the paid button, a `RunGallery` of `MediaCard`s with search, filters and bulk Compare/verdict/Download/Delete, the `RunDrawer` at `?run=`, `VerdictControl`, synced Compare), with Music's Generate/Edit/Trials and run picker, Graphics' Runs/Trials/Test card, and the Text lab's chat in the address, full height, search and copy. |
| 2026-12-17 | UX-014 | Completed | A project opens on its Overview: progress by stage (each opening its first unfinished step) with the run that brings it up to date, "Needs you" gathering review points, scenes waiting for review, problems, the owner's steps, consent and suggestions to decide, the newest video with why it is out of date, recent activity, and a scenes matrix (B-4: per-scene step states from the board's targets) served with the rest by a new read-only `GET /api/projects/{id}/overview` cached by revision. |
| 2026-12-17 | UX-015 | Completed | Every step opens with one `StepHeader` (name, status, progress, "updated n s ago", one primary action, ⋯, a summary with "About this step", notes and warnings folded, the blocking reason never folded); every panel hands its actions up through `PanelHeader` instead of repeating its title and paragraph, help lives in `help/steps.ts` and `help/panels.ts`, shared panels open on the step's part, and `OutOfDateNotice` / `OffNotice` replace the copies. |
| 2026-12-17 | UX-030 | Completed | The lab libraries share `LibraryGrid` (search, archived filter, selection, bulk Archive with Undo and Delete through `DeleteDialog`), `LibraryItemPage` (header actions and tabs in the address, Usage and versions) and `CandidatePicker` (Use this, Lightbox, Compare); Characters and Environments are one template; a new Voices tab with samples, rename and delete (B-8: `GET /voices/{id}/deletion-preview`, `DELETE /voices/{id}`, refused while a character, a narrator or a speech uses it); Sound kit takes in the gallery with bulk Keep and confirmed Drop; drawers ask before dropping edits and keep audition samples; the audio–video text asks before clearing marked parts. |
| 2026-12-17 | UX-016 | Completed | A run starts from one drawer (Run ▾, the Run step, Out of date, the Overview): what to run, scenes and "make again from", overwrite consent as a choice, pause points grouped by stage, cost above **Start the run**. The Run step is the monitor (a line per stage, the job going on, a scene matrix, Stop that asks) and the review screen (previews, selection, bulk Approve/Reject with a note, Show in the inspector, Continue sums up). Out of date groups items by step with selection, Accept as is (asks: not undoable) and Regenerate selected. B-3: rejection notes and target previews. |
| 2026-12-17 | UX-021 | Completed | Speech is one view per step: a scene list and the open scene (units playable as spans of the take, both takes playable for A/B with Use this and bulk switches, a word track and transcript), `Recorder` and one `RecordingWindow` for every recording (Escape keeps a held take), the whole-video panel with one parts list, sound-bite cuts with a snapping `RangeTrimmer`, A/R keys and bulk decisions, voice samples, and an editor that refuses what the server refuses; backend: a read-only words endpoint. |
| 2026-12-17 | UX-023 | Completed | The newest render plays at full width with scene markers, notes folded and one out-of-date notice, earlier renders in a compact list and scene renders as a strip of tiles; thumbnails are a gallery (Lightbox, Compare, **Use this** with Undo, the owner's own picture as a tile) with a preview at YouTube's sizes and New idea / 4 ideas asking with their cost; YouTube is four steps beside a sticky summary with the checklist of what blocks the upload and a confirming **Upload…**, Regenerate the draft asks and says it also draws four pictures, and uploads have their own tab. |
| 2026-12-17 | UX-025 | Completed | A character or a place is one card in the inspector (link, definition, pictures, looks, voice, relations; views and states), opened from the new Characters and Environments project items or any step list; the six lists share `EntityRow` with selection and bulk actions; `LinksPanel<kind>` replaces the two link panels; the cast shows pictures; the Story Bible reads as sections with a diff |
| 2026-12-17 | UX-024 | Completed | The story editor keeps its draft, asks before leaving and, before saving, says which steps go out of date and which graphics and marks lose their words (B-7: a read-only `POST /projects/{id}/story-preview`); the mark-up is the text with focusable marks beside a list (layer and decision filters, selection, bulk Keep and Dismiss with Undo through `kept: null`, Remove… that asks) and a mark inspector; Suggest… is a split button that states its cost; a running suggestion locks only its own layer. |
| 2026-12-17 | UX-017 | Completed | The review screen (`/projects/:id/review/:kind`, `ui/review/`: queue with scene groups, chips, search and selection; focus; details; one-row decision bar; J/K, Space, ←/→, Enter, 1–9, N, E, C, U, X, `/`, Esc; auto-advance, prefetch, undo, end summary) with graphics as its first adapter (beats lit in the words, Compare tries in sync, the brief readable in the details, bulk Mark reviewed / Regenerate with one note / Use the newest try); the graphics and graphic briefs steps became compact lists with **Open review**; callouts stay out until they have a reviewed mark and a pick. |
| 2026-12-17 | UX-019 | Completed | Generate the clips became a storyboard (poster tiles that play any take without using it, take switch, flags, filters, search, list view, `?scene=`, selection with bulk Regenerate and Use the newest good take) split out of `ShotTakesPanel` into `story/takes/`, with the clips review (`/projects/:id/review/clips`: heard words against the line, takes compared on one transport, Use take 1–9 / Use anyway with Undo, Regenerate, Regenerate with a note, Edit the prompt). |
| 2026-12-17 | UX-018 | Completed | Evidence and footage are reviewed on the review screen (`/projects/:id/review/evidence` and `…/footage`): one item per claim or mark, its pieces on a filmstrip (1–9), A/R, Accept all supporting, Reject the rest, No proof / No footage here, order with `SortableList` (Alt+↑/↓, no drag package), the footage cut as one drag on `RangeTrimmer` over its frames (one request), exact Undo (backend: a footage verdict may be undecided); the steps show the status with **Open review** and a folded research round with `CopyField`s; `DecisionReview` and the old reviews are gone. |
| 2026-12-17 | UX-022 | Completed | Music and sound effects are chosen by ear on the review screen (`/projects/:id/review/music` and `…/sounds`): a cue's takes share one transport (1–9 switch takes at the same second), its place in the story and the lines under it, S / Enter Use this, L Lock, R Reject with a note, Undo uses the previous take; the Music takes step went from 13,992 to 1,549 px as a compact cue list with "Needs a choice", Play, bulk Lock and Use the newest take; the plan and placement strips are one `MusicTimeline` with a playhead where a click hears the cue; removing a cue or its rises asks; "Use this direction" says it rewrites the Bible; prompts and "What was sent" are readable behind Details. |
| 2026-12-17 | UX-020 | Completed | A shot is seen and changed in one place: the `shot:` inspector (`?item=shot:<scene>/<shot>&tab=…`) with Overview (words, where each part stands, the plan with a one-shot plan editor, characters with pictures), Definition (on `FormShell`, Save says why), References (Lightbox with **Use this**), Request, Prompt (readable, with a word diff against the prompt an earlier take used), Takes (compare on one transport, Use this take) and Checks (Fix this cut, Fix all); the six shot steps open it at their tab and every shot editor says why Save is disabled. |
| 2026-12-17 | UX-026 | Completed | A scene is one place: the scene list (Find the scenes, with each scene's state per stage from B-4) and the four scene steps open the `scene:` workspace in the inspector with Definition, Events, Looks and states, Staging, Speech and Shots (the scene's storyboard strip); characters, places, zones and events show by name and picture (`EntityChip`), never by id; the editors are on `FormShell` with sortable events and an "after event" picker; selected scenes regenerate in one go (or run from the drawer); palette scene entries open the workspace. |
| 2026-12-17 | UX-031 | Completed | Every page loads on demand (entry chunk 1,043 → 532 KB, first load 1.9 MB → 0.4–0.5 MB transferred with gzip), long review queues and the mark-up list draw only the rows near the screen (`VirtualRows`, search still finds every item; marks gained a search), pictures are small WebP copies (B-6: projects home 11.2 MB → 275 KB), and the board is kept by revision with shared builds, the Overview reads the newest render from it, and the database pool no longer runs out under parallel load. |
| 2026-12-17 | UX-033 | Completed | The classic view is gone (page, route → redirect to the board, menu and palette entries, and the code only it used: inline row fallbacks, `RunDrawerScope`, open-panel memory, part-less panel modes), the sweep greps are clean or listed with reasons (Appendix C words, `SectionHeader` for section titles, one scrim colour), and an 18-shot final set exists. |

---

## Appendix B: Screen inventory

Every route and step, what it shows today, what it becomes, and the phases that change it. **The screenshot set (§4.19) captures every row with a route**, on projects 94 and 98, plus the review screens once they exist. Every step also gets the step anatomy in UX-015, which is not repeated below.

### B.1 Pages

| Route | Today | Becomes | Phases |
|---|---|---|---|
| `/projects` | A table with a red Delete on every row | Cards or a table, with search, filters and sort (§4.6) | UX-011 |
| New project | One modal, fields 1 to 6 | A five-step dialog | UX-012 |
| `/projects/:id` | "Choose a step on the left to open it." | The Overview (§4.8) | UX-013, UX-014 |
| `/projects/:id/pipeline/:step` | Step list and panel | Project bar, step rail, step anatomy | UX-013, UX-015 |
| `/projects/:id/review/:kind` | — (new) | The review screen (§4.14) | UX-017 to UX-022 |
| `/projects/:id/settings` | A long form with Save at the bottom | `FormShell` with the save bar | UX-012 |
| `/projects/:id/classic` | 36 collapsible panels | Removed: redirects to the board (owner decision) | UX-033 |
| `/activity` | Filters, capacity and scheduler panels, then jobs | Jobs first | UX-007, UX-027 |
| `/system` | — (new) | Capacity, scheduler, status, connection, contract | UX-027 |
| `/lab/:tab` | Nine equal tabs | Libraries and Playgrounds (§4.16) | UX-029, UX-030 |
| `/settings` | 13 tabs over two rows | Group navigation with search (§4.17) | UX-028 |
| `/dev/ui` | — (new) | Theme and component gallery | UX-003, UX-004 |
| Not found, route errors | A line of text | An empty state with a way back | UX-009 |

### B.2 Project items

| Key | Label today | Panel today | Becomes | Phases |
|---|---|---|---|---|
| `story_text` | Story text | `StoryEditor` | Editor with a leave guard; effects stated before saving | UX-001, UX-024 |
| `cast` | Cast | `CastPanel`, `ExplainerCastPanel` | Cast with pictures | UX-025 |
| `run` | Run the whole story | `StoryPipelinePanel` | Start-a-run drawer and run monitor | UX-001, UX-016 |
| `out_of_date` | What is out of date | `StalenessPanel` | Grouped list with selection | UX-016 |
| `thumbnail` | Thumbnail | `ThumbnailsPanel` | Gallery, in the Publish group | UX-023 |
| `youtube` | Publish to YouTube | `YouTubePublishPanel` | Publish flow with a checklist, in the Publish group | UX-001, UX-023 |

### B.3 Pipeline steps

The 47 steps, in the board's groups and with its labels, as served for project 98.

| Group | Key | Board label | Panel today | Becomes | Phases |
|---|---|---|---|---|---|
| Story | `story_bible` | Story Bible | `StoryBiblePanel` (raw JSON) | Readable sections with versions | UX-025 |
| Story | `character_discovery` | Find the characters | `DiscoveryPanel` | `EntityRow` list | UX-025 |
| Story | `environment_discovery` | Find the environments | `DiscoveryPanel` | `EntityRow` list | UX-025 |
| Story | `scene_discovery` | Find the scenes | `ScenesPanel` | Scene list | UX-026 |
| Story | `links` | Link to the libraries | `CharacterLinksPanel` + `EnvironmentLinksPanel` | `LinksPanel<kind>` | UX-025 |
| Story | `evidence_claims` | Propose the evidence claims | `StoryMarkup`, all layers | Mark-up filtered to evidence | UX-015, UX-024 |
| Story | `graphic_suggestions` | Propose the graphics | `StoryMarkup`, all layers | Mark-up filtered to graphics | UX-015, UX-024 |
| Story | `footage_marks` | Propose the footage | `StoryMarkup`, all layers | Mark-up filtered to footage | UX-015, UX-024 |
| Story | `evidence` | Gather the evidence | `EvidencePanel` | Status and Open review; research round folded | UX-018 |
| Story | `footage` | Gather the footage | `FootagePanel` | Status and Open review; research round folded | UX-001, UX-018 |
| Characters | `relations` | Character relations | `CharacterRelationsPanel` | Part of the character card | UX-025 |
| Characters | `character_definitions` | Define the characters | `CharacterDefinitionsPanel` | `EntityRow`; character card | UX-025 |
| Characters | `character_images` | Draw the characters | `CharacterImagesPanel` | Uncropped pictures with the Lightbox | UX-001, UX-025 |
| Characters | `voices` | Voices and narrator | `CharacterVoicesPanel` + `NarratorVoicePanel` | Voices with samples | UX-021, UX-025 |
| Environments | `environment_definitions` | Define the environments and draw their pictures | `EnvironmentDefinitionsPanel` | `EntityRow`; place card | UX-006, UX-025 |
| Environments | `environment_views` | Plan and draw the views of each place | `EnvironmentViewsPanel` | Views on the place card | UX-025 |
| Scenes | `scene_definitions` | Define the scenes | `SceneDefinitionsPanel` | Scene workspace: Definition | UX-026 |
| Scenes | `events` | Extract the events | `SceneEventsPanel` | Scene workspace: Events | UX-026 |
| Scenes | `resolution` | Resolve looks and states | `LooksAndStatesPanel` | Scene workspace: Looks and states | UX-026 |
| Scenes | `scene_staging` | Stage the scenes | `SceneStagingPanel` | Scene workspace: Staging | UX-026 |
| Scenes | `look_state_images` | Draw the looks and states | `LookStateImagesPanel` | `EntityRow` with pictures | UX-001, UX-025 |
| Speech | `speech_units` | Plan the speech | `SpeechUnitsPanel` | Units and splits | UX-021 |
| Speech | `speech_synthesis` | Speak the lines | `SpeechUnitsPanel` | Takes with A/B | UX-021 |
| Speech | `word_timings` | Time the words | `SpeechUnitsPanel` | Word track | UX-021 |
| Speech | `callout_plan` | Plan the callouts | `CalloutPlanPanel` | Compact plan; callouts reviewed with graphics | UX-017 |
| Music | `music_bible` | Write the Music Bible | `MusicBiblePanel` | Readable; "Use this direction" asks | UX-022 |
| Music | `music_themes` | Record the themes | `MusicThemesPanel` | Theme cards with players | UX-022 |
| Music | `sound_effects` | Make the sound effects | `SoundEffectsPanel` | Sound-effects review | UX-022 |
| Music | `music_plan` | Plan the music | `MusicPlanPanel` | Timeline with a playhead | UX-022 |
| Music | `music_cues` | Detail the music cues | `MusicCuesPanel` | Readable cues | UX-022 |
| Music | `music_generation` | Generate the music | `MusicTakesPanel` | Cue list and music review | UX-001, UX-022 |
| Music | `music_placement` | Place the music | `MusicPlacementPanel` | Timeline with a playhead | UX-022 |
| Shots | `shot_plans` | Plan the shots | `ShotPlansPanel` | Shot list and inspector (Overview) | UX-020 |
| Shots | `shot_definitions` | Define the shots | `ShotDefinitionsPanel` | Shot list and inspector (Definition) | UX-020 |
| Shots | `shot_continuity` | Check shot continuity | `ShotDefinitionsPanel` | Continuity view and inspector (Checks) | UX-020 |
| Shots | `references` | Choose the references | `ShotReferencesPanel` | Inspector (References) | UX-020 |
| Shots | `generation_requests` | Plan the generation requests | `GenerationRequestsPanel` | Inspector (Request) | UX-020 |
| Shots | `prompts` | Compile the shot prompts | `ShotPromptsPanel` | Inspector (Prompt), with a diff | UX-020 |
| Shots | `shot_generation` | Generate the clips | `ShotTakesPanel` | Storyboard and clips review | UX-019 |
| Graphics | `graphic_theme` | Design the graphics look | `GraphicThemePanel` | Readable, with versions | UX-017 |
| Graphics | `callout_graphics` | Make the callout graphics | `CalloutLookCard` + `CalloutGraphicsCard` | Callouts in the graphics review | UX-017 |
| Graphics | `graphic_briefs` | Write the graphic briefs | `GraphicBriefsPanel` | Compact list with the brief editor | UX-017 |
| Graphics | `graphics` | Make the graphics | `GraphicsPanel` | Compact list and graphics review | UX-017 |
| Graphics | `evidence_clips` | Draw the evidence shots | `ShotPlansPanel` | Shot list filtered to evidence shots, with the inspector | UX-020 |
| Graphics | `footage_clips` | Draw the footage | `ShotPlansPanel` | Shot list filtered to footage shots, with the inspector | UX-020 |
| Render | `scene_render` | Render the scenes | `StoryRenderPanel` | Scene strip linking to the storyboard | UX-023 |
| Render | `render` | Render the video | `StoryRenderPanel` | The video on the stage; history | UX-023 |

### B.4 Lab tabs

| Tab | Today | Becomes | Phases |
|---|---|---|---|
| Characters | Grid; the item page replaces the list; the drawer forgets on close | Library grid and item page | UX-030 |
| Environments | A drifted copy of Characters | The same template as Characters | UX-030 |
| Voices | — (new; saved voices live inside the voice lab, with no delete) | Library tab with samples and delete | UX-030 |
| Sound kit | Role cards; Drop deletes in one click | Library gallery with bulk Keep and Drop | UX-001, UX-030 |
| Image | Form, then a nine-column History table | Playground skeleton | UX-029 |
| Video | Long form; runs side by side but not synced | Playground skeleton with synced compare | UX-029 |
| Voice | Form; runs in one column | Playground skeleton | UX-029 |
| Music | Form, alerts, edit panel, then runs | Generate, Edit and Trials | UX-029 |
| Graphics | One long page | Runs, Trials and Test card | UX-029 |
| Text | Chat list and thread | The same, with the chat in the address, search and copy | UX-029 |

---

## Appendix C: Words, today and target

UX-006 makes these changes. Later phases use only the target words.

### C.1 Status words

| Today | Target |
|---|---|
| Done, Made, Recorded, Ready (when finished), Planned, Defined, Chosen, Compiled, Generated, Current, Uploaded | **Done**. A detail line can say what happened ("Uploaded 12 Dec"). |
| Nothing made yet, Nothing yet, No brief yet, Not recorded, Not made, Not detailed | **Not started** |
| Undecided, Not decided, Needs a choice, To decide | **To review** |
| Needs attention (a step) | **Problem** |
| Failed (a job or an item) | **Failed** |
| Waiting for you | **Needs you** |
| Out of date (yellow on the board, orange in panels) | **Out of date**, always yellow |
| Ready (can start); Next | **Ready**. "Next" becomes a marker on the row, not a status. |
| Held back, paused | **Paused** |
| Used in the video, In use, Selected, Chosen by you, Canonical | **In use** |
| Rejected (grey and filled, or red and light) | **Rejected**, red and light |
| Reviewed; a dashed border for an earlier brief | **Reviewed**; **Changed since review**, with its icon |

### C.2 Verbs

| Today | Target |
|---|---|
| New try, Redo…, Make again, Make this again, Make it again, Re-run, Re-define, Re-plan, Re-extract, Re-stage, Remake, Redraw, Draw again, Write again, Find again, Resolve again, Detail again, Ask again, Regenerate out-of-date | **Regenerate** |
| New try with a note…, Rewrite with a note…, Write with feedback, Write again with a note, Reject and rewrite | **Regenerate with a note…** |
| Retry, Try again, Retry the picture (after a failure) | **Retry**, only after a failure |
| Choose, Select, Select again, Use this one, Use this look, Choose this one | **Use this** |
| Draft again | **Regenerate the draft…** (it asks) |
| Choose this direction | **Use this direction…** (it asks) |
| Keep / Drop (suggestions) | **Keep / Dismiss** |
| Ask GLM…, Ask GLM again | **Suggest…** |
| Mark as reviewed, Fold | **Mark reviewed** |
| Remove (deletes the owner's own file) | **Delete file…** |
| Remove (rejects an agent's piece) | **Reject** |
| Make the graphics, Make callout graphics, Define all, Make images for all, Make voices for all, Plan all, Make pictures for all, Generate all | **Generate missing (n)**; **Generate all** when nothing exists yet; **Generate selected** with a selection |
| Preview again | **Preview** |
| Import again | **Import** |
| Load into form, Load into the form | **Load into the form** |
| Older, Older runs, Show older runs | **Load more** |
| Save as a new idea | **Save as new** |
| Accept anyway (footage); Use anyway (takes) | Kept as they are: one for decisions, one for takes |
| Cancel, in a form with changes | **Discard changes** |
| Show the code, What was sent | Behind **Technical** |

### C.3 Names

| Today | Target |
|---|---|
| GLM proposals | **Suggestions** |
| H3 prompts | **Prompts** |
| Character Lab (on environment panels) | **Environment library** |
| "Run /vision-visuals {id}" as an instruction | The state, with "How to run it" behind ⓘ |
| "Backend OK · FFmpeg 7.1.5-0+deb13u1" | The status dot, with the details in its popover |
| "Generation size 1920 x 1088…" | A chip ("16:9 · 24 fps"), with the size in its popover |
| History and Runs (image lab) | **Runs** |
| Emphasis and Key idea (callouts) | One of the two; Planning in UX-006 picks |

### C.4 Times

| Today | Target |
|---|---|
| "12.3 to 15.8 s", "12.34 s" and `m:ss`, mixed | `m:ss` for lengths and positions; `m:ss.s` where tenths matter; ranges as `0:12–0:17` |
| "Created" to the second | Relative ("2 h ago"), with the exact time on hover |
