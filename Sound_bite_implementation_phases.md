# Vision Studio — Sound Bite Phases

A **sound bite** is a short clip (3 to 15 s) of a real person saying, on camera, the words the script quotes. When an explainer says *At a Stanford economics summit in 2024, Huang offered his audience an unusual wish: "I wish upon you ample doses of pain and suffering."*, the narrator says the lead-in, stops, and the viewer sees and hears Jensen Huang say the quoted sentence himself. The narrator then carries on.

Sound bites are a new kind of evidence (`video`), built on the evidence layer (`Evidence_layer_implementation_phases.md`): the same claims, research round, capture tool, import, review and owner acceptance. What is new is that a sound bite **replaces part of the narration**: the narrator's reading of the quote is cut out of the take at render time and the clip plays in its place, with its own sound. When no clip is accepted, the narrator's reading simply stays.

- The conventions of `Implementation_phases.md` (§3.3 to §3.5, §6) and of `Evidence_layer_implementation_phases.md` apply unchanged. Table and column details go in `DATABASE_STRUCTURE.md`. The newest migration when this was written was `0099`.
- Written 2026-11-21, from a design discussion with the owner, a feasibility check on 2026-11-20 (§2) and the research report `reports/technical/Sound bite editing in explainers.md` (notes in `reports/technical/research_notes/Sound bite editing in explainers/`). Defaults marked *practitioner* or *inference* in §4.7 come from that report and are starting values to tune by ear.

---

## How to use this document

Use the Opus → Sonnet workflow of `Evidence_layer_implementation_phases.md` ("How to use this document"), with this document's name and the prefix **SB-**. Every phase has the same fields: Objective, Current state, Scope, Out of scope, Dependencies, Expected outcome, Verification criteria, Completion checklist and Completion notes. Items marked **Planning decides** are left open on purpose and must be settled in the plan.

**Owner phases** (SB-010) are done by the owner. The agent prepares the steps, runs nothing destructive and no paid call without the owner's explicit go-ahead, and records the results.

### Why some phases can run in parallel

- **One migration.** SB-001 creates every table, column and job type sound bites need (§4.8). Later phases add none, so phases that run at the same time never fight over Alembic revision numbers.
- **Contracts are in this document.** The brief's new field (§4.4) and the `video` result (§4.5) are fixed here, so the capture tool and the skill (SB-003, SB-004) can be built beside the backend phases.
- **The time mapping comes first and alone.** SB-002 changes no behaviour, touches the timing code everywhere, and must be finished before SB-008 starts.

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
- [Appendix A — Nvidia test set](#appendix-a--nvidia-test-set)
- [Appendix B — Progress log](#appendix-b--progress-log)

---

## 1. Goal

For an explainer with a continuous voice and the evidence layer on, the owner:

1. writes the quote into the script as a whole sentence in quotation marks, after a lead-in that names who said it, where and when (§4.2);
2. marks the quoted sentence as a claim and chooses **sound bite** for it. The app checks the lead-in and the quote against the script rules and shows any warning;
3. lets the pipeline run as today: the narrator reads the whole script, quote included, and shot planning waits for evidence;
4. runs the evidence skill in the round folder. For a sound bite claim the agent searches YouTube, finds the moment by its captions, and the capture tool downloads only that part of the video;
5. presses Import: the app checks the files and transcribes each clip with Parakeet, so the exact words are proven by the app, not by the agent;
6. reviews each clip with its context: confirms the speaker, the recording date and the meaning, adjusts the start and end on word boundaries, and accepts or rejects it;
7. presses Continue: the cut plan gives each accepted sound bite its own shot on the quote's words, and the render cuts the narrator's reading out and plays the clip, with a lower third, the clip's own captions and the music ducked under it.

A project without sound bites, or with the evidence layer off, renders exactly as today.

---

## 2. Current state

What exists and is reused:

- **The evidence layer** (`Evidence_layer_implementation_phases.md`). Claims are `{id, origin, start, end, text, hint, kind_hint, reason, kept}` code-point ranges of the script (`services/evidence_claims.py`); GLM proposes more (`evidence_claims_writer.py`, `kind_hint` includes `quote`). The brief (`brief/claims.json` v1), the round folder, the result (`results/<claim>/result.json` v1, where `kind` `video` is reserved), the untrusted import (`evidence_import.py`, `evidence_checks.py`), the review (`evidence_review.py`, `EvidenceReview.tsx`), evidence clips (`evidence_clip`, `render_evidence_clip`), cards and the Sources section of the YouTube description (`youtube_sources.py`).
- **The capture tool** (`tools/evidence-capture`, a uv project run on the Mac). Commands `web`, `pdf`, `report`, `remove`, `validate`, `draw`. Only the tool writes files, only inside `results/<claim>/`. **The skill** (`tools/evidence-skill/vision-evidence/`) forbids cookies, logins and any command other than the tool.
- **Speech recognition.** Parakeet on the GPU server (`providers/transcriber.py`, `POST /v1/parakeet/transcribe`, upload then poll), used by `jobs/time_speech_words.py`, whose heard words are matched to script words by `services/word_timings.align` (70 % threshold).
- **The clock.** One continuous take per scene; its word timings drive everything after it (`Explainer_continuous_voice_phases.md` F-4). `scene_timeline.build_cut_timeline` maps take time to scene time with one fixed offset (`lead_in_s`, 0.0); `story_offsets` adds the scenes up; `story_render_plan._build` freezes the timeline (version 6) on the render job.
- **Copies of the clock.** At least six places redo "take time + `lead_in_s`" themselves (survey of 2026-11-20): `shot_plans._claim_times` and `_split_shots`, `generation_requests._window_start` and `_take_window` (H3 presenter windows, stored on the request and the job), `shot_graphics._prepare` (`shift_s`, `voice_offset_s`), `story_renders._voice_units`, and `shot_graphic_brief_writer`. Captions and callouts are timed from the start of a speech unit plus word offsets, and a unit can hold several sentences.
- **The voice in the render.** `story_render_plan.voice_pieces` already splits a take into pieces with `in_sample` (place in the take) and `start_sample` (place in the story), today with the same difference for every piece. A presenter shot set to its clip's own voice mutes the take for its span with a crossfade (`VOICE_FADE_S`), gain-matched to the take (`voice_match_gain`) and not ducked (`render_story.clip_audio`).
- **Music** ducks under `speech_spans` (narration, voice and dialogue) and may swell in gaps of `MUSIC_GAP_RELEASE_S` (1.0 s); `music_placement._timeline_hash` includes shot frames and voice times, so a changed timeline puts the placement out of date.
- **Overlays.** The motion service draws transparent ProRes 4444 overlays (callouts, evidence cards) laid over shots by `render_story` (`Overlay`).

**The feasibility check of 2026-11-20** (round 84, the Costco explainer; nothing kept):

- `yt-dlp` 2026.10.26, run with `uvx` on the Mac, searched YouTube (`ytsearch`) with no key and no block. **Top results were other explainer channels retelling the story**; official footage (Georgetown University, CNBC, WSJ, Notre Dame) needed targeted searches.
- Captions only (`--skip-download --write-auto-subs`, json3): about **86 % of words carry their own start time**, none an end time. The quotes were found by keyword (Sinegal at 37:58 of a 57-minute Georgetown talk; Jelinek at 8:02 of a CNBC interview).
- **Section download works:** `--download-sections "*37:50-38:22"` fetched 32 s (720p, 4.4 MB) in about 26 s; the CNBC section came at 1080p.
- **It is fragile:** every call warned that no JavaScript runtime was found and that YouTube's "n challenge solving failed: some formats may be missing". It still worked.
- The captions do not mark a change of speaker: the Jelinek quote is followed at once by the interviewer.
- **Parakeet was not checked**: the cluster's transcription queue was stuck that day (the app's own `time_speech_words` jobs were "queued on cluster" too).

What does not exist: anything that downloads video; a `video` result; a transcription of an evidence file; a way to change the length of a scene's narration; a shot that carries a real person's voice.

---

## 3. Decisions

| # | Decision |
|---|----------|
| SB-1 | Sound bites are **evidence of kind `video`**, for the projects the evidence layer serves (continuous-voice explainers, EV-1) and only with the evidence switch on. There is no separate project switch. |
| SB-2 | **Replace mode only** in this document. The narrator's reading of the quote is cut out of the take at render time and the clip plays in its place. When no clip is accepted, nothing is cut: the narrator's reading is the fallback. Clip-first patterns (cold open, tease and back-ID, montage) need an insert mode and are later work (SB-011). |
| SB-3 | A sound bite is a **claim the owner marks as a sound bite** (`want: soundbite`). Its words must be one or more whole sentences inside quotation marks. **Amended by SB-015:** when GLM proposes claims it also chooses sound bites (new proposals and claims already marked) and names the speaker; code applies the choice only when the quote rule passes and a speaker is named. The claim records who chose (`want_by`), the owner can always undo it ("Make ordinary evidence"), and GLM never changes a claim whose `want` the owner chose. |
| SB-4 | **Script rules** (§4.2) are checked when a claim is marked and when the script changes. Only "the quote is whole sentences in quotation marks" blocks marking, because the cut needs it. The others (lead-in reads complete without the quote, no parroting, no filler hand-off, attribution before the quote) are warnings the owner sees. |
| SB-5 | **Research stays manual on the Mac** (EV-4, EV-11). The capture tool gets a `video` command that downloads only a padded window of the video. No cookies, no logins, no account. A video the tool cannot fetch is `blocked`. |
| SB-6 | **The app proves the words.** On import, the backend transcribes every clip with Parakeet and compares the heard words with the claim. The agent's quote and YouTube's captions only find the moment. Each clip gets a **fidelity class**: `exact`, `near`, `paraphrase`, `mismatch`. Only `exact` and `near` can be shown. **Amended 2026-11-24 (SB-018): the app no longer transcribes. The words of a clip are the words of the source's captions (`words_from_captions`), analysed during the import with no GPU job; the owner listens to the clip and decides. A `paraphrase` or `mismatch` is a red warning with an "Are you sure?" step on Accept, not a refusal.** |
| SB-7 | **Real speech is never altered.** One continuous span of one source; no internal edits, no speed or pitch change, no AI clean-up of words. Only the start and end can be moved, and only onto word boundaries. |
| SB-8 | **Nothing reaches the video without the owner** (EV-8). For each clip the owner confirms the speaker, the recording date (not the upload date) and that the meaning holds in context, and for a standard-licence clip writes a one-line rights note. |
| SB-9 | **The script is never rewritten by the app.** A `near` clip is shown with the differences. The owner may edit the script, which makes speech for that scene again, as any script edit does. |
| SB-10 | **On screen and in the mix:** the speaker's face, a lower third (name; role at the time · venue, month year), a source credit, captions from the clip's own words in a speaker colour, the music ducked deeper or dropped. **Voices never overlap**: the narrator is silent for the whole clip. |
| SB-11 | **One time mapping first.** Before any sound bite reaches the timeline, every copy of "take time to video time" is replaced by one shared mapping (SB-002), checked to change nothing for existing projects. |
| SB-12 | **Sensitive context is the owner's call, helped by flags.** A clip near words such as "resigned", "allegation" or "investigation" gets a flag that must be acknowledged, and admission-like words in such a clip ("mistake", "sorry") are flagged again. |
| SB-13 | **Rights are the owner's judgement**, not legal advice. The app records the licence and the rationale, prefers official channels in the skill, and puts a link to the exact moment in the description's Sources section. |

---

## 4. Design

### 4.1 How it works

```text
owner writes the quote as whole sentences after a lead-in                    §4.2
 -> marks the quote as a claim, chooses "sound bite"; script rules checked     SB-005
 -> speech, word timings and the rest run as today
 -> step "Gather the evidence": the brief carries want=soundbite             SB-001, §4.4
 -> agent in the round folder: search YouTube, find the moment in captions,
    TOOL video downloads a padded window                                      SB-003, SB-004
 -> owner presses Import: files checked, each clip transcribed by Parakeet,
    fidelity class, proposed in and out points, flags                         SB-006
 -> owner reviews: speaker, date, meaning in context, trim, accept            SB-007
 -> owner presses Continue
 -> cut planning puts a sound bite shot on the quote's words                  SB-008
 -> the timeline replaces that span of the take with the clip               SB-002, SB-008
 -> the render plays the clip with its sound, lower third, captions, music duck   SB-009
```

### 4.2 The script pattern

The research is unanimous: the narrator **sets the clip up and does not say its words first**. The lead-in gives who, where, when and why it matters; the clip carries the words; the line after the clip reacts, echoes one word or moves on. Replace mode produces exactly this, as long as the lead-in still reads as a complete set-up once the quote is lifted out.

| Rule | Checked how | Example |
|---|---|---|
| The quote is one or more whole sentences in quotation marks | Blocks marking | Not replaceable: `in his words, the gaming cards "would carry the burden of CUDA"` |
| Attribution comes before the quote | Warning | Good: `At a Stanford economics summit in 2024, Huang offered an unusual wish: "…"` |
| The lead-in reads complete without the quote: it ends in a colon or a full stop, never in "that" or a dangling "said," | Warning | Bad: `Huang said that "…"` |
| The lead-in shares fewer than three content words with the quote (counted anywhere, not as a run: SB-005) | Warning | Bad: `He wished them pain and suffering: "I wish upon you ample doses of pain and suffering."` |
| No filler hand-offs ("had this to say", "said the following", "tells us more") | Warning | — |
| Quote emotion, opinion or proof; numbers and facts belong to the narrator | Owner's judgement (shown as a hint) | Don't make "Revenue grew 200 %" a sound bite |
| The sentence after the quote adds something; it may echo one word, never restate the clip | Owner's judgement | `Pain and suffering. He meant it.` |

The fallback (no clip accepted) reads naturally because attribution is at the start: the narrator says the lead-in and then the quote, as ColdFusion and many others do.

### 4.3 Where it sits in the pipeline

No new step. Sound bites use the evidence steps:

- **`evidence`** (EVD-003) is complete only when the review is done, as today. A sound bite claim is a claim like any other.
- **`shot_plans`** already needs `evidence`. It gets the accepted sound bites and must put each on its quote's words (SB-008).
- **`evidence_clips`** (EVD-009) makes the sound bite's overlay (lower third and credit) and its trimmed, gain-matched clip (SB-009).
- **`scene_render`**, **`music_placement`** and **`render`** already need `evidence_clips`.

Speech, word timings, presenter clips and everything before shot planning are untouched: in replace mode the narrator reads the full script.

### 4.4 The brief (`brief/claims.json`, version 2)

One field is added to each claim, and the version goes to 2 so the skill knows to read it:

```json
{
  "id": "c4",
  "origin": "owner",
  "text": "I wish upon you ample doses of pain and suffering.",
  "sentence": "...",
  "context": "...",
  "hint": "SIEPR Economic Summit, March 2024",
  "kind_hint": "quote",
  "want": "soundbite",
  "speaker": "Jensen Huang"
}
```

- `want` is `evidence` (today's behaviour) or `soundbite`. A sound bite claim may also get web or PDF evidence; the agent is told to look for the clip first.
- `speaker` is the owner's name for who says the quote (required for a sound bite).
- The capture tool and the import accept version 1 and version 2. (The tool does since SB-001; the import reads no brief version, so it needs no change.)

### 4.5 The result for a clip (`kind: "video"`)

A piece of evidence of kind `video` in `result.json` (still version 1 of the result; the kind was reserved):

```json
{
  "id": "e1",
  "kind": "video",
  "relation": "supports",
  "source_tier": "primary",
  "source": {
    "url": "https://www.youtube.com/watch?v=...",
    "final_url": "...",
    "publisher": "Stanford SIEPR",
    "title": "...",
    "published": "2024-03-20",
    "retrieved_at": "2026-11-22T10:02:11Z",
    "archive_url": null
  },
  "quote": "the agent's copy of the words as the captions have them",
  "what_it_says": "...",
  "capture": {
    "tool": "vision-evidence-capture",
    "tool_version": "2",
    "video_id": "11 characters",
    "channel": "channel name",
    "channel_id": "UC...",
    "upload_date": "2024-03-21",
    "licence": "standard | creative_commons | unknown",
    "duration_s": 3412.0,
    "window": {"start_s": 1225.0, "end_s": 1257.0},
    "quote_at_s": {"start": 1232.4, "end": 1238.1},
    "media": "e1.mp4",
    "captions": "e1-captions.json",
    "context_text": "e1.txt",
    "video_px": [1920, 1080],
    "sha256": {"e1.mp4": "...", "e1-captions.json": "...", "e1.txt": "..."}
  }
}
```

- **`window`** is the downloaded part of the video, in the source's seconds: the quote plus at least 15 s on each side (for the review's context), at most 90 s in total. **`quote_at_s`** is where the captions put the quote, a first guess only.
- **`captions`** is YouTube's caption track for the window, as downloaded; **`context_text`** is the plain text of the window's captions.
- **`published`** is the **recording** date when the agent knows it (the talk, the interview), not the upload date. The agent says how it knows in `what_it_says`. `upload_date` is the tool's.
- The tool re-encodes the window so it starts on the first frame asked for (a section download otherwise starts on the previous keyframe, which can be 10 s early).

### 4.6 The checks on import

In addition to checks 1, 2 and 6 of the evidence layer (shape, files, the owner):

1. **Media.** `e1.mp4` is probed with `ffprobe`: H.264 or another codec the render reads, one video and one audio stream, the duration matches `window` within 0.5 s, at most 90 s and the size limit.
2. **Heard words.** The clip's audio is transcribed by Parakeet (a new GPU job, like `time_speech_words`). The claim's words are aligned to the heard words with `word_timings.align`'s matching.
3. **Fidelity class.** `exact` (same words after normalising filler words), `near` (contractions, a dropped or added filler, a small word), `paraphrase` (meaning only), `mismatch`. Thresholds: **Planning decides**. `paraphrase` and `mismatch` make the piece unusable as a sound bite (it may still be shown as context).
4. **Proposed trim** (§4.7): in point before the first quote word, out point after the last, snapped to the quietest point in the gap. **No clean gap** at either edge (another word within 80 ms, or the gap louder than the speech floor) is a warning, and the review must change the trim before accepting.
5. **Flags** (never refusals): a "but", "however", "I was wrong" or similar within two sentences after the out point; the words "he said", "they say", "imagine" or laughter near the quote (reported speech, a hypothetical, a joke); a recording date missing or later than the upload; a channel that is not the publisher's own; length outside 3 to 15 s; a sensitive word in the script within 20 s of the quote (SB-12).

### 4.7 The replace on the timeline, and the defaults

**Replace.** A sound bite shot covers the quote's words in the take, from the cut before its first word to the cut after its last (`cut_time` is the middle of the gap between two words, so no word is split). For a scene take with sound bite shots `i`, each over the take span `[s_i, e_i]` and with a clip of length `L_i`:

```text
scene_time(t) = lead_in + t + sum over bites with e_i <= t of (L_i - (e_i - s_i))
```

Take times inside `[s_i, e_i]` have no scene time: nothing of the take plays there. Every consumer gets times only from this mapping (SB-002). Presenter clips never cover a sound bite shot, so their windows in the take are unchanged and no H3 clip is made again. Captions and callouts are placed word by word through the mapping, not from a unit's start; the quote's own narrator captions and any callout on the quote's words are dropped (a warning lists them).

**Defaults** (from the report; *S* sourced, *P* practitioner, *I* inference). Planning of SB-006, SB-008 and SB-009 may change them and records why. **SB-009 built:** a deep duck of -26 dB with a 0.2 s attack and 0.45 s release (inside the 20 dB and 300–600 ms asked), a drop of -90 dB with 0.5 s and 0.6 s ramps, a lower third 0.4 s after the start held 5 s and gone 0.3 s before the last word, a 12 dB cap on the bite's gain with 20 ms fades, and no extra picture lead beyond the accepted cut.

| Setting | Default | Basis |
|---|---|---|
| Clip length | 3–15 s; warn above 12 s | S + I |
| Bites per video | Warn above 4 per 10 minutes, or less than 20 s of narration between two bites | I |
| In point | First word onset − 80 to 150 ms, snapped to the quietest point in the gap | I (Parakeet's ~80 ms grid) |
| Out point | Last word offset + 150 to 300 ms; more slack at the tail than the head | I |
| Picture lead | The clip's picture starts 0.2–0.4 s before its first word, over its own room tone | P + I |
| Return | The narrator resumes 250–500 ms after the clip's last word | P + I |
| Audio edges | 10–30 ms fades on speech edges; 100–250 ms on room tone | I |
| Bite loudness | Static gain so the clip's speech matches the narrator's within ±1 LU; no speed, pitch or word changes | I + SB-7 |
| Music under a bite | At least 20 dB below the bite's speech; ramp from 200 ms before, release over 300–600 ms after | S (W3C) + P |
| Music drop | Per bite, off by default: the music fades out before the bite and comes back after it; at most 2–3 per 10 minutes | P |
| Picture, landscape | The source full frame; a framed card only for sources at or below 480p or with an aspect mismatch | S + I |
| Picture, portrait | A 16:9 window on a blurred copy of the clip; never black bars (face tracking is SB-013) | P |
| Lower third | 0.3–0.5 s after the clip starts, held 4–6 s, gone before the last words; line 1 the name, line 2 "role at the time · venue, month year" | P + S (dating) |
| Source credit | Small, for the whole clip; plus a timestamped link in the description | S + I |
| Captions | The clip's own heard words, in one colour per real speaker, distinct from the narrator, upright (not italic) | S (WCAG, BBC, Netflix) |

### 4.8 What the one migration creates (SB-001)

Planning in SB-001 decides the names. The feature needs:

- `want` and `speaker` on each claim in the claim list versions (they are JSON, so likely no column);
- on `evidence_item`, room for a `video` capture: the stored clip, its captions, its heard words, the fidelity class, the proposed trim and the flags;
- on the owner's review decisions: the chosen in and out points, the confirmed speaker, role, venue and date for the lower third, the acknowledged flags, the rights note;
- `evidence_clip.purpose` may be `soundbite` (the trimmed, gain-matched clip and its overlay);
- the job type for transcribing an evidence clip (paid GPU time, like `time_speech_words`).

---

## 5. Phase overview

| Id | Title | Kind | Hard dependencies | Status |
|----|-------|------|-------------------|--------|
| SB-001 | Tables, contracts and job type | Code | — | Completed (2026-11-21) |
| SB-002 | One time mapping for every consumer | Code | — | Completed (2026-11-21) |
| SB-003 | The capture tool's `video` command | Code (Mac) | — | Completed (2026-11-21) |
| SB-004 | The research skill for sound bites | Code (Mac) | SB-003 | In Progress (Claude Code run pending) |
| SB-005 | Marking sound bites and the script rules | Code | SB-001 | Completed (2026-11-22) |
| SB-006 | Importing clips: transcription, fidelity, trim, flags | Code | SB-001, SB-003 | Completed (2026-11-22) |
| SB-007 | The review screen for sound bites | Code | SB-006 | Completed (2026-11-22) |
| SB-008 | Sound bite shots in the cut plan and the timeline | Code | SB-002, SB-007 | Completed (2026-11-22) |
| SB-009 | The sound bite in the render | Code | SB-008 | Completed (2026-11-22) |
| SB-010 | The Nvidia explainer end to end | Owner | SB-004, SB-005, SB-009 | Not Started |
| SB-011 | Insert mode: cold open, montage, back-ID | Code, later | SB-010 | Deferred |
| SB-012 | A quote card for the narrator's fallback | Code, later | SB-010 | Deferred |
| SB-013 | Face tracking for portrait | Code, later | SB-010 | Deferred |
| SB-014 | Sharper edges: forced alignment and speaker change | Code, later | SB-010 | Deferred |
| SB-015 | GLM chooses the sound bites | Code | SB-005 | Completed (2026-11-23) |
| SB-016 | Accept or reject only: the app fills in the clip's details | Code | SB-007 | Completed (2026-11-23) |
| SB-017 | Review fixes: risky flags in red, cut buttons, the app's clip note | Code | SB-016 | Completed (2026-11-24) |

**Tracks that can run at the same time:**

- **Timing:** SB-002 alone, now. It is useful even if sound bites change shape later.
- **Mac tools:** SB-003 → SB-004, now. They depend only on §4.4 and §4.5.
- **Backend:** SB-001 → {SB-005, SB-006} → SB-007 → SB-008 → SB-009.

**Progress snapshot:** 11 completed (SB-001, SB-002, SB-003, SB-005, SB-006, SB-007, SB-008, SB-009, SB-015, SB-016, SB-017); 1 in progress (SB-004, Claude Code run pending).

---

## 6. Phases

### SB-001 — Tables, contracts and job type

**Status:** Completed (2026-11-21)

**Objective.** Create, in one migration, everything sound bites store, and fix the brief's version 2.

**Current state.** Claims are JSON in versioned claim lists (`services/evidence_claims.py`). `evidence_item` stores captures for `web` and `pdf`; `evidence_clip.purpose` is `preview`, `shot` or `card` (migration `0099`). The brief writer is `jobs/write_evidence_brief.py`.

**Scope.**
- Migration `0100` with the needs of §4.8.
- `want` and `speaker` accepted and kept in the claim list; `speaker` required when `want` is `soundbite`.
- The brief writer writes version 2 (§4.4) when any claim is a sound bite, version 1 otherwise, so rounds without sound bites are byte for byte as today.
- The job type for transcribing an evidence clip, registered with no handler yet (SB-006 builds it).
- `DATABASE_STRUCTURE.md` updated.
- **Planning decides:** the names of every column and job type; whether the heard words go in a column or in a stored file.

**Out of scope.** Any screen (SB-005, SB-007); the import of `video` (SB-006).

**Dependencies.** None.

**Expected outcome.** The data can hold sound bites; nothing visible changes.

**Verification criteria.**
- Upgrade, downgrade and upgrade again on a throwaway `DATA_DIR`.
- A brief written for a project without sound bite claims is identical to one written before the phase.
- Standard checks.

**Completion checklist.**
- [x] Migration and models
- [x] Claim fields and brief version 2
- [x] Job type registered
- [x] `DATABASE_STRUCTURE.md`
- [x] Standard checks
- [ ] Owner: real app rebuilt (`docker compose up --build -d`) so `0100` is applied there. The agent did not touch the real app or its database.

**Completion notes** (2026-11-21).
- **Migration `0100`** (`0100_sound_bites.py`, revises `0099`). `job` is rebuilt for the new CHECK, as in `0098`. Downgrade deletes `evidence_clip` rows of purpose `soundbite` or of a `video` item, then the `video` items, then the jobs of the new type; files in `media/` stay.
- **`evidence_item`** (`kind` CHECK now allows `video`). New nullable columns: `video_path`, `video_sha256` (the downloaded window), `captions_path`, `captions_sha256` (YouTube's caption track; the captions' plain text reuses `text_path` and `text_sha256`), `heard_words` (JSON `{text, words: [{text, start, end}]}`, seconds from the start of the window; **in a column, not a file**), `fidelity` (`exact`, `near`, `paraphrase`, `mismatch`; CHECK `ck_evidence_item_fidelity_valid`), `proposed_trim` (JSON `{in_s, out_s, in_clean, out_clean}`), `flags` (JSON `[{code, message}]`, kept apart from `warnings` because each must be acknowledged) and `transcribe_job_id` (FK to `job.id`, `ON DELETE SET NULL`). The transcription results are columns on the item, filled in later by the job (owner's choice at planning). Nothing writes them yet.
- **`evidence_clip.purpose`** may be `soundbite`.
- **Job type `transcribe_evidence_clip`** (a GPU job). In the `job.type` CHECK, `JobType` in `api/jobs.py` and the label "Sound bite transcription" in `jobFormat.ts`; **no handler and no `JOB_TYPE` constant**: SB-006 writes both, sets the restart rule and documents its input and output.
- **Owner's review decisions:** no column. SB-007 adds an optional `soundbite` object to an `items` entry of `evidence_review.content`; the shape is in `DATABASE_STRUCTURE.md` Section 5.
- **Claims** (`services/evidence_claims.py`): `want` (`WANT_EVIDENCE`, `WANT_SOUNDBITE`, `WANTS`) and `speaker` (`SPEAKER_MAX_CHARS` 100) are in `_CLAIM_FIELDS`. A claim stored before the migration has neither key and reads as `evidence` with no speaker (`_CLAIM_DEFAULTS`, applied in `reanchor_claims`); every new version stores both. `is_soundbite(claim)` is the check other code should use. `update_claim(..., want, speaker)` (and `PATCH .../evidence-claims/{claim_id}` with `want` and `speaker`): a sound bite needs a speaker and a claim that is kept and whose words are still in the story; `evidence` clears the speaker; a speaker for a claim that is not a sound bite is refused (422). A new mark and a GLM proposal are always `evidence`. **The rule "whole sentences in quotation marks" is not checked here: SB-005 adds it.**
- **Brief** (`services/evidence_rounds.py`): `BRIEF_VERSION_PLAIN` 1 and `BRIEF_VERSION_SOUNDBITE` 2 replace `BRIEF_VERSION`. When any claim that counts is a sound bite, the brief is version 2 and every entry also has `want` and `speaker` after `kind_hint`; otherwise it is version 1, byte for byte as before. `claim_keys` includes `want` and `speaker`, so changing either (or turning the last sound bite back to evidence) makes the newest round out of date. `jobs/write_evidence_brief.py` needed no change.
- **Capture tool** accepts briefs of version 1 and 2 (`BRIEF_VERSIONS` in `tools/evidence-capture`); anything else is refused. `TOOL_VERSION` is unchanged. The `video` command and the use of `want` and `speaker` are SB-003's.
- **Checked** on throwaway databases (2026-11-21): upgrade, downgrade to `0099` and upgrade again; `alembic check` shows no difference for the evidence tables or `job` (it still lists the older FLOAT/REAL differences of other tables, which are not from this phase). A brief for claims without a sound bite has the same SHA-256 as the one made by the code at `HEAD` (old claims without the new keys, and new claims with `want` `evidence`). Through the API: a sound bite without a speaker, with a blank speaker, on a dropped proposal, or with a speaker on an `evidence` claim gives 422; with a speaker it is stored; `evidence` clears it; claims stored without the new keys read correctly. `make_round` wrote a version 2 brief, the round was current, and a changed speaker made it out of date. The capture tool's `validate` accepts a version 2 and a version 1 round and refuses version 3. `ruff`, `eslint` and `tsc` pass; `schema.d.ts` was regenerated (from the app's own OpenAPI document, not a running server) and differs only by `want`, `speaker` and one description.
- **Not done by the agent:** the real app was not rebuilt, so `0100` is not yet applied to the real database (the owner rebuilds when no job is running; never `down -v`).

### SB-002 — One time mapping for every consumer

**Status:** Completed (2026-11-21)

**Objective.** Every place that turns a take time into a scene or story time uses one shared mapping that can later hold replaced spans. No video changes.

**Current state.** §2, "Copies of the clock". `scene_timeline.build_cut_timeline` uses `lead_in_s + t`; at least six other places do the same sum themselves; captions and callouts add word offsets to a speech unit's start; `voice_pieces` keeps one take offset for all pieces of a take.

**Scope.**
- A pure mapping object per scene take: take time to scene time, scene time to take time (for spans that exist), and a list of replaced spans that is **always empty in this phase**.
- Every copy listed in §2 uses it, including the H3 window start (`generation_requests`), `shot_graphics`' offsets, `story_renders._voice_units`, the claim and split times in `shot_plans`, and the graphic brief writer.
- Captions and callouts placed through the mapping word by word, not from a unit's start plus offsets.
- `voice_pieces` reads each piece's story position from the mapping.
- **Planning decides:** where the object lives; whether the frozen timeline's version changes (it should not, as nothing in it changes).

**Out of scope.** Any non-empty replaced span (SB-008).

**Dependencies.** None. Must be completed before SB-008 starts.

**Expected outcome.** One place to change when sound bites arrive; the riskiest part of the feature (presenter windows, captions) is done and proven before any new behaviour.

**Verification criteria.**
- For at least two existing continuous explainers (one landscape, one portrait, one with graphics and callouts): the frozen timeline JSON, the ASS caption file, the H3 request window starts and the music placement hash are **identical** before and after (a one-off script, not kept).
- No H3 request or presenter clip becomes out of date.
- Standard checks.

**Completion checklist.**
- [x] Mapping object
- [x] Every copy replaced (list them in the notes)
- [x] Captions and callouts word by word
- [x] Identical-output check on real projects
- [x] Standard checks

**Completion notes** (2026-11-21).
- **The mapping** is `services/take_map.py`, a pure module that imports nothing from the app. `TakeMap(lead_in_s, replaced)` holds a tuple of `ReplacedSpan(take_start_s, take_end_s, scene_seconds)` that is **always empty** now; `to_scene`, `to_take`, `bite_shift_at`, `shift_at`, `elapsed_s` (seconds) and `bite_shift_samples_at`, `take_sample_at` (samples, for the voice) follow the formula of §4.7; `unit_words` gives a unit's words as offsets from its start. A time strictly inside a replaced span raises `TakeMapError` from `to_scene`, `to_take` and `take_sample_at`. It is built in one place, `shot_plans._timeline_of`, the only place that now reads the plan's `lead_in_s` for timing, and carried as `SceneTimeline.take_map` (`None` for a timeline that is not a cut plan's). The frozen timeline stays at version 6: nothing in it changed. `VoiceSource.lead_in_s` became `VoiceSource.take_map`.
- **Every copy now uses it:** `scene_timeline.build_cut_timeline` (shots and units; takes the map instead of `lead_in_s`); `shot_plans._claim_times` (cards and source lines), `_evidence_overlays` and `_split_shots` (callout words via `unit_words`); `generation_requests._window_start` (H3 presenter window, `to_take`; a clip time gives "not on the timeline"); `shot_graphics._prepare` (`shift_s` through `shift_at`, `voice_offset_s` through `to_take`); `shot_graphic_brief_writer.timed_words` and `shot_graphic_briefs._material` (new `take_map` argument; `_map_of(plan)` falls back to `NO_REPLACED`); `story_renders._voice_units` (`unit_words`) and the `VoiceSource` it builds; `story_render_plan._voice_entry` (start and `voice_window` through `take_sample_at`) and `voice_pieces` (new `take_map` and `rate` arguments: clip spans to take samples, `start_sample` through `bite_shift_samples_at`); and `music_placement._voice_speech` (silences through `bite_shift_at`), a copy the survey of §2 had not listed. Left as they are, because they only add scene time to the story's offset: the unit loop of `story_render_plan._build`, `music_timeline._unit_entries`, `music_placement._layout` and `_timeline_hash`, `story_offsets` and `_shift_timeline`.
- **Decision on captions and callouts.** Word times stay offsets from their unit's start (the shape `CalloutUnit`, `caption_plan` and the frozen timeline expect), but each offset now comes from the map (`elapsed_s`), so a clip between the unit's start and a word is counted word by word. Absolute times per word would round differently and could move a caption by a millisecond.
- **Exactness.** Every rewritten expression keeps the old order of operations and rounding points, and the terms for replaced spans are `0.0`, so the numbers are bit for bit the old ones. That matters most for `generation_requests._take_window_reasons`, which compares the stored `window_start_s` with `!=`: a drift would put paid H3 requests, prompts and takes out of date.
- **Identity check** (a one-off script, not kept): a `sqlite3` `.backup` of the real database taken from the running backend (nothing written to the real volume; the copy was already at `0100` because the owner had rebuilt), read in a throwaway container from the backend image with the working tree's code, the snapshot as `DATA_DIR` and the files folder read-only. It dumped, as sorted JSON, for all 13 projects (all continuous): the plans and timelines (62 scenes), cards (4), source lines (3), splits of evidence shots with callouts (6), the window starts of 205 shots next to the 125 stored `window_start_s` and the status and reasons of every H3 request, compiled prompt and take, 32 graphic shots (`resolved`, `resolved_sha256`, `voice_offset_s`) and their briefs' timed words, the render's speech units with their word offsets, and, where the story can be planned, the frozen timeline and the ASS document, and the music `timeline_sha256` and `timing_sha256`, layout and voice speech. Before and after, the dumps are **identical** apart from the new `take_map` field (empty, lead-in 0.0) in the dump of the timeline objects. No H3 request, prompt or take got a new out-of-date reason, and no section raised an error. The script ran twice before the edits with identical output.
- **Coverage and what it did not cover.** Only project 81 (portrait, 4 scenes) could build the full render plan and the ASS file (version 6 timeline, captions and callouts); project 84 is the only landscape one and has the splits and cards, but its render plan is blocked by missing clips, so its frozen timeline came from the timing plan (`timing_sources`), which has no captions. No project has a lead-in other than 0.0 (the constant `LEAD_IN_S`), and none has a replaced span: a non-empty map is checked only by arithmetic on stand-in numbers (round trip of `to_scene` and `to_take`, the shifts of two spans, the samples), not by a render.
- **For SB-008.** `voice_pieces` places pieces through the map but does not yet cut the take at a replaced span (a piece would still play the take under it), and `_voice_entry` takes `length` from the take as before; `_take_window`'s word test stays in take seconds (presenter windows never cover a bite); `shot_graphics.resolve_for_shot` adds one `shift_s` to every word of a shot, which is wrong for a graphic shot that holds a bite (SB-008 keeps bites out of graphic shots); the callers of `to_scene` in `shot_plans._claim_times` must drop a claim whose words are in a replaced span instead of raising.
- **Checked** (2026-11-21): `ruff check` and `ruff format --check` pass. No API, schema or `DATABASE_STRUCTURE.md` change.
- **Not done by the agent:** the real app was not rebuilt or touched (the image running now does not contain this phase's code; rebuild when no job is running; never `down -v`).

### SB-003 — The capture tool's `video` command

**Status:** Completed (2026-11-21)

**Objective.** The agent can capture the moment a person says a quote: the tool finds it in the captions and downloads only that part of the video.

**Current state.** The tool (`tools/evidence-capture`) has `web` and `pdf` captures, a network guard (`netguard.py`), `report`, `remove` and `validate`. The feasibility check (§2) showed `yt-dlp` works for captions and section downloads, with warnings about YouTube's JavaScript challenge.

**Scope.**
- `TOOL video --claim c4 --evidence e1 --url <youtube address> --quote "<words>" [--near <mm:ss>] [--as-context] --relation ... --tier ... --publisher ... --what-it-says "..." [--recorded YYYY-MM-DD]` (flag names as in `web` and `pdf`; `--recorded` is stored as `source.published`).
- Reads the claim's brief entry; refuses unless the claim is `want: soundbite`, or the agent passes `--as-context`.
- Fetches the video's details and its English caption track (manual captions first, then automatic); finds the quote with a loose match (normalised words, a minimum share of words in order); refuses with the nearest caption lines when it is not found, like `web` does.
- Downloads only the window of §4.5 with `yt-dlp`, re-encoded to start on the first frame asked for, at most 1080p.
- Writes the files and the `video` piece of `result.json` (§4.5) with hashes; `validate` checks them.
- Only `youtube.com` and `youtu.be` addresses; no cookies, no login, no account; a refusal by YouTube (bot check, age gate, private, members-only) becomes a clear message the agent reports as `blocked`.
- **Planning decides:** how `yt-dlp` is pinned and updated (it breaks when YouTube changes); whether to install Deno and allow `yt-dlp`'s remote challenge solver from GitHub (more reliable, but it downloads code at run time); the loose-match rule; the size limit.

**Out of scope.** Searching YouTube (the agent searches); transcription (SB-006); videos that are not on YouTube.

**Dependencies.** None (the contracts in §4.4 and §4.5).

**Expected outcome.** A sound bite claim gets a short, verifiable clip with its captions and source details, made only by the tool.

**Verification criteria.**
- Captures of the two clips of the feasibility check (Georgetown, CNBC) and of one Nvidia quote (Appendix A) pass `validate`; the clip starts within one frame of `window.start_s`.
- A wrong quote is refused with nearby caption lines; a private or removed video is refused with a sentence.
- `validate` fails on a changed file (hash), a window over 90 s and a missing caption file.

**Completion checklist.**
- [x] `video` command, caption search, window download
- [x] Result and `validate`
- [x] Refusals
- [x] `uv` lock updated

**Completion notes** (2026-11-21).
- **New code** in `tools/evidence-capture/src/vision_evidence_capture/`: `youtube.py` (pure helpers: address to video id, caption track choice, `json3` parsing, the loose match, `licence_of`), `video.py` (`capture_video`, `probe_video`, `media_problems`), the `video` subcommand in `cli.py`, `_validate_video` in `validate.py`, `media` and `captions` in `rounds.file_names`, and a refusal in `draw` for a video. `TOOL_VERSION` is now `"2"` and `KINDS` has `video`. The `result.json` of §4.5 is unchanged.
- **yt-dlp** is `yt-dlp[default]` 2026.10.26 in `pyproject.toml` and `uv.lock`, used as a library (Q-S5 interim answer below). It is updated with `uv lock --upgrade-package yt-dlp` when YouTube breaks it. Every call uses one video only, no cookies, no cache, `remote_components` empty, and a logger whose warnings are printed in the capture's notes.
- **The window.** Format `bv*[height<=1080]+ba/b[height<=1080]`, `download_ranges` plus `force_keyframes_at_cuts`, and the ffmpeg output arguments (H.264 `crf 18`, AAC 192k, `+faststart`) given as `external_downloader_args={"ffmpeg_o": [...]}`. **`postprocessor_args` does not reach this ffmpeg** (checked: the clip came out at x264's default `crf 23`); `quiet` must be on or the section download's ffmpeg prints its whole log. Window = quote start minus 15 s to quote end plus 15 s, clamped to the video, at most 90 s (so a quote may run at most 60 s; above 15 s a note says the review will not accept it). The temporary download folder is under the system temp folder and is removed; the tool writes only `e1.mp4`, `e1-captions.json`, `e1.txt` and `result.json` in `results/<claim>/`.
- **Loose match** (the rule that Planning decided). Quote and captions are normalised as in `text.py`, casefolded, and cut into words (letters and digits, apostrophes kept; sound labels such as `[Music]` dropped). A stretch of the captions matches when at least **80 %** of the quote's words are in it in order (`difflib.SequenceMatcher`, stretches of 1.3 times the quote's length plus one word). The quote must have at least 4 words. The best match is used; with several, a note lists their times and `--near` chooses the closest. A refusal lists up to three nearest stretches with their times. `quote` in the result is the matched caption words; `quote_at_s.end` is the start of the next word or the end of its line, whichever is earlier (a first guess only). `validate` finds the quote again in the stored captions within 1 s of `quote_at_s.start`.
- **Captions.** The uploader's English track first; then YouTube's own recognition (`en-orig`, or `en` only when the video's language is English). A machine translation is never used; no usable track is a refusal that suggests `not_found`. `e1-captions.json` holds the `json3` events that overlap the window, unchanged.
- **Licence.** yt-dlp reports a licence only for Creative Commons, so no licence is stored as `standard` (the stricter answer: SB-007 asks for a rights note), Creative Commons as `creative_commons`, any other text as `unknown`. *This rests on how yt-dlp fills `license`; it was `None` for every standard video tried.*
- **Size limit** (Planning decided): `MAX_VIDEO_BYTES` 150 MB (a 40 s 1080p window was 22 MB), `MAX_CAPTIONS_BYTES` 5 MB.
- **`validate`** for a video: plain names, hashes, size limits, `ftyp` in the mp4, JSON captions, `video_id`, `licence`, `upload_date`, the window (inside the video, at most 90 s, `quote_at_s` inside it), `ffprobe` (exactly one H.264 video and one AAC audio stream, duration within 0.5 s of the window, height at most 1080, `video_px` equal to the real size) and the quote in the captions.
- **Q-S5 (JavaScript challenge), interim answer.** No Deno, no remote solver. **Correction to the plan:** `yt-dlp[default]` ships the solver scripts (`yt-dlp-ejs`) but they still need a JavaScript runtime to run, so the warning "No supported JavaScript runtime" stays on every call and is printed in the notes. Every capture below worked without one. Measured on the SIEPR video: with no runtime 78 formats and the warning; with Node (already on the Mac through nvm, `js_runtimes={"node": {}}`) 83 formats, the same heights up to 1080, and no warning. Not switched on: the owner decides after a week of use whether to allow Node (local, no download of code) or install Deno.
- **Checked** (2026-11-21, a throwaway round under `/tmp`, removed afterwards; real YouTube, no cookies): Georgetown (`XnEHpT4cieE`, 720p, 36.8 s), CNBC (`qC8Abk2atrM`, 1080p, 10.8 MB) and the Nvidia SIEPR keynote (`cEg8cOx7UZk`, Appendix A quote 1, matched although the captions have an extra "you know"; `--near` and a `youtu.be` address used; 1080p, 22 MB) all pass `validate`. **Start frame:** frame 0 of the Georgetown clip against frames of a wider download around `window.start_s` gives the best match (PSNR 40.9 dB, neighbours 35 to 37.5 dB) at exactly `window.start_s`, so the clip starts on the frame asked for. Refused with a sentence: a wrong quote (with nearest text and times), a removed video (`blocked` advice), a non-YouTube address, an address that is not one video, a quote under 4 words, an `evidence` claim without `--as-context`, a claim not in the round, a bad `--near`. `validate` fails on a changed mp4 (hash), a window of 95 s, a deleted captions file, a wrong `video_px` and a `quote_at_s` where the captions do not have the quote. `ruff check` and `ruff format --check` pass.
- **Not checked:** a private video, an age gate, a members-only video and a bot check (none was met; those messages come from yt-dlp's wording and are untested), a Creative Commons video, manual captions, and the CNBC quote of the feasibility check (the CNBC clip above is another quote from the same interview). The skill's `install.sh` and docs were not changed (SB-004).

### SB-004 — The research skill for sound bites

**Status:** In Progress (skill written and installed; run in Cursor done; the run in Claude Code is the owner's)

**Objective.** The agent finds the right, original clip, not a retelling.

**Current state.** `tools/evidence-skill/vision-evidence/SKILL.md` and `reference.md` cover web pages and PDFs, with the safety rules that always win.

**Scope.**
- For a `want: soundbite` claim: look for a clip before any page; search YouTube through the web search tool and `site:youtube.com`; prefer the speaker's or event's **official channel** (the company, the university, the conference, the original broadcaster); never an explainer channel retelling the story, a compilation, a re-upload when the original exists, a dubbed or interpreted track, or a host reading the quote.
- Find the recording date (the event's own page, the description) and pass it with `--recorded`; say how it is known in `--what-it-says`.
- Check, from the captions around the quote, that the speaker is not quoting someone else and that the next sentences do not turn the point; say so in `--what-it-says`.
- `not_found` and `blocked` stay good answers; every source looked at and not used is an `--attempt`.
- The safety rules are unchanged. The only new command is `TOOL video`.
- **Planning decides:** the wording; whether the agent may also capture a web page about the same moment (for the description) when the clip is found.

**Out of scope.** Any change to the safety rules or to the import step of the skill.

**Dependencies.** SB-003.

**Expected outcome.** Runs in Cursor and Claude Code capture official clips or say clearly that none was found.

**Verification criteria.** A round with four sound bite claims of Appendix A, run once in Cursor and once in Claude Code: every clip from an official channel or with a reason why not, recording dates given, no explainer channel used.

**Completion checklist.**
- [x] `SKILL.md` and `reference.md`
- [x] Installed with `tools/evidence-skill/install.sh`
- [x] Run in Cursor (2026-11-21)
- [ ] Run in Claude Code (owner)

**Completion notes** (2026-11-21, written before the owner's runs; the phase is not Completed until they are recorded).
- **`SKILL.md`** (`tools/evidence-skill/vision-evidence/`): a new section "Sound bite claims" with seven rules (clip before any page; official footage only, never an explainer or retelling channel, compilation, re-upload, dubbed track or host reading; `TOOL video` with the claim's text as `--quote`; `--recorded` with how the date is known; context check from `e1.txt` and `capture.channel`; an optional web or PDF piece only after the clip search; the summary begins "Clip captured" or "No clip") and the status rules for these claims. The brief's `want` and `speaker` are described; `video` is added to rule 3's list of commands; the table at the end says whether a clip was captured; subagents are told to read "Sound bite claims" in `reference.md` and to be given that section of `SKILL.md` in full. **The safety rules did not change** and `allowed-tools` did not change (the `TOOL` pattern already covers `video`). The Import section is untouched.
- **`reference.md`**: the `video` command with every option; a table of what the tool's messages mean (nearest caption text, several matches, quote over 15 s, `--recorded` later than the upload, automatic captions, blocked advice, a yt-dlp fault, missing ffmpeg); "Finding a sound bite" in eight steps (the event first, search by speaker, event and year, choose by channel, capture, read `e1.txt`, budget of 3 videos per claim and 3 tries per video, the optional page, report); `--tier` for video; five worked examples with invented names (found, only retellings, blocked, page only, context turns the point).
- **Decisions of planning.** The optional web or PDF piece for the description is allowed after the clip search (Q-S4 answered, below). Status for a sound bite claim: `found` = a `supports` clip from an official channel; `partial` = a clip with a stated weakness, or a page without a clip, or a blocked video with a page kept (because `blocked` may not have evidence, `validate` rule); `not_found` and `blocked` as before. Budget: 3 videos per claim. The agent reads the captions of the window only after a capture (the tool reads YouTube's captions; the agent never fetches them), so a wrong moment costs another download of about 30 s.
- **`install.sh`**: warns (does not fail) when `ffmpeg` or `ffprobe` is missing and says `brew install ffmpeg` at the end. Run on 2026-11-21: the installed copy has no `{{TOOL}}` placeholder.
- **For the owner's runs.** Two throwaway rounds, `/tmp/visio-sb004/cursor/` and `/tmp/visio-sb004/claude/`, each with the same version 2 brief (`project.id` 9999, which does not exist) and four sound bite claims of Appendix A (rows 1, 2, 4 and 5). The tool accepts both briefs (`validate` runs and reports "no result yet" for each claim). Open each folder in the tool to be tested, run the skill and say **skip the import**: the import's `KINDS` was `("web", "pdf")` until SB-006 (now it reads `video` too), and there is no project 9999. Afterwards check: `TOOL validate` passes; each clip is from an official channel, or the reason why not is in the result; recording dates are given; no explainer channel was used. Write the findings per row into Appendix A and here, then mark this phase Completed and remove `/tmp/visio-sb004`.
- **Run 1, in Cursor (2026-11-21, by the Cursor agent that also wrote the skill, so not an independent test)** in `/tmp/visio-sb004/cursor` with real YouTube and no import. `validate` passes. Results: **c1** (Appendix A row 1) `found`: SIEPR's own channel (`cEg8cOx7UZk`, 1080p), recorded 2024-03-01 from SIEPR's event page, the quote at 38:18 with a false start, the moderator's next words a new question. **c3** (row 4) `found`: Caltech's own channel (`-qXDdToZHzE`, the full ceremony, 1080p), recorded 2024-06-14; the words are the middle of a longer sentence and the audience laughs just before (flagged in the summary). **c4** (row 5) `partial`: only a re-upload by PodiumVC (`tdXqs_cHi6k`, 720p, uploaded 2024-09-14) of Oracle's earnings call of 2024-09-09; Oracle's own webcast is on its investor site, not YouTube; the spoken words are longer than the script's quote ("By the way, I got dinner" is in the middle). **c2** (row 2) `not_found`: the dishwasher line is only reported in print (Stephen Witt, The New Yorker, 27 Nov 2023, said to a waitress in September 2023); no video was found, and the New Yorker page and the book excerpt could not be captured. No explainer channel was used as evidence; two were listed as attempts.
- **What the run taught.** (1) `--tier`, `--publisher` and `--what-it-says` are fixed before the tool says which channel the video is on, so the agent captured c1 and c4 with a guess and had to capture again; `reference.md` now says to run `video` again with the same id, and never to leave a guess in the text (skill reinstalled). (2) The claim's words are not always the contiguous spoken words (c4; c3 is mid-sentence); the tool's nearest-lines refusal found the real words at once, and the agent put the difference in `--what-it-says`. This matters for SB-005 (a quote may be whole sentences in the script and still not be whole sentences in the speech) and SB-006 (the fidelity class). (3) A recording date was found for all three clips, from an event page or a press release, never from YouTube's upload date. (4) Appendix A row 2 (the dishwasher joke) cannot be a sound bite from what exists online; it needs another clip or must stay narrator-read.
- **Still to do (owner).** The same round in Claude Code (`/tmp/visio-sb004/claude`, tell it to skip the import), then mark this phase Completed and remove `/tmp/visio-sb004`. `/tmp/visio-sb004/cursor` holds Run 1's clips, so the owner can watch them first.
- **Not done by the agent:** the Claude Code run. The skill's Import section still starts the import for a round with a video; since SB-006 that import reads the clip (the agent may run it for a real project; for these throwaway rounds, project 9999 does not exist, so skipping it still holds).

### SB-005 — Marking sound bites and the script rules

**Status:** Completed (2026-11-22)

**Objective.** The owner can turn a quote claim into a sound bite and sees at once whether the script around it will work.

**Current state.** Claims are marked and edited in the story editor (`components/story/EvidenceClaims.tsx`, `api/evidence_claims.py`); GLM's proposals carry `kind_hint`.

**Scope.**
- A "Sound bite" choice and a speaker field on a claim, enabled only when the claim's words are whole sentences inside quotation marks (SB-4).
- The script rules of §4.2 as a pure check on the script and the claim, run on marking and whenever the script changes; warnings shown on the claim, with the offending words.
- GLM's claim proposals may say a quote is a good sound bite (`kind_hint` `quote` is enough; no prompt change unless planning finds one is needed).
- **Planning decides:** the list of content words and filler hand-offs; whether a warning can be dismissed per claim.

**Out of scope.** Rewriting the script for the owner.

**Dependencies.** SB-001.

**Expected outcome.** The owner writes scripts that work whether the clip plays or the narrator reads the quote.

**Verification criteria.**
- The examples of §4.2 give the expected result (blocked, warning or clean).
- Line 95 of the Nvidia script, as written today, cannot be marked (the quote runs into "because…"); the rewrite in Appendix A can, with no warning.
- Standard checks; the browser checked by the owner.

**Completion checklist.**
- [x] Choice and speaker field
- [x] Script rules check
- [x] Warnings in the editor
- [x] Standard checks
- [ ] Owner: the claims panel checked in the browser (after a rebuild; the agent did not touch the real app)

**Completion notes** (2026-11-22).
- **The rules** are `services/soundbite_rules.py`, pure (imports only `number_words` and `speech_chunks.sentences`). `quote_problem(text)` is the blocking rule; `check(script, claim)` returns `SoundbiteCheck(block, warnings, hints)`, each warning `{code, message, words}` with codes `lead_in_incomplete`, `no_attribution`, `parroting`, `filler_hand_off`. Straight and curly double quotes count; single quotes do not.
- **Blocking rule** (on the claim's own text, so it never changes while the claim keeps its place): starts with an opening mark; ends with the closing mark, optionally followed by one of `. ! ? …`; holds no other double quotation mark; its first letter or digit is a capital or a digit; and the quoted words end in `. ! ? …` before the closing mark or right after it. One pair of marks may hold several sentences. Selections are widened to whole words by `snap_to_words`, so the marks and punctuation attached to the words are always in the claim.
- **Warnings.** The lead-in is the words of the quote's sentence before the opening mark (else the sentence before). `lead_in_incomplete`: the lead-in does not end in `: . ! ?`; the message says whether it ends in "that" or a comma. `no_attribution`: no word of the speaker's name (3 letters or more) is in the lead-in or the sentence before it. `parroting`: the lead-in shares **3 or more content words** with the quote (counted anywhere, not as a run: §4.2's wording was changed, because the doc's own bad example only fails this way; words are lowercased tokens of 3 letters or more, not in a stop-word list, with a crude stem for `ing`, `ed`, `es`, `s`). `filler_hand_off`: "had/has/have this to say", "said/says/say the following", "tells/told us more", "here is/here's what", "take a listen", "listen to this", "let's hear". The word lists are constants at the top of the module. **Hint:** a number in the quote (`numbers_in`) says that numbers and facts belong to the narrator; the card also always shows the tip about the sentence after the quote.
- **On read, not stored** (like `words_changed`): `evidence_claims.with_soundbite_rules` adds `soundbite_block` (every claim whose words are in the story), `soundbite_warnings` and `soundbite_hints` (sound bites only) in `state()`. Nothing new is stored, no migration, no change to `DATABASE_STRUCTURE.md`. `update_claim` (PATCH `want`) refuses with the block sentence (422) whenever the result would be a sound bite, including a change of speaker on one already broken; switching to `evidence` is always allowed. The API has `SoundbiteWarningOut` and the three fields on `EvidenceClaimOut` (`schema.d.ts` regenerated from the app's own OpenAPI document).
- **Planning decisions (owner's).** No dismissal of warnings (nothing stored). A sound bite that breaks the blocking rule stays a sound bite, shows a red alert, and `evidence_rounds.pending_reasons` adds a sentence so the brief is refused (and the step waits) until the story is fixed or the claim is made ordinary evidence again. No change to GLM's prompt.
- **What can break a sound bite.** The rule depends only on the claim's own words, so an edit of the story cannot break it: an edit that changes the words makes the claim `words_changed` (already refused by the brief), and one that changes the lead-in only changes the warnings. The case the new brief refusal covers is **a sound bite made before this phase** (SB-001 did not check the quote). It was verified by writing such a claim into a throwaway database.
- **UI.** `components/story/SoundbiteControls.tsx`, shown on every kept claim whose words are in the story: "Who says it" and "Make sound bite" (disabled while the speaker is empty or the quote is blocked; the block sentence is shown for claims of kind Quote and as the button's title), or for a sound bite: a "Sound bite" badge in the card header, an editable speaker, "Make ordinary evidence", the red alert, the warnings with their words in quotation marks, the hints and the tip. A GLM proposal that is not yet kept does not show the controls.
- **Checked** (2026-11-22). A one-off script on `check` gave: §4.2 "not replaceable" blocked; the "good" example clean; "Huang said that" the lead-in warning; "said," the comma warning; "He wished them pain and suffering:" the parroting warning (wished, pain, suffering); "had this to say" the filler warning; a number in a quote the hint. Nvidia line 95 as written today (the quote up to the comma) is blocked; line 97 as written today is blocked both ways (the part up to the comma, and "there are also no competitors." starting in lower case); the Appendix A rewrite of line 95 with speaker Jensen Huang is clean. Through the app on a throwaway `DATA_DIR` migrated to `0100`: PATCH to a sound bite on today's line 95 gave 422 with the block sentence; the rewrite was stored with no block, warnings or hints; changing "wish:" to "wish that" in the story gave the lead-in warning; a legacy sound bite on "Pain and suffering." showed the block, `pending` and the refusal of the brief carried the new sentence, and `want: evidence` cleared both. `ruff check`, `ruff format --check`, `eslint` and `tsc` pass. **Not checked:** the panel in a browser (owner), and the warnings on every kind of script beyond these examples (the stop words and stems are crude: a lead-in such as "doses" against "dose" does not count as shared).
- **Not done by the agent:** the real app was not rebuilt or touched.

### SB-006 — Importing clips: transcription, fidelity, trim, flags

**Status:** Completed (2026-11-22)

**Objective.** Every imported clip comes with the words the app heard in it, how well they match the quote, a proposed trim and its flags.

**Current state.** `evidence_import.py` and `evidence_checks.py` check `web` and `pdf`. `time_speech_words` is the pattern for a GPU transcription job. **Parakeet on clip audio (keynote rooms, interviews, music beds) has not been tried** (§2).

**Scope.**
- Import of `video` pieces with the checks of §4.6 (media, files, hashes) and the copy into storage under generated names (EV-7).
- The transcription job on each usable clip's audio; its result stored; the claim's words aligned to it.
- The fidelity class; the proposed in and out points (§4.7), snapped to the quietest point using the audio itself, not only the word times; the flags of §4.6.
- A first check on five real clips of different kinds that Parakeet's words and times are good enough. **If they are not, swap or add a model before building on it** (the transcriber is a provider: another model or a forced aligner can sit behind the same job).
- **Planning decides:** the fidelity thresholds; how the quietest point is found (energy over 10 ms frames is the simple choice); the flag word lists; what happens when transcription fails (the piece waits, or is unusable with a sentence).

**Out of scope.** The review screen (SB-007); diarisation and forced alignment (SB-014).

**Dependencies.** SB-001, SB-003.

**Expected outcome.** The review can show, for each clip, what was really said, how it compares with the script, and where the cut would be.

**Verification criteria.**
- The clips of SB-003's verification import with the right fidelity class (one deliberately `near`, one `mismatch` made with a wrong quote).
- Proposed in and out points fall in silence when listened to, for at least four of five clips; the fifth, if not, is flagged.
- A tampered file and an over-long window are unusable with their reasons.
- Standard checks.

**Completion checklist.**
- [x] Import and checks of `video`
- [x] Transcription job
- [x] Fidelity, trim, flags
- [x] Parakeet check on real clips (result in the notes)
- [x] Standard checks

**Completion notes.** _Written 2026-11-22._

- **What was built.** (1) *Import* (`evidence_checks.py`, `evidence_import.py`): `video` is a kind with the files `media` (mp4, at most 150 MB), `captions` (at most 5 MB) and `context_text`; the checks of the capture (video id, channel, upload date, licence, a window of at most 90 s, `quote_at_s` inside it), then, for a piece that passed, ffprobe (h264, a sound track, length within 0.5 s of the window, at most 1080 px, `video_px`) and a full decode. Web and pdf checks and their `item_key` are unchanged. (2) *Job* `transcribe_evidence_clip` (`jobs/transcribe_evidence_clip.py`, a `TimeSpeechWordsHandler` subclass: GPU, `resume`): the import queues one for each usable clip of a sound bite claim in its own transaction and nudges the dispatcher; the clip's sound goes to Parakeet as mono 16 kHz WAV; a clip with the same `video_sha256` in the project reuses the heard words and sends nothing. (3) *Analysis* (`services/soundbite_analysis.py`, pure): the claim's words are found among the heard words (contractions written out, filler dropped, `difflib` over words, stretches of 0.7 to 1.3 times the quote's length, the captions' time as the tie-break); the class is `exact` (all words), `near` (at least 85 % matched and at most max(2, 15 %) words differ), `paraphrase` (at least 50 %) or `mismatch`; the trim puts each point at the quietest 10 ms frame (smoothed over 3) next to the edge word, inside 0.5 s before the first word and 0.15 to 0.4 s after the last, never within 80 ms of a neighbouring word, and marks it `clean` only when the frame is quiet (the higher of 20 dB under the quote's median level and 6 dB over the clip's room tone, never less than 10 dB under it); the flags are in `DATABASE_STRUCTURE.md` Section 5. (4) *Review*: a clip is shown read-only (`soundbite` on the review item, the "Sound bite clip" panel in `EvidenceReview.tsx`: video, heard words, class, differences, proposed cut, flags, and "Transcribe again" after a failure). The numbers above are starting values, not tuned on real speech.
- **Decisions.** (1) **A failed transcription leaves the piece usable**, shown as "Transcription failed" with the reason; "Transcribe again" queues a new job (`POST .../review/items/{item_key}/transcribe`). SB-007 will not accept a clip with no heard words. (2) **`paraphrase` and `mismatch` do not make the piece unusable** (this changes §4.6 check 3): the class is stored and shown, `usable` stays the result of the import checks, and SB-007 refuses to accept the two lower classes. Reason: the owner can still see what was said, and the piece cannot be kept as context unless it stays a normal item. (3) **Until SB-007 a clip has no verdict**: it is left out of the keys a decision may name (a decision naming one is refused, 422) and does not count toward a claim being decided. (4) The in and out points are stored as proposals in seconds of the downloaded window; the owner's trim is SB-007's.
- **Checked** (2026-11-22). On a throwaway `DATA_DIR` migrated to `0100`, with the real app in-process, a project with two sound bite claims, the brief written through the API and the two real clips of this phase's round (Costco: Sinegal's hot dog and Jelinek's margins) copied into its `results/` folder, with the GPU server replaced by a fake that returned words made by the script: the import accepted both clips and queued two jobs; a clip given the claim's words was `exact`, one given other words `mismatch`; the review gave both with the video, trim and flags (`date_after_upload` for the 2019 upload of a 2024 date, `length`, `reported_speech`); a verdict on a clip was refused (422); retrying a clip that has its words was refused (422); a second import of the same files reused the heard words (no upload) and kept the `item_key`; a clip with changed bytes was unusable ("does not match its recorded SHA-256"), and so was a window of 120 s ("the limit is 90 s"); with the fake server refusing the upload, both clips showed "failed" and stayed usable; "Transcribe again" gave 202, a second one while it ran gave 409, and the clip became `done`. `ruff check`, `ruff format --check`, `eslint` and `tsc -b` pass; `schema.d.ts` was generated from the app's own OpenAPI document. **Not checked:** the panel in a browser (owner), the upload to the real server for a clip (the code is the parent's, which `time_speech_words` uses; the check below is separate), and anything of how Parakeet hears real clips.
- **Parakeet check on real clips** (2026-11-22, the instruction to implement was the go-ahead for the five calls; the first one had waited in the cluster queue for hours and ran later). Five clips of different kinds went through the real transcription endpoint (about 25 s each end to end once the cluster ran them), and the real analysis ran on the real words and audio:

  | Clip | Words | Class | Trim edges (in / out) |
  |---|---|---|---|
  | SIEPR keynote (Huang, applause) | right, including the false start "I I wish upon you, you know, ample" | `near` (100 %, "you know" added) | not clean / not clean: the previous word touches the first, applause starts right after the last |
  | Caltech commencement (Huang, laughter) | right | `exact` | not clean / not clean: the quote is mid-sentence, laughter follows |
  | Oracle earnings call (Ellison, re-upload) | right, including "Please take our money." said twice | `paraphrase` (75 %): the script's "no, take more of it" is not said next to it | clean / not clean: the next word touches |
  | Costco (Sinegal, Georgetown) | right, fillers ("uh") written out | `exact` | not clean (mid-sentence "and over") / clean |
  | Costco (Jelinek, CNBC) | right | `exact` | clean / clean |

  **Judgement.** The **words are good enough to build on**: no wrong word in the quotes, the classes are the ones a listener would give, and the Oracle result is a true finding (the quote is not contiguous speech; the same as SB-004's run). **The word times are not exact**: Parakeet gives one word's end as the next word's start (no gap in continuous speech), and by the energy of the audio an edge is off by about 0.1 s in most places and by 0.2 to 0.3 s in two (Oracle's first word is stated 0.3 s before the speech begins after a long pause; SIEPR's about 0.2 s late). That is why the cut is searched in the audio and not taken from the word times, and it is why four of ten edges are clean. **No model is swapped.** A forced aligner (SB-014) would sharpen the edges later.
  **Tuned from this check.** (1) "Quiet" was 20 dB under the speech, which no real pause met in a noisy room (the Jelinek pause is only 13 dB under the speech and at the room tone); it is now the higher of 20 dB under the speech and 6 dB over the clip's room tone (10th percentile of the levels), but never less than 10 dB under the speech. (2) An out point may sit 80 ms after the last word when the gap to the next word is too short for 150 ms (the Sinegal pause is 160 ms, at the room tone). After both changes the same throwaway verification above passed again (59 checks). **Not met as written:** "in and out points fall in silence for at least four of five clips". By the audio's levels only the Jelinek clip has two clean edges; the other four have at least one edge that is not clean, and each of those is marked not clean and flagged for the review to change, as §4.6 asks (mid-sentence quotes, applause or laughter at the end, and words that touch are the causes). I did not listen to the cuts; **the owner listened to the five proposed cuts on 2026-11-22 and approved them** (the "clean" and "not clean" marks were not changed). The owner's ears decide the rest in SB-007. The throwaway folder `/tmp/visio-sb006` was removed.
- **Not done by the agent:** the real app was not rebuilt or touched; rebuild it with `docker compose up --build -d` (never `down -v`) to apply this phase.

### SB-007 — The review screen for sound bites

**Status:** Completed (2026-11-22). **Amended by SB-016:** the owner no longer types or ticks anything for a clip; the trim, lower third, date, flags and rights note below are now filled in by the app, and the owner only accepts or rejects.

**Objective.** The owner can judge a clip as a journalist would before accepting it.

**Current state.** `EvidenceReview.tsx` shows web and PDF pieces with accept, reject, show and order (EVD-007).

**Scope.**
- A player for the downloaded window with the proposed clip marked; buttons to play the clip alone and with its context.
- The heard words, with the quote's words marked and the differences from the script shown (the fidelity class).
- Trim on word boundaries: move the start or the end word by word; the trimmed length shown, with the 3–15 s limits.
- Fields for the lower third, filled from the capture: name (the claim's speaker), role at the time, venue, month and year. The recording date must be confirmed.
- The flags, each acknowledged before the clip can be accepted; a rights note required for a `standard` or `unknown` licence.
- Accept, reject, show, order, as for other pieces.
- **Planning decides:** whether the player uses the stored clip file directly (an HTML video with start and end times is enough; no render).

**Out of scope.** A rendered preview with the lower third (SB-009 adds it to the same card).

**Dependencies.** SB-006.

**Expected outcome.** Every accepted clip has a confirmed speaker, date, trim and rationale.

**Verification criteria.** On a throwaway backend with the clips of SB-006: trimming, flags, required fields and acceptance behave as described; a clip with an unacknowledged flag or no confirmed date cannot be accepted. The owner opens the screen.

**Completion checklist.**
- [x] Player and words
- [x] Trim
- [x] Lower-third fields, date, flags, rights note
- [x] Standard checks
- [ ] Owner: the review screen opened in the browser (after a rebuild; the agent did not touch the real app)

**Completion notes** (2026-11-22).
- **Decisions of planning (owner's).** (1) Edits of a clip (cut, lower third, date, flags, rights note) are saved **only with Accept**; for an accepted clip a "Save changes" button stores them, and Reject discards them. This keeps the rule that `items` lists only pieces that have a verdict. (2) "Play with context" plays 5 s before the cut and 5 s after it (`CONTEXT_S` in `SoundbitePlayer.tsx`); the video's own controls give the whole window. (3) The player is an HTML `<video>` on the stored window with a bar marking the quote (yellow) and the cut (green); no render. It pauses at the end of a stretch by reading the time on every frame (`timeupdate` is too coarse for a cut).
- **The cut is found by the server.** The browser sends only `first_word` and `last_word` (positions in `heard_words.words`), never times. `soundbite_clips.trim_for` decodes the clip's audio and runs `soundbite_analysis.propose_trim` for those words, so every cut sits at the quietest point next to them, as the proposed one does (SB-006 showed that Parakeet's word times alone would cut into words). The same function serves `GET .../review/items/{item_key}/trim` (the screen's "Start earlier / later, End earlier / later") and the save, which reuses the stored cut when the words did not change. A cut tried in the review for the proposed words equals the proposed cut exactly.
- **Rules for accepting** (`evidence_review.check_clip`, pure, with `ClipFacts` read from the item and the brief): heard words exist; fidelity `exact` or `near`; the cut is 3 to 15 s (a warning above 12 s, from `WARN_CLIP_S`); speaker, role and venue are not blank, printable and not too long (100, 80, 80); the recording date is a real `YYYY-MM-DD`, not in the future and not later than the upload date; every asked-for flag is ticked; a rights note (at most 300 characters) unless the licence is `creative_commons`. Showing: only an accepted clip; one clip per claim and then nothing else; a video of a claim that is not a sound bite (context) can be accepted or rejected but never shown, and a `soundbite` object on it, on a rejected clip or on a web or pdf piece is refused. A usable `video` piece now needs a verdict like any other piece before its claim is decided (SB-006 had left it out).
- **Change to the plan (flags).** The flags to tick are the stored ones **minus** `length`, `date_missing` and `date_after_upload`, plus `admission_words` worked out again for the owner's cut. The plan named only `length` and `admission_words`; the two date flags would otherwise have no way to be resolved (the owner's confirmed date, which must be a real date not later than the upload, replaces them), so they are shown as text but not ticked. The flags that depend on the cut moved into pure functions (`length_flag`, `admission_flag`, `trim_flags` in `soundbite_analysis.py`; `flags()` gives the same output in the same order as before).
- **Stored shape.** All thirteen fields in a fixed order (`SOUNDBITE_FIELDS`), including `first_word`, `last_word`, `in_clean` and `out_clean` that the plan added to SB-001's shape; `music_drop` is stored `false` (SB-009 adds its switch). Only the asked-for flag codes are kept in `acknowledged_flags`. Entries of pieces that are not accepted clips are byte for byte as before. `DATABASE_STRUCTURE.md` has the shape and the rules.
- **API.** `ItemVerdictIn.soundbite` (`SoundbiteDecisionIn`: words and fields; no times), `SoundbiteOut.decision` (what is saved), `want` and `speaker` on each review claim, `acknowledge` on each flag, and `GET .../review/items/{item_key}/trim`. `schema.d.ts` was regenerated from the app's own OpenAPI document; it differs only by these additions.
- **Screen.** `SoundbiteClipPanel.tsx` is the review (words with the quote marked and the cut underlined, word-by-word trim buttons, "Back to the proposed cut", the cut's length and whether each edge is quiet, name, role, venue, date with a confirmation, flags to tick, rights note, Accept or Save changes, Reject, and a list of what is still missing); `SoundbitePlayer.tsx` is the player. `EvidenceReview.tsx` sends an accepted clip's saved details back with every decision (a PUT replaces the whole claim), shows a clip alone, never shows a web page or PDF beside a shown clip, and says that the narrator reads the quote when "No proof on screen" is set on a sound bite claim.
- **Nothing reaches the cut plan yet.** `shown_claims` leaves `video` pieces out, so cards, source lines and shots are as before until SB-008, which reads the accepted clips and their cuts from `evidence_review.content`. An accepted clip is already listed (with its source address) in the description's Sources section by `youtube_sources`; the timestamped `?t=` link is SB-009's.
- **Checked** (2026-11-22, a throwaway `DATA_DIR` migrated to `0100` and the real app in-process through its API; removed afterwards). Setup: a project with three sound bite claims and one plain claim, the real clips of SB-004's run (SIEPR, Caltech, Oracle; the Caltech clip also as a context video of the plain claim), imported through `make_import`, with heard words made by the script (the GPU server was not used; the audio was real, the word times were made up, so the cuts prove the rules, not the sound). 67 checks passed, among them: the trim for the proposed words equals the stored proposed cut; moving the start word earlier moves the in point back and the end word later moves the out point on; out-of-range words and an unknown item give 422; Accept is refused (422, one sentence) for no details, a blank speaker, role or venue, a control character, no, badly formed, impossible, future or too-late date, no rights note on a standard licence, a one-word cut (under 3 s), words out of range, a `mismatch` clip, details on a rejected clip or a context video, a context video shown, a unticked flag; an extra unknown flag code is dropped; the decision stores the cut the preview gave; sending the same decision again, or the saved decision as the browser sends it back, stores no new version; a wider cut stores a new cut and going back restores it; a rejected clip with "no proof" and a context video both decide their claims and "Review done" works; the stored `items` entry has the thirteen fields in order and none for the rejected or context pieces; `shown_claims` is empty; a stored clip whose last word is out of range reads as undecided. Pure checks for what the data could not reach: a cut over 15 s and under 3 s refused, 13 s accepted, `admission_words` must be ticked only when the cut holds the phrase on a sensitive script, no note under Creative Commons, two clips shown, a clip shown beside a context video or another piece, no heard words, a `paraphrase` clip. `ruff check`, `ruff format --check` (backend), `eslint` and `tsc -b` (frontend) pass.
- **Not checked.** The screen in a browser (owner): the player's buttons and its pause at the end of a stretch, the marker bar, the layout of the fields, and how "what is still missing" reads. The cut's audio was not listened to (made-up word times). A project with no clips was not compared answer by answer with the old code; by construction its decisions have no `soundbite` key and `ClipFacts` are built only for `video` pieces. The context-only video path was checked only through the API.
- **Not done by the agent:** the real app was not rebuilt or touched; rebuild with `docker compose up --build -d` (never `down -v`) to apply this phase.

### SB-008 — Sound bite shots in the cut plan and the timeline

**Status:** Completed (2026-11-22)

**Objective.** Each accepted sound bite gets its own shot on the quote's words, and the timeline gives that shot the clip's length.

**Current state.** The cut planner plans `evidence` shots from claims mapped onto the take's words, with code checks (EVD-009). Cards and source lines are placed by code on read (EVD-011, EVD-012). The time mapping exists with empty replaced spans (SB-002).

**Scope.**
- A new shot type, `soundbite`, drawn (never H3), from the cut before the quote's first word to the cut after its last. **Planning decides** whether the planner is told it as a fixed shot (and `check_answer` refuses any other placement) or code splits the planned shot after the answer; fixed in the request is the simpler to check.
- The mapping's replaced spans filled from the plan's `soundbite` shots and the accepted clips' trimmed lengths (§4.7).
- Everything that reads times follows: scene totals and story offsets; captions (the quote's narrator captions dropped); callouts on the quote's words dropped with a warning; evidence shots, cards and source lines never over a sound bite; graphic shots never cover a quote that is a sound bite.
- The plan is out of date when a sound bite is accepted, rejected or no longer shown; a new trim changes only the timeline (and so the scene render and the music placement), not the plan.
- **Planning decides:** what happens when the quote's words are inside a graphic shot the owner suggested (the sound bite should win).

**Out of scope.** The clip's sound, picture and overlay in the render (SB-009).

**Dependencies.** SB-002, SB-007.

**Expected outcome.** A frozen timeline in which the narration stops for exactly the clip's length and everything after it moves.

**Verification criteria.**
- On a sample take with two sound bites (one longer, one shorter than the narrator's reading): the scene length changes by the sum of the differences; every caption, callout, card and shot after each bite moves by the right amount; presenter windows in the take are unchanged.
- A project with no sound bites gives the identical timeline (SB-002's check, again).
- Standard checks.

**Completion checklist.**
- [x] `soundbite` shot type and planner rule
- [x] Replaced spans in the mapping
- [x] Captions, callouts, evidence, graphics
- [x] Out-of-date rules
- [x] Standard checks
- [ ] Identity check of a project without sound bites on a snapshot of the real database (asked of the owner first; not run by the agent)

**Completion notes** (2026-11-22).
- **Decisions of planning (owner's).** (1) **The bite's length is exactly the accepted cut** `out_s - in_s`, rounded to whole frames at 24 fps (`frame_time`); SB-009 only fades inside it and never changes the timeline. (2) **The planner is told each bite as a fixed shot** and `check_answer` refuses any other placement; code does not split a planned shot afterwards.
- **What was built.** `evidence_review.shown_soundbites` (same gate as `shown_claims`; accepted, shown `video` clips of sound bite claims, with the cut's length) feeds `shot_plans._prepare`, which adds `take["soundbites"]` (each quote's word positions; `[]` when the quote is not one unbroken run in the take, overlaps an earlier bite or runs past the scene) and `inputs.soundbites_sha256`. `cut_planning_writer` adds the type `soundbite` (only known when the take has a bite), the `SOUND BITES (JSON)` block, the `soundbite_claim` mark on each quote word, `_check_soundbites` and `content.soundbites`. `scene_timeline.SOUNDBITE_SHOT_TYPE` is in `DRAWN_SHOT_TYPES`, so `shot_definitions`, `music_cues` and `shot_continuity_writer` treat it as a drawn shot with no further change. `shot_plans._take_map_of` builds the map's replaced spans from the plan's `soundbite` shots and the clips' lengths (a bite whose clip is not current gets the narrator's own length, so the timeline never fails). `take_map.place_s` puts a time that falls inside a replaced span at the same share of the clip window and never raises; `is_word_replaced` and `replaced_take_samples` are the other additions; `elapsed_s` keeps the old formula when no time is inside a span.
- **Everything that reads times follows.** Scene totals, story offsets, units, captions, callouts, evidence cards and source lines go through the map. Evidence claims on a quote that is a sound bite are `on_soundbite` and get no evidence shot, card or source line; a graphic suggestion on bite words loses those words (and says why when none are left), so a graphic shot is never planned over a quote. A callout that starts inside a bite is dropped with a warning (`callout_render.resolve(..., bites=)`, and the cut-plan split in `_split_shots`); no callout shows over a bite either. The narrator's words under a bite are left out of the captions (warning `soundbite_captions_dropped`; callouts still match against the full words).
- **The scene render.** A bite shot is a placeholder of the clip's length ("Sound bite clip not made yet") that carries `soundbite {claim_id, item_key, seconds}`; a full render is refused while a scene has one ("These sound bite shots have no clip yet"). `voice_pieces` cuts the take at every replaced span: no piece plays any of it, and the pieces beside it fade over 10 ms (`BITE_EDGE_FADE_S`, inside the take, never into the clip; SB-009 may change it) with their start moved by the clips before them; without a bite the pieces are the same as before. A scene render goes out of date when a bite's clip or length changed ("... plays a clip that was trimmed again since this video was made."). The frozen timeline is still version 6 (the new key is only present for a bite).
- **Out-of-date rules.** The plan is out of date when a bite is accepted, rejected, no longer shown, or its item or words change (`inputs.soundbites_sha256`, "The sound bites of this scene changed since these shots were planned."). A new trim changes only the timeline, so the plan stays current and the scene render goes out of date.
- **API and screen.** `"soundbite"` is in the six `ShotType` literals; `ShotSoundbiteOut` on `ShotOut` and `soundbites` on the plan entry; `schema.d.ts` regenerated from the app's own OpenAPI document (only these additions); the plans panel lists each quote left to the narrator with the reason; `SHOT_TYPE.soundbite` is labelled "Sound bite" and cannot be chosen when editing a shot.
- **Known limitation.** The shot after a bite cannot be merged into another, so a bite followed by a very short final sentence can make a plan fail the minimum shot length check; the plan is then refused with that reason (the planner may succeed on a retry; otherwise the quote's place in the story has to change).
- **Checked** (2026-11-22; throwaway scripts on a throwaway `DATA_DIR`, removed afterwards; no real data touched). On a take of 30 s with two bites (4 s and 6 s clips for cuts of 4 s each): the planner accepts the correct answer and refuses a plan with no bite shot, a bite shot on the wrong word, a late next shot, two shots for one bite, and the type itself when the take has no bite; the scene is 2.0 s longer, exactly the sum of the shifts, every later shot moves by the right amount, a bite shot is exactly its clip's length, there are no timeline problems; 22 of 30 words of the unit remain in the captions; the voice pieces leave out both bites exactly, have the 10 ms fades beside them and start where the timeline says; a scene render plan with two bites has the bite entries, both warnings and the full render's refusal; with no replaced span `voice_pieces` gives the old pieces. `ruff check`, `ruff format --check` (backend), `eslint` and `tsc -b` (frontend) pass.
- **Not checked.** (1) The identity check of a project with no sound bites on a snapshot of the real database (asked of the owner; not run). By construction no new key, hash input or timeline value appears without a bite. (2) `shot_plans._prepare` and the out-of-date reads were checked by reading, not run against a database with accepted clips; nor were a real planner call (the model's answer to the new block) or `callout_render.resolve` with a bite. (3) The planning screen in a browser (the new "left to the narrator" lines).
- **Not done by the agent:** the real app was not rebuilt or touched; rebuild with `docker compose up --build -d` (never `down -v`) to apply this phase. SB-009 will find a `soundbite` shot with no clip and give it its picture and sound.

### SB-009 — The sound bite in the render

**Status:** Completed (2026-11-22)

**Objective.** The viewer sees and hears the real person, cleanly, with name, date and source.

**Current state.** A presenter shot on its clip's own voice is mixed with a crossfade and gain match (`clip_audio`, `voice_match_gain`); music ducks under `speech_spans`; motion overlays are laid over shots; `youtube_sources` writes the Sources section.

**Scope.**
- The trimmed clip made at render size by the `evidence_clips` step (an `evidence_clip` with `purpose` `soundbite`): cut on the accepted in and out points, picture lead and room-tone tails of §4.7, static gain to the narrator, short fades; never a speed, pitch or word change. Portrait: the 16:9 window on a blurred copy.
- In the render: the take pieces before and after the bite (from the mapping), the clip with its own sound in between, voices never overlapping.
- The music ducks under the bite at the deeper level; the per-bite music drop (off by default) as a review option; the music placement takes the bite span as speech.
- The bite's captions from its heard words, in the speaker's colour, upright.
- The lower third and the source credit drawn by the motion service as a transparent overlay (like an evidence card), timed as in §4.7; a rendered preview button on the review card.
- The Sources section of the description: the clip's address with its start time (`?t=`).
- **Planning decides:** the speaker colours; the overlay's look (it should follow the graphic theme's accent, like evidence clips); the loudness measure used for the gain match.

**Out of scope.** Face tracking (SB-013); a quote card for the fallback (SB-012).

**Dependencies.** SB-008.

**Expected outcome.** A rendered explainer in which each sound bite plays seamlessly, at the narrator's loudness, with its lower third and captions.

**Verification criteria.**
- A scene render with two sound bites in landscape and portrait: no overlap of voices, no jump in loudness (measured within ±1 LU), the music under the bite at least 20 dB below its speech, the lower third readable and gone before the last words, captions in the speaker colour.
- The description has the timestamped link.
- A full render refuses with a sentence when a sound bite's clip is missing.
- Standard checks, `npm run typecheck` in `motion/`.

**Completion checklist.**
- [x] Trimmed clip, gain, fades, portrait framing
- [x] Render audio and music
- [x] Captions
- [x] Overlay and preview
- [x] Description link
- [x] Standard checks
- [ ] Identity check of a project without sound bites on a snapshot of the real database (asked of the owner first; not run by the agent)

**Completion notes** (2026-11-22).
- **Decisions of planning (owner's).** (1) Speaker colours come from a small fixed palette (`SPEAKER_PALETTE`: `#5CE1E6`, `#7CFC9A`, `#FFB347`, `#FF8AD8`), given to each speaker by first appearance in the story. (2) A bite's captions show the whole group in the speaker's colour, with no word highlight.
- **The clip.** No migration and no new job type: `render_evidence_clip` also makes `purpose` `soundbite` clips (and the review's rendered preview, `purpose` `preview` of a `video` piece). `evidence_clips` keys a clip by its look (the item, the cut, the lower third and credit lines, size, accent), so a clip is made again only when one of those changes; its status is worked out on read. The job cuts the window on the accepted `in_s` and `out_s` (a whole number of frames at 24 fps), fits it to the render size (`full` for a 16:9 source, `fitted` over a blurred, darkened copy for portrait, a low resolution or a different aspect, `soundbite_render.compose_graph`), lays the motion service's transparent overlay (`SoundbiteOverlay`: lower third and source credit, ProRes 4444 on `/renders`, `engine` `soundbite_overlay`) over it and keeps the clip's own sound (stereo 48 kHz). Never a speed, pitch or word change. The lower third comes in 0.4 s after the start, is held 5 s and is gone 0.3 s before the last word (at least 1.5 s); the credit ("Video: channel") stays for the whole clip. The overlay takes the graphic theme's accent.
- **The render.** A bite shot is no longer a placeholder: it carries the clip's file, `has_audio` and `soundbite {clip_id, claim_id, item_key, seconds, music_drop, take_window}`; a full render is refused (one sentence) only when a clip is missing or out of date. The clip is played at its own sound with a static gain against the narrator's speech over `take_window` (`voice_match_gain`, at most `BITE_MAX_BOOST_DB` = 12 dB, 20 ms fades, no duck); the scene render's levels record has the clip id. The frozen timeline is still version 6: the new keys (the bite shot's `soundbite`, `bite_ducks` on the music sounds, a group's `colour`, the bite constants) are only written when a bite exists, and the constants have defaults when read, so no timeline of a project without a bite changes.
- **Music.** Under a bite the music is lowered by a separate, deeper duck of -26 dB (attack 0.2 s, release 0.45 s), or, with the bite's `music_drop`, by -90 dB (attack 0.5 s, release 0.6 s). The normal duck is not changed, so the two can add up under a bite (the music is then even lower). `music_placement` counts the bite as speech and no longer counts the take's silences inside a replaced span. A full render warns when a story has more than 3 drops per 10 minutes (`soundbite_music_drops`). The review card has the switch (`music_drop` in the decision, off by default).
- **Captions.** A bite's caption units come from the clip's heard words; `CaptionGroup` and `TimedUnit` have an optional `colour` (written and read only when set). ASS writes one event for the whole group with `{\c}` in that colour; YTT has one pen for each speaker colour; SRT is unchanged. The narrator's captions are as before.
- **Out of date.** A scene or story render is out of date when a bite's clip changed (a new cut, lower third or accent) or its `music_drop` changed. `music_drop` is not part of the clip's look and not part of the plan's fingerprint, so neither goes stale for it. The pipeline's `evidence_clips` step has one target for each bite (`soundbite:{scene}/{shot}`) and starts the clip job.
- **Description.** `youtube_sources` gives an accepted clip's address as `https://www.youtube.com/watch?v=<id>&t=<n>s` (`n` is the cut's start in the video, from the window's start and `in_s`); context videos get the link of their quote.
- **API and screen.** `SoundbiteDecisionIn.music_drop`; an accepted clip has a rendered preview on its card in the review; `schema.d.ts` regenerated from the app's own OpenAPI document.
- **Checked** (2026-11-22; throwaway scripts in `/tmp` with a throwaway motion service on port 18090; no real data touched). Through the real `_render_soundbite` with a made-up 1280x720 source (a tone and the test pattern): landscape and portrait clips of exactly 102 frames at 24 fps, both streams 4.25 s long, the lower third present at 1.5 s and gone at 3.9 s, the credit throughout; portrait is `fitted` over the blurred copy, landscape `full`; the preview is an h264/aac file of the same length. The music duck filter on a 1 kHz tone: 26.0 dB lower inside the window for the duck, 69.9 dB for the drop (at least 20 dB asked). The render plan with a bite: the right entry, `bite_ducks` for both variants, the take pieces leave the replaced gap exactly, `parse_timeline` reads it back, a full render with a missing clip is refused with one sentence and a scene render shows "Sound bite clip not made yet"; ASS has the colour tag, YTT three pens; a timeline without a bite has none of the new keys. `ruff check`, `ruff format --check` (backend), `eslint` and `tsc -b` (frontend) and `npm run typecheck` (motion) pass.
- **Not checked.** (1) The identity check of a project with no sound bites on a snapshot of the real database (asked of the owner; not run). (2) The loudness match within ±1 LU and a whole scene render with two bites were not run on real media (the gain comes from the same `voice_match_gain` as presenter clips; the clip job measured the made-up source, not a real speech). (3) The review screen's switch and preview in a browser; the description's link against a real project; a real planner call.
- **For the owner.** Rebuild with `docker compose up --build -d` (never `down -v`) so the motion service has the new composition; make the bite's clip in the pipeline, listen to each bite in a scene render (levels, the edges, the music under it), and open the preview on the review card. Known small things: at a frame rate other than 24 the clip may differ from its slot by up to half a frame; the voice duck and the bite duck add up.

### SB-010 — The Nvidia explainer end to end (owner)

**Status:** Not Started

**Objective.** Make the Nvidia explainer with three or four sound bites and judge the feature.

**How:**
1. Rewrite the quotes chosen from Appendix A to follow §4.2; mark them as sound bites.
2. Run the pipeline; research with Cursor or Claude; import; review every clip with its context.
3. Render once in landscape. Before publishing, upload privately to see whether Content ID claims any clip.

**Judge:**
- Does each bite feel like part of the video, or like a jump? Is the narrator's lead-in natural with the quote gone?
- Are the cuts clean at both ends? Did any edge include another voice?
- Did the fidelity class and the flags help, or get in the way?
- How long did research and review take per clip?
- Did Content ID claim anything?

**Dependencies.** SB-004, SB-005, SB-009.

**Result (owner fills in):** _Not started._

### SB-011 — Insert mode: cold open, montage, back-ID (later)

**Status:** Deferred

A clip that plays where the narrator says nothing: a cold open before the title, two or three clips back to back, or a clip followed by the narrator naming the speaker. Needs a script marker with no narrator words to replace, and the mapping's spans with a zero-length take span.

### SB-012 — A quote card for the narrator's fallback (later)

**Status:** Deferred

When a sound bite claim has no accepted clip, the narrator reads the quote; an on-screen card shows it in quotation marks with the speaker, venue and year.

### SB-013 — Face tracking for portrait (later)

**Status:** Deferred

A smoothed crop that follows the speaker's face instead of a window on a blurred copy.

### SB-014 — Sharper edges: forced alignment and speaker change (later)

**Status:** Deferred

Re-align only the two edge words with a forced aligner (about 20 ms against Parakeet's ~80 ms), and run speaker diarisation to flag another voice inside or next to the clip. Both as flags, never as decisions.

### SB-015 — GLM chooses the sound bites

**Status:** Completed (2026-11-23)

**Objective.** The owner no longer marks every sound bite by hand: when GLM proposes claims, it also chooses which claims should be a clip of the person saying the quote, and names the speaker.

**What was built.**

- **One call, no new job.** The `suggest_evidence_claims` call (`services/evidence_claims_writer.py`) gets the sound bite rules of §4.2 in its prompt and may answer `soundbite: true` and `speaker` on a proposal, and `soundbites: [{id, speaker}]` for claims already marked. The marked claims are now sent as `{id, text, want, owner_chose}`. `check_answer` returns an `Answer` (`proposals`, `soundbites`); a wrong type is refused, so the corrected retry applies.
- **Code decides.** `evidence_claims.save_ai_version` applies a choice only when a speaker is named and `soundbite_rules.quote_problem` passes; for a marked claim also when it counts, its words are in the story, it is ordinary evidence and the owner did not choose its `want`. The refused choices go to `job.output.soundbites_left_out` as `[{claim, why}]`; `job.output.soundbites` counts the applied ones.
- **`want_by`.** A new claim field (`owner`, `glm` or null; JSON, no migration; old claims read null). `update_claim` sets it to `owner` whenever the owner really changes `want` or the speaker. It is not part of the round's claim keys: a change of `want` already makes a round out of date.
- **UI.** The badge reads "Sound bite · GLM"; an undecided proposal that GLM chose shows the speaker and a line saying how to change it. `want_by` is in the API model and `schema.d.ts`.

**What does not change.** The brief, the skill, the capture tool, the import, the review and the render. Nothing reaches the video without the owner's review (SB-8).

**Limits.** GLM cannot know whether a recording exists; a wrong choice costs one research attempt and the narrator's reading is the fallback. A quote that breaks the cut rule is still refused: the app never rewrites the script (SB-9).

### SB-016 — Accept or reject only: the app fills in the clip's details

**Status:** Completed (2026-11-23)

**Objective.** This is a prototype and the owner does not want to handle licences, fair use or form fields. Reviewing a sound bite clip is Accept or Reject; the app decides where the clip starts and ends and everything else. Web and PDF pieces, and a video kept only as context, are reviewed as before.

**What was built.**

- **The agent gives role and venue.** The `video` command takes `--role` and `--venue` (one printable line each, at most 80 characters; optional). They are stored in `capture.role` and `capture.venue`, checked by `validate` and by the import (`evidence_checks._check_video_capture`, `_tidy_video_capture`). `SKILL.md` and `reference.md` ask for them; the skill was reinstalled.
- **The app fills the details on Accept.** `evidence_review._auto_details` builds the `soundbite` object: the first and last word of the heard match, the cut the import proposed (`proposed_trim`), the claim's speaker, `capture.role` and `capture.venue`, the recording date (`source.published` when it is a real date, not in the future and not after the upload, else the upload date, else empty), every required flag acknowledged, no rights note, music only lowered. `_with_clip_details` (was `_with_cuts`) uses it for an accepted clip that comes without details, or keeps the details stored for it.
- **Relaxed `check_clip`.** Still required: the clip was heard, its fidelity is `exact` or `near`, the cut exists and is 3 to 15 s, a speaker. Gone: the role, venue, recording date, flag and rights note requirements. When a role, venue or date is there it must still be showable (a real date, not in the future, not after the upload).
- **The card.** `SoundbiteClipPanel.tsx` shows the player at the cut, the heard words, the fidelity, the cut, the lower third as the app made it, the flags as plain text, and Accept and Reject. Accept is disabled only when the app itself cannot make a usable clip, with the reason shown. `SoundbiteOut` has `role` and `venue`.

**What does not change.** The render (`lower_third_lines` already leaves out empty parts), the cut plan, the claims, the brief, text and PDF evidence, and decisions already stored (their details are kept as they are). The trim preview endpoint and `useSoundbiteTrim` are no longer used by the card.

**Limits.** Nothing in the app now records why a clip may be shown (no rights note, no acknowledged flags): get legal advice before publishing. A clip whose proposed cut is outside 3 to 15 s can only be rejected, since the owner cannot move the cut. A round captured before this phase has no role or venue, so its lower third shows only the name and the date. *(SB-017 changes the first two: the owner can move the cut again, and the app writes a one-line note.)*

### SB-017 — Review fixes: risky flags in red, cut buttons, the app's clip note

**Status:** Completed (2026-11-24)

**Objective.** Keep the one-click Accept of SB-016, but make the cases that can change a quote's meaning impossible to miss, let the owner save clips whose cut is only slightly off, and keep a record of why each clip was used. Found by the review of the evidence pipeline (`Evidence_pipeline_review.md`).

**What was built.**

- **Risky flags.** `turn_after`, `reported_speech`, `hypothetical`, `admission_words` and `channel_not_publisher` are shown in a red box at the top of the card (`RISKY_FLAG_CODES` in `SoundbiteClipPanel.tsx`). Accept with none of them is still one click. With one, the first click shows "Are you sure?" with "Yes, accept" and "Cancel". Other flags stay as orange text. This is the card only: the server does not require the confirmation. `admission_words` depends on the cut, so for a moved cut it comes from the trim preview.
- **Cut buttons.** "Start earlier", "Start later", "End earlier", "End later" and "Back to the proposed cut" move the cut one heard word at a time, with `useSoundbiteTrim` (the endpoint `GET .../review/items/{item_key}/trim`, unchanged) showing the times, the length and the flags. An accepted clip whose cut was moved shows "Save new cut". The browser sends only words: `ItemVerdictIn.cut` (`CutWordsIn`: `first_word`, `last_word`; not together with `soundbite`) → `Decision.cuts` (never stored) → `_with_clip_details` finds the times with `trim_for` and sets the acknowledged flags for that cut. `check_decision` refuses a cut on a clip that is not an accepted clip of a sound bite claim, or with words outside the clip. `check_clip` is unchanged (3 to 15 s, `exact` or `near`, a speaker).
- **The clip note.** `evidence_review.clip_note` writes one line into `rights_note` when the app fills in a clip (`_auto_details`) or sets a new cut, for example: `Official channel (Stanford GSB), 9.2 s excerpt, used with commentary, licence: standard, words: exact.` The first part is `Not the publisher's channel` when the `channel_not_publisher` flag is set, else `Official channel` (tier `primary`), `Outlet's upload` (`secondary`) or `Other channel`. The card shows it as "Why this clip".
- **Doc fix.** SB-003's notes said a quote may run at most 30 s; the code allows 60 s (`MAX_QUOTE_S` = 90 − 2 × 15). Corrected.

**What does not change.** The brief, the skill, the capture tool, the import, the analysis, the render, the database (no migration; `rights_note` is a field of the stored JSON), and decisions already stored (their note stays empty until the owner moves the cut).

**Limits.** The note is the app's own facts, not a rights decision or legal advice. "Used with commentary" is what the app plans (the narrator frames each clip), not something it checks. The confirmation is not enforced by the server. A moved cut is still limited to 3 to 15 s and to words the app heard. `schema.d.ts` was edited by hand for `CutWordsIn` and `ItemVerdictIn.cut` (the running app is the build from before this phase, so it has no `cut` field to generate from); after rebuilding the app, `npm run gen:api` should give the same result.

---

## 7. Progress tracking

Follow §7 of `Evidence_layer_implementation_phases.md`: when a phase changes status, update its **Status** line in §6, its row in the §5 table and the **Progress snapshot**, and add a row to Appendix B. Write the **Completion notes** before marking a phase Completed. If a phase changes a contract in §4, update §4 too.

---

## 8. Open questions and risks

### 8.1 Open questions

| ID | Question | Default until answered |
|----|----------|------------------------|
| Q-S1 | Should a sound bite be allowed in a scene that a presenter shot on its clip's own voice also covers? | No: the planner keeps them apart. |
| Q-S2 | How many sound bites per video? | Warning above 4 per 10 minutes (§4.7); no hard limit. |
| Q-S3 | When the clip's words are `near`, must the script be edited before rendering? | No; the review shows the differences and the clip's own words are captioned. |
| Q-S4 | Should a sound bite claim also get a web or PDF piece for the description? | Answered in SB-004: optional, only after the clip search; the agent may add one within the claim's evidence limit. |
| Q-S5 | Do `yt-dlp`'s JavaScript challenge and its remote solver need to be allowed? | Decided in SB-003 after a week of use. |

### 8.2 Risks

- **YouTube's terms and blocks.** YouTube's terms do not allow downloading except through its own features. `yt-dlp` works today but warns, and breaks when YouTube changes. A blocked clip is a `blocked` claim; the narrator's reading is the fallback.
- **Copyright and monetisation.** Content ID can claim a few seconds of a news or keynote clip; YouTube judges reused content across the whole channel, whatever the licence. Short clips with commentary, from official channels, with a recorded rationale, lower the risk but do not remove it. The owner's judgement, not legal advice; get legal advice before monetising sound bites.
- **Meaning and adjacency.** The worst failures are a trim that cuts before the speaker's "but", and a harmless line placed where it reads as an admission (the BBC Panorama case of 2025). The flags help; the owner's review with context is the guard.
- **The Nvidia resignation section.** No keynote clip near narration about the allegations; Huang's written statement is narrator-read with attribution. Re-check the facts before publishing (House sessions on 1–2 December 2026).
- **Transcription quality.** Parakeet's word times are on an ~80 ms grid; keynote audio has applause and music. SB-006 checks real clips first and may swap or add a model.
- **The time mapping.** A missed copy of the clock breaks lip sync or regenerates paid H3 clips. SB-002 is done and proven alone, with identical-output checks.
- **AI disclosure.** An AI narrator over unaltered clips is not on YouTube's list of altered content; a photorealistic AI presenter may be. Ticking YouTube's AI-use box is the safe default.

---

## Appendix A — Nvidia test set

From `explainer_scripts/nvidia/script.txt`. **None has been searched for on YouTube yet**, except that the research found the first one (an excerpt, not yet the official upload). SB-004 and SB-010 confirm each.

| # | Script line | Quote | Notes |
|---|-------------|-------|-------|
| 1 | 95 | "I wish upon you ample doses of pain and suffering." | **SB-004 run 1: found** on SIEPR's own channel (`cEg8cOx7UZk`), recorded 2024-03-01. Stanford SIEPR Economic Summit, March 2024. In the audio it follows a false start; trim at the clean restart. Today's line cannot be replaced (the quote runs into "because…"). Rewrite, for example: *At a Stanford economics summit in 2024, Huang told his audience that character comes from setbacks, and then offered them an unusual wish: "I wish upon you ample doses of pain and suffering."* |
| 2 | 15 | "I used to be a dishwasher here. …" | **SB-004 run 1: not_found.** Only reported in print (The New Yorker, Nov 2023); no video found. Said at a Denny's; find the official video. The quote is a joke: check that it plays as one. |
| 3 | 39 | "Our company is thirty days from going out of business." | The script presents it as a staff-meeting sentence; a clip of Huang recounting it needs a lead-in that says so. |
| 4 | 97 | "Where there are no customers, there are also no competitors." | **SB-004 run 1: found** on Caltech's own channel (`-qXDdToZHzE`, commencement of 2024-06-14); in the speech it is mid-sentence, with laughter before it. Today embedded mid-sentence ("he says"); rewrite as a whole sentence after the lead-in. |
| 5 | 87 | Larry Ellison: "me and Elon begging Jensen for GPUs. …" | **SB-004 run 1: partial.** Oracle's earnings call of 2024-09-09; only a re-upload (PodiumVC, `tdXqs_cHi6k`) on YouTube; the spoken words are longer than the script's. Find the original event; check the full context (it is a joke). |
| — | 71 | Sutskever: "and it felt like a miracle" | Partial quote: not replaceable unless rewritten. |
| — | 29 | Irimajiri's words | Said in Japanese: no interpreted or dubbed audio (§4.6); stays narrator-read. |
| — | 105 | The resignation | No clips (§8.2). |

---

## Appendix B — Progress log

| Date | Phase | Change |
|------|-------|--------|
| 2026-11-21 | — | Document written. |
| 2026-11-21 | SB-001 | Completed: migration `0100`, claim `want` and `speaker`, brief version 2, job type `transcribe_evidence_clip` (no handler), capture tool accepts brief versions 1 and 2. |
| 2026-11-21 | SB-002 | Completed: `services/take_map.py` (`TakeMap`, replaced spans always empty), carried as `SceneTimeline.take_map`; every copy of the take clock uses it; identical output on a snapshot of all 13 real projects (frozen timeline, ASS, H3 window starts, graphic hashes, music hashes). |
| 2026-11-21 | SB-003 | Completed: `video` command of the capture tool (`youtube.py`, `video.py`), `yt-dlp[default]` locked, `validate` for `video`, tool version 2; three real clips captured and validated, start frame checked, refusals and validate failures tried. |
| 2026-11-21 | SB-004 | In progress: `SKILL.md` and `reference.md` handle sound bite claims, `install.sh` warns about ffmpeg, skill installed, two throwaway rounds in `/tmp/visio-sb004`. Run 1 in Cursor done: c1 and c3 found on official channels, c4 partial (re-upload), c2 not_found; `validate` passes. The run in Claude Code is pending. |
| 2026-11-22 | SB-005 | Completed: `services/soundbite_rules.py` (block on whole sentences in quotation marks; warnings for lead-in, attribution, parroting, filler; number hint), worked out on read in `evidence_claims.state()`, enforced in `update_claim`, a broken sound bite holds back the brief; "Sound bite" controls on the claim card. No migration. |
| 2026-11-22 | SB-006 | Completed: the import reads `video` pieces (media checks), `transcribe_evidence_clip` job and handler, `services/soundbite_analysis.py` (fidelity, trim, flags), read-only clip panel and "Transcribe again" in the review; no migration. Verified on a throwaway app with a fake GPU server; Parakeet checked on five real clips (words right, word times off by 0.1 to 0.3 s, so the trim is searched in the audio; the "quiet" limit was tuned from them). |
| 2026-11-22 | SB-007 | Completed: the review of a sound bite clip (`SoundbiteClipPanel.tsx`, `SoundbitePlayer.tsx`): player with the cut marked, word-by-word trim whose cut the server finds in the clip's audio (`trim_for`, `GET .../review/items/{item_key}/trim`), lower third fields, confirmed recording date, flags to tick, rights note; `evidence_review.check_clip` and the `soundbite` object in `evidence_review.content`; clips are left out of `shown_claims` until SB-008. No migration. Verified on a throwaway app with real clips and made-up word times. |
| 2026-11-22 | SB-008 | Completed: `soundbite` shot type (fixed in the planner's request, refused otherwise), `shown_soundbites`, `inputs.soundbites_sha256`, replaced spans filled from the clips' cut lengths, `take_map.place_s`, the take cut at each bite in `voice_pieces`, narrator captions and callouts dropped under a bite, scene render placeholder for the bite, `ShotType` literals and `schema.d.ts`, plans panel lines. No migration. Verified on throwaway scripts (pure functions); the identity check on a real snapshot is pending the owner's go-ahead. |
| 2026-11-22 | SB-009 | Completed: the sound bite in the render. `evidence_clip` `soundbite` (clip cut on the accepted points, fitted full or over a blurred copy, motion overlay with lower third and credit, own sound kept) and the review's rendered preview, both through `render_evidence_clip`; the bite shot plays the clip with a static gain against the narrator, a deeper music duck or the per-bite music drop, speaker-coloured captions (ASS, YTT), `?t=` link in the description, out-of-date rules, `music_drop` in the decision. No migration. Verified on throwaway scripts with a throwaway motion service; the identity check on a real snapshot is pending the owner's go-ahead. |
| 2026-11-23 | SB-015 | Completed: GLM chooses sound bites when it proposes claims (prompt, `Answer` with `soundbite`/`speaker` and `soundbites`, code gate in `save_ai_version`, `want_by` on claims, `job.output.soundbites` and `soundbites_left_out`, "Sound bite · GLM" badge). No migration. SB-3 amended. |
| 2026-11-23 | SB-016 | Completed: the owner only accepts or rejects a sound bite clip. `--role`/`--venue` on the capture tool (stored in `capture`, checked on import), skill reinstalled; `evidence_review._auto_details` and `_with_clip_details` fill the cut, speaker, role, venue, date and flags; `check_clip` relaxed (no role, venue, date, flag or rights note requirement); `SoundbiteClipPanel.tsx` reduced to read-only information, Accept and Reject; `role` and `venue` in `SoundbiteOut`. No migration. SB-007 amended. |
| 2026-11-24 | SB-017 | Completed: risky flags in red with an "Are you sure?" step on Accept; cut buttons back on the card (`cut` on the decision, `Decision.cuts`, `_with_clip_details`); `clip_note` stored as `rights_note` and shown as "Why this clip"; SB-003's "30 s" corrected to 60 s. No migration. SB-016 amended. |
| 2026-11-24 | SB-018 | Completed: no transcription of sound bite clips. `soundbite_analysis.words_from_captions` (automatic captions give each word's start; manual captions give a line, so its words are spread over it by length), `soundbite_clips.analyse_now` called by the import, the `transcribe_evidence_clip` handler, endpoint, "Transcribe again" and `transcription` field removed (the job type stays in the CHECK and the job list so old jobs read); `check_clip` no longer refuses `paraphrase` or `mismatch` (the panel warns and asks once more); `propose_trim` looks a little further back for a quiet in point when the first one is not clean (caption times were 0.2 to 0.3 s late on the clips checked); migration `0101` cancels queued or running transcription jobs; capture tool and skill text changed. SB-006 and SB-6 amended. |
