# Vision AI STD: Database Structure

Status: Derived from `ANALYSIS.md` (originally Revision 3, now updated for Revision 4's transcription findings), specifically Section 4 ("Database and data model"), cross-referenced with Sections 3.7, 4.4, 5.1, 5.2 and 6.5 for field-level detail. No code or migrations exist yet — this document turns the "draft data model" in `ANALYSIS.md` Section 4.3 into a complete, implementable structure.

**Update (2026-10-05):** `ANALYSIS.md` Revision 4 confirmed the transcription endpoint's real response shape against the live GPU server. Section 4.3 (`transcript` table) and the JSON shapes in Section 5 below are updated accordingly — `transcript.words` now holds the whole verified response object, not a guessed-at array.

**Update (Phase 6, 2026-10-06):** no schema change. Section 5 now documents the `plan_scenes` job's `input` (it carries the cache key `input_hash` and what the scenes were made from) and `output` (the model's answer is kept verbatim in `output.answer`, next to the attempts, the token usage and the check counts), and Section 7 says how scenes are replaced. The cache key lives in `job.input`, not in a new column.

**Update (Phase 9, 2026-10-06):** no schema change. Section 5 now documents the real `generate_clip` `input` and `output` (the request is built once and stored, and every later attempt sends it again) and the `asset.provenance` of a clip and of a derived frame, and Section 7 says how a clip, its take and its selection are written. A *take* is a succeeded `generate_clip` job together with its clip asset: there is still no clip table.

**Update (Phase 12, 2026-10-08):** migration `0003`. A new job type, `draft_descriptions` (a paid call to the language model that writes every scene's video prompt and its first and last frame descriptions in one request). `project` gains `description_instructions`. `scene` gains `first_frame_description`, `last_frame_description`, `frame_descriptions_source` and `description_job_id` (the job that wrote the AI text). Section 5 documents the job's `input` and `output`, and Section 7 says how the drafts are written and which fields they may overwrite.

**Update (Phase 13, 2026-10-08):** migration `0004`. Two tables for the Image lab page, where Bitdeer's image API is tested by hand: `lab_run` (one call: the exact request, the raw response, timing and usage) and `lab_image` (an upload, or a result of a run). They belong to no project. Nothing existing changes. See Sections 4.8, 4.9 and 7.

**Update (Phase 15, 2026-10-08):** migration `0005`. `scene.frame_descriptions_source` (one source for the pair) is replaced by `first_frame_description_source` and `last_frame_description_source`, copied from the old column wherever the text exists. The AI drafting job no longer writes a last-frame description (a clip is made from its first frame alone): it writes the video prompt and the first-frame description, and clears an earlier AI-written last-frame description in the scenes it writes into. The prompt profile is now `ltx-2.3-first-frame`, and the `world` and `continuity` values in the job's answer changed. See Sections 4.4, 5 and 7.

**Update (Phase 16, 2026-10-08):** migration `0006`. A new job type, `write_image_prompt`: one paid call to the language model for one scene (a scene job, `scene_id` set), which turns the scene's first-frame description, video prompt, narration and the draft's `world` into a detailed prompt for the image model. `scene` gains `image_prompt`, `image_prompt_source` and `image_prompt_job_id` (the job that wrote the AI text). Whether an AI prompt is out of date is computed when it is read, from a hash of its inputs kept on that job (`job.input.inputs_sha256`): no flag is stored. A new global setting, `image_prompt_llm_model`. See Sections 3, 4.4, 4.5, 5, 6 and 7.

**Update (Phase 17, 2026-10-08):** migration `0007`. A new job type, `generate_frame`, and a new job provider, `image`: one paid image from the image model (Seedream through Bitdeer) for one scene (a scene job, `scene_id` set). Its result is an `asset` (`kind='frame'`, `source='ai'`) that becomes the scene's first frame, and the raw image the model returned is kept as a second asset. **No table or column is added**: the frame is a normal asset, `scene.first_frame_asset_id` already points at it, and the scene's earlier frames are the result frames of its succeeded `generate_frame` jobs (no list is stored). Whether an AI frame is out of date is computed when it is read, from the prompt its provenance recorded. Two new global settings, `image_model` and `max_parallel_image_generations` (the second was replaced by the shared `max_parallel_gpu_jobs` on 2026-10-13, see below). See Sections 4.2, 4.5, 5, 6 and 7.

**Update (Phase 18, 2026-10-09):** no schema change. A new global setting, `default_negative_prompt` (a text for the video model: no background music, singing or speech, no on-screen text, logos or watermarks, and common video artifacts). A `generate_clip` job sends the project's own `negative_prompt` when it has one, otherwise this default, and a new project starts with this text as its own `negative_prompt`. Before this, a project with a blank `negative_prompt` sent none, and the GPU server's own default applied. See Sections 4.1, 5 and 6.

**Update (Phase 19, 2026-10-09):** migration `0008`. LTX-2.5 runs next to LTX-2.3, and the video model is chosen per app, project and scene. `project` and `scene` gain a nullable `video_model` (`ltx-2.3` or `ltx-2.5`; NULL means "inherit": the scene takes the project's, the project takes the global setting `default_video_model`). **`job.project_id` becomes nullable** and `job.type` gains `lab_video` and `write_lab_video_prompt`: the new Video lab belongs to no project, and its jobs are normal background jobs. A new table, `lab_video_run`, holds what the Video lab lists and compares (the model, the prompt, the settings, and the stored clip). A clip's job and asset record which model made it. No `negative_prompt` is sent to LTX-2.5 (it has none), so the project's and the global negative prompts are LTX-2.3 only. See Sections 3, 4.1, 4.4, 4.5, 4.10, 5, 6 and 7.

**Update (Phase 20, 2026-10-09):** migration `0009`. A new job type, `auto_pipeline`: one run of the automatic flow of a project, which makes the jobs of the manual steps one step after the other and starts a step only when every scene has finished the one before. **No table or column is added**: the run keeps its state in `job.input` and `job.output` (including the ids of the jobs it made, so a restart continues where it was), and only the `job.type` CHECK gains the new value. A run is a project job (`scene_id` is NULL, `provider='local'`) and keeps a fixed marker in `provider_job_id` so the dispatcher checks it every tick. Its jobs are ordinary jobs of the existing types, with `input.auto_run_id` naming the run. See Sections 4.5, 5 and 7.

**Update (Phase 21, 2026-10-10):** migration `0010`. Two things from the GPU API 0.5.0 to 0.7.0. (1) **LTX-2.5 first-and-last-frame**: `POST /v1/ltx25/videos/interpolate` replaces the fallback to LTX-2.3, so a scene with a last frame is made by the chosen model's own endpoint (`first_frame_asset_id` and `last_frame_asset_id` in the body, no `negative_prompt`), and the Video lab can take an optional last frame (`lab_video_run.last_frame`). (2) **Breeze TTS 2 text-to-speech** (`POST /v1/breeze-tts/synthesize`): `job.type` gains `lab_voice` and `generate_voiceover`; new tables `voice` (a saved voice: a recording and its exact transcript) and `lab_voice_run` (what the new Voice lab lists); `project.voice_id` names the saved voice that speaks the script when the app makes the voiceover (`asset.kind='voiceover'`, `asset.source='ai'`, with `provenance.script_sha256`). The automatic flow gains a first step, `voiceover`. Breeze TTS 2 is licensed for research and non-commercial use only. See Sections 3, 4.1, 4.5, 4.10, 4.11, 4.12, 5 and 7.

**Update (Phase 22, 2026-10-11):** migration `0011`. The image model changes from Seedream (Bitdeer) to **Qwen-Image-2.1 on the GPU server** (`POST /v1/qwen-image21/images/generate`, added in GPU API 0.8.0). (1) `generate_frame` becomes a remote GPU job like `generate_clip` (`provider='gpu'`, restart rule `resume`, a `provider_job_id`, polled by the dispatcher) instead of one synchronous paid call. Its stored request holds the nearest of the model's seven picture shapes, a random seed and the mode (the new global setting `image_mode`, which replaces `image_model`). The label-band crop is gone: the frame is the model's picture scaled to cover the generation size and trimmed evenly. The `image` value stays in the `provider` CHECK, but no job uses it any more. (2) The Image lab gets Qwen next to Seedream. A Qwen run is a `lab_image` job (`job.type` gains `lab_image`), and `lab_run` gains a nullable `job_id` and the status `running`; Seedream runs are unchanged. (3) The prompt profile the language model writes image prompts with is now `qwen-image-2.1` (150 to 300 words, no "bottom tenth" rule). The model's weights are under the Qwen Research License (non-commercial use only). See Sections 4.5, 4.8, 5, 6 and 7.

**Update (Phase 23, 2026-10-11):** migration `0012`. **AI last frames**, so a clip can be made from a first and a last frame (the LTX first-and-last-frame endpoints already existed). (1) `job.type` gains `write_last_frame_prompt` (a paid call to the language model for one scene) and `generate_last_frame` (a remote GPU job for one scene, like `generate_frame`). (2) `scene` gains `last_frame_prompt`, `last_frame_prompt_source` and `last_frame_prompt_job_id`, the counterparts of the three `image_prompt` columns: the instruction that **edits the first frame into the last frame** with Qwen-Image-2.1's edit endpoint (`POST /v1/qwen-image21/images/edit`, with the first frame uploaded as a reference image). (3) The drafting job's prompt profile is now `ltx-first-last`: the model decides, scene by scene, whether the clip gets a last frame and writes its description into `scene.last_frame_description` (source `ai`), or answers null. **No column is added for the frame itself**: it is a normal frame asset, `scene.last_frame_asset_id` already points at it, and the earlier last frames of a scene are the result frames of its succeeded `generate_last_frame` jobs. Whether an AI last frame is out of date is computed (its prompt, or the first frame it edited, changed), never stored. (4) A scene whose draft `continuity` is `continues_action`, after a scene that has a last frame, **starts on that frame**: the app sets its `first_frame_asset_id` to the previous scene's last frame (the same asset row), in the transaction that attaches it. (5) The automatic run has two more steps, `last_frame_prompts` and `last_frames`. See Sections 3, 4.4, 4.5, 5 and 7.

**Update (Phase 24, 2026-10-11):** migration `0013`. **The Talking character lab**: a character picture speaks a line of dialogue, lip-synced, and the three labs become tabs of one Lab page (no schema change for that part). (1) The GPU server's audio-to-video endpoint (`POST /v1/ltx/videos/audio-to-video`, `AudioToVideoRequest`, LTX-2.3, quality recipe only) makes a clip to match a recorded speech and muxes that speech in unchanged. It is a `lab_video` job like any other Video lab run, and `lab_video_run` gains `audio_input` (`{"source": "voice_run" \| "voice", "id": n}`, NULL for every other clip); the job's input also carries `audio` (the file's path and type, copied when the run starts). The clip is as long as the speech (the smallest `8k + 1` frame count that is not shorter, at most 20 seconds). (2) `job.type` gains `write_talk_prompts` (a paid call to the language model that writes a voice instruction and a video prompt). (3) New tables `lab_character` (the cast: a name, a picture, a description the language model reads, an optional default voice) and `lab_talk_run` (one take: the dialogue, the picture, the prompts, and the three steps it is made in, each a job the other labs already run: `prompt_job_id`, `voice_run_id`, `video_run_id`). A take with `auto_continue` starts its next step by itself when the prompts job finishes and when the speech is stored; if a step cannot start, the reason is kept in `lab_talk_run.last_error`. See Sections 3, 4.10, 4.13, 4.14 and 5.

**Update (project cast, 2026-10-12):** migration `0014`. **A project's cast, so a character or a place looks the same in every scene.** (1) New tables `character` and `location` (Sections 4.15 and 4.16): the characters and places of a story, each with the text that describes it (found by one language model job that reads the script, edited by hand), the prompt for its **reference picture** and the picture itself. (2) `scene` gains `character_id` and `location_id` (the one character and the one place the scene shows; `character_id` is replaced by the table `scene_character` in migration `0015`, below), `cast_assignment_source` (`manual` \| `ai`) and `cast_assignment_job_id`. (3) `asset.kind` gains `reference` (a reference picture). (4) `job.type` gains `extract_cast`, `write_character_reference_prompt`, `generate_character_reference` and `assign_cast`. (5) A scene that shows a member has its first frame made by **the image model's edit endpoint, from the picture of each member** (the character is image 1, the place the next), instead of from words alone; the image prompt of such a scene is written for that (`QWEN_IMAGE_21_CHARACTER_EDIT`), and it carries the members in its inputs, so assigning a scene differently makes its prompt out of date. A scene that shows none is made as before. (6) A character's picture is asked for on a plain **white** backdrop, which is then removed (`rembg`), so the stored picture has a transparent backdrop; a place is kept whole. It is sent to the image model flattened on white again. (7) The automatic run has four more steps, between `scenes` and `descriptions`: `cast`, `cast_prompts`, `cast_images` and `cast_assignment`. (8) A scene's choice of cast counts as one of its inputs (`scene_cuts.has_inputs` and `NO_INPUTS`): replacing a scene, or changing its cut, asks first and then clears the choice, like a description or a frame. Nothing speaks in these stories: a character's voice is only a note for the language model. See Sections 3, 4.2, 4.4, 4.5, 4.15, 4.16, 5 and 7.

**Update (several characters in a scene, 2026-10-13):** migration `0015`. **A scene may show any number of characters.** (1) New table `scene_character` (Section 4.17): one row for each character a scene shows, with its `position` (the order of the character's reference picture: 0 is image 1). (2) `scene.character_id` is dropped. Every existing choice is copied into `scene_character` at position 0 first, so none is lost. (3) A scene made from the cast sends one reference picture for each character (images 1, 2, and so on, in `position` order) and then the place's. The image model's edit takes 10 pictures, so a scene shows at most **9** characters (`cast.MAX_SCENE_CHARACTERS`): code applies this limit (the `assign_cast` answer is cut there, a manual choice above it is refused with 422), and no prompt asks for any number of characters. (4) The prompts leave the number of characters to the model: `assign_cast` now answers with a list of names (`characters`) for each scene, and the profile `QWEN_IMAGE_21_CHARACTER_EDIT` (version 2) names each character by its image number. A character's entry in `cast.references` of the image prompt's inputs gains `name`, so the writer can tell several characters apart: the image prompts of scenes that show a character are therefore out of date once. (5) `NO_INPUTS` no longer holds `character_id`. A cut edit that clears a scene's inputs also deletes the scene's `scene_character` rows (`scenes.apply_cut_edit`). See Sections 3, 4.4, 4.17, 5 and 7.

**Update (parallel automatic run and two shared pools, 2026-10-13):** **No table or column is added.** (1) The automatic run (`auto_pipeline`) is no longer a queue of fourteen steps done one after the other: the steps are a graph. A step starts when the steps it *needs* are complete, and a scene (or a character, or a place) goes on to its next step as soon as its *own* input is ready (for example, a clip starts once its scene's frames are made, while other scenes' frames are still being made). The cast is found from the script at once, beside the voiceover. `job.output` of a run no longer has a `step` key (an older run's is ignored), and `problems[]` always had a `step`. (2) The per-job-type limits are gone. Two numbers limit all work, shared by every kind of job: `max_parallel_gpu_jobs` (the GPU server) and `max_parallel_paid_api_calls` (the paid inference API). They replace `max_parallel_generations` and `max_parallel_image_generations` (a saved value of either is never read), and there is no concurrency group any more. A new endpoint, `GET /api/jobs/capacity`, reports each pool's limit and what is running and waiting in it. See Sections 3.3, 4.5, 6 and 7.

**Update (MiniMax H3 reference: optional audio, a cast and the server's own GPUs and estimate, 2026-10-18):** migration `0020`, for GPU API 0.14.0 and 0.15.0. (1) `lab_video_run` gains `audio_references` (a list of `{"source": "voice_run" \| "voice", "id": n}`, in `<Audio N>` order; NULL for every other clip and for a reference clip made without audio). The audio of a MiniMax H3 reference clip is **optional** (0 to 2 audios in the Video lab, the server takes 3): the request field is the list `audio_asset_ids`, and the old single `audio_asset_id` is refused by the server. Runs made before the migration get a list of the one audio they had. `audio_input` stays, and for a reference clip holds the first audio (or NULL). (2) A reference run's `params` also hold `reference_roles` (what each picture is: `character_1`, `character_2`, `scene` or `other`), `audio_durations_s`, `audio_owners` (which character each audio is the voice of) and `ambience`, so a run loads back into the form. (3) The server now says how many GPUs a MiniMax H3 job got (`gpus`, 4 or 8) and about how long it will run once it starts (`estimated_run_seconds`), in its submit answer and in `GET /v1/jobs/{id}`. The app keeps both: `job.input.submit_answer` (`{gpus, estimated_run_seconds}`) at the submit and `job.output.remote` (refreshed at every poll). The dispatcher counts an H3 job as the server's `gpus` slots (4 until the server has said), instead of the fixed two. See Sections 4.10 and 6.

**Update (MiniMax H3 as a project, scene and app video model, and the default, 2026-10-18):** migration `0021`. `project.video_model` and `scene.video_model` accept `minimax-h3` as well as `ltx-2.3` and `ltx-2.5`: the two CHECK constraints are rebuilt (SQLite needs a table rebuild for that, which the migration does in batch mode), and no column is added. The downgrade first sets every `minimax-h3` value of those two columns to NULL ("inherit"), then puts the old constraints back. The `default_video_model` setting now defaults to `minimax-h3` **in the code only**: a value already saved is kept, so an install that saved `ltx-2.5` keeps it until the setting is changed. A clip made by MiniMax H3 is asked of one endpoint for both clip modes (`POST /v1/h3/videos/generate`), so its job `input` and its clip provenance also store the clip mode (`clip_mode`), which the endpoint alone no longer tells. It runs at 24 fps and in its own size (1344 x 768 or 768 x 1344), is never shorter than 124 frames (5.17 s) nor longer than 345 (14.4 s), and gets no negative prompt. A scene shorter than 5.17 s that has a last frame is made by LTX-2.5 instead (the clip's `model_note` says why). A scene's description drafted for H3 is one text of three fields (`integrated_multimodal_description`, `overall_soundscape`, `non_diegetic_music`), and `scene_prompt.prompt_for` turns either that or an LTX paragraph into the prompt of the model that makes the clip. The render timeline entries gain `source_frames`, the frames the clip needs at its own fps, so a 24 fps H3 clip in a project of another fps is not taken for too short. The `draft_descriptions` job input gains `video_model`, and its `profile` is `minimax-h3-scene` when the project's model is MiniMax H3. See Sections 3, 4.1, 4.4, 5, 6 and 7.

**Update (PHASE-002 shot-duration policy, 2026-10-20):** no schema change. Four new global settings in the `Shot duration` group, all integers in **whole seconds**: `h3_min_shot_seconds`, `shot_target_min_seconds`, `shot_target_max_seconds` and `h3_max_shot_seconds`. Each is between 1 and 14, where 14 is `H3_MAX_FRAMES // H3_FPS` (345 frames is 14.375 s, so 15 s is beyond what the GPU server accepts). They must stay in that order (each at or below the next): saving a value that breaks the order is refused, and `duration_policy.read_duration_policy` checks it again when it reads, because a reset can still break it. See Section 6.

**Update (PHASE-046 retire the narration pipeline, 2026-10-20):** migration `0022`. The voiceover-driven narration pipeline is removed, so later phases can build story projects without it. The Image lab, the Voice lab, the Video lab and the Character lab are unchanged. (1) `job` rows whose type is not one of the six lab types (`lab_image`, `lab_video`, `write_lab_video_prompt`, `lab_voice`, `write_character_look_prompt`, `write_character_take_prompt`) are deleted. `job.scene_id` and `idx_job_scene` are dropped, and the `job.type` CHECK is rebuilt with those six values (SQLite needs a table rebuild for that, which the migration does in batch mode). (2) The tables `scene_character`, `scene`, `character`, `location` and `transcript` are dropped. (3) `project` loses twelve columns: `min_scene_seconds`, `max_scene_seconds`, `style_prefix`, `prompt_suffix`, `negative_prompt`, `clip_sound_volume`, `cut_instructions`, `description_instructions`, `video_model`, `language`, `voiceover_asset_id` and `voice_id`, with the CHECK and the two foreign keys that went with them. What is left is `id`, `name`, `created_at`, `orientation`, the four sizes, `fps` and `script_text`. (4) The setting rows `default_video_model`, `default_negative_prompt` and `max_parallel_ffmpeg` are deleted, and the three are no longer settings. (5) `asset` is unchanged: its rows and files are never deleted, and its CHECK constraints keep every value, so a `voiceover`, `clip`, `final` or `reference` asset made earlier stays valid. (6) **There is no downgrade**: `downgrade()` raises `NotImplementedError`, because the deleted rows cannot be rebuilt. Restore a backup of `app.db`, or use the git tag `narration-final` (the last commit with the narration code, `git show narration-final:<path>`) with a database from before. Sections 4.3, 4.4, 4.15, 4.16 and 4.17 and the narration shapes of Section 5 are now short notes: the full text is at that tag (`git show narration-final:DATABASE_STRUCTURE.md`). The older updates above describe the schema as it was when each was written. See Sections 3, 4.1, 4.2, 4.5, 5, 6 and 7. Older than this phase and not changed by it: Sections 4.13 and 4.14 and the indexes of `lab_character` and `lab_talk_run` still describe the Talking character lab's first tables, which migration `0016` replaced with the Character lab's own tables (`library_character`, `character_look`, `character_look_candidate`, `character_reference` and `character_take`).

**Update (PHASE-003 story workspace, 2026-10-20):** no schema change and no migration. (1) The story is stored in the existing `project.script_text` column, which the app now calls the *story text* (the project page's "Story" editor); the column and the API field keep the name `script_text`. (2) Two new global settings in a new `Story` group: `story_words_per_minute` (default 150, from 60 to 300) and `story_max_minutes` (default 10, from 1 to 120, decision D-13). The estimated length of a story is its word count divided by the pace; a story above the limit still saves, with a warning. `GET /api/projects/{id}` (and the create and patch answers) gain `story_length` (`word_count`, `estimated_seconds`, `words_per_minute`, `limit_seconds`, `over_limit`), computed on read by `app/services/story_length.py`, never stored. (3) A new section 2.1, **Story artifact provenance (D-3)**, is the convention every later stage table follows. See Sections 2.1, 4.1, 6 and 7.

**Update (PHASE-004 Story Bible, 2026-10-20):** migration `0023`. The first story stage. (1) New table `story_bible` (Section 4.18): one immutable row per version of a project's StoryBible, following the provenance convention of Section 2.1 (`source`, `job_id`, `version`, `inputs`, `created_at`) plus `project_id` and `content` (the bible itself). `UNIQUE (project_id, version)`. (2) `job.type` gains `write_story_bible`: the CHECK is rebuilt in batch mode, so `job` now has seven types. Unlike the lab jobs, this one **belongs to a project** (`job.project_id` is set), with `provider='llm'` and the restart rule `never_rerun`; its `input` and `output` are in Section 5. (3) The settings `llm_provider` and `llm_model`, which nothing used since PHASE-046, become **the one story LLM setting** (labels "Story provider" and "Story model (Bitdeer)"): every story stage uses them (decision D-12). The built-in default model changes from `zai-org/GLM-5.3-Flash` to `zai-org/GLM-5.3`; a value already saved is kept. While Bitdeer is not available, `llm_provider` is set to `qwen38` on the Settings page (a temporary test setup, not a code change). (4) New endpoints under `/api/projects/{id}/story-bible` (run, read, read one version). Whether the newest version is out of date is **computed on every read** from `inputs.story_sha256` and the project's current `script_text`, never stored. See Sections 2.1, 3, 4.5, 4.18, 5, 6 and 7.

**Update (PHASE-005 character and environment discovery, 2026-10-20):** migration `0024`. The second and third story stages: two focused calls that list the story's characters and its environments. (1) Two new tables, `character_discovery` and `environment_discovery` (Sections 4.19 and 4.20). Each is the shape of `story_bible`: one immutable row per run, which is one **version of the whole list** (the set carries the version, the provenance and the `content`; there is no row per character), following Section 2.1. `inputs` records the story hash **and the StoryBible version the list was made from** (`artifacts: [{"kind": "story_bible", "id", "version"}]`). `UNIQUE (project_id, version)` in each table, so the two lists are numbered separately. (2) `job.type` gains `discover_characters` and `discover_environments`: the CHECK is rebuilt in batch mode, so `job` now has nine types. They are **two job types and not one with a kind**, because the job store merges a second click into any waiting or running job of the same type for the project, so a single type would make the character run block the environment run; with two, both run at once (and beside scene discovery of PHASE-006, D-15). Both belong to a project, are `provider='llm'` with the restart rule `never_rerun`, and use the story model setting (D-12). (3) No setting is added. (4) New endpoints under `/api/projects/{id}/discovery/{kind}` (`kind` is `characters` or `environments`: run, read, read one version). A run is refused (422) when there is no saved story, no StoryBible, or when the newest StoryBible is out of date with the saved story. Whether the newest version of a list is out of date is **computed on every read**: the story text hashes differently from `inputs.story_sha256`, or the project has a newer StoryBible than the one recorded. Relations between characters are not stored (D-14). See Sections 3, 4.5, 4.19, 4.20, 5 and 7.

**Update (PHASE-006 scene discovery, 2026-10-20):** migration `0025`. The fourth story stage: the story divided into its scenes, **each scene tied to the exact slice of the author's story it owns**. (1) New table `scene_discovery` (Section 4.21): the same shape as `character_discovery`, one immutable row per run, which is one version of the whole scene list, following Section 2.1; `inputs` records the story hash and the StoryBible version it read. `UNIQUE (project_id, version)`. Each scene in `content` has `index`, `id`, `title`, `description`, `starts_with`, `start`, `end` and `text`. **The model gives only `id`, `title`, `description` and `starts_with`** (the scene's opening words, copied from the story); **code sets the rest**: scene 1 starts at character 0, every later scene starts at the word where its opening words are found, each scene ends where the next begins and the last ends at the end of the story, and `text` is `story[start:end]`. So the scenes' texts joined in order are the whole story, byte for byte, with no gap, overlap or skipped word. Scenes carry **no character or environment ids** (D-15). (2) `job.type` gains `discover_scenes`: the CHECK is rebuilt in batch mode, so `job` now has ten types. It is its own job type, so it runs beside the two PHASE-005 discovery jobs. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, and uses the story model setting (D-12). (3) No setting is added. (4) New endpoints under `/api/projects/{id}/scenes` (run, read, read one version). A run is refused (422) on the same conditions as the PHASE-005 runs: no saved story, no StoryBible, or a StoryBible out of date with the story. Whether the newest version is out of date is **computed on every read**, as for the lists of PHASE-005. See Sections 3, 4.5, 4.21, 5 and 7.

**Update (PHASE-007 character versioning, 2026-10-20):** migration `0026`. Every production-relevant change of a library character is kept as an **immutable version**, so a project can later pin one (PHASE-008). (1) New table `library_character_version` (Section 4.27): one row per version, never changed once written, numbered from 1 per character (`UNIQUE (character_id, version)`). It freezes the character's `profile` (twelve fields), its voice (`voice_id`, `voice_description`) and its current look: `look_id` plus `look_references`, the exact picture of every angle at that moment, so redoing an angle later (which updates `character_reference` in place) cannot change an old version. `library_character` stays the editable head. It follows the provenance convention of Section 2.1 where it applies (`source`, `version`, `created_at`); there is no job and no upstream artifact, and `source` is `manual` for every change made in the lab. (2) `character_take` gains a nullable `character_version`: the character's newest version when the take was made. (3) A version is added by `services/character_versions.record_version_if_changed` when the profile changes, when the voice or the voice description changes, when a look turns ready (it becomes the current look), and when an earlier ready look is made current again (`PUT /api/lab/characters/{id}/current-look`). A save that changes nothing adds no version, and archiving is not a version change. While the current look is being redone, the newest version's look part is carried forward; the redo adds its own version once the look is ready again. (4) No `job.type` change, so `job` is not rebuilt. No backfill: a character made before this migration has no version until its next change, which writes version 1. (5) **Documentation catch-up:** the Character lab's tables, which migration `0016` and later added without documentation, are now described in Sections 4.22 to 4.26; Sections 4.13 and 4.14 (the tables `0016` replaced) say so. See Sections 3, 4.22 to 4.27 and 7.

**Update (PHASE-008 character links, 2026-10-20):** migration `0027`. A story project's discovered characters are **backed by library characters, and the project pins one version of each**. (1) New table `project_character_link` (Section 4.28): one row per linked discovered character, found by `(project_id, discovery_id)` (`discovery_id` is the slug `id` inside `character_discovery.content`, the only thing that ties a link to the list, so a re-run of discovery that keeps an id keeps its link). It names the library character (`character_id`), the **pinned version** (`pinned_version`, a plain number, found by `(character_id, pinned_version)` in `library_character_version`), `how` (`created` or `mapped`) and `discovery_version` (the list version it was linked from). `UNIQUE (project_id, discovery_id)` and `UNIQUE (project_id, character_id)`: a discovered character is linked once, and a project uses a library character for one entry only. (2) `library_character` gains the nullable `origin_project_id` (FK → `project.id`, `SET NULL`) and `origin_discovery_id`, which mark a character the pipeline made for a project. (3) **A pin never moves because of a lab edit.** "A newer version is available" is computed on read (`newest version > pinned_version`) and never stored. (4) A pipeline-made character is created with its `name` from the discovery, its `notes` from the one-line description, and an **empty `species` and `appearance`** until PHASE-009 writes them; its version 1 has `source='ai'`. `character_card` leaves those two lines out when empty. (5) No `job.type` change: every link action is a synchronous database write, so `job` is not rebuilt. No backfill. See Sections 3, 4.22, 4.28 and 7.

**Update (PHASE-009 character definition, 2026-10-20):** migration `0028`. The fifth story stage: **one model call per linked character writes its structured definition** (`Path_ahead.md` Section 11), which is saved on the library character as a **new version that the project pins**. (1) `library_character` gains a nullable JSON `definition` (the character's current definition, Section 4.22). `library_character_version` gains `definition` (the definition frozen in that version), `job_id` (FK → `job.id`, `SET NULL`: the job that wrote the version; NULL for a manual one) and `inputs` (the D-3 inputs of Section 2.1: the story hash and the StoryBible and character-list versions the definition was made from; NULL for a manual one) (Section 4.27). The definition holds `visual_identity`, `default_wardrobe`, `voice_identity`, `behavior` and `era` (the shape is in Section 5). (2) `job.type` gains `define_character`: the CHECK is rebuilt in batch mode, so `job` now has eleven types. It is **one job per character** (`input.discovery_id` names it), belongs to the project, is `provider='llm'` with the restart rule `never_rerun`, and uses the story model setting (D-12). `jobs/store.create_job` gained an optional `dedupe_key`: a second click for **the same character** returns that character's waiting or running job, while different characters' jobs run side by side when the pool allows. (3) A definition run **overwrites the lab profile fields it fills**: `age`, `gender`, `species`, `has_visible_mouth`, `appearance`, `outfit`, `personality`, `voice_description`, `era_kind`, `era_years` and `era_setting`; it never changes `name` or `notes`. The text written over stays readable in the earlier version. The new version has `source='ai'`, and **the project's pin moves to it** (the pipeline's own change: a lab edit never moves a pin). A later lab edit **carries the definition forward** into its own version, so a hand edit does not lose it. When `record_version_if_changed` is given `inputs`, it also compares them, so the same text made from newer inputs is a new version and the provenance stays current. (4) A character the user **chose from the library** (`project_character_link.how = 'mapped'`) is overwritten only after the request confirms it (`confirm_overwrite`), and "Define all" skips it. (5) Whether a definition is **out of date** is computed on every read from the pinned version's `inputs` (the story text, the newest StoryBible, and the entry's name and description in the list), never stored. (6) No setting is added. New endpoints under `/api/projects/{id}/character-definitions` (read, run all, run one). See Sections 2.1, 3, 4.5, 4.22, 4.27, 5 and 7.

**Update (PHASE-010 canonical character images, 2026-10-20):** migration `0029`. The sixth story stage: **each defined character gets its look made by the pipeline, with nobody choosing a master**, by reusing the Character Lab's look pipeline. (1) `character_look` gains `project_id` (FK → `project.id`, `SET NULL`, indexed by `idx_character_look_project`), `discovery_id` (TEXT, the slug of the discovered character in that project) and `inputs` (JSON, the D-3 provenance: `project_id`, `discovery_id`, `character_version` = the version the project pinned when the look started, and `definition_sha256` = a hash of the definition it was made from) (Section 4.23). All three are NULL for a look made by hand in the lab, and **a non-NULL `project_id` is what makes a look a pipeline look**. (2) **No job type is added and no table**: the work is the lab's own jobs (`write_character_look_prompt`, then `lab_image` runs). (3) A pipeline look makes **one candidate** (a lab look still makes four), and once that picture is stored the look takes it as its master itself (D-5), then makes the four other angles as before. (4) When a pipeline look turns `ready`, in the same transaction that sets the status, `library_character.current_look_id` is set, `library_character_version` gets the next version (`source='ai'`, `job_id` = the look's prompt job, `inputs` = the `inputs` of the version the project pinned, so the Character Definition stage still reads its definition as current) and **the project's pin moves to it** (the pipeline's own change). A look made in the lab still writes a `manual` version and **never moves a pin**; redoing an angle of a pipeline look writes a new `ai` version and moves the pin again. (5) Whether images are `failed` (the look's own status, or the job of its prompt, its candidate or an angle failed) or `out_of_date` (the definition now pinned differs from the one the look recorded) is **computed on every read**, never stored. (6) No setting is added. New endpoints under `/api/projects/{id}/character-images` (read, run all, run one). See Sections 4.23, 5 and 7.

**Update (PHASE-047 character relations, 2026-10-20):** migration `0030`. The project says who is the same person at another age, a twin, or family of whom, and the definitions and the images use it. (1) New table `character_relations` (Section 4.29): the shape of `character_discovery`, one immutable row per version of the project's whole list of relations, found by the `discover_relations` job (`source` `ai`) or saved by the user (`manual`), keyed by the discovery slug ids; **a library character never carries a relation** (D-14, amended). (2) `job.type` gains `discover_relations`: the CHECK is rebuilt in batch mode, so `job` now has twelve types. (3) `character_look.status` gains `waiting` (Section 4.23): a pipeline look for a same-face variant that waits for its base's images; no job exists until it starts. The CHECK is rebuilt in batch mode. (4) The `inputs` of a definition version gain `relations_sha256` and, when the project has relations, a `character_relations` artifact (Section 4.27); the `inputs` of a pipeline look gain `relation_kind`, `base` and `resemblance_sha256` (Section 4.23). A row made before this has none of them and reads as having no relations. The downgrade drops the table, deletes `discover_relations` jobs and `waiting` looks, and restores both CHECKs. No data is touched on upgrade. Section 7 has the new row.

**Update (PHASE-012 environment library, 2026-10-20):** migration `0032`. The Character Lab gets a library of **environments** (places) with versions and a canonical reference picture. (1) `job.type` gains `write_environment_prompt`: the CHECK is rebuilt in batch mode, so `job` now has fourteen types. It is a lab job (`project_id` NULL, `provider='llm'`) that writes the prompt of one reference picture. (2) Four new tables, all global (no `project_id`): `library_environment` (Section 4.31, the editable head), `library_environment_version` (Section 4.32, one immutable profile snapshot per version, with the canonical picture `reference_image_id` chosen for it), `environment_reference` (Section 4.33, one attempt to make a version's picture) and `environment_reference_candidate` (Section 4.34, the four candidate pictures of an attempt, each a `lab_run`). (3) **A version freezes its text and its picture together**: an edit adds the next version with **no** picture, and the older version keeps its own; only the **newest** version's picture can be chosen or replaced (**tightened in PHASE-013:** a newest version that a project pins and that already has its picture is frozen too). There is no foreign key from the head to a version: the newest version is the one with the highest `version`. No column of an existing table changed, and no data is moved. See Sections 4.31 to 4.34, 5 and 7.

**Update (PHASE-011 character and narrator voices, 2026-10-20):** migration `0031`. The seventh story stage: **each defined character, and the narrator, gets a saved voice made by the pipeline**, with nobody choosing a sample. (1) `job.type` gains `design_voice`: the CHECK is rebuilt in batch mode, so `job` now has thirteen types. One job writes one voice description (one paid call to the story model); in the same transaction that marks it succeeded it queues **one design-mode Voice lab run**. (2) `lab_voice_run` gains five nullable columns: `project_id` (FK → `project.id`, `SET NULL`, indexed), `subject` (`character` or `narrator`), `discovery_id` (the slug of the discovered character), `design_job_id` (FK → `job.id`, `SET NULL`: the `design_voice` job that wrote the description) and `inputs` (JSON, the D-3 inputs the voice is compared with). A run made by hand has none of the five (Section 4.12). (3) New table `narrator_voice` (Section 4.30): the shape of `story_bible`, one immutable row per derivation (`ai`) or hand choice (`manual`) of the project's narrator voice. (4) When the run's speech is stored, `lab_voice` calls `story_voices.on_voice_finished`, which saves the `voice` row from the run and, for a character, sets `library_character.voice_id`, adds a new `ai` `library_character_version` and moves the project's pin to it (the same way PHASE-010 does for a look). A character has **no** new column: the voice is the library character's own `voice_id`. "Out of date" is never stored: a character voice is compared by `inputs.voice_facts_sha256`, a derived narrator voice by `inputs.narration_sha256`. See Sections 4.2, 4.12, 4.30, 5 and 7.

**Update (PHASE-013 environment definition and project link, 2026-10-21):** migration `0033`. A story project's discovered environments are **backed by library environments, the project pins one version of each**, and the eighth story stage **defines each environment with one model call and makes its canonical reference picture by itself**. (1) New table `project_environment_link` (Section 4.35): the shape of `project_character_link`, one row per linked discovered environment, found by `(project_id, discovery_id)`, naming the library environment, the **pinned version** (a plain number), `how` (`created` or `mapped`) and `discovery_version`; `UNIQUE (project_id, discovery_id)` and `UNIQUE (project_id, environment_id)`. (2) `library_environment` gains `origin_project_id` (FK → `project.id`, `SET NULL`), `origin_discovery_id` and a nullable JSON `definition` (Section 4.31). `library_environment_version` gains `definition`, `job_id` (FK → `job.id`, `SET NULL`) and `inputs` (the D-3 provenance, Section 4.32). The definition is `Path_ahead.md` Section 13's (architecture, layout, `visual_identity`, `important_landmarks`, `atmosphere.baseline`, `continuity_rules`) plus a top-level `era`; the shape is in Section 5. (3) `environment_reference` gains `project_id` (FK → `project.id`, `SET NULL`, indexed by `idx_environment_reference_project`) and `discovery_id` (Section 4.33): **a non-NULL `project_id` makes an attempt a pipeline attempt**, which starts **one** candidate (a lab attempt still starts four) and takes it as the version's canonical picture itself (D-5). (4) `job.type` gains `define_environment`: the CHECK is rebuilt in batch mode, so `job` now has fifteen types. It is **one job per environment** (`input.discovery_id` names it, `dedupe_key`), belongs to the project, is `provider='llm'` with the restart rule `never_rerun`, and uses the story model setting (D-12). (5) A definition run **overwrites the lab profile fields it fills** (`description`, `atmosphere`, `era_kind`, `era_years`, `era_setting`) and never `name` or `notes`; the text written over stays readable in the earlier version. The new version has `source='ai'`, and **the project's pin moves to it** (the pipeline's own change: a lab edit never moves a pin). A later lab edit carries the definition forward. An environment the user **chose from the library** is overwritten only after the request confirms it (`confirm_overwrite`); **Define all** skips it, and skips one that is already defined and current. (6) A definition needs an **up-to-date list of scenes** (the model works out from it which scenes use the place, D-15), so a newer list of scenes marks a definition out of date. Whether a definition is **out of date** is computed on every read from the pinned version's `inputs`, never stored. (7) **The picture's freeze rule is tightened** (it was "only the newest version's picture can change" in PHASE-012): a version is frozen when it is not the newest, **or** a project pins it and it already has a picture. The picture prompt is now written from the attempt's own version, not the head. (8) No setting is added and no data is moved. The downgrade deletes every link and every `define_environment` job, drops the new columns and restores the `job.type` CHECK. New endpoints: `/api/projects/{id}/environment-links` (read, link all, create, map, unlink), `/api/projects/{id}/environment-definitions` (read, run all, run one, retry the picture) and `GET /api/lab/environments/{id}/projects`. See Sections 4.31 to 4.35, 5 and 7.

**Update (PHASE-014 scene definition, 2026-10-21):** migration `0034`. The ninth story stage: **each discovered scene is defined with one model call** (story context, environment and the state of it the scene needs, time and lighting, characters and the looks they need, mood, dramatic goal, and where each character starts and ends; `Path_ahead.md` Section 16). (1) `job.type` gains `define_scene`: the CHECK is rebuilt in batch mode, so `job` now has sixteen types. (2) One new table, `scene_definition` (Section 4.36): one immutable row per run for one scene, following Section 2.1, numbered per scene (`UNIQUE (project_id, scene_id, version)`), with `scene_id` the slug `id` of the scene in `scene_discovery.content`. A scene definition belongs to the project alone: **nothing is written to the Character Lab and no pin moves**. (3) `inputs` records the story hash, the scene's own hash (`scene_sha256`: its title, description and text and its neighbours' title and description) and the artifacts it was built from: the StoryBible and the three discovered lists, **plus the definition of each character and the environment the scene chose, and only those** (each with the library object's id, the pinned version, and `definition_sha256`). (4) **Out of date is worked out on every read**: the story or the StoryBible changed, the scene or its neighbours changed, or a chosen character or environment is no longer in the newest list, is linked to another library object, or has a different definition (compared by the definition's hash, not the pin's number, because images and voices move a pin without changing the definition). A character found again that the scene did not choose does not mark it. (5) A scene can only be defined when every discovered character and environment is linked and `defined`. `environment_state` and the look names are stored as requests in the model's own words; PHASE-016 resolves them. See Sections 4.36, 5 and 7.

**Update (PHASE-015 event extraction, 2026-10-21):** migration `0035`. The tenth story stage: **the events of each defined scene are listed with one model call per scene** (what happens, in story order, as `narration`, `dialogue`, `action`, `sound_event` and `pause` events; `Path_ahead.md` Section 17). (1) `job.type` gains `extract_events`: the CHECK is rebuilt in batch mode, so `job` now has seventeen types. (2) One new table, `scene_events` (Section 4.37): one immutable row per run for one scene, following Section 2.1, numbered per scene (`UNIQUE (project_id, scene_id, version)`), with `scene_id` the slug `id` of the scene in `scene_discovery.content`. A scene's events belong to the project alone: nothing is written to the Character Lab and no pin moves. (3) `content` is `{scene_id, events, uncovered}`. **Code sets the event ids** (`evt_1`, `evt_2`, ... in order) and `scene_id`; the model gives the types and fields. **Code checks that every `narration` and `dialogue` text is found in the scene's own text, in order, word by word** (case, punctuation and quote style ignored, the word matching of scene discovery); an answer that fails is refused and asked for once more. Text of the scene that no speech event covers is **not** an error: it is stored as `uncovered` warnings (`{text, after_event_id}`), because a sentence such as "Thump." legitimately becomes a `sound_event`. (4) `inputs` records the story hash, the scene text's hash (`scene_text_sha256`) and the artifacts it was built from: the StoryBible, the lists of characters and scenes, the scene's definition (`scene_definition` row id and version) and the definition of each character the scene chose (with `definition_sha256`). (5) **Out of date is worked out on every read**: the story or the StoryBible changed, the scene's text changed, the scene was defined again (a newer `scene_definition` version) or its definition is itself out of date, a character the scene chose is gone, relinked or has another definition, or a speaker is no longer in the newest list of characters. (6) A scene can only be extracted when its definition exists and is current. See Sections 4.37, 5 and 7.

**Update (PHASE-016 look and environment-state resolution, 2026-10-21):** migration `0036`. Between the scene stages and speech: **after all scenes are defined, one model call per project maps every look and environment state the scenes asked for to the default, an existing named look or state, or one new entry that equivalent requests share** (`Path_ahead.md` Sections 14 and 16), so no picture is made twice. (1) `job.type` gains `resolve_looks_states`: the CHECK is rebuilt in batch mode, so `job` now has eighteen types. (2) Three new tables. `character_named_look` (Section 4.38) and `environment_state` (Section 4.39) hold the **named looks of a library character** ("night clothes") and the **named states of a library environment** ("night"): `slug`, `name`, `description`, `source`, the project and job that created it, and the picture link PHASE-017 fills (`look_id` and `reference_image_id`, both NULL for now). **Decision Q-2 (owner, 2026-10-21): a named look is a new record that points at a look**; `character_look` stays one image-making attempt and is not changed. The canonical look or reference is the implicit **`default`** and has no row (`slug <> 'default'` is a CHECK). Both tables are **library-wide**: they belong to the library character or environment, not to one of its versions, so any project that uses it can reuse them, and creating one adds **no version and moves no pin** (PHASE-017 does that when the pictures exist). `look_state_resolution` (Section 4.40) is the project artifact: one immutable row per run, numbered per project (`UNIQUE (project_id, version)`), following Section 2.1. (3) **Code decides what the model sees.** A request that says "default" (or nothing), and a character left out of `character_looks`, is `default` and is never sent. Requests with the same words (ignoring case and spacing) for one character or environment are grouped into one, with the scenes that made it, so the model only merges requests that are worded differently. The model sees the requests and, for each character or environment that has one, its default and the named looks or states it already has; it answers `default`, an existing id of **that** subject, or a new id. Code checks every request is answered once, every target belongs to its own subject, every new id is well formed (`^[a-z][a-z0-9_]{0,39}$`, not `default`, not taken, not repeated), the names and one-line descriptions are within their limits, and every new entry is used; an answer that fails is asked for once more and then the job fails with the reason and stores nothing. When every request is the default, the model is not called. (4) `inputs` records the story hash and the artifacts: the StoryBible, the list of scenes, **every scene's definition** (`scene_definition` row id, version and `scene_id`) and the library character or environment each subject was linked to. **Out of date is worked out on every read**: the story, the StoryBible or the list of scenes changed, a scene was defined again or added since, or a character or environment is linked to another library object. (5) A resolution can only be run when every scene in the newest list is defined and current. Running again is always allowed; with nothing changed the model sees the records the earlier run created and reuses them, so nothing new is created. See Sections 4.38 to 4.40, 5 and 7.

**Update (PHASE-017 pictures of new looks and environment states, 2026-10-21):** migration `0037`. **Every new look and environment state PHASE-016 resolved gets its pictures, made once, as edits of the canonical picture.** (1) **No table and no job type is added**: the work is the Character Lab's own jobs, and the edit prompts are templates in code (`services/look_state_edit_prompts.py`), not written by a model. (2) `character_look` gains `named_look_id` (FK → `character_named_look.id`, `SET NULL`, indexed by `idx_character_look_named_look`) (Section 4.23): a look with it set holds the pictures of that named look, makes one candidate that is an edit of the canonical front picture, chooses its master by itself (D-5) and **never becomes the character's current look**. The two tables point at each other (`character_named_look.look_id` is the finished look). (3) `environment_state` gains `lab_run_id` (FK → `lab_run.id`, `SET NULL`: the edit run that makes the picture) and `inputs` (JSON, what it was made from); `reference_image_id` is filled when the picture is stored (Section 4.39). (4) `library_character_version` gains `named_looks` (JSON list, NOT NULL, default `'[]'`: the five pictures of each **ready** named look, as the version froze them) (Section 4.27), and `library_environment_version` gains `states` (JSON list, NOT NULL, default `'[]'`: the picture of each state that has one) (Section 4.32). (5) When a named look's five pictures exist, `character_named_look.look_id` is set and the character gets a new `ai` version that freezes them; when a state's picture is stored, `environment_state.reference_image_id` is set and the environment gets a new `ai` version that freezes it **and carries its canonical picture forward**. In both cases the project's pin moves to the new version, unless the link no longer points at that character or environment (or, for an environment, a newer version was made in the lab meanwhile), in which case the pictures stay on the record and the pin is left alone. (6) What is being made, failed or ready is **computed on every read** from the records, the looks, the runs and their jobs, never stored. No backfill: the two JSON lists default to empty. New endpoints under `/api/projects/{id}/look-state-images` and two read-only lab endpoints. See Sections 4.23, 4.27, 4.32, 4.38, 4.39, 5 and 7.

**Update (PHASE-018 speech unit planning, 2026-10-21):** migration `0038`. The first speech stage: **each scene's narration and dialogue events are cut into speech units with an estimated length** (`Path_ahead.md` Section 19), ready for speech synthesis (PHASE-019). (1) **No job type and no model call**: the planning is plain code (`services/speech_unit_planner.py`), so it runs inside the request that presses **Plan**, and `job.type` is not changed. (2) One new table, `speech_units` (Section 4.41): one immutable row per run for one scene, following Section 2.1, numbered per scene (`UNIQUE (project_id, scene_id, version)`), with `scene_id` the slug `id` of the scene in `scene_discovery.content`. **`job_id` is always NULL and `source` is `ai`** (made by the pipeline, not by a person): this is the one place where Section 2.1's "the job that produced it" has no job. (3) `content` is `{scene_id, units, warnings}`; code sets every unit's id (`su_1`, `su_2`, ... in order), `order`, `part` and `parts`. Narration units have `speaker_id` null. (4) `inputs` records the `scene_events` row (id and version) the units were cut from and the three **rules** used. (5) **Three new global settings** in a new `Speech` group (Section 6): `speech_words_per_minute`, `narration_unit_max_seconds` and `dialogue_shot_margin_seconds`. (6) **Out of date is worked out on every read**: the scene's events were extracted again or are themselves out of date, or a recorded rule no longer equals the effective rule (so changing the pace, the narration limit, the margin, or the planning target maximum or H3 maximum they depend on marks the plans out of date). (7) A scene can only be planned when its events exist and are current. See Sections 4.41, 5, 6 and 7.

**Update (PHASE-019 speech synthesis for speech units, 2026-10-21):** migration `0039`. The second speech stage: **every speech unit planned by PHASE-018 is spoken in the right saved voice, and the length of the audio is measured** (`Path_ahead.md` Sections 20 and 21), so timing comes from real audio and needs no transcription. (1) **A new job type, `synthesize_speech_unit`** (`provider='gpu'`, restart rule `resume`): one job per unit, a subclass of the shared `SpeechHandler` (Breeze TTS). `job` is rebuilt for the new CHECK, as in `0036`; no row changes. (2) One new table, `speech_unit_audio` (Section 4.42): one row per speech made or being made for one unit, written when the job is queued and filled in (`path`, `size_bytes`, `sha256`, `sample_rate` and the **measured** `duration_s`) in the same transaction that finishes the job. A row is not changed otherwise, and a speech made again adds a row. (3) `audio_key` is a hash of the text, the voice, the Breeze mode and the instruction, **not** of the unit's id (which a re-plan renumbers), so a unit that did not change keeps its audio. (4) The voice is the speaker's library character's saved voice **at the version the project pins** (PHASE-011), or the project's newest `narrator_voice`. A unit with a delivery emotion is **directed** (mode `direction`, an instruction written from the emotion, guidance 4); a unit with none is **cloned** (guidance 1). (5) **Out of date is worked out on every read**: a unit whose current key has no audio, but whose earlier audio exists for the same scene and unit id, is out of date, and the reasons (text, voice, delivery) come from comparing the two rows. A unit can only be made while its scene's plan is current. (6) `inputs` records the `speech_units` row (id and version) and where the voice came from. See Sections 4.5, 4.42, 5 and 7.

**Update (PHASE-020 shot planning, 2026-10-21):** migration `0040`. The Shot Planning stage (`Path_ahead.md` Sections 22, 23 and 39): **for each scene, a model turns the scene's events and the *measured* lengths of its speech units into an ordered list of shot skeletons.** (1) **A new job type, `plan_shots`** (`provider='llm'`, restart rule `never_rerun`, the story model, D-12): one job per scene, deduped by `scene_id`. `job` is rebuilt for the new CHECK, as in `0039`; no row changes. (2) One new table, `shot_plan` (Section 4.43): one immutable row per run for one scene, following Section 2.1 and numbered per scene (`UNIQUE (project_id, scene_id, version)`), as `scene_events` is. It is a project artifact: there is no pin. (3) `content` is `{scene_id, shots}`. Each shot lists `source_event_ids`, `speech_unit_ids` (Q-15), a `type` from a fixed list, a `target_duration` and a `description`; **code sets every shot's id (`shot_1`, ...) and `scene_id`** and checks coverage and order before anything is stored. (4) **A strict gate:** a scene can be planned only when its speech plan is current and every unit's speech is `ready` with a measured length. Estimates are never used. (5) `inputs` records the story hash, the artifacts (events, speech units, **one `speech_unit_audio` row per unit with its measured length**, the scene definition and the chosen character and environment definitions with their hashes) and the two target-range rules. (6) **Out of date is worked out on every read**: any of those inputs changed, a unit's speech was made again or is no longer ready, or the target range (`shot_target_min_seconds` / `shot_target_max_seconds`) differs from the one recorded. See Sections 4.5, 4.43, 5 and 7.

**Update (PHASE-021 scene timeline, 2026-10-21):** **no schema change and no migration.** Each scene's newest shot plan is laid out in seconds and checked, and a plan with problems is planned again by itself. (1) **The timeline is not stored**: it is worked out on every read (`services/scene_timeline.py`) from the newest `shot_plan` row, the measured lengths recorded in its `inputs` and the duration policy as it is now. (2) **One new global setting**, `shot_replan_max_tries` (group `Shot duration`, whole number, default 2, from 0 to 5; 0 turns automatic re-planning off), in Section 6. (3) **Two new optional JSON keys**: `job.input.replan` of a `plan_shots` job (`{attempt, problems, previous_shots}`, present only on an automatic re-plan) and `shot_plan.inputs.replan` (`{attempt, problems}`, written on the plan that re-plan saved), and a new `timeline_problems` list in a `plan_shots` job's `output`. Plans made before this phase have none of these and read as attempt 0. See Section 5, "The timeline of a shot plan".

**Update (PHASE-022 shot definition, 2026-10-21):** migration `0041`. The Shot Definition stage (`Path_ahead.md` Sections 26 and 27): **for each planned shot, a model writes its full cinematic specification.** (1) **A new job type, `define_shot`** (`provider='llm'`, restart rule `never_rerun`, the story model, D-12): one job per shot, deduped by `shot_key` (`scene_id/shot_id`). `job` is rebuilt for the new CHECK, as in `0040`; no row changes. (2) One new table, `shot_definition` (Section 4.44): one immutable row per run for one shot, following Section 2.1 and numbered per shot (`UNIQUE (project_id, scene_id, shot_id, version)`), with the id of the `shot_plan` row it was defined from. It is a project artifact: there is no pin. (3) `content` is the Section 26 specification. **Code writes `shot_id`, `scene_id`, `duration` (from the scene's timeline) and `audio_intent.dialogue` (from the shot's dialogue speech units); the model's values for them are ignored.** There is **no music field**. `composition.shot_size` must be one of seven sizes. (4) **A strict gate:** a shot can be defined only when its scene's shot plan is current and *ready for generation* (PHASE-021), and the project's `look_state_resolution` exists, is current and covers the scene. (5) `inputs` records the story hash, the artifacts (StoryBible, the scene definition, the shot plan, the look and state resolution, and the chosen character and environment definitions with their hashes) and the shot's length. (6) **Out of date is worked out on every read**: the scene's shots were planned again, the shot plan is itself out of date (which covers the story, the StoryBible, the scene, its events, speech and the definitions of its characters and environment), or the looks and states were resolved again or are out of date. See Sections 4.5, 4.44, 5 and 7.

**Update (PHASE-025 generation request, 2026-10-21):** migration `0044`. The generation plan (`Path_ahead.md` Section 29): **for each shot whose references are chosen, deterministic code works out the exact request the video model will be asked for.** (1) **No job and no new job type**: the request is planned by code in the request (and right after a manifest is chosen), so the `job.type` CHECK is unchanged. (2) One new table, `generation_request` (Section 4.47): one immutable row per planning of one shot, following Section 2.1 and numbered per shot (`UNIQUE (project_id, scene_id, shot_id, version)`). It is a project artifact: there is no pin. (3) `content` is the request: `route` (`reference` or `text`), `endpoint`, the frame count on H3's `17n + 5` grid at or above the shot's length, the size from the project's orientation, the ordered `pictures` (`<Picture n>`) and the ordered dialogue `audios` (`<Audio n>`, each `partially_copy`, with its start time inside the shot and whether its speaker is visible); narration is never in it. The seed and the partition are not planned here: they are chosen when the request is sent (PHASE-027). (4) `inputs` records the manifest, the shot definition, the shot plan and the audio row of each dialogue line, with the hard duration bounds and the orientation used. (5) **Out of date is computed on read** and never stored: the manifest was chosen again or is out of date, a line's audio was made again or is no longer ready, the shot's length changed, the hard bounds changed or the project's orientation changed. See Sections 4.47 and 5 ("The generation request") and 7.

**Update (PHASE-024 shot reference manifest, 2026-10-21):** migration `0043`. The reference manifest (`Path_ahead.md` Section 28, steps 1 and 3): **for each defined shot, deterministic code chooses the minimum set of pictures the shot is generated from.** (1) **No job and no new job type**: the choice is made by code in the request, so the `job.type` CHECK is unchanged. (2) One new table, `shot_reference_manifest` (Section 4.46): one immutable row per selection for one shot, following Section 2.1 and numbered per shot (`UNIQUE (project_id, scene_id, shot_id, version)`). It is a project artifact: there is no pin. (3) `content` is the manifest: the framing, the focus character, the ordered `references` (at most 9, the environment last) and the `catalog` of candidate pictures with their text descriptions; `method` is `deterministic` so that a later phase (PHASE-033) can record another method. (4) The pictures come from what the project **pins** (`library_character_version.look_references` and `named_looks`, `library_environment_version.reference_image_id` and `states`), for the look and state the scene resolved to, with the default look as the fallback for an angle the resolved look lacks. (5) `inputs` records the shot definition, the look and state resolution and the pinned definitions of the characters and the environment it used. (6) **Out of date is computed on read** and never stored: the shot was defined again or its definition is out of date, the looks and states were resolved again, or a pinned version it used has moved. See Sections 4.46 and 5 ("The shot reference manifest") and 7.

**Update (PHASE-023 shot continuity, 2026-10-21):** migration `0042`. The continuity check (`Path_ahead.md` Section 26, "Shot continuity"): **for each scene, a model judges whether the shots line up at every boundary, and the shots that do not are defined again.** (1) **A new job type, `check_shot_continuity`** (`provider='llm'`, restart rule `never_rerun`, the story model, D-12): one job per scene, deduped by `scene_id`. `job` is rebuilt for the new CHECK, as in `0041`; no row changes. (2) One new table, `shot_continuity_check` (Section 4.45): one immutable row per check of one scene, following Section 2.1 and numbered per scene (`UNIQUE (project_id, scene_id, version)`), with a `round` (how many re-definitions for continuity came before it). It is a project artifact: there is no pin. (3) `content` is `{boundaries, mismatch_count}`: **code lists the boundaries** (`b0` the scene's start and shot 1, `b1` ... the cuts, the last the final shot and the scene's end) with the two states compared, and the model only says whether each matches and what is wrong. (4) **The later shot of a failing cut is defined again** (the scene-start boundary defines the first shot again, the scene-end boundary the last), with what it must match passed as data: a **new optional `continuity` key** on a `define_shot` job's input (`{check_id, round, must_start_from, must_end_at, problems}`) and **`shot_definition.inputs.continuity`** (`{check_id, round}`) on the version it makes. (5) **One new global setting**, `shot_continuity_max_rounds` (group `Shot duration`, whole number, default 2, from 0 to 5), in Section 6. (6) **Out of date is worked out on every read**: a check covers the shot plan and the exact shot definitions it read; once any shot has a newer definition, the scene reads `not_checked`. Nothing waits for the check (generation is not gated by it). See Sections 4.5, 4.45, 5, 6 and 7.

**Update (PHASE-023 revision, cut repair, 2026-10-22):** migration `0045`. A mismatch of the continuity check belongs to a **cut** (a boundary), and a cut is repaired by one call that sees both shots. (1) **A new job type, `repair_shot_cut`** (`provider='llm'`, restart rule `never_rerun`, the story model, D-12): one job per cut, deduped by `cut_key` (`scene_id/boundary_id`), so cuts that share no shot are repaired side by side. `job` is rebuilt for the new CHECK, as in `0042`; no row changes. (2) **No table is added.** The job stores one new `shot_definition` row per shot it changes, and `shot_definition.inputs.continuity` becomes `{check_id, round, boundary_id}` (`boundary_id` is new). (3) The old one-sided path is gone: a `define_shot` job no longer takes a `continuity` input and the model is no longer shown a `CONTINUITY TO MATCH` block; an old job that still carries the key is read without it. See Section 5, "The shot continuity check" and "`job.input` and `job.output` for a `repair_shot_cut` job".

**Update (PHASE-026 H3 prompt compilation, 2026-10-22):** migration `0046`. The H3 Prompt Compilation stage (`Path_ahead.md` Section 30): **for each shot whose generation request is planned, one language-model call writes the creative pieces of the final prompt and code writes everything around them.** (1) **A new job type, `compile_shot_prompt`** (`provider='llm'`, restart rule `never_rerun`, the story model, D-12): one job per shot, deduped by `shot_key` (`scene_id/shot_id`), so shots are compiled side by side. `job` is rebuilt for the new CHECK, as in `0042` and `0045`; no row changes. (2) One new table, `shot_prompt` (Section 4.48): one immutable row per compilation of one shot, following Section 2.1 and numbered per shot (`UNIQUE (project_id, scene_id, shot_id, version)`). It is a project artifact: there is no pin. (3) `content` holds the finished `prompt`, its `format` (`reference`, the six-part format, or `generate`, the three-field format), the model's `pieces`, the labels (`subjects`, `speakers`), the `warnings` and the sizes. Code writes the headings, the label definitions, the retention lines, the audio lines, the start-time cues, the "nobody speaks" and unseen-speaker sentences and `non_diegetic_music: N/A` (D-10). (4) `inputs` records the generation request the prompt was compiled for, what that request was planned from, and the StoryBible and the character and environment definitions the model was shown. (5) **Out of date is computed on read** and never stored: the shot's request was planned again, or is itself out of date (which already covers its references, its definition, the shot plan and the looks and states). See Sections 4.48 and 5 ("The shot prompt" and "`job.input` and `job.output` for a `compile_shot_prompt` job") and 7.

**Update (PHASE-027 shot generation, 2026-10-22):** migration `0047`. The H3 Generation stage (`Path_ahead.md` Section 31): **each shot's compiled prompt, pictures and dialogue audio are sent to the video model, and the clip is stored as a take of the shot.** (1) **A new job type, `generate_shot`** (`provider='gpu'`, restart rule `resume`, like a lab video clip): one job per take, deduped by `shot_key` (`scene_id/shot_id`), so shots are generated side by side while one shot never runs twice at once. It is the Video lab's clip job with another place to put the result (`jobs/generate_shot.py` subclasses `jobs/generate_lab_video.py`); an H3 clip holds 4 or 8 GPUs of the shared pool as any other. `job` is rebuilt for the new CHECK, as in `0042`, `0045` and `0046`; no row changes. (2) One new table, `shot_take` (Section 4.49): one row per run of one shot's generation, numbered per shot (`UNIQUE (project_id, scene_id, shot_id, take_number)`). It is made when the job is queued and its file columns are filled in, in the same transaction that finishes the job. (3) **The selected take of a shot is its ready take with the newest `selected_at`.** `selected_at` is set when the job finishes and again when the user selects a take, so whichever happened last decides. (4) **Out of date is computed on read** and never stored: the shot's prompt was compiled again since the take was made, or is itself out of date (which already covers its request, references and definition). (5) Nothing is generated by itself; the buttons are Generate all, Generate scene and Generate or Regenerate per shot. (6) The lab's job reader accepts a new audio source, `speech_unit`, in `job.input.audios`. See Sections 4.49 and 5 ("The shot take" and "`job.input` and `job.output` for a `generate_shot` job") and 7.

**Update (PHASE-028 story render, 2026-10-22):** migration `0048`. The Final Render stage (`Path_ahead.md` Section 32): **the selected clip of every shot is trimmed to its shot, put on one timeline with the narration, and joined into one finished video.** (1) **A new job type, `render_story`** (`provider='local'`, restart rule `start_again`, one at a time): FFmpeg only, no GPU or language model. `job` is rebuilt for the new CHECK, as in `0042`, `0045`, `0046` and `0047`; no row changes. (2) One new table, `story_render` (Section 4.50): one row per **finished** story video, numbered per project (`UNIQUE (project_id, render_number)`). Unlike a take, it is written **only on success**, in the same transaction that marks the job succeeded, so a failed or cancelled render leaves no row (and no file in the media folder). The video is stored under `media/{project_id}/` and is **not** an `asset` row; `story_render.path` is its only record. `inputs` holds the timeline the render was made from (the same JSON the job froze in `job.input.timeline`), and `levels` what the render measured and changed per shot and for the narration. (3) **Out of date is computed on read (D-3)**: a render is out of date when a scene was added, removed or planned again, or a shot has another selected take (or none) than the one the render recorded; nothing is stored. A selected take that is itself out of date is allowed (owner decision): it is a *warning* on the render, recorded in `inputs.warnings`, not a refusal. (4) Nothing starts by itself: the owner presses Render (`POST /api/projects/{id}/story-renders/run`); one-click is PHASE-030.

**Update (PHASE-029 take validation, 2026-10-22):** migration `0049`. **Every generated take is checked in code, only a passing take is selected or rendered, and a clip that fails is generated again by itself.** (1) **A new job type, `check_shot_takes`** (`provider='local'`, restart rule `start_again`, one at a time): it checks the ready takes that have no stored check (made before this phase) and starts no GPU run. `job` is rebuilt for the new CHECK, as in `0047` and `0048`; no row changes. (2) **One new nullable JSON column, `shot_take.validation`** (Section 4.49, shape in Section 5): NULL means not checked. It is written by `jobs/generate_shot.py` in the transaction that finishes the job, or by `check_shot_takes`. The checks are pure rules in `services/take_validation.py` (decodes, has sound, the size and frame count asked for, long enough, the shot's length inside the H3 bounds). (3) **`selected_at` is set only for a take that passed**, and a shot's selected take is its ready take that passed, with the newest `selected_at`; so the render needs no change. (4) **One new global setting**, `shot_take_max_retries` (group `Shot duration`, default 2, from 0 to 5; 0 turns it off), in Section 6. A retry is a new `shot_take` and `generate_shot` job with a new seed (`shot_takes.queue_retry`); its count is `shot_take.inputs.retry.attempt`, so no column holds it. No backfill: a take made before this migration reads as not checked until **Check takes** (`POST /api/projects/{id}/shot-takes/check`) is pressed. See Sections 4.49, 5, 6 and 7.

**Update (PHASE-030 story pipeline, 2026-10-22):** migration `0050`. **One click takes a story project from its raw text to a rendered video.** (1) **A new job type, `story_pipeline`** (`provider='local'`, restart rule `resume`, at most 5 at once): the run that goes through the stages in dependency order, skips what is up to date, retries a failed target up to 3 jobs per stage per run, and can pause after the stages the user ticked. `job` is rebuilt for the new CHECK, as in `0047`, `0048` and `0049`; no row changes. (2) **No new table and no new column.** The run's state is `job.output` (shape in Section 5: each step's status and progress, the tries and errors per target, every job id the run made, problems, warnings, `paused_at` and `continued`) and `job.input` holds the choices made at Start (`pause_after`, `confirm_overwrite`). (3) The run writes nothing to the story tables itself: it calls each stage's own start function for each missing or out-of-date target, so the rows are the ones the stage buttons make (Section 7). (4) **Stop** is the existing job cancel; it also cancels the run's queued jobs. The downgrade deletes `story_pipeline` jobs and restores the CHECK.

**Update (PHASE-032 continuity shots, 2026-10-22): no migration, no new table, no new column, no new job type.** **A shot can continue the shot before it with no cut: it starts from the last frame of that shot's selected take, waits for it, and is out of date when that take is replaced.** (1) **`shot_plan.content.shots[].continues_previous`** (boolean): the Shot Planning model sets it, and code forces it `false` on the first shot of a scene. A plan stored before this phase has no such key and reads as `false`. (2) **`generation_request.content.anchor`** (`{from_shot_id, use, picture_order}`, `use` is `first_frame` or `reference`) is set when the shot continues the one before it, and absent otherwise. A continuity shot **with no dialogue** has route `first_frame` (the generate endpoint, no pictures and no audio; the anchor is its first frame, `picture_order` null). A continuity shot **with dialogue** keeps route `reference` and gets one more entry in `pictures` with `kind: "anchor"` (`lab_image_id` null, `subject_id` the previous shot, `view` `last_frame`) at `picture_order` (Q-7). (3) **The frame is cut only when the take is queued** (`shot_takes._queue`), from the previous shot's selected take at that shot's target duration (frame `boundary_frame(target) - 1`, kept inside the clip), and stored as an `asset` row: `kind='frame'`, `source='derived'`, `provenance = {kind: "continuity_anchor", take_id, take_number, shot_id, frame_index, target_seconds}`. A frame already cut from the same take at the same frame number is reused. (4) **`shot_take.inputs.anchor`** (`{from_shot_id, take_id, take_number, frame_index, asset_id, use}`) records which take the clip was made from; a take is out of date (computed on read, nothing stored) when the previous shot's selected take is another one, is gone, or is itself out of date. **`shot_take.inputs.chain`** (`true`) is set by **Generate all** and **Generate scene**: when such a take becomes its shot's selected take, `shot_takes.start_dependents` queues the shot that continues it. A single **Generate** or **Regenerate** sets no `chain` and never starts another shot. (5) A shot that continues another cannot be queued before that shot's status is `generated`. See Sections 4.43, 4.47, 4.49 and 5.

**Update (PHASE-033 LLM reference selection, 2026-10-22):** migration `0052`. **A shot's reference pictures can now be chosen by the language model** (`Path_ahead.md` Section 28, step 2), with the fixed rule of PHASE-024 as the fallback. (1) **A new job type, `select_shot_references`** (`provider='llm'`, restart rule `never_rerun`, deduped by `shot_key`, one job per shot; the story model role): it asks the model, checks the answer in code and stores the manifest in the transaction that finishes it. `job` is rebuilt for the new CHECK, as in `0047` to `0051`; no row changes. (2) **No new table and no new column.** `shot_reference_manifest.job_id`, always NULL until now, holds the job for a manifest the model's job made (the fixed rule still makes its manifests with no job, so `job_id` stays NULL for those). Which method chose a manifest is in its JSON `content`: `method` is `llm` or `deterministic`, each picture the model chose has a `reason`, and `fallback_reason` says why the fixed rule chose when the model was meant to (Section 5, "The shot reference manifest"). A manifest made before this revision reads as it was: `deterministic`, with no `reason` and no `fallback_reason`. (3) **A new setting, `reference_selection_method`** (`llm` by default, or `deterministic`; Section 6). (4) The model's answer is accepted only when every id is in the catalog, each visible character has 1 to 3 pictures (at most one of each view), the environment has exactly 1, at most 9 in all, and the picture of the look or state the scene uses is chosen wherever it exists; code sets the order (the focus character first, the environment last). An answer that fails is asked for once more, then (and when the call itself fails) the fixed rule chooses from the same catalog; the job fails only when that refuses too. (5) The story pipeline's `references` step is no longer inline: with the model it makes jobs.

**Update (PHASE-031 dialogue check, 2026-10-22):** migration `0051`. **A take whose shot carries dialogue is transcribed with Parakeet, and the heard words are compared with the shot's dialogue lines before the take can be selected or rendered.** (1) **A new job type, `check_take_dialogue`** (`provider='gpu'`, restart rule `resume`, deduped by `take_id`; a small Parakeet run on the GPU server): it uploads the take's stored clip, submits the transcription, polls, downloads the transcript, compares and stores the result. `job` is rebuilt for the new CHECK, as in `0047` to `0050`; no row changes. (2) **One new nullable JSON column, `shot_take.dialogue_check`** (Section 4.49, shape in Section 5): NULL means the dialogue was not checked, and it is always NULL for a take whose shot has no dialogue (such a shot is never transcribed). It is written by the `check_take_dialogue` job in the transaction that finishes it. The comparison is the pure rule in `services/dialogue_check.py`: both sides are normalized (Unicode NFKC, lower case, apostrophes dropped, other punctuation turned into spaces) and compared word by word with `difflib.SequenceMatcher`; a take passes when the similarity in percent is at least the new setting, and a clip where nothing was heard always fails. (3) **Selection:** a take with dialogue is selected only when its technical check **and** its dialogue check passed. `jobs/generate_shot.py` queues the `check_take_dialogue` job in the transaction that stores a clip that passed its technical check and sets no `selected_at`; the dialogue job sets it when the check passes (and leaves an existing `selected_at` alone). A failed dialogue check is a `kind: "clip"` failure: it goes through `shot_takes.queue_retry` with the same `shot_take_max_retries` limit. (4) **One new global setting**, `dialogue_match_threshold` (group `Shot duration`, percent, default 80, from 0 to 100), in Section 6. (5) Which lines a take must contain is recorded on it: `shot_take.inputs.dialogue` (a list of `{unit_id, label, text, starts_in_shot_seconds}`, copied from the generation request when the take is made); a take made before this migration has no such key and reads the lines from its generation request. No backfill: such a take with dialogue reads as not checked until **Check takes** (`POST /api/projects/{id}/shot-takes/check`), which now also queues the missing dialogue checks. See Sections 4.49, 5, 6 and 7.

**Update (PHASE-049 speech mode, 2026-10-22):** migration `0054`. **A project says how its story is spoken, once, when it is created.** (1) **One new column, `project.speech_mode`** (Section 4.1): `both`, `no_dialogue` or `no_narration`, NOT NULL, default `both` (every project made before this phase reads `both`), with the CHECK `ck_project_speech_mode_valid`. It is never changed after creation. (2) **No new table, no new job type.** The mode is copied into the `input` of the `extract_events` and `plan_shots` jobs (`speech_mode`; a job queued before this phase has none and reads `both`). The event types of `scene_events.content.events` follow it: no `dialogue` event for `no_dialogue` (a character's lines are `narration` events, copied from the story as written), no `narration` event for `no_narration`. Nothing already stored changes.

**Update (PHASE-037 editing of story-structure and scene artifacts, 2026-10-22): no migration, no new table, no new column, no new job type.** Every table below already allows `source = 'manual'` and a NULL `job_id` (Section 2.1), so the user's edits need no schema change. (1) **A saved edit is a new row, never a change to an old one**, with `source = 'manual'`, `job_id` NULL and the next `version`, in `story_bible` (Section 4.18), `character_discovery` and `environment_discovery` (Sections 4.19 and 4.20), `scene_discovery` (4.21), `scene_definition` (4.36), `scene_events` (4.37) and `speech_units` (4.41). (2) **A manual row records the same `inputs` a job would have recorded at that moment** (the story's SHA-256 and the upstream artifacts that were newest: the same keys, so out-of-date is worked out by the same code on read), so what the edit was made from is known and a later change upstream marks it out of date like any other version. Nothing new is stored. (3) **The content passes the same checks as the model's answer** (the stage's own writer: `check_bible`, `check_items`, `check_scenes`, `check_definition`, `check_answer` plus `check_coverage`); a refused edit writes nothing. Event ids (`evt_1`, ...) are set from the order, as for the model. (4) **A speech-unit edit is a re-split only**: the new `speech_units` row has `source = 'manual'`, its units come from the user's cuts, and the units of each event, joined, hold exactly the event's words. (5) **Running the model over a newest `manual` row asks first** (a 422 unless the request says `confirm_replace_manual`); the "all" actions (Define all, Extract all, Plan all) skip such rows, and the story pipeline lists them as consent items. The model's result is added as the next version on top; the manual version stays in the list. (6) A save is refused while a job for the same target is queued or running, and removing a character or environment that a scene's newest definition or events use is refused. See Sections 2.1 and 7.

**Update (PHASE-038 editing of directing and generation artifacts, prompt on hover and feedback, 2026-10-22): no migration, no new table, no new column, no new job type.** The same rule as PHASE-037 (Section 2.1): `source = 'manual'` and a NULL `job_id` were already allowed, so nothing changes in the schema. (1) **A saved edit is a new row, never a change to an old one**, with `source = 'manual'`, `job_id` NULL and the next `version`, in `shot_plan` (Section 4.43), `shot_definition` (4.44), `shot_reference_manifest` (4.46) and `shot_prompt` (4.48). (2) **A manual row records the `inputs` a job would have recorded at that moment**, so it goes out of date by the same code on read. (3) **The content passes the same checks as the model's answer** (`shot_planning_writer.check_shots` and the timeline checks, `shot_definition_writer.check_answer`, `reference_selection.manual`, `shot_prompt_writer.check_answer`); a refused edit writes nothing. A manual manifest has `content.method = "manual"`, and a manual prompt keeps the model's pieces as the user edited them, with everything else rebuilt by code. (4) **A new JSON key, `inputs.feedback = {text, base_version}`,** on a `shot_plan`, `shot_definition` or `shot_prompt` version that a model wrote from the user's note, and **`job.input.feedback = {text, base_version, previous}`** on the job that made it (Section 5). It is absent when there was no note, so every older row reads as before. A note applies once. (5) **A shot whose newest definition is manual is frozen in a continuity repair**, and every "all" action (Plan all, Define all, Select all, Compile all) skips a newest manual row; running the model over one needs `confirm_replace_manual`; the story pipeline lists them as consent items. (6) **A take records the prompt it was made from** in `shot_take.inputs.artifacts` (as since PHASE-027); the API now exposes it as `prompt_version`. (7) **The prompt behind an artifact is not stored again**: it is read from the job that made the artifact (`job.input.request` and `job.output`, or the media request) through `GET /api/jobs/{job_id}/prompt` and `GET /api/lab/images/{image_id}/prompt`. See Sections 2.1, 5 and 7.

**Update (PHASE-039 staleness across story artifacts, 2026-10-22): no migration, no new table, no new column, no new job type.** Everything new lives in JSON `inputs` and in code that reads it. (1) **One transitive, narrow staleness, computed on read and never stored** (Section 2.1): each stage still works out its own `out_of_date` status and reasons from what its rows recorded, and passes it down by reading its upstream's status; `services/staleness.py` only collects them into one overview in the order of the story pipeline (`GET /api/projects/{id}/staleness`). (2) **A new JSON key, `inputs.accepted = {from_id, from_version, stands_for: [row ids]}`,** on a row written by **Accept as is** (`POST /api/projects/{id}/staleness/accept`). Accepting keeps the content and writes a new version row (`source` `manual`, `job_id` NULL) whose `inputs` are rebuilt from what is current; `stands_for` lists the earlier row ids whose content the new row repeats exactly (empty when the content came out different). Whatever was built from one of those rows still counts as built from the new row (`services/provenance.same_row`), so accepting one artifact does not make everything below it stale. It starts no job and calls no model. It applies to the Story Bible, the three discovery lists, character relations, scene definitions, scene events, speech units, shot plans, shot definitions, shot reference manifests and shot prompts; the rest (definitions stored as library versions, pictures, voices, speech audio, generation requests, continuity checks, takes and renders) are made again instead. (3) **Narrower dependencies.** A shot plan no longer goes out of date because one speech line was made again: only when the new audio gives the scene's timeline a **blocking** problem; the generation request already records the audio of each line. A shot definition records `inputs.uses` (the looks and states it chose, for the characters and the environment it uses) and the plan shot's `skeleton_sha256`, and its recorded artifacts name only the characters it uses; a reference manifest's artifact records carry `variant` and `pictures_sha256` for each subject. A pin that moves for a reason a shot does not use (for example a new voice) leaves the shot current. (4) **Story render:** a render is out of date when a selected take is, or when the narration it used was made again, and a new render takes the narration from the speech made now. (5) **Look and state pictures** show `reasons` in the API when the canonical picture they were edited from was replaced; their `status` is unchanged. (6) **Replace picture** (`POST /api/projects/{id}/environment-definitions/{discovery_id}/replace-picture`): the picture of a pinned `library_environment_version` is frozen, so a new version is written with the same `definition`, `profile`, `states` and `inputs` and **no** picture, the project's `project_environment_link.pinned_version` moves to it, and the pipeline's own picture attempt (`environment_reference`) is started for it. The old picture stays with the old version. See Sections 2.1 and 4.31 to 4.35.

**Update (PHASE-040 selective regeneration, 2026-10-22): no migration, no new table, no new column, no new job type.** A `story_pipeline` run (PHASE-030) gains a **scope**, kept only in JSON. (1) `job.input.scope` is `"all"` (the default, and what a run without the key means) or `"out_of_date"`. A run of scope `out_of_date` looks only at targets whose output exists and is out of date (what each stage's `state()` already says), at targets that never existed but that its own work upstream makes necessary in a scene or group that already has output (for example a new shot after a scene was planned again), and at what is already being worked on; everything else is left as it is. (2) `job.output.steps[key].left_alone` counts the targets a run left as they are in that step (0 for a run of scope `all`; absent in runs made before this phase). They are not counted in `done` or `total`. Nothing about staleness is stored: it is still computed on read (D-3). The run writes no row of its own and makes the same jobs, takes, speech audio rows and renders the stage buttons make; those tables are append-only, and a shot keeps its earlier selected take until a new take passes its checks, so the earlier outputs stay available until a new one replaces them. See Section 5, "`job.input` and `job.output` for a `story_pipeline` job".

**Update (PHASE-041 review points, 2026-10-22):** migration `0055`. **A project saves the places the pipeline should stop and wait.** (1) **One new column, `project.review_points`** (Section 4.1): a JSON list of review point keys, NOT NULL, default `'[]'` (every project made before this phase has none, so nothing about it changes). The keys are `story_structure`, `images`, `scenes`, `shot_plans` and `shots` (`services/review_points.py`), stored in the order of the pipeline without repeats; `PATCH /api/projects/{id}` takes the whole list and refuses an unknown key. (2) **No new table, no new job type.** A `story_pipeline` run copies the list into `job.input.review_points` when it starts, so changing the setting does not change a run that is going. The run's `job.output` gains `review_at`, `reviewed`, `rejected` and `recheck` (Section 5). Approving and rejecting store nothing else: a rejected target is made again by its stage's own start function, so the rows are the ones the stage's own button would have made, and the artifacts are identical whether or not a review point is enabled. See Section 5, "`job.input` and `job.output` for a `story_pipeline` job".

**Update (PHASE-042 adopting library versions, 2026-10-23):** migration `0056`. **A project can move its pin to another version of a library character or environment.** (1) **One new nullable column on each link table, `provenance_version`** (`project_character_link` Section 4.28, `project_environment_link` Section 4.35): a plain number (not a foreign key, like `pinned_version`), NULL for every existing link, so nothing about them changes. It is the version of the same library item whose `inputs` still stand for the project's own definition. It is set only when a project **adopts** a version made by hand in the lab, which has no `inputs` (D-3), so the Character and Environment Definition stages can keep reading the project's definition as built from its story, and a changed story still marks it out of date. (2) **No new table, no new job type.** Adopting is a synchronous write of `pinned_version` and `provenance_version` (`services/library_adoption.py`); what depends on the pin goes out of date by the PHASE-039 rules and is made again by the user with "Regenerate out-of-date" (PHASE-040). (3) "A project is complete" (Q-9) is **read, not stored**: a project is complete when at least one `story_render` row exists for it.

**Update (PHASE-043 rapid exchange, 2026-10-23): no migration, no new table, no new column, no new job type.** **One shot can hold a quick back-and-forth between two characters: the clip cuts at each line.** (1) **`shot_plan.content.shots[].rapid_exchange`** (boolean): the Shot Planning model or the user sets it; a plan stored before this phase has no such key and reads as `false`. It is accepted only for a shot that carries two or three lines of dialogue (no narration) from exactly two speakers who take turns, and never together with `continues_previous`. (2) **`generation_request.content.exchange`** (`{cuts: [{shot, audio, speaker_id, at_s}]}`) is set for such a shot and absent (null) otherwise: one cut for each line in order, the first at 0 and each later one at its line's `starts_in_shot_seconds`. The route stays `reference`; both speakers must be visible with a character picture, and the shot cannot have a continuity anchor. (3) **`shot_prompt.content.pieces`** has `shot_1`, `shot_2`, ... instead of `shot`, and **`content.cuts`** (`[{shot, cue, audio_label, speaker, subject_label, text}]`) lists the internal shots; both are absent from the prompt of any other shot. The prompt's `detailed_description` holds `[Shot 1]` and then `[Shot n] At MM:SS.mmm, ...` for every later cut, written by code. (4) The skeleton that a shot definition is checked against gains `rapid_exchange: true` **only for an exchange shot**, so no other shot's definition becomes out of date. Section 5 (the shot plan, the generation request and the shot prompt) says the same where those artifacts are described.

**Update (MUSIC-004 editing in the Music lab, 2026-10-24):** migration `0063`. **The Music lab can change a sound it already has.** Five edits (ACE-Step 1.5 repaint and cover, Stable Audio 3 inpaint and transform, Stable Audio Open transform) take a source sound, and the answer is a normal lab run. (1) **One new table, `lab_music_source`** (Section 4.57): an audio file made for editing, either a recording a person uploaded or two lab runs joined end to end (the recipe of the join is kept). (2) **Three new nullable columns on `lab_music_run`** (Section 4.57): `operation` (`repaint`, `cover`, `inpaint` or `transform`; NULL for a run made from text), `source_run_id` (FK to `lab_music_run.id`, `SET NULL`) and `source_id` (FK to `lab_music_source.id`, `SET NULL`). A `CHECK` says a run made from text has neither source, and an edit has exactly one of them. Every run made before the migration reads as a text run, so nothing is backfilled. (3) **No new job type**: an edit is a `lab_music` job whose input also carries `operation` and `source` (Section 4.57); the window or the strength is in the run's `fields`, the seed in `params`, as for every run. See Section 4.57.

**Update (MUSIC-005 round-2 trials, 2026-10-24):** migration `0064`. **The Music lab has a review screen for the cases of a trial round.** (1) **One new table, `lab_music_trial_case`** (Section 4.58): one row per case, with the guide text the screen shows (what to verify, what was done, the prompt in plain words), the lab runs and the local recordings the case made, and the person's answer. No existing table or column changes, so nothing is backfilled. (2) **`lab_music_source.recipe` of a join gains two optional keys**, `crossfade_s` (the two parts overlap by this long, fading one into the other) and the join may have **one** part followed by a silent tail (Section 4.57). A recipe without these keys reads as before. See Section 4.58.

**Update (MUSIC-003 audio measurements, 2026-10-24):** migration `0062`. **What is in a sound file is measured once and stored.** One new table, `audio_measurement` (Section 4.56), keyed by the file's `sha256` and the version of the analysis (`services/audio_analysis.ANALYSIS_VERSION`): the length, leading and trailing silence, silences inside the sound, integrated loudness, a short-term loudness curve, true peak and clipping, the loudest moment, sudden sounds, quiet points, places where the sound changes character, and whether the sound ends with a decay or is cut. The key is a content hash that `lab_music_run`, `speech_unit_audio` and `shot_take` already store, so no existing table changes and a later music take needs no migration. Nothing is stored on the file's own row, and nothing about staleness is stored: a file whose bytes change has a new hash, and a changed analysis has a new version, so the old row is simply not read. `GET /api/lab/music/runs/{id}/measurements` measures a lab run the first time it is asked for. No job type is added. See Section 4.56.

**Update (PHASE-055 deleting projects and library items, 2026-10-24):** migration `0061`. **Projects, library characters and library environments can be deleted.** One new table, `project_missing_library_item` (Section 4.55): when a library character or environment is deleted, each project that used it gets one row, written before the library row goes (its links and cast rows then cascade away). The row lets the project show the entry as "deleted from the library" and stops the pipeline from quietly making a new item for it; linking the entry again clears it. No column is added or changed. Foreign keys that already existed do the rest: deleting a `project` row cascades to every story artifact and job, and deleting a `library_character` or `library_environment` row cascades to its versions, looks, takes, named looks, references, states, views, links and cast rows. The stored files are deleted by code, not by the database (`services/storage.delete_media`, `delete_project_dir`): a project's folder `media/<project_id>/`, and a library item's pictures, cut-outs, speech and clips under `media/lab/` only when no remaining row uses them. The "Never deleted" notes on `library_character`, `library_environment`, `lab_run`, `voice` and the stored files are therefore no longer true; a deletion is always the user's explicit choice.

**Update (PHASE-050 to PHASE-054 environment views, scene staging and shot-aware backgrounds, 2026-10-23):** migrations `0058`, `0059` and `0060`. **Two speakers in one room no longer get the same background.** A place is mapped, each scene is staged, a place gets several views, and every shot picks one. (1) **A spatial plan** (PHASE-050): `library_environment.definition` and `library_environment_version.definition` gain `spatial_plan` (`master_view`, `sides`, `zones`, Section 5); the canonical picture profile is `QWEN_IMAGE_21_ENVIRONMENT_SHEET` version 2. No column is added: it is part of the definition JSON. (2) **Scene staging** (PHASE-051, migration `0058`): new table `scene_staging` (Section 4.51), one immutable row per version of one scene's staging (where each character stands, the screen side, the background side, the axis and the moves), following Section 2.1. (3) **Environment views** (PHASE-052, migration `0059`): new tables `environment_view` (Section 4.52, a named view of a library environment, an edit of the master picture, never a version) and `environment_view_plan` (Section 4.53, one version of the views one environment needs in one project and which views cover each background side of each scene); `library_environment_version` gains `views` (JSON, default `'[]'`, Section 4.32), the pictures of the views a version froze. (4) **Views in states** (PHASE-053, migration `0060`): new table `environment_view_state` (Section 4.54), the picture of one view in one named state of the environment; the frozen `views` of a version hold them as `states`. (5) **Shots** (PHASE-054): no table or column. A shot definition's `content` gains `composition.view` (the id of the view behind the shot, or `establishing` for the master picture) and, for each entry of `characters`, `zone`, `screen_side` and `background_side`, written by code from the staging; its `inputs` gain `staging.sha256` (what the shot was staged from; the shot is out of date when it changes) and two artifacts (`scene_staging`, `environment_view_plan`). A scene that was never staged is defined as before, with none of these; a definition without them reads as out of date once its scene is staged. The reference catalog (`shot_reference_manifest`) now offers each view's picture under `view` = the view's slug, and its pictures in states under `variant` = the state's slug; the master stays `view` = `environment`. (6) `job.type` gains `stage_scene`, `plan_environment_views` and `write_environment_view_prompt`: the CHECK is rebuilt in batch mode (migrations `0058` and `0059`). All three belong to a project, are `provider='llm'` with the restart rule `never_rerun` and use the story model (D-12), except the prompt job, which uses the image-prompt model. (7) The story pipeline has two new steps, `scene_staging` and `environment_views`, and a new review point, `staging` (`services/review_points.py`, off by default; stored in `project.review_points` like the others). Nothing about staleness is stored: it is computed on read (D-3). Migration `0057` (the Music lab's `lab_music_run` table and its two job types) is not described in this document. See Sections 2.1, 4.32, 4.51 to 4.54 and 5.

**Update (MUSIC-006 Music Bible, 2026-10-25):** migration `0065`. **The first music stage of a story project: the Music Bible.** (1) **One new table, `music_bible`** (Section 4.59): one immutable row per version, following Section 2.1, holding the four directions, the choice with its reasons and the Bible itself. (2) **`project` gains `music_enabled`** (Section 4.1): `BOOLEAN NOT NULL DEFAULT 1`, so every project that exists, and every new one, has music on. It is changed with `PATCH /api/projects/{id}` at any time (unlike `speech_mode`). When it is off the pipeline step `music_bible` counts as done and nothing is made. (3) **`job.type` gains `write_music_bible`**: the CHECK is rebuilt in batch mode, so `job` now has thirty-six types. It is a job of the project, `provider='llm'`, restart rule `never_rerun`, on the story model (Section 5). (4) **One new global setting, `music_max_themes`** (Section 6, group `Music`, default 3): the most themes a Bible may have. (5) **The story pipeline has a new step, `music_bible`**, right after `events`; it has 27 steps (Section 5). No existing column is changed, and nothing is backfilled. See Section 4.59.

**Update (MUSIC-007 themes and their emotional versions, 2026-10-25):** migration `0066`. **Each theme of the Music Bible is recorded, and every emotion it has gets its own version.** (1) **Three new tables** (Sections 4.60 to 4.62): `music_theme` (one immutable row per recording of one theme: the ACE-Step fields the model wrote, what it was made from, and which candidate is canonical), `music_theme_candidate` (the candidate recordings of a `music_theme` row) and `music_theme_version` (one emotional version made from the canonical candidate). Every recording is a normal Music lab run (`lab_music_run` and a `lab_music` job); these tables only say what a run is for. (2) **`job.type` gains `write_music_theme_prompt`**: the CHECK is rebuilt in batch mode, so `job` now has thirty-seven types. It is a job of the project, `provider='llm'`, restart rule `never_rerun`, on the story model (Section 5). (3) **Two new global settings** (Section 6, group `Music`): `music_theme_candidates` (default 3) and `music_theme_duration_s` (default 30). (4) **The story pipeline has a new step, `music_themes`**, right after `music_bible`; it has 28 steps (Section 5). (5) **Emotional versions are made from text, not from the canonical recording** (MD-6, changed 2026-10-25): `music_theme_version.method` is `text`, the only value the CHECK allows. No existing column is changed, and nothing is backfilled. See Sections 4.60 to 4.62.

**Update (MUSIC-008 music plan with critics, 2026-10-25):** migration `0067`. **The whole story gets one music plan: where the score, the ambience, the point sounds, the hits and the silence go, reviewed by four critics.** (1) **One new table, `music_plan`** (Section 4.63): one immutable row per version, following Section 2.1, holding the condensed story timeline the plan was written against, the plan as first written (`draft`), the rounds of critics and revisions, the final plan (`content`) and measured facts about it. (2) **`job.type` gains `write_music_plan`**: the CHECK is rebuilt in batch mode, so `job` now has thirty-eight types. It is a job of the project, `provider='llm'`, restart rule `never_rerun`, on the story model (Section 5). (3) **One new global setting, `music_plan_critic_rounds`** (Section 6, group `Music`, default 2, from 0 to 3): the most review rounds. (4) **The story pipeline has a new step, `music_plan`**, right after `shot_plans` (it needs the shot plans and the Music Bible); it has 29 steps (Section 5). With music off it counts as done. No existing column is changed, and nothing is backfilled. See Section 4.63.

**Update (MUSIC-009 cue detail and prompts, 2026-10-25):** migration `0068`. **Each cue of the music plan gets its exact detail and several wordings of the prompt for its music model, and all prompts are audited together.** (1) **Two new tables.** `music_cue` (Section 4.64): one immutable row per cue per plan version, following Section 2.1, holding the cue's detail, the items to generate (the cue itself and each hit it asked for) with their wordings, and any objection to the plan. `music_cue_audit` (Section 4.65): one row per audit over all of a plan version's prompts. (2) **`job.type` gains `write_music_cue` and `audit_music_cues`**: the CHECK is rebuilt in batch mode, so `job` now has forty types. Both are jobs of the project, `provider='llm'`, restart rule `never_rerun`, on the story model (Section 5). (3) **Three new global settings** (Section 6, group `Music`): `music_cue_wordings` (default 3, from 1 to 6), `music_cue_handles_s` (default 4, from 0 to 15) and `music_cue_pushback_rounds` (default 1, from 0 to 3). (4) **The story pipeline has a new step, `music_cues`**, after `shot_definitions` (it needs `music_plan`, `music_themes` and `shot_definitions`); it has 30 steps (Section 5). With music off it counts as done. No existing column is changed, and nothing is backfilled. See Sections 4.64 and 4.65.

**Update (MUSIC-010 cue takes and selection, 2026-10-25):** migration `0069`. **Every cue and hit of the music plan is recorded as takes, checked, and one is selected.** (1) **One new table, `music_take`** (Section 4.66): one row per take, holding which cue, item and detail it was made for, the prompt fields and seed, the check, and the selection, rejection (with the owner's note) and lock. The recording itself is a Music lab run (`lab_music_run`, with its `lab_music` job); `music_take.lab_run_id` points at it. (2) **`job.type` gains `rewrite_music_prompt`**: the CHECK is rebuilt in batch mode, so `job` now has forty-one types. It is a job of the project, `provider='llm'`, restart rule `never_rerun`, on the story model (Section 5). (3) **One new global setting** (Section 6, group `Music`): `music_take_max_retries` (default 2, from 0 to 5). (4) **The story pipeline has a new step, `music_generation`**, after `music_cues` (it needs `music_cues`); it has 31 steps. With music off it counts as done. No existing column is changed, and nothing is backfilled. See Section 4.66.

**Update (MUSIC-011 placement, 2026-10-25):** migration `0070`. **Every selected music take is placed on the finished video's timeline, in samples.** (1) **One new table, `music_placement`** (Section 4.67): one immutable row per placement run, versioned per project like the music plan, holding what it was made from (`inputs`) and every placed sound with its fades, joins and fallbacks (`content`). (2) **`job.type` gains `place_music`**: the CHECK is rebuilt in batch mode, so `job` now has forty-two types. It is a job of the project, `provider='llm'`, restart rule `never_rerun`, on the story model (Section 5). (3) **Four new global settings** (Section 6, group `Music`): `music_place_tight_ms` (250), `music_place_loose_ms` (1500), `music_place_widen_pct` (100) and `music_crossfade_ms` (3000). (4) **The story pipeline has a new step, `music_placement`**, after `shot_generation` (it needs `music_generation` and `shot_generation`); it has 32 steps. With music off, or with nothing to place, it counts as done. No existing column is changed, and nothing is backfilled. See Section 4.67.

**Update (MUSIC-012 render with music, 2026-10-26):** migration `0071`. **The story render mixes in the placed music and ambience, and every render's sound is brought to a target loudness.** (1) **One new column, `project.ambience_enabled`** (Section 4.1; BOOLEAN NOT NULL DEFAULT 1, on for every project, existing ones included): a render-time switch for the beds and the point sounds Stable Audio makes. It only matters while `project.music_enabled` is on. (2) **`job.type` gains `preview_music_mix`**: the CHECK is rebuilt in batch mode, so `job` now has forty-three types. It is a job of the project, `provider='local'`, restart rule `start_again` (Section 5). (3) **Five new global settings** (Section 6): `music_duck_low_db` (-18), `music_duck_medium_db` (-10), `music_bed_shot_duck_db` (0) in group `Music`, and `render_loudness_lufs` (-14) and `render_true_peak_db` (-1) in group `Story`. (4) **The frozen render timeline is version 2** (`story_render.inputs`, Section 5, "The story render"): it gains `music`, `master`, the music constants and `shots[].bed_duck`, and `story_render.levels` gains `music` and `master` (Section 4.50). Stored version 1 renders are still read, only with `.get`; a queued version 1 job fails with "Render again". (5) **The story pipeline's `render` step now needs `music_placement`** as well as `shot_generation` (it is done when music is off or there is nothing to place). No table is added, no existing row is changed and nothing is backfilled. See Sections 4.1, 4.50, 5 and 6.

**Update (EXPLAINER-002 project kind, 2026-10-27):** migration `0072`. **A project says what it is, once, when it is created: a `story` or an `explainer`.** (1) **One new column, `project.kind`** (Section 4.1): `story` or `explainer`, NOT NULL, default `story` (every project made before this reads `story`), with the CHECK `ck_project_kind_valid`. It is never changed after creation: `PATCH /api/projects/{id}` has no `kind` field. An explainer always has `speech_mode = 'both'`, and its cast (one presenter and at most one set, both `as_is`) is written in the same transaction as the project and cannot be changed afterwards. (2) **No new table, no new job type, no new setting.** The kind reaches the prompts through the job inputs: `speech_mode` of the `extract_events` and `plan_shots` jobs can now also be `explainer`, a `define_shot` job has `explainer` (boolean, absent reads false), and a stored generation request has `explainer: true` only for an explainer's shot (and its audios have `marker: 'fully_copy'`). A B-roll shot of an explainer has a `shot_reference_manifest` with an empty `references` list. Nothing already stored changes. See `Explainer_implementation_phases.md`.

**Update (EXPLAINER-007 caption settings and word timings, 2026-10-28):** migration `0073`. **An explainer can have word-synced captions and callouts, and every speech of an explainer gets a start and an end time for each of its script words.** (1) **Two new columns, `project.captions` and `project.callouts`** (Section 4.1; BOOLEAN NOT NULL DEFAULT 1, on for every project, existing ones included). They are read only for an explainer, at render time, so `PATCH /api/projects/{id}` may change them at any time; for a story the PATCH is refused with 422, and `POST /api/projects` keeps the defaults. (2) **`job.type` gains `time_speech_words`**: the CHECK is rebuilt in batch mode, so `job` now has forty-four types. It is a job of the project, `provider='gpu'`, restart rule `resume`, deduped by `speech_unit_audio_id` (Section 5). (3) **One new table, `speech_word_timing`** (Section 4.68): one row per `speech_unit_audio` row (`UNIQUE`, `ON DELETE CASCADE`), with the script's words in order, each with its `start` and `end` in seconds from the start of the file, and how the times were made (`parakeet` or `estimated`). A new speech is a new audio row, so it gets new timings, and an unchanged unit keeps its old ones. (4) **One new global setting** (Section 6): `word_timing_match_threshold` (70, group `Speech`). (5) **A new pipeline step, `word_timings`** ("Time the words"), after `speech_synthesis`: done for a project that does not want timings (a story, or an explainer with captions and callouts both off), which the board shows as `off`. The job is also queued automatically, in the transaction that stores a speech, for an explainer with captions or callouts on. No existing row is changed and nothing is backfilled. See Sections 4.1, 4.68, 5 and 6.

**Update (EXPLAINER-009 callout plan, 2026-10-28):** migration `0074`. **An explainer gets a callout plan: an accent colour and a list of short pieces of text to show on the picture, suggested by the model, checked by code for display rules only, and reviewed by the owner.** (1) **One new table, `callout_plan`** (Section 4.69): one immutable row per version of a project's plan, following Section 2.1 (`inputs` holds the Story Bible and every scene's `speech_units` row it was built from, and the display limits it was checked with). (2) **`job.type` gains `write_callout_plan`**: the CHECK is rebuilt in batch mode, so `job` now has forty-five types. It is a job of the project, `provider='llm'`, restart rule `never_rerun`, on the story model, deduped per project (Section 5). (3) **Two new global settings** (Section 6): `callout_min_gap_ms` (4000) and `callouts_per_minute_max` (6), both in group `Story`. (4) **A new pipeline step, `callout_plan`** ("Plan the callouts"), after `word_timings`, needing `speech_units` only (the checks use each unit's estimated length, not the spoken audio). It is done for a project that has no callout plan (a story, or an explainer with `callouts` off), which the board shows as `off`. Nothing waits for it yet; the render will (EXPLAINER-010). No existing row is changed and nothing is backfilled. See Sections 4.69, 5 and 6.

**Update (AVLAB audio video lab, 2026-10-29):** migration `0075`. **A library character gets an Audio video lab: one text is spoken whole, some parts of it are marked for video, and two videos are rendered to compare how the sound is used.** (1) **Two new tables**, `av_lab_test` (Section 4.70) and `av_lab_segment` (Section 4.71). A test belongs to a library character (`ON DELETE CASCADE`) and to no project. (2) **`job.type` gains `time_lab_speech_words` and `render_av_test`**: the CHECK is rebuilt in batch mode, so `job` now has forty-seven types. `time_lab_speech_words` is `provider='gpu'` with the restart rule `resume` and times the words of a test's speech with Parakeet (the same steps as `time_speech_words`); `render_av_test` is `provider='local'` with the restart rule `start_again` and renders the two videos with FFmpeg (Section 5). Both are deduped by `input.test_id`. (3) **A part's slice of the speech is stored as a `lab_voice_run` row with a file and no job**, so a character take can use it as `audio_input` like any speech. The Voice lab list and the character's takes gallery leave out the slices and the takes of the segments (`av_lab_segment.slice_run_id`, `av_lab_segment.take_id`); the rows are read, never changed, by the other labs. No existing row is changed and nothing is backfilled. See Sections 4.70, 4.71 and 5.

**Update (FLOW-002 voice track, 2026-10-29):** migration `0076`. **An explainer says how its speech is made, once, when it is created, and may carry a presenter delivery text.** (1) **Two new columns on `project`** (Section 4.1): `voice_track` (`lines` or `continuous`, NOT NULL, default `lines`, with the CHECK `ck_project_voice_track_valid`; every project made before this reads `lines`) and `presenter_delivery` (TEXT, nullable). `voice_track` is never changed after creation: `PATCH /api/projects/{id}` has no such field and refuses it with 422. `POST /api/projects` gives an explainer `continuous` unless it sends `lines`; a story is always `lines`, and a story that sends `continuous`, or any delivery text, is refused with 422. (2) **`presenter_delivery`** is the owner's text for the voice of every take of a continuous explainer, at most 500 characters (`speech_synthesizer.INSTRUCTION_MAX_CHARS`), trimmed, and a blank text is stored as NULL. `PATCH /api/projects/{id}` may change it at any time, but only for a continuous explainer (any other project gets 422). It is chosen by `services/explainer.presenter_delivery` when a take is made (FLOW-003), in this order: the owner's text; else `storytelling_style.narration` of the newest Story Bible, as "Speak in this style: ..."; else a fixed default. The answer is worked out on every read and never stored. A scene cannot override it. (3) **No new table, no new job type, no new setting.** Nothing reads `voice_track` yet: no speech, timing, plan or render changes. No existing row is changed and nothing is backfilled.

**Update (FLOW-003 scene voice takes, 2026-10-29):** migration `0077`. **A continuous explainer speaks each scene as one take.** (1) **`speech_unit_audio` changes in two ways** (Section 4.42): `unit_id` is now nullable, and the `kind` CHECK gains `take`. A take is a row with `kind = 'take'`, `unit_id` NULL and `speaker_id` NULL, `mode = 'direction'`, `text` the scene's unit texts joined with one space, and `instruction` the project's presenter delivery (FLOW-002). The table is rebuilt in batch mode; no row changes. The downgrade deletes the take rows (and their `speech_word_timing` rows), because the old table cannot hold a row with no unit. (2) **No new table, no new job type, no new setting**: a take is made by the same `synthesize_speech_unit` job (its input has `"take": true` and no `unit_id`; `instruction` is the delivery and `cfg_scale` 4). (3) **The take's `audio_key`** is the SHA-256 of `{take: true, text, voice_id, mode: 'direction', instruction}`, so it can never equal a unit's key; an unchanged scene keeps its take, and one changed line makes only its scene's take out of date. The voice is the narrator's, which is the presenter's (E-4). (4) The take is not timed yet: `synthesize_speech_unit` does not queue `time_speech_words` for a take (FLOW-004). A `lines` project and a story never have a take. See Sections 4.42 and 5.

**Update (FLOW-004 word timings of the take, 2026-10-29):** no migration. **The take of a scene is timed, and each unit's span inside it is worked out.** (1) **No new table, no new job type, no new column**: a take's timing is a `speech_word_timing` row (Section 4.68) for its `speech_unit_audio` row, made by the same `time_speech_words` job. `services/word_timings.wanted` is now also true for a continuous explainer, whatever `captions` and `callouts` say, and `synthesize_speech_unit` queues the job in the transaction that stores a take (a take's `words` are the scene's unit texts joined, split on whitespace). (2) **The same bar**: `word_timing_match_threshold` (70 percent) decides, and a take below it has `source = 'estimated'`. Estimated timing is not good enough to cut on, so such a take is **blocked** from cut planning (FLOW-005) until the scene's take is made again. (3) **Unit spans are never stored.** `services/take_timings.unit_spans` gives each unit the next `len(text.split())` words of the take, and its span is the start of its first word to the end of its last word, so spans are in order, never overlap, and the pauses between units belong to no unit. `take_timings.scene_clocks` gives, for each scene with a take, the words and spans, or the reason it is blocked (no current take, being made, out of date, not timed yet or timing failed, or estimated). (4) **Pipeline step `word_timings`** has one target per scene take (`take:{scene_id}`) for a continuous explainer; an estimated take is not done and carries the poor-match reason. `GET /api/projects/{id}/speech-audio` gives each scene's `take` a `word_timing` (the same shape as a unit's).

**Update (FLOW-005 cut planning on the voice, 2026-10-29):** no migration, no new table, no new column, no new job type. **A continuous explainer's scene is planned as shots that start on words of its take.** (1) **`shot_plan.content`** of such a scene is `{scene_id, shots, cut_plan}`. `cut_plan` is `{take_seconds, lead_in_s, tail_s}` and marks the plan as cut-based (`cut_planning_writer.is_cut_plan`); a plan of any other project has no such key. Each shot keeps every key of Section 5 ("The shot plan") and adds `start_word` and `last_word` (the first and last word of the shot, counted from 1 over the scene's take), `start_s` and `end_s` (seconds from the start of the take, on whole frames at 24 fps) and `spoken_text` (the words said in it). `type` may also be `presenter`; `speech_unit_ids` is worked out by code from the words in the shot; `target_duration` is `end_s - start_s` and is **not** moved onto one of H3's lengths (F-6); `continues_previous` and `rapid_exchange` are always `false`. The first shot starts at 0, a shot ends where the next starts, and the last ends at the take's length plus `tail_s` rounded up to a frame. (2) **`shot_plan.inputs.artifacts`** holds one `speech_take` entry (`id` of the take's `speech_unit_audio` row, `audio_key`, `duration_s`, `timing_id` of its `speech_word_timing` row) in place of the per-unit `speech_unit_audio` entries; the plan is out of date when the take or its timing is replaced. (3) **`job.input.take`** (`{seconds, words, spans}`) is set on a `plan_shots` job of a continuous explainer, and its presence makes the job use `cut_planning_writer`; `job.input.continuous` is set on a `define_shot` job of a cut-based shot. A job of any other project has neither key. (4) A continuous plan cannot be edited or accepted by hand (422). Its timeline is laid out by FLOW-006 (see below).

**Update (FLOW-006 timeline of cut-based shots, 2026-10-29):** no migration, no new table, no new column, no new job type, no new setting. **A cut plan now has a timeline.** (1) `services/scene_timeline.build_cut_timeline` lays out a cut plan on every read, never stored: a shot starts and ends at its stored `start_s` and `end_s` moved by `cut_plan.lead_in_s` (the first shot starts at 0), the scene ends where its last shot ends, and each shot gets `clip_frames`, the shortest `17n + 5` frame count that covers it (`frame_counts.h3_num_frames`), worked out on every read and not stored. The shot is not moved onto it (F-6). Speech units are placed at the lead-in plus their span in the take (`take_timings`), and only when the take and its timing are the ones the plan recorded in its `speech_take` artifact. The only problem it reports is `outside_hard_bounds` (blocking): a shot shorter than `h3_min_shot_seconds` or longer than `duration_policy.longest_cut_shot_s`, which is `min(h3_max_shot_seconds, 345 frames / 24)`. The `outside_target` flag and the checks `dialogue_too_short`, `narration_overlap` and `speech_past_scene_end` do not apply, and a cut plan is never planned again by itself. `generation_ready` is true for a current plan with no blocking problem. (2) **`plan_shots` job input** of a continuous explainer gains `longest_shot_seconds` (the limit above, given to the planner and checked in its answer); a job made before it uses 345 frames / 24. (3) **API:** `timeline.shots[].clip_frames` is set for a cut plan and null otherwise, and `presenter` is a shot type in the shot definition, reference, prompt, take and generation request responses. (4) Generation requests of a cut plan are refused until FLOW-007 ("The clips of a continuous explainer cannot be planned yet"). A `lines` explainer and a story get exactly the timeline they had.

**Update (FLOW-007 take windows, 2026-10-29):** no migration, no new table, no new column, no new job type, no new setting. **A presenter shot of a continuous explainer is given the window of its scene's voice take the clip covers.** (1) **`generation_request.content.audios`** of such a shot has one audio, `unit_id` `take:{scene_id}`, `speaker_visible` true, `marker` `fully_copy`, `starts_in_shot_seconds` 0, `speech_unit_audio_id` the take's row, `duration_s` the clip's length (`num_frames / 24`) and `text` the take's words inside the window (the words whose middle is before the window's end). It also has `unit_ids` (the speech units whose words are in the shot) and **`window`** = `{start_s, seconds, shot_seconds, shown_text}`: where the window starts inside the take (the shot's start less the plan's `lead_in_s`, negative for the first shot when the lead-in is above 0), its length, the shot's own length and the words inside the shot. A B-roll shot of a cut plan has the text route and no audio, as any B-roll shot. The request of any other project has none of these keys. `num_frames` is the timeline's `clip_frames` (FLOW-006), used as it is. (2) **`generation_request.inputs.artifacts`** of such a shot holds one `speech_take` entry (`id`, `audio_key`, `timing_id`, `window_start_s`, `window_seconds`), and the request is out of date, worked out on every read, when the take was made again, is no longer ready, was timed again, or the shot's start inside the take moved. It replaces the per-unit `speech_unit_audio` entries, which a cut plan has none of. (3) **The window is cut when the clip is queued**, not stored: `shot_takes._inputs_of_request` gives the job's audio `window_start_s`, and `jobs/generate_lab_video` cuts it with `speech_audio.take_window` (FFmpeg `atrim`, `adelay`, `apad`) into a WAV of exactly `clip frames / 24` seconds (`clip frames * 1000` samples at 24 kHz) and uploads it. (4) **`shot_take.inputs.dialogue`** of such a shot has one line with the shot's own words (`window.shown_text`) and `heard_until_s` (the shot's length), written only for such a line. The dialogue check (`dialogue_check.compare`) compares only the heard words whose middle is before `heard_until_s`, because the clip's trimmed tail is never shown; `heard_text` shows the words counted and `heard_words` all of them. A take made before this phase reads as it did. See the generation request and shot take sections, and `Explainer_continuous_voice_phases.md`.

**Update (FLOW-008 render with the take as the voice, 2026-10-29):** migration `0078`. **A continuous explainer is rendered with each scene's voice take as the voice, and a presenter shot can be switched to its clip's own voice.** (1) **One new table, `shot_voice_source`** (Section 4.72): one row means the shot is on `clip`; no row means `take` (the default). The row names the `shot_plan` it was set on and counts only while that plan is still the scene's newest, so planning the scene again puts every shot back on `take`. A new take of the clip or selecting another take leaves it alone. (2) **`story_render.inputs` is timeline version 5** (Section 5): a `voice` layer (each take's pieces in samples), `voice` and `voice_window` on each shot, and `constants.voice_fade_s` (50 ms). A `lines` explainer and a story have `voice: null` and are otherwise exactly as before. (3) **Out of date is worked out on every read**: switching a shot to its clip's voice, or back, makes the render out of date and nothing else; no clip is made again. No new job type, no new setting.

**Update (job stages and shots that others wait for go first, 2026-11-01):** no migration, no new table, no new column, no new job type, no new setting. (1) **A job shows a `stage`**, worked out on every read from `status` and `phase` (`jobs/phases.stage_of`) and never stored: `waiting`, `paused`, `resubmitting`, `starting`, `waiting_to_upload`, `uploading`, `waiting_for_gpu` (on the server, not started), `running_on_server`, `fetching_result`, `server_unreachable`, `not_found`, `running` (any other running job), `completed`, `failed`, `cancelled`. It is a field of `JobSummary` (so of `JobDetail`) and of `DiscoveryJobOut`, which the Activity page and the story panels show as the badge; the smaller job models without it show the status as before. (2) **A new phase, `waiting to upload`**: a GPU job that has a slot but waits for one of the 5 upload places (`gpu_server.MAX_PARALLEL_UPLOADS`) shows it, then its `uploading ...` phase once the upload starts (`gpu_job.note_uploading`, `gpu_server.watch_uploads`). (3) **`generate_shot` jobs of a chain carry `input.priority`**: a shot that other shots continue, in **Generate all**, **Generate scene**, a continuation queued by itself and an automatic retry, gets the number of shots that follow it in its chain plus one (a shot that continues another one and has none after it gets 1; a shot in no chain, and a single **Generate** press, 0). Each tick the dispatcher starts the queued jobs in the order of `priority` (highest first), then `id` (`store.priority_of`), so a continuation is sent before the shots that wait for no one. The GPU server has no priority field: a job already in its queue is not overtaken.

**Update (upload stability, upload progress and last-known status, 2026-11-01):** no migration, no new table, no new column, no new job type, no new setting. (1) **Every file upload to the GPU server uses its own connection** (`outbound._upload_client`, no idle connection kept, `Connection: close`), and a file whose connection failed is sent once more after 2 s (`gpu_server.UPLOAD_ATTEMPTS`) before the job is told the server is unreachable. (2) **A GPU job no longer takes the phase `GPU server unreachable, checking again` or `waiting: GPU server unreachable`.** Its `phase` stays what the server last confirmed, and `last_checked_at` now means the last time the server confirmed that phase (a poll that got no answer no longer updates it). A 404 still sets `not found on this server`. A job whose uploads or submit got no answer goes back to the queue with the new phase `waiting to start again` (stage `waiting`); the old labels are still read for rows written before this change. (3) **Two new fields on `JobSummary`** (so on `JobDetail`), both optional and only for a queued or running job: `upload` (`filename`, `sent_bytes`, `total_bytes`, `files_done`: the file being sent, counted as bytes handed to the connection, only while the stage is `uploading` or `waiting_to_upload`) and `connection` (`message`, `since`, `last_failed_at`: the GPU server does not answer, shown as an info mark next to the badge). Both come from `jobs/live_status.py`, which keeps them **in memory only**: they are dropped when the job is no longer active and are gone after a restart. Nothing about them is stored in `job`.

**Update (skip uploads the server already has, resume cut-off result downloads, 2026-11-01):** no migration, no new table, no new column, no new job type, no new setting. Uses version 0.22.0 of the server's guide. (1) **A file is first looked up on the server by its SHA-256** (`POST /v1/uploads/by-hash`, `gpu_server.upload_file`): a 200 gives the `asset_id` of a copy the server already holds and nothing is sent, any other answer (404, an error, no answer) goes on to the normal upload. A job put back in the queue after a dropped connection therefore skips the files it had already sent. (2) **The upload answer is checked**: its `sha256` and `size_bytes` must match the bytes sent, otherwise the file is sent once more, and then reported as unreachable (the job is put back in the queue, not failed). (3) **A result download that is cut off keeps what it received** in `tmp/<server job id>.part` and the next try asks only for the rest (`Range` with `If-Range` and the server's ETag, `outbound.download_to_file`); the ETag is kept in memory only, and the temp folder is cleared at start, so after a restart nothing is continued. A changed file (ETag no longer matches) or any answer that cannot be used to continue starts again from byte 0. (4) **Two new live fields**, in memory like the upload progress and gone after a restart: `upload.files_reused` (of `files_done`, the files the server already had) and `download` (`received_bytes`, `total_bytes`, `resumed_from`) on the job summary, only while the job is in the stage `fetching_result`. A single file that is cut off in the middle of an upload still starts again from byte 0: the server has no partial-upload resume.

**Update (GFX-002 Graphics lab foundation, 2026-11-02):** migration `0079`. **The Lab gets a Graphics tab: a line of an explainer script is stored, and four engines will each draw a graphic for it.** (1) **Two new tables**, `lab_graphic_run` (Section 4.73) and `lab_graphic_render` (Section 4.74). A run belongs to no project. A run holds the line, the orientation and, once later phases fill them, the speech, the word times, the director's brief and the brief as resolved by code; a render is one engine's attempt at a run (its input, its video, what was measured and the owner's verdict). (2) **`job.type` gains six types**, `write_lab_graphic_brief`, `write_lab_graphic_template_spec`, `write_lab_graphic_block_scene`, `write_lab_graphic_component`, `render_lab_graphic` and `time_lab_graphic_words`: the CHECK is rebuilt in batch mode, so `job` now has fifty-three types. They are added in one migration for the whole lab; **no handler is registered for any of them yet** (GFX-003 onwards), so nothing can queue one. (3) **Deleting a run** is the shared lab-sample delete with the new kind `graphic_run` (`services/lab_deletion`): it is refused (409) while a job of the run is running, deletes the run's renders and then the video files that no remaining row uses (`lab_graphic_render.media_path` is now one of the places `library_deletion.path_in_use` looks at). (4) **What a run is doing is computed on read** (`services/graphics_lab.run_state`); only `last_error` is stored. **No new setting**, no existing row is changed and nothing is backfilled. (5) **A new font file**, `backend/app/assets/fonts/Inter-Medium.ttf` (licence `assets/licenses/Inter-OFL.txt`), is the text font of the Graphics lab (G-11); the display font stays Montserrat ExtraBold. See Sections 4.73 and 4.74 and `Graphics_lab_implementation_phases.md`.

**Update (GFX-003 Graphics lab director call, 2026-11-03):** no migration. **A run gets its brief: one paid model call reads the line and decides what the graphic shows, and code checks the answer and works out everything a renderer needs.** (1) **No table, column or job type is added**: `lab_graphic_run.timing`, `.brief`, `.resolved`, `.brief_job_id` and `.last_error` (migration `0079`) are now filled, and the job type `write_lab_graphic_brief` has its handler (`jobs/write_lab_graphic_brief.py`: `provider='llm'`, restart rule `never_rerun`, the story model, a job of no project, deduped by `run_id`). (2) The **shapes** of `timing`, `brief` and `resolved` and of the job are in Section 5 ("The Graphics lab run", and the `write_lab_graphic_brief` job). The model never writes a time, a frame, an on-screen text or a derived value: `services/graphics_brief_writer.py` checks the answer and `services/graphics_resolve.py` writes the rest. (3) **One new global setting**, `graphics_words_per_minute` (160, group `Graphics lab`; Section 6): the pace that gives the words of a line without a voice their estimated times. A run keeps the timing it was first given. (4) **Three clicks** start the call (`POST /api/lab/graphics/runs/{id}/brief`, `/make-all` and `/ask-again`): a line whose estimated speech is over 15 s is refused (422) before any call, a brief that is being written or is written is refused (409), and **Ask again** makes a new run, so a brief never changes under the renders made from it. (5) A failed start of a built engine under Make all is stored as a `lab_graphic_render` row (the next `attempt`, only `last_error` set, "The engine could not be started: ..."); no engine is built yet, so none exists. (6) The Activity page names the owner of all six Graphics job types "Graphics lab" (`store.owner_name`). The Graphics tab shows the brief panel.

**Update (GFX-004 Graphics lab voice and word timings, 2026-11-03):** no migration. **A run can have a saved voice: the line is spoken in it, Parakeet times the words, and the brief follows the real voice.** (1) **No table, column or job type is added**: `lab_graphic_run.voice_id`, `.speech_run_id`, `.timing_job_id` and `.timing` (migration `0079`) are now filled, and the job type `time_lab_graphic_words` has its handler (`jobs/time_lab_graphic_words.py`: a subclass of the `time_speech_words` handler, `provider='gpu'`, restart rule `resume`, the Parakeet pool, a job of no project, deduped by `run_id`). (2) `POST /api/lab/graphics/runs` takes an optional `voice_id`. With one, the same transaction adds a `lab_voice_run` (mode `direction`, the instruction `explainer.DEFAULT_PRESENTER_DELIVERY`) and its `lab_voice` job, and sets `speech_run_id`. When `jobs/lab_voice.py` has stored the speech, `graphics_lab.on_voice_finished` queues the timing job (the same hook as the Audio video lab). (3) **The brief waits for the timing**: `POST .../brief`, `/make-all` and `/ask-again` are refused (409) while the voice is being made and timed, or when it failed. The run's state gains `making_voice` and `voice_failed`; all states are worked out on read, nothing about the voice is stored but the timing. (4) **The shape of `timing` with a voice** is in Section 5 ("The Graphics lab run"). A timing below `word_timing_match_threshold` is estimated over the real speech with a `note`. (5) **Ask again** on a run with a voice makes a run that shares the same `lab_voice_run` and copies the timing, so nothing is spoken or timed again. (6) **Deleting**: a Graphics run now counts as a user of its speech (`lab_deletion._voice_run_uses`), so deleting a speech a run uses is refused with "Graphics run N"; deleting a run also removes its speech once nothing else uses it, and is refused while the speech's job or the timing job runs.

**Update (GFX-005 Graphics lab motion service and render job, 2026-11-03):** no migration. **A third container draws the Remotion videos, and one job makes every engine's video.** (1) **No table or column is added.** `lab_graphic_render.render_job_id`, `.media_path`, `.metrics`, `.warnings` and `.last_error` (migration `0079`) are now filled by the new job type `render_lab_graphic` (`jobs/render_lab_graphic.py`: `provider='local'`, restart rule `start_again`, its own pool of `graphics_max_parallel_renders` slots, a job of no project, deduped by `render_id`). (2) **Two new global settings** (group `Graphics lab`; Section 6): `motion_service_url` and `graphics_max_parallel_renders`. (3) The shapes of the job's `input` and `output`, and of the render's `metrics` and `warnings`, are in Section 5 ("`job.input` and `job.output` for a `render_lab_graphic` job"). (4) **The test card belongs to no run**: its job has no `lab_graphic_render` row; the stored file and the metrics are the job's `output`. Only the newest test card's file is kept: when a new one is stored, the files of the older test-card jobs are deleted and their `output.path` removed (`graphics_lab.prune_test_cards`). (5) The three Remotion engines are drawn by the `motion` container; `python_templates` fails with "The Python renderer is not built yet (GFX-008)." until GFX-008 sets the hook.

**Update (GFX-006 Graphics lab template spec, 2026-11-03):** no migration. **The two template engines get their input: one paid model call chooses a template for the run's brief.** (1) **No table, column or setting is added.** `lab_graphic_render.input` and `.input_job_id` (migration `0079`) are now filled for `remotion_templates` and `python_templates` by the job type `write_lab_graphic_template_spec` (`jobs/write_lab_graphic_template_spec.py`: `provider='llm'`, restart rule `never_rerun`, the story model, a job of no project, deduped by `run_id`). (2) **One job, two render rows:** `graphics_template_engine.start` (the `start` of both engines in the registry) adds one `lab_graphic_render` row for each template engine, both with the same `input_job_id`; when the job succeeds, both rows get the same `input`. (3) The shape of `input` and of the job is in Section 5 ("`lab_graphic_render.input` of the template engines"). (4) No render job is queued until a renderer exists (`graphics_engines.Engine.renderer_built`, set by GFX-007 and GFX-008).

**Update (GFX-011 Graphics lab comparison view, 2026-11-03):** no migration. **A render can repeat another, and the job says whether the frames matched.** (1) **No table, column, job type or setting is added.** `lab_graphic_render.repeat_of` (migration `0079`) is now filled: **Render again** (`POST /api/lab/graphics/renders/{id}/render-again`, `graphics_lab.render_again`) adds a row of the same run and engine, the next `attempt`, a copy of `input`, `input_job_id` NULL (no model call, so the original's call is not counted twice) and `repeat_of` set to the original, and queues `render_lab_graphic` for it. (2) **`render_lab_graphic` compares the frames** of a render with `repeat_of` set: `ffmpeg -f framemd5` on the new video and on the original's stored file (video stream only, so a voice does not matter). The result is `metrics.repeat` (Section 5, the `render_lab_graphic` job); no new job type was needed. (3) **Ask again on one engine** (`POST /api/lab/graphics/runs/{id}/engines/{engine}/ask-again`, `graphics_lab.ask_engine_again`) adds a new input job and the next attempt through the engine's `start(session, run, again=True)`; the two template engines share one spec call, so both get a new attempt from it. (4) The API's render has a new read-only field `input_call` (seconds, attempts and tokens of the input job's model calls, worked out from the job's `output`; null for a repeat).

**Update (EXG-001 explainer graphics foundation, 2026-11-03):** migration `0080`. **A continuous explainer can be created with graphics on, and every table, column and job type the whole explainer graphics plan needs exists.** (1) **One new column on `project`** (Section 4.1): `graphics` (BOOLEAN, NOT NULL, default `0`; every project made before this reads off). It is chosen when the project is created and never changed: `PATCH /api/projects/{id}` has no such field and refuses it with 422. `POST /api/projects` gives a continuous explainer `graphics = on` unless it sends `false`; every other project is off, and a story, or an explainer with `voice_track = lines`, that sends `true` is refused with 422. (2) **Four new tables**, `graphic_theme` (Section 4.75), `shot_graphic_brief` (4.76), `shot_graphic` (4.77) and `shot_graphic_choice` (4.78). All four belong to a project and are deleted with it (`CASCADE`). `shot_graphic` has a column the design sketch did not list, `failed_outright`, so that the rule that picks a shot's video (EXG-007) reads a stored fact instead of working it out from error text. (3) **`job.type` gains five types**, `write_graphic_theme`, `write_shot_graphic_brief`, `write_shot_graphic_component`, `write_shot_graphic_scene` and `render_shot_graphic`: the CHECK is rebuilt in batch mode, so `job` now has fifty-eight types. **No handler is registered for any of them yet** (EXG-002 onwards), so nothing can queue them. (4) **The graphic videos are project files:** they are stored as `media/<project_id>/<32 hex>.mp4` like every other project file, and are removed with the rest of the folder when the project is deleted (`storage.delete_project_dir`). Nothing makes a graphic yet, and no pipeline step, setting or cut-planning rule changes.

**Update (EXG-002 graphics theme, 2026-11-03):** no migration. **A continuous explainer with graphics on gets one graphics theme: the look every graphic of the video will share.** (1) **No table, column, job type or setting is added.** `graphic_theme` (Section 4.75) is now written: the `write_graphic_theme` job (one call on the story model, restart rule `never_rerun`; Section 5) adds a version whose `inputs` records the Story Bible and the owner's note, and whose `content` is `{theme, reason, notes}` with the accent already resolved by the lab's contrast rule. (2) **A new pipeline step, `graphic_theme`** ("Design the graphics look"), needing `story_bible`, in a new board group `graphics`. It is skipped as complete, and the board shows it `off`, for every project but a continuous explainer with graphics on; a pipeline run then makes no call. It is out of date when the newest Story Bible is not the one the version was written from, and appears in the "What is out of date" list as "Graphics look". (3) **New endpoints:** `POST /api/projects/{id}/graphic-theme/run` (body `{feedback?}`), `GET /api/projects/{id}/graphic-theme` and `GET .../versions/{version}`. (4) `graphics_brief_writer._check_theme` was renamed `check_theme` so both writers share it; the lab's behaviour is unchanged. Nothing uses the theme in a graphic yet (EXG-005).

**Update (EXG-004 graphic shot briefs, 2026-11-03):** no migration. **Every graphic shot of a continuous explainer with graphics on can get a checked brief, with its numbers taken from the sentences around the shot.** (1) **No table, column, job type or setting is added.** `shot_graphic_brief` (Section 4.76) is now written: the `write_shot_graphic_brief` job (one call on the story model, restart rule `never_rerun`; Section 5) adds the next version of one shot. (2) **The soft number rule:** a fact's `said_as` may be said in the shot's words or in the sentence before or after them; a beat's `phrase` must be in the shot's own words. The brief has no `theme`. The lab's brief request and checks are unchanged. (3) **Out of date is worked out on read:** a brief is out of date when the shot's own fields changed (`inputs.skeleton_sha256`), when the context changed, or when the voice take or its timing was made again. Planning the scene again with the shot unchanged does not make it out of date. (4) **A new pipeline step, `graphic_briefs`** ("Write the graphic briefs"), needing `shot_plans`, in board group `graphics`, with one target for each graphic shot. It is off for every project but a continuous explainer with graphics on. Out-of-date briefs appear in the "What is out of date" list. (5) **New endpoints:** `GET /api/projects/{id}/graphic-briefs` and `POST /api/projects/{id}/graphic-briefs/{scene_id}/{shot_id}/run` (body `{feedback?}`; 422 when the shot is not a graphic shot, when a note has no brief to talk about, or when the take is not ready).

**Update (EXG-005 the two versions and their renders, 2026-11-03):** no migration. **Every graphic shot of a continuous explainer with graphics on can get both versions, a generated component and a block scene, each drawn by the motion service to an exact silent clip.** (1) **No table, column or setting is added.** `shot_graphic` (Section 4.77) is now written, with three new job types (`write_shot_graphic_component`, `write_shot_graphic_scene`, `render_shot_graphic`; Section 5, `job.input` and `job.output` for these jobs). The first two are paid (story model, `never_rerun`); the render is local (`start_again`). (2) **What a clip is drawn from** is worked out by code and recorded on the row (`inputs.resolved`, with its hash): the shot's brief, the project's current theme, the take's word times measured from the start of the shot's clip, and the clip's length, the shot's frames plus one spare frame. A video is out of date when that hash is not the one worked out now (a new theme, a new size, a new take); it is then drawn again from the input the attempt already has, with no model call. (3) **`failed_outright`** is set on the newest component attempt only when the component's call gave no usable answer, or its code still fails the browser check after the one repair, or its render fails on a component error. It is never set by warnings or by an unreachable motion service, and a block attempt never has it. (4) The `graphics` pipeline step and the board panel show both versions side by side. The Graphics lab's tables, jobs and videos are unchanged.

**Update (EXG-006 repairs of the generated component, 2026-11-03):** no migration. **A generated component that fails its browser check or its render is repaired with the error, up to a limit, before it counts as failed outright.** (1) **One new global setting**, `graphics_component_repairs` (group `Graphics lab`; Section 6): 0 to 3, default 2. No table, column or job type is added. (2) **`shot_graphic.repair_of` is now filled**: a component whose render failed gets a new attempt with `repair_of` set to the failed one, written by a `write_shot_graphic_component` job in repair mode (its `input` has a `repair` block; Section 5). A failed browser check is repaired inside the job that wrote the component, in the same attempt. (3) **The budget counts a chain of attempts**: the repair asks recorded in `input.checks.repairs` of each attempt along `repair_of`. A chain starts at an attempt that is not a repair (one press of Make, one Ask again, one new theme). When the budget is used up, the newest attempt has `failed_outright` and `last_error` says "The generated component failed after N repairs: ...". An unreachable motion service, a wrong frame count or size, and a shot that has moved on (a new brief, theme or size) spend no repair. (4) The motion service's `POST /checks` takes an optional `at_frames` (at most 16); the backend sends the first, middle and last frame, every beat frame and the frame where each beat's entrance ends. Without it the check draws three frames, as before, so the lab is unchanged. A failed render's error names the frame ("At frame 2: ..."), taken from Remotion's error.

**Update (EXG-007 which version is used and the final render, 2026-11-03):** no migration. `shot_graphic_choice` (Section 4.78) is now used: `PUT /api/projects/{id}/graphics/{scene_id}/{shot_id}/choice` writes a row with the shot's current `brief_id`, or deletes it for Automatic, and a row counts only while it names the shot's current brief. The frozen timeline of a render (`story_render.inputs.shots[]`) has, **for a graphic shot only**, `take_id: null`, `take_number: null`, `has_audio: false` and a `graphic: {id, engine, attempt}` key (the `shot_graphic` row used); every other shot's entry is unchanged and `TIMELINE_VERSION` stays 5. `story_render.levels.shots[]` adds `graphic_id` for a graphic shot.

**Update (EXG-008 Graphics lab stops making template videos, 2026-11-04):** no migration. **The Graphics lab no longer starts the two template engines, `remotion_templates` and `python_templates`.** (1) **Nothing is deleted**: no table, column, CHECK value, job type, handler, renderer or row changes, and the two engines stay in the engine registry (`services/graphics_engines.py`) with a new flag `retired`, so a run's old template renders still load and show. (2) **Make all** (and with it the trial) skips a retired engine, so a new run makes the brief, the block scene and the component (three paid calls, at most eight with retries) and no `write_lab_graphic_template_spec` job. (3) **Ask again on a retired engine** and **Render again of its render** are refused with 409 ("Templates are no longer made. Older attempts are kept."). (4) The API's engine (`GraphicEngineOut`) has a new read-only field `retired`. (5) A trial set's summary has a template column only when the set has a render of it, so older sets keep four columns and new sets have two.

**Update (REC-002 recorded voice setting and tables, 2026-11-06):** migration `0092`. **A continuous explainer can choose recorded voice, and every table the recorded-voice plan needs exists.** (1) **One new column on `project`** (Section 4.1): `take_source` (`generated` or `recorded`, NOT NULL, default `generated`, CHECK `ck_project_take_source_valid`). `recorded` is refused for anything but a continuous explainer; `PATCH /api/projects/{id}` may change it at any time. (2) **`speech_unit_audio.mode`** (Section 4.42): the CHECK gains `recorded`; the table is rebuilt in batch mode and no row changes. (3) **Three new tables**: `voice_recording` (4.85), `voice_recording_timing` (4.86, a separate table shaped like `speech_word_timing`, which is unchanged) and `recording_boundary_decision` (4.87). All three belong to a project and are deleted with it (`CASCADE`); recordings are stored under the project's media folder, which project deletion removes. (4) No new job type or setting. The downgrade deletes the recorded takes and their word timings, and the three tables; stored files are never deleted. Nothing writes the new tables yet: a recorded project's takes are `none` until REC-003.

**Update (REC-003 receiving a recording, 2026-11-06):** no migration. **A scene of a recorded explainer can be recorded in the browser or uploaded as a file, and the recording becomes that scene's take.** (1) `POST /api/projects/{id}/voice-recordings/scenes/{scene_id}?origin=browser|upload&units_version=N` takes the file as the raw request body. The type is decided by ffprobe from the content (WAV, MP3, WebM or MP4/M4A, audio only), the file is converted in the request to mono 24 kHz 16-bit PCM WAV, and in **one transaction** the file is stored (`storage.save`, in the project's folder), one `voice_recording` row (`scope = 'scene'`) and one recorded `speech_unit_audio` take row (`mode = 'recorded'`) are added **sharing that one file**, and the `time_speech_words` job is queued for the take. `units_version` is the version of the scene's speech units the person was shown; a scene whose plan changed since is refused (409). (2) **One new global setting** (Section 6): `recording_max_upload_mb` (500, group `Speech`). (3) A scene recorded again adds a newer take; nothing is changed or deleted, and the newest take with the scene's current text is the scene's take. (4) No new job type.
**Update (REC-004 full recording, 2026-11-06):** migration `0093`. **The whole script of a recorded explainer can be recorded or uploaded in one flow; the app times it, finds the scene boundaries and, when every boundary is clean, splits it into one take per scene.** (1) **`job.type` gains `time_voice_recording` and `split_voice_recording`**: the CHECK is rebuilt in batch mode and no row changes; the downgrade deletes jobs of those two types. `time_voice_recording` is `provider='gpu'` (Parakeet), restart rule `resume`, deduped by `input.voice_recording_id`; `split_voice_recording` is `provider='local'`, restart rule `start_again`, deduped the same way (Section 5). (2) `POST /api/projects/{id}/voice-recordings/full?origin=browser|upload&script_key=...` stores one `voice_recording` row (`scope = 'full'`, `version` = the newest full version + 1, `UNIQUE (project_id, version)`) and queues the timing job in the same transaction; `script_key` is the hash of the scenes' ids and texts the person was shown, and a changed script is refused (409). Its `inputs` hold `scenes` (`[{scene_id, text, plan_id, plan_version}]`, the script as recorded), `artifacts` and `source` (Section 4.85). A full recording is never changed; a newer one is a new version. (3) **`voice_recording_timing.words` gains a `heard` flag** for each word (Section 4.86): true only when every token of the word matched a heard word exactly. A scene boundary is *tight* when the pause is shorter than the setting or a word at the boundary was not heard. (4) **A split take** is a `speech_unit_audio` row with `kind = 'take'` and `mode = 'recorded'`, one per scene, whose `inputs` add `window` (`{start_s, end_s, start_sample, end_sample}`, the part of the recording it was cut from) next to `recording`; its `audio_key` is hashed from the text, the recording's hash and the window. The scenes' samples add up to the recording's exactly; each inner cut has a 15 ms fade. The word timing of each take is queued as for any recorded take. (5) **The newest recording wins:** of a scene's takes with its current text, the one cut from or recorded as the newest `voice_recording` (by id) is the scene's take; while the newest full recording is being timed or split, or holds tight boundaries, the scenes it covers show no earlier take. A full recording that is refused or whose job failed is ignored for takes. Nothing is derived into a column: the stage (`transcribing`, `transcription_failed`, `refused`, `tight`, `splitting`, `split_failed`, `split`) is worked out on every read. (6) **Two new global settings** (Section 6, group `Speech`): `recording_min_boundary_pause_ms` (200) and `recording_transcription_piece_s` (300). No new table or column.

**Update (REC-005 tight boundaries, 2026-11-06):** no migration, no new setting, no new job type. **The owner decides each tight boundary of the newest full recording, and the split uses the decisions.** (1) `recording_boundary_decision` (Section 4.87) is now written: `PUT /api/projects/{id}/voice-recordings/full/{recording_id}/boundaries` upserts one row (`keep`, or `cut_at` with `cut_s` rounded to the millisecond) for a tight boundary, and `POST .../boundaries/keep-all` adds a `keep` row for every tight boundary that has none. A decision is accepted only on the project's newest full recording and not while it is being split; a `cut_at` point must lie from the start of the scene's last word to the end of the next scene's first word and strictly between the cuts either side. A row is never deleted by the app (a decision is changed, not removed). (2) **A boundary is cut** at its row's `cut_s` for `cut_at`, otherwise in the middle of its pause. (3) **A split take is current** when its `inputs.window.start_sample` (and, except for the last scene, `end_sample`) equal the samples the current cuts give its scene; the split job cuts only scenes with no such take, so a changed decision makes new takes only for the two scenes either side of the cut that moved, and moving the cut back makes the earlier takes count again with no new row. A take of the newest full recording that is not current never counts. (4) `inputs.decisions` of a split take, which REC-004 left empty, lists the decisions on its two boundaries as `{after_scene_id, before_scene_id, decision, cut_s}`. (5) `GET .../full/{recording_id}/excerpt?start_s=&end_s=` gives a part of at most 10 s of a full recording as a WAV (nothing is stored).

**Update (REC-006 patches, 2026-11-06):** migration `0094`. **A tight boundary can be fixed by recording a short passage again; the app splices the accepted passages into a new version of the full recording.** (1) **`job.type` gains `splice_voice_recording`**: the CHECK is rebuilt in batch mode as in `0093` and no row changes; the downgrade deletes jobs of that type. It is `provider='local'`, restart rule `start_again`, deduped by `input.voice_recording_id` (the version being patched) (Section 5). (2) **A patch is a `voice_recording` row with `scope = 'patch'`** (Section 4.85): `base_recording_id` is the full version it patches, `version` is NULL, `text` is the region's words, and `inputs.region` holds `{first_word, last_word, join_start_s, join_end_s, lead_s, trail_s, boundaries: [{after_scene_id, before_scene_id, local_index}]}`. `first_word` and `last_word` are positions (from 0) in the base version's timed words; `join_start_s` and `join_end_s` are the stretch of the base that the patch replaces, from the middle of the pause before the region to the middle of the pause after it (the start or the end of the file at its edges). The patch is timed by `time_voice_recording` and its `voice_recording_timing` row is stored; whether it is `transcribing`, `transcription_failed`, `refused` or `accepted` is worked out on every read, not stored. `POST /api/projects/{id}/voice-recordings/full/{recording_id}/patches?origin=&first_word=&last_word=` stores one (the region is named by its words and refused with 409 when it is no longer one of the recording's regions), `POST .../patches/splice` queues the splice and `POST .../patches/{patch_id}/retry` queues a failed transcription again. (3) **A spliced version is a `voice_recording` row with `scope = 'full'` and `origin = 'splice'`:** the next `version`, `base_recording_id` the version it was made from, `patch_id` the first patch used (lowest id), `text`, `inputs.scenes` and `inputs.artifacts` copied from the base, and `inputs.patches`: for each patch `{patch_id, patch_sha256, first_word, last_word, join_start_s, join_end_s, base_start_sample, base_end_sample, patch_start_sample, patch_end_sample, gain_db, delta_samples, boundaries}`, where `delta_samples` is the change of length the patch makes, including the 360 samples (15 ms) each of its joins takes off for the crossfade. Nothing stored is overwritten: the base version, its file and every patch stay. (4) **The decisions are carried when the new version is timed:** the decisions of the base on boundaries outside every spliced region, and tight in the new version, are copied to `recording_boundary_decision` rows of the new version; a `cut_at` cut point moves by the change of length of the stretches before it, and is dropped when it is no longer inside its window. The timing job now queues the split when no tight boundary is left undecided (it was: when none was tight). (5) **A new global setting** (Section 6, group `Speech`): `recording_patch_pause_ms` (300). No new table or column.

**Update (SB-001 sound bite foundation, 2026-11-21):** migration `0100` (`Sound_bite_implementation_phases.md`; the head revision is now `0100`). **Everything sound bites store, so the later sound bite phases add no migration; nothing is written to the new columns yet.** (1) **`evidence_item`** (Section 4.96): `kind` may now be `video` (the CHECK `ck_evidence_item_kind_valid` is rebuilt as `kind IS NULL OR kind IN ('web', 'pdf', 'video')`), and nine nullable columns are added: `video_path` and `video_sha256` (the downloaded window of the video), `captions_path` and `captions_sha256` (YouTube's caption track; the captions' plain text reuses `text_path` and `text_sha256`), `heard_words` (JSON, what Parakeet heard in the clip), `fidelity` (`exact`, `near`, `paraphrase` or `mismatch`, with the CHECK `ck_evidence_item_fidelity_valid`), `proposed_trim` (JSON), `flags` (JSON, what the owner must acknowledge) and `transcribe_job_id` (FK to `job.id`, `ON DELETE SET NULL`). (2) **`evidence_clip.purpose` gains `soundbite`** (the CHECK is rebuilt as `purpose IN ('preview', 'shot', 'card', 'soundbite')`). (3) **`job.type` gains `transcribe_evidence_clip`** (a GPU job that transcribes the audio of one clip; **registered in the CHECK and the API's job types, with no handler until SB-006**; `job` is rebuilt, as in `0098`). (4) **Claims gain `want` and `speaker`** in `evidence_claim_list.content` (JSON, so no column): `want` is `evidence` or `soundbite`, `speaker` names who says a sound bite (required for one). A claim stored before this has neither key and reads as `evidence` with no speaker; every new version stores both. `PATCH /api/projects/{id}/evidence-claims/{claim_id}` accepts `want` and `speaker`. (5) **The brief is version 2 when any claim that counts is a sound bite** (`schema` `vision.evidence.brief`, `version` 2): every entry then also has `want` and `speaker`. A round with no sound bite is written as version 1, byte for byte as before. A changed `want` or `speaker` makes the newest round out of date (Section 5). The capture tool accepts briefs of version 1 and 2. (6) The downgrade deletes `evidence_clip` rows of purpose `soundbite` or of a `video` item, then the `video` items, then the jobs of the new type; files in `media/` stay. See Sections 4.96, 4.98 and 5.

**Update (SB-006 importing clips, 2026-11-22):** no migration, no new table, no new column, no new setting; the columns of `0100` are now written. (1) **The import accepts `video` pieces** (`evidence_checks.py`, `evidence_import.py`): the files are `media` (the mp4, at most 150 MB), `captions` (at most 5 MB) and `context_text`; the checks of the capture (video id, channel, upload date, licence, a window of at most 90 s, `quote_at_s` inside the window) and, for a piece that passed them, a media check (`ffprobe`: h264, a sound track, the length within 0.5 s of the window, at most 1080 px high, the size `video_px` says; then a full decode). A file whose bytes are not the recorded SHA-256, a window over 90 s or a clip that cannot be read makes the piece unusable with its reason, as for web and pdf. The stored paths are `video_path`, `captions_path` and `text_path` with their hashes; `item_key` is built as before, so the owner's decisions on web and pdf pieces are unchanged. (2) **`transcribe_evidence_clip`** (`jobs/transcribe_evidence_clip.py`, `provider='gpu'`, restart rule `resume`, like `time_speech_words`; a short-work type for the GPU queue's priority): the import queues one for each usable `video` piece of a sound bite claim in the same transaction and notes it in `evidence_item.transcribe_job_id`. Input `{requested, evidence_item_id}`; output `{evidence_item_id, processing_time, reused, fidelity, words, flags}`. A clip whose `video_sha256` was already transcribed in the project takes the heard words of that item and sends nothing to the server. The result is written on the item in the transaction that finishes the job: `heard_words`, `fidelity`, `proposed_trim`, `flags` (shapes in Section 5). An empty transcript is a valid result (`mismatch`, flag `no_speech`). A failed job leaves the piece usable with no heard words; `POST /api/projects/{id}/evidence/review/items/{item_key}/transcribe` queues it again (422 when the clip has its words or is not a clip of the newest import, 409 while it is being transcribed). (3) **The review shows a clip read-only**: `GET .../evidence/review` gives a `video` item `soundbite` (capture details, `transcription` with `status` `none`, `in_progress`, `failed` or `done`, the heard words, the fidelity, the proposed trim and the flags). A `video` item has no verdict: it is left out of the keys a decision may name, so a decision naming one is refused (422) and a claim is decided without it. The sound bite review (SB-007) will decide on clips. See Sections 4.96 and 5.

**Update (SB-007 the review screen for sound bites, 2026-11-22):** no migration, no new table, no new column, no new setting. `evidence_review.content` (Section 5) now holds the owner's `soundbite` object for an accepted clip of a sound bite claim, and a usable `video` piece takes part in the decision like any other piece (until now it was left out of the pieces a decision could name): it needs a verdict before its claim is decided. A decision is refused (422) unless an accepted clip has heard words, an `exact` or `near` fidelity, a cut of 3 to 15 s, a speaker, role and venue, a real recording date that is not in the future and not later than the clip's upload date, every asked-for flag ticked (the stored flags except `length`, `date_missing` and `date_after_upload`, plus `admission_words` worked out again for the owner's cut) and, unless the licence is `creative_commons`, a rights note. `shown_claims` leaves `video` pieces out, so nothing in the cut plan changes until SB-008. New endpoint `GET /api/projects/{project_id}/evidence/review/items/{item_key}/trim?first_word=&last_word=` (read only, stores nothing).

**Update (SB-008 sound bite shots in the cut plan and the timeline, 2026-11-22):** no migration, no new column, no new table, no new job type, no new setting. Only JSON that already exists changes, and each new key is **written only when a scene has an accepted, shown sound bite**, so every plan, hash and frozen timeline of a project without one is byte for byte as before. (1) **`shot_plan.content.shots[]`** of a continuous explainer may have `type: "soundbite"` (also in the `ShotType` of every shot API; no database CHECK has the type). Such a shot has no take and no definition, like a `graphic` or `evidence` shot, and a `soundbite` key `{"claim_id": "c3", "item_key": "<item_key>"}` (code writes it from the model's `soundbite_claim`). The planner is told each bite as a **fixed shot** and `check_answer` refuses any other placement: one shot per bite, starting on the quote's first word, and the next shot starting on the word after its last; a bite is never inside a graphic or evidence shot. Its `start_s` and `end_s` are the cut times of the words, as for any shot, but its place on the timeline is the clip's length (below), and the minimum and maximum shot lengths do not apply to it. (2) **`shot_plan.content.soundbites`** (a list, written only when the scene had sound bites) is what became of each: `{"claim_id", "text", "planned", "left_out", "reason"}`; a quote that is not one unbroken run of words in the take (for example a quote that spans two scenes) gets no shot (`left_out` `not_in_take`) and the narrator reads it. Evidence claims on a quote that is a sound bite are `on_soundbite` in `content.evidence`, and a graphic suggestion whose words are a bite's gets a `reason` and is not asked for. (3) **`shot_plan.inputs.soundbites_sha256`** (only when the scene has bites) fingerprints the bites handed to the planner (the claim, the quote's words, the item): **a plan is out of date when a sound bite is accepted, rejected, no longer shown, or its item or words changed** ("The sound bites of this scene changed since these shots were planned."). **The clip's trim is not in the plan:** a new trim changes only the timeline, so the scene render goes out of date ("... plays a clip that was trimmed again since this video was made.") and the plan does not. (4) **The timeline** (worked out on every read, never stored): each `soundbite` shot lasts the clip's accepted length `out_s - in_s` of `evidence_review.content[...].soundbite`, rounded to whole frames at 24 fps; the take map's replaced spans carry that length, so the scene, every later shot, unit, caption, callout and card, and the story offsets move by the sum of the differences. (5) **The frozen render timeline** stays version 6. A scene render's placeholder shot for a bite has `placeholder` as before plus `soundbite` `{"claim_id", "item_key", "seconds"}`; the narrator's take is cut at the bite (no piece plays under the clip, 10 ms fades at the edges), the narrator's words under a bite are left out of the captions (warning `soundbite_captions_dropped`), and callouts that start inside a bite are dropped with a warning. A full render is refused while a scene has a `soundbite` shot (its clip is SB-009's).

**Update (SB-009 the sound bite in the render, 2026-11-22):** no migration, no new column, no new table, no new job type, no new setting. Only JSON that already exists changes, and each new key is **written only when a scene has an accepted, shown sound bite**, so every plan, hash and frozen timeline of a project without one is byte for byte as before. (1) **`evidence_clip` rows of purpose `soundbite`** are now written, and the review's rendered preview of an accepted `video` clip is a `preview` row: both are made by the existing `render_evidence_clip` job (a new branch for a `video` item). `inputs` holds the look (the usual frame look plus the cut `in_s` and `out_s`, the lower third's `speaker`, `role`, `venue` and `recorded`, the credit's `channel` and the item's `video_sha256`) and `item_key`, `claim_id`, `first_word` and `last_word`; a clip is out of date when its look differs. `metrics` has `framing` (`full`, or `fitted` over a blurred copy for portrait, low resolution or another aspect), `frames`, `width`, `height`, `fps`, `codec`, `pix_fmt`, `speech_lufs`, `lower_third` and `credit`. The file is h264 with the clip's own stereo sound and the motion service's overlay (lower third and source credit) baked in: `.mov` for a `soundbite` clip, `.mp4` for a preview. (2) **The frozen render timeline** stays version 6. A bite's shot entry now has the clip's `path`, `has_audio` true, `duck` `[]` and `soundbite` `{"clip_id", "claim_id", "item_key", "seconds", "music_drop", "take_window"}`; each music sound has `bite_ducks` (`windows`, `db`, `attack_s`, `release_s`); a caption group may have `colour`; the constants `bite_max_boost_db`, `bite_clip_fade_s`, `bite_music_duck_db`, `bite_duck_attack_s`, `bite_duck_release_s`, `bite_drop_db`, `bite_drop_attack_s` and `bite_drop_release_s` are written with a bite and have defaults when a timeline without them is read. A full render is refused only when a bite's clip is missing or out of date. The scene render's levels record has `soundbite_clip_id`. (3) **`evidence_review.content[...].soundbite.music_drop`** is now written (the review card's switch; it was always `false` before). It is not part of a clip's look nor of the plan's fingerprint: a new value makes the scene and story renders out of date and nothing else. (4) **Captions:** a bite's units are made from the clip's heard words and carry the speaker's `colour` (one of four, by first appearance). ASS writes one event for the whole group in that colour, YTT one pen for each colour, SRT is unchanged. (5) **The description's Sources section** links an accepted clip as `https://www.youtube.com/watch?v=<id>&t=<n>s`. See Sections 4.98 and 5.

**Update (OVL-001 overlay graphics storage, 2026-11-26):** migration `0102` (`Graphic_overlays_implementation_phases.md`; the head revision is now `0102`). **The three graphics tables can hold the graphics of overlays, so the later overlay phases add no migration; nothing is written to the new column yet.** (1) **`shot_graphic_brief` (4.76), `shot_graphic` (4.77) and `shot_graphic_choice` (4.78) each gain `target`** (TEXT, NOT NULL, default `shot`, `CHECK (target IN ('shot', 'overlay'))`; every row that exists reads `shot`). For an `overlay` row, `scene_id` is the scene, `shot_id` is `{first}-{last}` (the overlay's first and last word in the take, counted from 1, so `shot_key(scene_id, shot_id)` is the overlay key `{scene_id}/{first}-{last}`) and `shot_plan_id` of a brief is NULL. (2) **The UNIQUE of the brief and of the choice includes `target`**: `(project_id, target, scene_id, shot_id, version)` and `(project_id, target, scene_id, shot_id)`. The UNIQUE of `shot_graphic` is on `brief_id`, which fixes the target, so it is unchanged. (3) **Every reader reads shot rows only**: `shot_graphic_briefs` (`newest_row`, `save_version`, `_newest_rows`) and `shot_graphics` (`_rows_by_shot`, `_choices`, `set_choice`, `_new_row`) filter on `target = 'shot'` (`shot_graphic_briefs.TARGET_SHOT`; `TARGET_OVERLAY` is for OVL-004), so graphic shots read exactly as before. No job type, setting or API changes. Downgrade deletes the overlay rows (choices, graphics, briefs) before it drops the column.

**Update (OVL-004 briefs and graphics for overlays, 2026-11-27):** no migration, no new column, no new table, no new job type, no new setting. The overlay rows of `0102` are now written. (1) **`write_shot_graphic_brief`** saves a version with `target = 'overlay'`, `shot_id = '{first}-{last}'` and `shot_plan_id` NULL when its input has `"target": "overlay"` (a job queued before this has no `target` and is for a shot). The jobs that make the graphics (`write_shot_graphic_component`, `write_shot_graphic_scene`, `render_shot_graphic`) work from the attempt's row id and are unchanged; an overlay's `shot_graphic` rows have `target = 'overlay'`. (2) **Job dedupe values** of an overlay are `overlay:{scene_id}/{first}-{last}` (the brief job's `shot_key` and the write jobs' `graphic_key`), so they never collide with a shot's `{scene_id}/{shot_id}`. (3) **An overlay's graphic is drawn at the output size for `graphic_overlays.clip_frames(start_s, end_s)` frames** (its frames at 24 fps plus one spare frame, like a graphic shot), with `inputs.resolved` and `resolved_sha256` as for a shot. (4) **The `inputs` of an overlay's brief** are in Section 4.76. (5) Every reader of shot rows still filters on `target = 'shot'`; overlay readers are separate.

**Update (OVL-005 graphic overlays in the render, 2026-11-27):** no migration, no new column, no new table, no new job type, no new setting. Only JSON that already exists changes, and the new key is **written only when a scene has a placed overlay with a video**, so every frozen timeline of a project without one is byte for byte as before. (1) **The frozen timeline** (`story_render.inputs`, `scene_render.inputs`; `version` stays 6) may have the key `graphic_overlays`: a list of `{id ("{scene_id}/{first}-{last}"), scene_id, scene_index, overlay_id, text, start_ms, end_ms, start_frame, frames, source_frames, graphic_id (the `shot_graphic` row used), engine, attempt, path, clip_frames, x: 0, y: 0}`. The render job lays each one full screen over every shot it spans, split across cuts like an evidence card, on top of callouts and cards. A scene render moves it with the rest of the timeline (`start_frame`, `start_ms`, `end_ms`). The overlay's own span is in `graphic_spans`, so a callout that starts in it is dropped with the usual `callout_dropped` warning. (2) **Two warning codes** (`story_render_plan.OVERLAY_WITHOUT_VIDEO`, `OVERLAY_OVER_EVIDENCE`): `overlay_without_video` (a scene render leaves out an overlay that has no usable video; a full render is refused with a sentence instead) and `overlay_over_evidence` (an overlay covers an evidence card or a full-screen evidence shot; the graphic is on top until OVL-007). (3) **Out of date** is worked out on read: a render is out of date when an overlay it laid was removed, has no current video, or has another attempt now, or when an overlay with a video was added since (`story_renders.overlay_reasons`; a scene render compares only its own scene). (4) **The music placement is not affected**: `next_render_sources` and `timing_sources` build their scenes without overlays, and `music_placement._timeline_hash` is unchanged.

**Update (OVL-006 evidence added later becomes a card, 2026-11-27):** no migration, no new column, no new table, no new job type, no new setting. Only what the existing JSON may hold changes. (1) **`evidence_round.brief.claims` may hold only some of the claims that count.** A new round carries only the claims that were *waiting* when it was written: a claim that counts and is not held, as it is now (same id, origin, words, sentence, note, kind, and for a sound bite `want` and `speaker`), by a **reviewed** round. Rounds written before this hold every claim, and still work. A brief without sound bites does not say `want` and `speaker`; a missing one reads as `evidence` and no speaker when two entries are compared. (2) **Which round is the evidence of a claim is worked out on read**, never stored: the newest reviewed round that holds the claim unchanged (`evidence_rounds.EvidenceState.covered`; a claim that has none is `waiting`). `evidence_review` rows are unchanged, and each is still for one round and its newest import; the newest round is the one the owner reviews. (3) **A shot plan's evidence check no longer fingerprints the scene's claims.** `shot_plan.inputs.evidence_sha256` is still written (so a plan's inputs are as before) and nothing reads it: a plan is out of date for evidence only when a piece, claim or place that one of its own evidence shots shows (`content.shots[].evidence`) is no longer shown. A claim or piece added later gets an evidence card, which is worked out on read and stores nothing. The `shot_plans` pipeline step no longer needs the `evidence` step as a whole; a scene that needs planning while a claim waits is reported as waiting for the owner.

**Update (OVL-007 split screen for a graphic and evidence, 2026-11-27):** one migration, `0103` (head revision is now `0103`), and no new table, column, job type or setting. (1) **`evidence_clip.purpose` accepts `split`.** The CHECK is rebuilt (`batch_alter_table`) to `preview`, `shot`, `card`, `soundbite`, `split`; the downgrade deletes `split` rows first. A `split` clip is the evidence beside a graphic overlay: a full-frame opaque H.264 video with the evidence in its half, made by the existing `render_evidence_clip` job. Its `inputs` hold `segment_id` (`{stretch_id}:{shot or card id}`), `stretch_id` (the id of the first overlay of the stretch), `layout: "split"` and `panel` (the evidence half, `x`, `y`, `width`, `height`), and its dedupe key is `inputs.split_clip_ref`; whether it is current is worked out on read from its look. (2) **Split stretches are never stored.** They are worked out on read from the overlays, the evidence shots and the cards (`split_stretches.py`) and carried on the shot plan state. The overlay's own span, brief and key do not change. A graphic in a stretch is resolved at the panel's size, so its resolved hash differs from the full-screen one and it is drawn again from the same brief (`shot_graphic` rows keep `target = 'overlay'`). (3) **The frozen render timeline** may hold an optional key `split_evidence` (a list of entries with `id`, `scene_id`, `segment_id`, `claim_id`, `item_key`, `start_ms`, `end_ms`, `start_frame`, `frames`, `source_frames`, `clip_id`, `path`, `clip_frames`, `x`, `y`), and an entry of `graphic_overlays` may hold `"split": true` with the panel's `x` and `y`. The timeline version stays 6; a render made before this has neither key. (4) **Two new render warning codes**, `split_without_video` and `split_small_text`, in the render plan's warning list (not a column).

**Update (EXM-006 the project's sound effects, 2026-11-27):** one migration, `0104` (head revision is now `0104`). (1) **`project.sound_effects`** (BOOLEAN, NOT NULL, default `0`; Section 4.1): whether a continuous explainer has its own graphic and evidence sound effects. A new continuous explainer defaults to on; every other project, and every project made before this column, is off. Only a continuous explainer can have it on, and it can be changed at any time. (2) **One new table, `sound_effect_take`** (Section 4.99): one row per take of a project's `graphic` or `evidence` sound, with the prompt fields and seed, the check, and the selection, rejection (with the owner's note) and lock. The recording is a Music lab run (`lab_music_run`, kind `sfx`, model `stable-audio-3`, group key `sfx:{project_id}/{role}`), so the takes are listed in the Music Lab. It is a separate table from `music_take` because a music take belongs to a plan version. (3) **`job.type` gains `write_sound_effect`**: the CHECK is rebuilt in batch mode. A job of the project, `provider='llm'`, restart rule `never_rerun`, deduped by `item_key` (`<project id>/<role>`), on the story model; it writes the prompt from the Story Bible's tone and, when music is on, the Music Bible's palette, and saves the takes. (4) **One new global setting** (Section 6, group `Music`): `sound_effect_takes` (default 3, from 1 to 6). Retries of a take that fails its check use `music_take_max_retries`. (5) **The story pipeline has a new step, `sound_effects`** (needs `story_bible` and `music_bible`; no other step waits for it). It is complete with nothing made when the switch is off, for a project that is not a continuous explainer, and for one with neither graphics nor evidence, and the board shows it as off. (6) **Deleting the project** removes its `sound_effect_take` rows with it (`ON DELETE CASCADE`), then its sound lab runs and their files (`lab_deletion.remove_music_runs`), unless an edit of a run or a trial case still uses one. Nothing makes a sound out of date; placing the sounds in the render, and making a change of the switch make a render out of date, are EXM-007.

**Update (EXM-007 sound effects in the render, 2026-11-27):** no migration, no new column, no new table, no new job type. (1) **The frozen timeline** (`story_render.inputs`, `scene_render.inputs`; `version` stays 6) may have the key `sound_effects`, written only when the project has the switch on and needs a sound (`sound_effects.wanted`), so every other timeline is byte for byte as before: `{level_db, takes: {role: selected take id or null}, entries: [{id ("{kind}:{ref}"), role, kind (graphic_shot, graphic_overlay, evidence_shot, evidence_card), scene_id, take_id, path, start_sample, in_sample, length_samples, gain_db, fade_in, fade_out}], skipped: [{id, reason}]}`. Samples are at 48 kHz on the render's own timeline. A sound is placed so that its loudest moment (the check's `loudest_moment_s`) lands on the first frame of the graphic shot, graphic overlay, evidence shot or evidence card; the head of a sound that would start before the render (or the scene) is cut (`in_sample`). A moment is left out (`skipped`) when its sound would overlap a sound bite or starts less than `constants.sound_effect_min_spacing_s` (1.5) after the previous sound effect; the evidence sound goes first on the same frame. `constants` gains `sound_effect_min_spacing_s` and `sound_effect_fade_s` (0.005) on such a timeline only. (2) **One new setting**, `sound_effect_level_db` (Section 6). `gain_db` is the narration target loudness plus that level minus the sound's measured loudness, boosted by at most `max_boost_db`. (3) **A missing sound** (no selected take, no file, or no measured length or loudest moment) refuses a full render with a message that names the sound, and gives the warning `sound_effect_missing` in a scene render, which leaves the sound out. (4) **The render job** places the entries as one more WAV layer (`placing the sound effects`, between the music layers and the mix) that nothing ducks, and mixes it with the other lanes (`amix normalize=0`). `story_render.levels` and `scene_render.levels` gain `sound_effects: {placed, skipped, level_db, takes}` on such a render. (5) **Out of date:** a render is out of date when the switch was turned on or off since, a sound has another selected take, or the level setting changed. A render made with the switch already on before this phase has no key, so it reads as out of date once. Scene renders play the sounds too. A story and a `lines` explainer are unchanged.

**Update (REC-007 scenes that use the generated voice, 2026-11-27):** migration `0105` (head revision is now `0105`). **`project.generated_take_scenes`** (JSON, NOT NULL, default `[]`; Section 4.1): the ids of the scenes (in the scene discovery) of a project with `take_source` `recorded` that use the generated take, in the presenter's voice, instead of the recorded one. Every project that exists reads `[]`. It is only read while `take_source` is `recorded`. Both kinds of take are kept, so a scene can be switched back at any time. No new table, job type or setting.

**Update (FTG-001 footage foundation, 2026-11-28):** migration `0106` (`Footage_broll_implementation_phases.md`; the head revision is now `0106`). **Everything footage stores, so the later footage phases add no migration; nothing is written yet.** (1) **`project.footage`** (BOOLEAN, NOT NULL, default `0`; Section 4.1): on by default for a new continuous explainer, off for every other project and every project made before. Only an explainer with `voice_track = continuous` can have it on (`validate_project`, with its own sentence, `FOOTAGE_ONLY_MESSAGE`; `POST` and `PATCH` refuse it elsewhere). `PATCH /api/projects/{id}` may change it at any time; switching it off deletes nothing. (2) **Six new tables**, written as new rows and never changed, so what is out of date, imported or reviewed is worked out on read: `footage_mark_list` (4.100), `footage_round` (4.101), `footage_import` (4.102), `footage_item` (4.103), `footage_decision` (4.104) and `footage_clip` (4.105). **The owner's decisions are one version list for the whole project** (`footage_decision`), not one per round, because an owner's own file has no round; the rounds reviewed are recorded inside `content`. **An item stores each file as a path column and a SHA-256 column**, as `evidence_item` does. (3) **`job.type` gains `suggest_footage_marks`, `write_footage_brief`, `import_footage`, `prepare_footage_file` and `render_footage_clip`**: the CHECK is rebuilt in batch mode as in `0104` and no row changes; the downgrade deletes the rows of those five types. They are registered in the CHECK and in the API's job types with no handler yet. `suggest_footage_marks` is a paid language-model call (`provider='llm'`, restart rule `never_rerun`); the other four are `provider='local'` with restart rule `start_again`. The downgrade drops the six tables and `project.footage`; files in `media/` and the round folders are left where they are.

**Update (FTG-002 footage marks, 2026-11-28):** no migration, no new column, no new table. **The first writer of `footage_mark_list` and of the `suggest_footage_marks` job.** (1) `footage_mark_list` (Section 4.100) now gets rows: the owner's marks, notes, kinds and keep or drop choices are `manual` versions, and GLM's proposals are an `ai` version made by the `suggest_footage_marks` job (story model). `content` is `{next_id, marks}` and a mark is `{id, origin, start, end, text, note, kind_hint, reason, kept}` with ids `f1`, `f2`, ...; `inputs` is `{script_sha256, based_on_version}`. (2) **Marks follow the story on read, not on save**, exactly as evidence claims do: a mark stays, moves to the nearest place its words are, or reads `words_changed` (never stored). Footage marks never overlap each other; a mark over a claim, a graphic suggestion or a sound bite is allowed. A mark the owner makes over a GLM proposal drops that proposal in the same version, and a dropped proposal stays in the list so it is not proposed again. (3) **`job.input` of `suggest_footage_marks`** is `{script, script_sha256, marks, based_on_version, context}` with `context` `{claims, soundbites, graphics}` (the words that already have something shown); `job.output` is `{calls: {marks}, usage, mark_list_id, version, proposed, dropped, seconds}`. (4) **A new pipeline step, `footage_marks`** ("Propose the footage", group `story`, no needs): done once an `ai` version exists, so a run asks GLM once; asking again is the owner's click. Skipped as complete (board `off`) for a project that is not a continuous explainer with `footage` on. Nothing waits for it yet. (5) New routes under `/api/projects/{id}/footage-marks` (state, marks, edit, remove, suggest).

**Update (FTG-011 footage import, 2026-11-28):** no migration, no new column, no new table. **The first writer of `footage_import` and of the agent's `footage_item` rows**, by the `import_footage` job. (1) `footage_import.results` (Section 4.102) is `{mark_id: {status, summary, attempts, problems, warnings}}`; `status` is `found`, `not_found` or `blocked`, and NULL when the mark has no usable result (a mark folder that is missing, not readable or a link). `footage_import.report` is `{marks, by_status, items, usable_items}`, where `by_status` counts the marks by `status`, or by `no_result` or `invalid` when there is none. (2) One `footage_item` row is written for every piece of every mark, usable or not (Section 4.103): `origin` `agent`, the files copied into `media/<project_id>/` (a file whose hash an earlier import of the project already stored is reused), `usable`, `checks` (the reasons a piece was refused) and `warnings` (a list of sentences; the codes are `low_resolution`, `file_footage`, `event_not_checked`, `text_on_picture`, `not_official`, `channel_not_publisher`, `licence_unknown` and `focus_not_found`). `item_key` is a SHA-256 of the mark, kind, the part used, the page and focus rectangles and the hashes of the files, so it is the same from one import to the next while the piece is unchanged; the same key is on one row per import, and the newest import's row is the one to read. `cuts` is in seconds of the stored video. The `scans/` folder of a mark is never read or copied.

**Update (FTG-012 footage review, 2026-11-28):** no migration, no new column, no new table, no new job type. **The first writer of `footage_decision` for the agent's pieces** (the owner's own files already wrote it); every change is one new version. (1) `content.marks[].items` gets a `verdict` of `accepted` or `rejected` for an agent piece; accepting adds the item key to `shown` (before the first of the owner's own files shown, else last) and rejecting takes it off. (2) `use` of an agent video is a start and end in seconds of the **stored** video, inside the piece's window, 2 to 15 s, rounded to 3 decimals (no 0.5 s grid). (3) `framing` is `left`, `centre`, `right` or null, set only for a portrait project (`blur` is not stored). (4) `reviewed_rounds` holds round **ids** such as `r2` (not numbers): Review done adds one, and `make_import` takes the round off the list again in the same transaction, so an import of a reviewed round must be reviewed again. A change made after Review done leaves the round reviewed. A decision that changes nothing writes no version. A queued preview of an agent piece that is not shown yet is allowed (`render_footage_clip`, `footage_clip` row of purpose `preview`).

**Update (graphic suggester, hidden shots and mix meter, 2026-11-29):** migration `0107` (head revision is now `0107`). (1) **One new table, `graphic_proposal_list`** (Section 4.106): one version of GLM's graphic proposals for the story, with the owner's keep or drop choices, written as new rows and never changed. **A kept proposal is also copied into `project.graphic_suggestions`**, which stays the list of graphics that count; proposals not yet decided live only in the new table, so no placement, brief or paid job ever sees one. (2) **`job.type` gains `suggest_graphic_suggestions`**: the CHECK is rebuilt in batch mode as in `0106` and no row changes; the downgrade deletes the rows of that type. It is a paid language-model call (`provider='llm'`, restart rule `never_rerun`). (3) **No column or table for the mix meter or hidden shots**: the mix is worked out on read (`GET /api/projects/{id}/mix`, a word-share estimate), and a shot that footage and overlays cover completely is worked out on read too (`hidden_shot_ids` on the shot plan state). Nothing is stored for either. (4) **`job.input` of `suggest_graphic_suggestions`** is `{script, script_sha256, proposals, based_on_version, context}` with `context` `{soundbites, footage, graphics}` (each a list of `{start, end, text}`: the words already taken); `job.output` is `{calls: {graphics}, usage, proposal_list_id, version, proposed, dropped, seconds}`. (5) **A new pipeline step, `graphic_suggestions`** ("Propose the graphics", group `story`, before `footage_marks`, which now needs it): done once an `ai` version exists, so a run asks GLM once; skipped as complete (board `off`) for a project that is not a continuous explainer with graphics on. (6) New routes under `/api/projects/{id}/graphic-proposals` (state, suggest, keep or drop) and `GET /api/projects/{id}/mix`.

**Update (EVD-017 evidence links in the YouTube description, 2026-11-20):** no migration, no new column, no new table, no new job type, no new route. **The YouTube draft's description ends with a "Sources" section, built by code from the owner's accepted evidence.** (1) The `write_youtube_draft` job input gains `sources` (Section 5): the accepted pieces of the newest review, frozen when the draft is queued; a job queued before this reads it as `[]`. (2) `youtube_draft.inputs` gains `evidence_review`: `{id, version}` of the newest `evidence_review` row of the current round, or null when evidence does not apply (migration-free: an older version without the key reads as null). A draft is out of date ("The evidence review changed since this draft was made.") when that record is no longer the newest. (3) The handler adds the section (`youtube_draft_writer.with_sources`) after the model's answer is checked, inside YouTube's 5,000-byte limit with the hashtags counted; claims that do not fit are left out and the section says how many sources are not listed. The model is told not to write links, and an answer with a link is refused (the owner's own edit may keep any link). Only `accepted` and usable pieces are listed, whether or not they are shown on video; the text comes only from `evidence_item.source` and the claim's words.

**Update (reading text for recording, 2026-12-01):** migration `0108` (head revision is now `0108`). **No new table or column.** `job.type` gains `format_reading_text`: the CHECK is rebuilt in batch mode as in `0107` and no row changes; the downgrade deletes the rows of that type. It is a paid language-model call (`provider='llm'`, restart rule `never_rerun`, model of `description_llm_model`) of a project: a model lays out one scene's take text as Markdown for reading aloud (line breaks at pauses, bold on stressed words) and may change no word. `job.input` holds `scene_id`, `text`, `text_sha256` and the request; `job.output.markdown` holds the answer, accepted only when its words (the `**` marks and the whitespace removed) equal the text's. It is started by `POST /api/projects/{id}/speech-audio/{scene_id}/reading-text`, which returns the newest job's answer for the same scene and the same text hash, so each version of a scene's text is paid for once; a failed job is only run again with `retry=true`.

**Update (TRN-001 the visual track and the transition plan, 2026-12-07):** no migration (head revision stays `0108`), and no new table, column, job type or setting. (1) **The frozen timeline** (`story_render.inputs`, `scene_render.inputs`; `version` stays 6) may have the key `transitions`, written only when there is one: a list of `{frame, kind, frames, from_layer, to_layer}` in story frames (a scene render's are moved to the scene's frames, like every other entry). `frame` is the first frame of the incoming picture, `kind` is `push`, `slide_up` or `slide_in`, and `frames` is the length of the move. The layers are `graphic_shot`, `evidence_shot`, `graphic_overlay`, `split`, `footage_image`, `footage_page` or `footage_pdf`: a transition is only placed between two such drawn pictures, never next to a take, a sound bite, video footage or a placeholder (`services/visual_track.py`, worked out on every plan and never stored elsewhere). (2) The render job now reads the `kind` of each `footage_overlays` entry (it was already written). Nothing draws the transitions yet (TRN-002), so a render with the key looks and sounds exactly as one without; a render made before has no key.

**Update (TRN-002 transitions in stage 1, 2026-12-07):** no migration (head revision stays `0108`), and no new table, column, job type, setting or timeline key. The `render_story` and `render_scene` jobs now draw the `transitions` of their frozen timeline. Each shot that holds one is written again after it is trimmed: the frame just before the move is held as a still, and the shot's picture moves in over it (or pushes it out). The shot's sound is copied as it is, so the frame count and the sound of a render are unchanged. The jobs have one more phase, *drawing the transitions*, only when the timeline has transitions. `job.output` and the render rows are unchanged. A render made before TRN-002 is not marked out of date: it gains its transitions only when rendered again.

**Update (CNT-003 follow-on evidence clips, 2026-12-07):** no migration (head revision stays `0108`), and no new table, column, job type or setting. An evidence shot that comes right after another evidence shot of the same PDF page is drawn as a **follow-on clip**: it starts on the picture the clip before it ends on, and scrolls the page to its own quote (`services/evidence_continuity.py`, worked out on every read, never stored). (1) **`evidence_clip.inputs`** of a follow-on shot clip (`purpose = 'shot'`) gains `follows`: `{"lead_shot_id": "s4", "partner_item_key": "<item_key>", "source": "pdf_page"}`, the evidence shot it continues and that shot's piece. `items` and `item_ids` then have two entries, the clip's own piece first and the partner second; `item_id` stays the clip's own piece. `follows` is compared like `layout`, `panel` and `moves`, so a clip made without it equals a look without it, and a shot that stops (or starts) continuing its lead has an out-of-date clip. `metrics` gains `follow` (true for a follow-on clip). (2) **The frozen timeline** (`story_render.inputs`, `scene_render.inputs`; `version` stays 6): the `evidence` entry of a shot may have `follows` (the lead's shot id, in the same scene), written only when the clip played was made as a follow-on clip of that lead. The visual track takes the two shots as one picture, so there is no `transitions` entry between them, and the follow-on shot has no evidence sound in `sound_effects`. A render made before has no key.

**Update (TRN-004 evidence panel moves, 2026-12-07):** no migration (head revision stays `0108`), and no new table, column, job type, setting or timeline key. (1) **`evidence_clip.inputs` of a `split` clip may have `moves`**: a list of `{start_frame, frames, to}` in the clip's own frames, `to` being `split` (from full screen to the panel) or `evidence_alone` (back), with `frames` 0 for a plain cut. It is written only for the clip of an evidence shot that is also alone in its stretch, and is part of the clip's look (`_LAYOUT_KEYS`), so such clips made before TRN-004 read as out of date and are drawn again by the motion service (no model call). A clip without the key is in its panel on every frame, as before. (2) **The `segment_id` of an evidence shot's split clip never has a `#2` part any more**: an evidence shot is one segment over its whole span (`split_stretches.py`), so a shot that was in two split phases has one clip. Cards keep their parts. (3) `render_evidence_clip` records `metrics.moves` (the number of moves). The render timeline is unchanged: a `split_evidence` entry of an evidence shot now spans the shot, and is laid full frame over it as before.

**Update (EVD-011 evidence cards, EVD-012 source lines, EVD-016 split evidence shots, 2026-11-17):** migration `0099`. (1) **`evidence_clip.purpose` gains `card`** (the head revision is now `0099`): the CHECK `ck_evidence_clip_purpose_valid` is rebuilt in batch mode as `purpose IN ('preview', 'shot', 'card')`; the downgrade deletes the `card` rows first. (2) **A card clip is an `evidence_clip` with `purpose='card'`**: `item_id` the piece, `scene_id` set, `shot_id` the first shot the card covers, `shot_plan_id` the plan it was placed from; `inputs` as for a shot plus `card_id` (`{claim_id}.{piece}`), `box` (`[x, y, width, height]` of the card on the frame) and `frame` (`[width, height]` of the output); `width`, `height` and `frames` are the card's own. The file is a transparent ProRes 4444 `.mov`. Its `render_evidence_clip` job has `input` `{"evidence_clip_id": 5, "card_clip_ref": "scene_2/c3.1"}`. **Which cards exist, and where, is worked out on read** from the newest plan and the words of the scene's take (`shot_plans.SceneEntry.cards`), and so are the source lines; nothing is stored for them. (3) **`evidence_clip.inputs` of a shot clip may have `layout: "split"`, `panel: [x, y, width, height]` and `callouts: [...]`** when a callout lands in the shot (EVD-016); a clip with no `layout` is a full-frame clip. They are compared as part of the clip's look: a clip is out of date when its shot is split now and the clip is not, or the other way round. (4) **The frozen render timeline** (`story_render.inputs`, `scene_render.inputs`) gets the optional keys `evidence_cards` (`id`, `scene_id`, `claim_id`, `item_key`, `start_ms`, `end_ms`, `start_frame`, `frames`, `clip_id`, `path`, `clip_frames`, `x`, `y`, `width`, `height`) and `source_lines` (`scene_id`, `claim_id`, `item_key`, `start_ms`, `end_ms`, `text`), and an evidence shot's `evidence` entry may have `layout: "split"`; a render of a project without evidence has none of them. The timeline version is unchanged. (5) Render warnings gain the codes `card_without_clip` and `evidence_split_empty`.

**Update (EVD-009 evidence shots in the cut plan and the render, 2026-11-17):** no migration, no new column, no new table, no new job type. **Accepted, shown evidence becomes `evidence` shots of the cut plan, drawn at their exact length.** (1) **`shot_plan.content.shots[]`** of a continuous explainer with evidence on may have `type: "evidence"` (also in the `ShotType` of every shot API). Such a shot has no take and no definition, like a `graphic` shot; it has an `evidence` key `{"claim_id": "c3", "item_key": "<item_key>", "piece": 1}` (code writes it from the model's `evidence_claim` and the owner's order of pieces). A project without evidence has no such type and no such key. (2) **`shot_plan.content.evidence`** (a list, written only when the scene had claims with evidence) is what became of each claim whose first word is in the scene: `{"claim_id", "text", "pieces", "shown", "left_out", "reason"}`; `left_out` is `null` or one of `scene_too_short`, `too_close_to_other_evidence`, `opening_or_closing_shot`, `not_in_take`, and `reason` is the sentence that goes with it. (3) **`shot_plan.inputs.evidence_sha256`** (written only when the scene had claims with evidence) is the fingerprint of those claims and their pieces; the plan reads out of date when it changes. (4) **A shot clip is an `evidence_clip` with `purpose='shot'`**: `item_id` the piece, `scene_id`, `shot_id` and `shot_plan_id` set, `attempt` counted per shot, and `inputs` as for a preview plus `item_key`, `claim_id` and `piece` (its `length_s` and `frames` are the shot's, one spare frame included, as for a graphic). Its `render_evidence_clip` job has `input` `{"evidence_clip_id": 5, "shot_clip_ref": "scene_2/shot_4"}` (the dedupe key). **Which clip a shot plays is worked out on read**: the newest clip of the shot that is ready, made for the piece the shot names, with the look and length of now. Nothing else is stored. (5) The pipeline gains the step `evidence_clips` (after `shot_plans`, in the "Graphics" group; the music placement, the scene render and the full render need it). The frozen render timeline (`story_render.inputs.shots[]`, `scene_render.inputs.shots[]`) gets, for an evidence shot, `evidence: {"clip_id": 5}` in place of `take_id`/`graphic` (no take, no sound of its own); a render of a project without evidence has no such key.

**Update (EVD-008 the evidence clip and its preview, 2026-11-17):** no migration, no new column, no new table, no new job type. **The first writer of `evidence_clip` and of the `render_evidence_clip` job** (Section 4.98). (1) Pressing **Preview video** on an accepted piece (`POST /api/projects/{id}/evidence/review/items/{item_key}/preview`) makes one `evidence_clip` row with `purpose` `preview`, `item_id` the piece, `scene_id`, `shot_id` and `shot_plan_id` NULL, `attempt` 1, and `inputs` as in Section 5, together with a `render_evidence_clip` job, in one transaction; `render_job_id` is the job and `job.input` holds the clip's id. A press while a preview of that piece is waiting or running makes nothing and answers with that job; a press after it finished makes a new row (the older rows stay and the newest one is the preview). The job fills `media_path`, `sha256`, `frame_count`, `metrics` and `warnings` and finishes in **one transaction**; a failed job leaves the media columns NULL and puts its sentence in `last_error` (the row's `metrics` is kept when the video did not match). (2) The video is stored under `media/<project_id>/` and is **never deleted** by the app. (3) **Whether a preview is out of date is worked out on read**, not stored: it differs from what a preview made now would have in `inputs.width`, `height`, `fps`, `frames`, `accent` or `clip_version`. (4) The quote's readability on the frame (`text_height_px` against 0.035 of the shorter side) is worked out on read from `evidence_item.capture`; only a video's own `metrics` and `warnings` are stored. (5) The motion service gets the screenshot inside the request (`POST /evidence-renders`, base64, 32 MB limit), and the request is not stored: `metrics.picture_bytes` and `metrics.context_sent` record what was sent.

**Update (EVD-007 the review screen, 2026-11-17):** no migration, no new column, no new table, no new job type. **The first writer of `evidence_review`** (Section 4.97). (1) Every change the owner makes is **a new row** with the next `version` of the project (`MAX(version) + 1`), written for the newest import of the newest round (`inputs = {"import_id": <evidence_import.id>}`) and with `done` 0, unless it changes nothing (then nothing is stored). `PUT /api/projects/{id}/evidence/review/claims/{claim_id}` replaces the decision on one claim and writes the whole `content` (every claim of the round's brief, in the brief's order, with the other claims' decisions as they stand); `POST .../review/done` writes a row with `done` 1 and the same content, and is refused while a claim is not decided. (2) **A round reads `reviewed`** (`evidence_rounds.round_status`) when the newest review row of the round is `done` and its `inputs.import_id` is the round's newest `evidence_import`; any later change, or a new import, makes it read `imported` again, so the `evidence` step is done only after "Review done" is pressed again. (3) **A decision names a piece by `item_key`.** Decisions are read through `services/evidence_review.effective_decision`: a verdict for a key that is not a usable piece of that claim in the newest import is dropped, and so is a place in `shown` of a piece that is not accepted. An unchanged piece keeps its decision across a re-import; a changed piece (a new `item_key`) is undecided. Nothing is deleted from `evidence_item` or `media/` by a decision or a re-import. (4) **A claim is decided** when it has no usable piece and `no_proof_on_screen` is true, or when every usable piece has a verdict and `shown` is not empty or `no_proof_on_screen` is true. `shown` and `no_proof_on_screen` are never both set. (5) Writes are refused with 422 when the project does not have evidence, there is no round or no import, or the claims changed since the round's brief, with 404 for a claim that is not in the round, and with 409 while an `import_evidence` job is queued or running. `evidence_review.content` is stored as in Section 5.

**Update (EVD-006 importing and checking the evidence, 2026-11-17):** no migration, no new column, no new table. **The first writer of `evidence_import` and `evidence_item` and of the `import_evidence` job.** (1) `POST /api/projects/{id}/evidence/import` queues an `import_evidence` job for the **newest round** (Section 5). The job reads that round's `results/<claim_id>/` folders (only the claim ids of the stored brief are looked at; the round folder is never written), checks every piece of evidence (checks 1 to 5 of `Evidence_layer_implementation_phases.md` §4.6, with the capture tool's quote rules repeated in `services/evidence_text.py` and PDFs read with `pypdfium2`), copies the files of the **usable** pieces into `media/<project_id>/` under names `Storage` makes, and saves one `evidence_import` row (the next `version` of the round) and one `evidence_item` row per piece in the same transaction that finishes the job. (2) **A piece that fails a check of 1 to 4 is stored with `usable` 0, its reasons in `checks`, and none of its files copied** (its file columns are NULL; `capture` is NULL). (3) **`item_key`** is the SHA-256 of `{claim, kind, relation, the normalised quote, page, the rectangles rounded to 6 places, the real hashes of the image, context image, text copy and PDF}`; the piece's own id (`e1`) is left out, so renumbering keeps the owner's decisions, and a piece that is not usable also has its id in the key, so its key never equals a usable piece's. Importing again adds the next `version` with every item again; items whose key is unchanged keep it, so `evidence_review` decisions still match. (4) **Files are shared:** a file whose SHA-256 equals one stored by an earlier import of this round (or by another piece of this import) is not copied again, so **two items, or two imports, may point at one stored file. A later phase must never delete a file because one item is rejected.** (5) The import makes a round `imported` again after "Review done" (the newest review is for an older import), so the `evidence` step is not done until the owner reviews again. (6) `evidence_item.capture` is the tidied block (`tool`, `tool_version`, `image_px`, `context_box`, `page`, `viewport`, `render_scale`, `rects`) **without file names and hashes**; the stored paths and hashes are the item's columns. `source` is tidied too (known keys only; `url`, `final_url` and `archive_url` are http or https). (7) New dependency in the backend: `pypdfium2` (Apache-2.0/BSD-3).

**Update (EVD-003 the research brief and the waiting step, 2026-11-17):** no migration, no new column, no new table. **The first writer of `evidence_round` and of the `write_evidence_brief` job.** (1) `evidence_round` (Section 4.94) now gets rows: one per brief, made by the `write_evidence_brief` job in the same transaction that finishes the job. The round's number is the next free one for the project (`MAX(round_no) + 1`); the round's folder `evidence/<project_id>/r<round_no>/` is written in the files folder first (`brief/claims.json`, `brief/README.md`, an empty `results/`), and the row's `brief` and `brief_sha256` are exactly that `claims.json`. **Every round carries every claim that counts then** (not dropped, words still in the story, none undecided from GLM), so a round stands alone and earlier rounds stay as records. The row is never changed; whether it is imported or reviewed is worked out on read from `evidence_import` and `evidence_review` (still empty until EVD-006 and EVD-007), and whether it is out of date is worked out by comparing its `brief.claims` with the claims that count now (id, origin, words, sentence, note and kind; an edit elsewhere in the story does not make it out of date). (2) A new pipeline step, **`evidence`** ("Gather the evidence", group `story`, needs `story_bible` and `evidence_claims`; `shot_plans` now needs it): done when no claim counts, or when the newest round has exactly the claims that count now and is reviewed; off (skipped as complete) for a project without evidence. It is not a job: it **waits for the owner** (a new board status `owner`, and a pause of the story pipeline run, `job.output.waiting_for` in Section 5, that goes on by itself once the step is done). (3) `FILES_HOST_DIR` is a new backend setting (set by `docker-compose.files.yml` from `VISION_FILES_DIR`) so the app can show the round folder's path on the Mac. (4) Deleting a project removes `evidence/<project_id>/` in the files folder together with its media folder.

**Update (EVD-002 evidence claims, 2026-11-17):** no migration, no new column, no new table. **The first writer of `evidence_claim_list` and of the `suggest_evidence_claims` job.** (1) `evidence_claim_list` (Section 4.93) now gets rows: the owner's marks, keep and drop choices, notes and kinds are `manual` versions, and GLM's proposals are an `ai` version made by the `suggest_evidence_claims` job (registered, `provider='llm'`, restart rule `never_rerun`, on the story model; Section 5). (2) **Marks follow the story on read, not on save.** Saving the story does not touch the claims. Whenever they are read, each claim is checked against `project.script_text`: it stays, or moves to the nearest place its words are, or reads `words_changed` (the words are gone, no longer whole words, or now overlap a claim that counts). `words_changed` is worked out on every read and never stored; the next version stores the positions as found. (3) **A claim whose `kept` is false stays in the list** (a dropped proposal), so it is not proposed again; only the owner's own marks are removed. A mark the owner makes over a proposal drops that proposal in the same version. (4) **A new pipeline step, `evidence_claims`** ("Propose the evidence claims", group `story`, no needs): done once an `ai` version exists, so a run asks GLM once when it has never answered; asking again is the owner's click. Skipped as complete (board `off`) for a project that is not a continuous explainer with `evidence` on. Nothing waits for it yet. (5) New routes under `/api/projects/{id}/evidence-claims` (state, marks, edit, remove, suggest). A project with `evidence` off reads nothing from the evidence tables (EVD-001).

**Update (EVD-001 evidence layer foundation, 2026-11-16):** migration `0098`. **Everything the evidence layer stores (`Evidence_layer_implementation_phases.md`), so the later evidence phases add no migration.** (1) `project.evidence` (BOOLEAN, NOT NULL, default 0): on by default for a new continuous explainer, off for every other project and every project made before. It can be changed at any time with `PATCH /api/projects/{id}`, but only on a continuous explainer (`validate_project`); `POST` refuses it on any other project. Switching it off deletes nothing: the evidence is kept and ignored. (2) Six tables, all written as new rows and never changed, so what is out of date or imported or reviewed is worked out on read (Section 2.1): `evidence_claim_list` (Section 4.93), `evidence_round` (4.94), `evidence_import` (4.95), `evidence_item` (4.96), `evidence_review` (4.97) and `evidence_clip` (4.98). (3) `job.type` gains `suggest_evidence_claims`, `write_evidence_brief`, `import_evidence` and `render_evidence_clip`: the CHECK is rebuilt in batch mode as in `0096` and no row changes; the downgrade deletes the jobs of these types and every evidence row. Nothing queues these jobs and nothing writes these tables yet in this phase. Section 5 documents the JSON shapes and the providers and restart rules of the four job types.

**Update (YTF-004 the draft starts when Render is pressed, 2026-11-12):** migration `0097`; no new table, no new job type, no new route. (1) **`youtube_draft.render_id` is now nullable.** A draft started with a render that is not finished has no `story_render` row to point at, so it stores NULL there and the render job's id in `inputs.render_job_id` (Section 5). A draft is for render R when `render_id` is R's id or `inputs.render_job_id` is R's `job_id`; whether that render was made, is still being made or was not made (its job failed or was cancelled) is worked out on read. The downgrade refuses to run while a row has a NULL `render_id` (it deletes nothing). (2) **`story_renders.start_render` starts the draft** for a render job it has just queued (`youtube_draft.start_for_render_job`; best effort, any error is logged and the render is unaffected). The `write_youtube_draft` job input has `render_job_id` instead of `render_id`, and its `saved_inputs` also has `started_at_render: true`; the draft's context takes `duration_s`, the shape and `is_short` from the render job's frozen timeline. The thumbnail work is the existing `_start_thumbnail` rule (nothing when the chosen thumbnail is current). (3) **A new global setting** (Section 6, group `YouTube`): `youtube_auto_draft` (`on`). (4) `POST .../youtube/uploads` refuses while a `render_story` job is waiting or running ("The video is still rendering."). The panel answer gains `rendering` and, on the draft, `render_state` and `started_at_render`; `render_number` of the draft routes may be null for the render being made. Nothing is stored for any of these.

**Update (YTF-003 four thumbnails, Upload only when ready, 2026-11-12):** no migration, no new column, no new job type, no new route. (1) The YouTube draft's thumbnail follow-up now makes the picture of **every idea of the newest ideas version that has no picture** (none stored and none being made; a failed picture counts as none), not only idea 1: `thumbnails.indexes_without_picture`, used by `youtube_draft._start_thumbnail` and `thumbnails.start_follow_up_picture`. (2) The marker keys are unchanged (`write_thumbnail_concepts.input.then_picture`, `lab_image.input.choose_when_ready`, both `{"chosen_before": id | null}`), but the same `choose_when_ready` is now written on up to four `lab_image` jobs: the first picture stored is chosen, and the others are not, because the chosen thumbnail is then no longer `chosen_before`. (3) `POST .../youtube/uploads` also refuses while a `write_youtube_draft` job is waiting or running ("The draft is still being written.") and while a picture of the newest ideas version is being made, even when a thumbnail is already chosen ("The thumbnails are still being made."); a failed picture does not block. Both are computed on read from the jobs, nothing is stored. (Section 5 marker text updated.)

**Update (YTF-006 thumbnail ideas from the script, 2026-11-12):** no migration, no new column, no new job type, no new route. (1) **The `write_thumbnail_concepts` job reads text only** and is the **Story role** (`llm_model`, GLM-5.3), no longer the photo-analysis vision model: no frame of a render and no photo is sent, the phase `taking frames from the video` is gone, and the call asks for a JSON object with `reasoning_effort` `high` and 12,000 tokens. It reads the **whole script** (no length cap; the YouTube draft too, whose `script_cut` key is gone) with the Story Bible's short description, the scene titles, the people (id, name and looks, no appearance text) and the places. (2) **A picture shows at most one person and at most one place.** Each concept gains `environment` (the id of a place, or null; an older concept without the key reads as null), and `people` holds at most 1 (an older concept with 2 people is still drawn, but cannot be saved as an edit until it has 1). The places are a story's linked environments whose pinned version has a reference picture (`library_environment_version.reference_image_id`); an explainer has none. The picture step sends the person's look picture first and the place's picture next as the image model's references. (3) **`thumbnail_concepts.inputs`** is now `{"artifacts": [{"kind": "story_bible", ...}], "script_sha256", "feedback"?, "edited_from"?}`: the render is no longer recorded. A version is out of date when the Story Bible changed or the script changed (the hash differs); **a new render never makes it out of date**, and a version made before this change (no `script_sha256`) is not judged on the script. (4) Section 4.80 and Section 5 updated.

**Update (click-driven thumbnail ideas, 2026-11-28):** no migration, no new column, no new job type, no new route (the content is JSON). (1) **The `write_thumbnail_concepts` job makes two calls of the Story role.** The first reads the whole script, the Story Bible's description, the scene titles and the YouTube draft's title, decides who the viewer is and what the video promises, and finds 5 to 8 hooks, each tagged with a strategy of a fixed click playbook (`curiosity_gap`, `shocking_result`, `before_after`, `conflict`, `extreme_emotion`, `warning_mistake`, `secret_reveal`, `high_stakes`, `pattern_interrupt`, `relatable_pain`) and with where the video pays it off. The second turns the hooks (the script is not sent again) with the people and places into four concepts. Code checks that the four concepts use four different strategies and that each `hook_id` is a hook of the first call. Each call has at most 2 attempts; when the second fails nothing is saved. (2) **`thumbnail_concepts.content` is now `{"hooks": {viewer, promise, hooks: [{id, hook, strategy, emotion, visual, delivered_by}]}, "concepts": [4 items]}`**, and a concept is `{label, strategy, hook_id, click_reason, headline (may be empty), text_area, people: [{id, look}] (at most 1), environment, people_reason, image_prompt}`. `image_prompt` is the model's whole description of the picture; the picture step puts the shape, what each reference picture is, that prompt and the closing rules (empty area for the headline, no text) around it. A version made before this change has no `hooks`, and its concepts have `idea`, `composition`, `background`, `mood` and a person's `expression` and `pose` instead: it is still drawn from those, but cannot be saved as an edit (the owner writes the ideas again). (3) The `write_thumbnail_concepts` job input `context` gains `youtube_title` (the newest YouTube draft's title, or null); `calls_sent` and `output.calls` hold `hooks` and `concepts`, and `usage` is the sum of both calls. Two phases are added: `finding what would make people click` and `designing the thumbnail ideas`. Section 4.80 and Section 5 updated.

**Update (YTF-002 draft without declarations, lowercase hashtags, tags, 2026-11-12):** no migration, no new column, no new job type. (1) **`youtube_draft.content` is now `{title, description, hashtags, tags}`.** The two declarations (`made_for_kids`, `synthetic_media`) are no longer drafted or stored; the panel starts them at No and Yes and the owner's answers are still sent with the upload (`youtube_upload.sent`). An older version that carries them is read as it is: they are ignored, and a missing `tags` reads as `[]`. (2) **Hashtags are lowercase**: every check (the model's answer, the owner's edit, and the check again when Upload is pressed) stores them lowercase, so an older CamelCase version is sent lowercase. (3) **Tags** (`snippet.tags`) are drafted by the model (5 to 15), edited by the owner and sent; `youtube_upload.sent` gains `tags` (an older snapshot without it sent none). Section 5 documents the shapes and limits.

**Update (YTF-001 wait for processing, send later, 2026-11-12):** no migration, no new column, no new job type. (1) **The `publish_youtube` job sets the thumbnail and the captions only when `videos.list` says `status.uploadStatus` is `processed` and `processingDetails.processingStatus` is `succeeded`** (an answer without `processingDetails` goes by `uploadStatus` alone). While the status is `processing` the job keeps waiting under the old rules, and `youtube_upload.processing` stays `waiting`; `failed` or `terminated` ends the upload like a failed one (`processing = 'failed'`, `error` holds YouTube's reason). (2) **Send captions now / Set the thumbnail again** (`POST /api/projects/{id}/youtube/uploads/{upload_id}/send`) queue a `publish_youtube` job whose `input` has `steps: [step]` and `later: true`; the step's result is replaced by the new one with `later: true`, and `youtube_upload.sent` is never changed. (3) A 409 `captionExists` is stored as `done` with a message. (4) Section 5 documents the shapes.

**Update (YT-005 thumbnail and captions, 2026-11-12):** no migration, no new column, no new job type. **`thumbnail_result` and `captions_result` of `youtube_upload` are now written.** (1) After YouTube has processed the video, the `publish_youtube` job sets the thumbnail (`thumbnails.set`) and then uploads the render's SRT captions (`captions.insert`, sent from memory), and stores each result the moment its step ends. (2) A failed step is recorded with a sentence and never fails the upload. (3) A job whose upload is already `processed` goes straight to these steps; `job.input` may now hold `steps` (a Try again on one failed step). (4) Section 5 documents the shapes.

**Update (YT-004 YouTube upload, 2026-11-12):** no migration. **`youtube_upload` is now written, and `publish_youtube` has a handler.** (1) `POST /api/projects/{id}/youtube/uploads` checks everything again on the server, then in one transaction stores a `youtube_upload` row (`sent` is the snapshot, Section 5) and queues a `publish_youtube` job (`provider='local'`, restart rule `start_again`, one running at a time, deduped by `input.target`, so the same render going to the same channel is one upload while it waits or runs). (2) The job fills `video_id` the moment the insert returns, then `processing` (`waiting`, then `processed`, `failed` or `gave_up`), `privacy_applied` (read back from YouTube), `error` and `finished_at`. `thumbnail_result` and `captions_result` stay NULL until YT-005. (3) A retry (`POST .../uploads/{upload_id}/retry`) queues a new job for the same row and sets `job_id` to it; a stored `video_id` means the video is not sent again. (4) Section 5 documents the shapes of `sent` and of the job.

**Update (YT-003 YouTube draft, 2026-11-12):** no migration. **`youtube_draft` is now written, and `write_youtube_draft` has a handler.** (1) A `write_youtube_draft` job (Story model role, `provider='llm'`, `never_rerun`, deduped by type per project) writes version N of `youtube_draft` with `source='ai'`; the owner's edit (`PUT /api/projects/{id}/youtube/draft`) writes the next version with `source='manual'` (Section 4.91). (2) Two markers on existing job inputs make the thumbnail follow-up without a new column: `write_thumbnail_concepts.input.then_picture` and `lab_image.input.choose_when_ready` (Section 5). (3) `thumbnails` is written as before; a picture started for a draft may become the chosen one when it is finished, unless the owner has chosen one meanwhile. (4) Section 5 documents the final `youtube_draft.inputs` shape and the `write_youtube_draft` input and output.

**Update (YT-002 YouTube channels, 2026-11-12):** migration `0096`. **The tables of the YouTube publishing plan (`YouTube_publish_phases.md`) and the connected channels.** (1) `job.type` gains `write_youtube_draft` (YT-003: a paid language-model call, `provider='llm'`, `never_rerun`) and `publish_youtube` (YT-004: `provider='local'`, `start_again`, one at a time); no handler is registered for either yet, and nothing queues them yet. (2) Three tables: `youtube_channel` (one connected channel; the refresh token is stored encrypted; Section 4.90), `youtube_draft` (one version of a project's publish draft; Section 4.91) and `youtube_upload` (one press of Upload with a snapshot of what was sent and the results; Section 4.92). Only `youtube_channel` is written in this phase. (3) One new setting, `youtube_default_privacy`, in the new group `YouTube` (Section 6). (4) The values `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REDIRECT_URI` and `YOUTUBE_TOKEN_KEY` are read from `.env` and never stored in the database or returned by the API. (5) Section 5 documents the JSON shapes of the new columns.

**How to read this document:** every table and field name is taken directly from `ANALYSIS.md`. Where `ANALYSIS.md` describes behaviour in prose but doesn't spell out a concrete SQL type, default, index, or constraint, I chose a simple, standard convention and marked it. **Section 8 ("Assumptions and additions beyond ANALYSIS.md") lists every one of those choices in one place** so you can confirm or correct them before anything is built. Nothing in Sections 1–7 should surprise you if you've read `ANALYSIS.md`; it's the same model, just made concrete.

---

## Contents

1. [Engine and tooling](#1-engine-and-tooling)
2. [Design principles behind the structure](#2-design-principles-behind-the-structure)
3. [Entity-relationship overview](#3-entity-relationship-overview)
4. [Tables](#4-tables)
5. [JSON column shapes](#5-json-column-shapes)
6. [Global settings stored in `setting`](#6-global-settings-stored-in-setting)
7. [How the pipeline writes to these tables](#7-how-the-pipeline-writes-to-these-tables)
8. [Assumptions and additions beyond ANALYSIS.md](#8-assumptions-and-additions-beyond-analysismd)

---

## 1. Engine and tooling

(Source: `ANALYSIS.md` Section 4.1)

- **SQLite** for iteration 1 — one file on the Docker `data` volume, no separate database container, no credentials. PostgreSQL is dropped because the reason for it (a separate worker process, and the database doubling as a job queue) no longer applies with one backend process and no queue table.
- **SQLAlchemy 2.x** for models, **Alembic** for migrations, so the code stays portable if you move to PostgreSQL later.
- **WAL mode and foreign keys** turned on (`PRAGMA journal_mode=WAL;` and `PRAGMA foreign_keys=ON;`).
- **JSON columns** (SQLAlchemy's `JSON` type) hold the exact request/response payloads sent to providers. SQLite has no native JSON storage class — these are stored as `TEXT` and serialized/validated by SQLAlchemy at the application layer.
- **Switch to PostgreSQL when:** you host it, add users, or run more than one backend process (Section 4.1). The cost is a connection-string change, running the same Alembic migrations against Postgres, and copying data.

---

## 2. Design principles behind the structure

(Source: `ANALYSIS.md` Section 4.2, "Manual-first, AI-ready")

- **An artifact is the same thing no matter who made it.** A frame is an `asset` row whether you uploaded it or a model generated it — only a `source` field changes.
- **Every unit of background work is a `job` row** (a lab image, a lab clip, a lab speech, a prompt written by the language model) holding its input and output, so the UI can show activity.
- The principles about scenes, clips and frames that used to be here described the narration pipeline, which migration `0022` removed (see the update at the top).

### 2.1 Story artifact provenance (D-3)

*Added in PHASE-003; decision D-3 in `Implementation_phases.md`.* This convention applies to every table that holds the result of a story stage (the Story Bible, the discovered characters, environments and scenes, the definitions, events, shots and so on), starting with PHASE-004. It does not change any table that exists today. A stage's own section in this document says which columns below it uses and fills in the stage-specific ones.

Every artifact row has these columns:

| Column | Type | Null | Meaning |
|---|---|---|---|
| `source` | TEXT | NOT NULL | `ai` or `manual` (`CHECK (source IN ('ai', 'manual'))`). Who wrote the content: the language model, or a person. |
| `job_id` | INTEGER | NULL | The `job` that produced it (`REFERENCES job(id) ON DELETE SET NULL`). NULL for a manual artifact. The job holds the attempts, the token usage and the model's raw answer. |
| `version` | INTEGER | NOT NULL | 1 for the first artifact, then 2, 3 and so on. Each regeneration or edit is a **new row** with the next version: a stored version is never changed, so anything built from it can still say exactly what it was built from. A stage may instead keep one row per artifact and a separate version table; its section says which. |
| `inputs` | JSON | NOT NULL | What the artifact was built from: `{"story_sha256": "<hex>", "artifacts": [{"kind": "story_bible", "id": 12, "version": 3}]}`. `story_sha256` is the SHA-256 of the exact `project.script_text` the stage read (the story text itself is not versioned). `artifacts` lists each upstream artifact by kind, id and version. Either part may be empty when the stage did not read it. |
| `created_at` | DATETIME | NOT NULL | When the row was written. |

```sql
-- The shape every stage table starts from (stage-specific columns are added to it).
source      TEXT     NOT NULL CHECK (source IN ('ai', 'manual')),
job_id      INTEGER  REFERENCES job(id) ON DELETE SET NULL,
version     INTEGER  NOT NULL,
inputs      JSON     NOT NULL,
created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
```

Rules that go with it:

- **Staleness is computed when an artifact is read, never stored as a flag.** An artifact is out of date when the story text now hashes to something other than its `story_sha256`, or when any upstream artifact in `inputs.artifacts` has a newer version than the one recorded. This is the same "worked out when read" rule the app already uses (for example `job.input.inputs_sha256`). PHASE-039 reads these records; nothing has to be added to old rows later.
- **Transitive, narrow and recorded (PHASE-039).** A stage that reads another stage's status is out of date whenever that stage is, so staleness passes down by itself; what it records is only what it used (a shot definition's `inputs.uses` and `skeleton_sha256`, a manifest's `variant` and `pictures_sha256`), so a change to something else leaves it current. Each stage's reasons function is the one place that says why, and `services/staleness.py` collects them into one overview.
- **`inputs.accepted` and `same_row` (PHASE-039).** "Accept as is" writes a new version with the same content and rebuilt `inputs`, plus `inputs.accepted = {from_id, from_version, stands_for}`. A check "was this built from the newest row?" is true for the newest row and for every id in its `stands_for`, so a downstream row built from an accepted-away version is not stale. `stands_for` is empty when the content changed while accepting.
- **AI output never overwrites a manual artifact.** An AI run writes a new version next to the manual one, and a person chooses to use it. Author text is only replaced by an explicit action of the user. (PHASE-037) A manual version of the story-structure and scene artifacts is a row like any other, with `source='manual'`, `job_id` NULL and the `inputs` a job would have recorded at the time of the save; a run over a newest manual row is refused until the user confirms it. (PHASE-038) The same holds for shot plans, shot definitions, reference manifests and compiled prompts, and a note from the user (`inputs.feedback`) is data given to the model, never a change to its instructions.
- **Where a stage needs more than one row per run** (for example a set of discovered characters), the rows of one run share the run's `version` and `inputs`, or the set has a parent row that carries them. The stage's section says which.

**Update (character outfits, 2026-11-04):** migration `0083`. **A character's named looks are managed as outfits in the Character Lab.** (1) **Three new columns on `character_named_look`** (Section 4.38): `note` (TEXT, at most 120 characters, helps pick the outfit), `deleted_at` (DATETIME, set when the author deletes it) and `updated_at` (DATETIME, the last edit). **An outfit can become the character's default** (`character_outfits.make_default`): its description is copied to `library_character.outfit` and its `look_id` becomes `library_character.current_look_id`, so the current look may now be a look whose `named_look_id` is set. The pictures that were the default are kept as a new `manual` outfit (`look_id` = the old current look) unless an outfit holds them already, and one manual version freezes the change; no pin moves. **A deleted outfit keeps its row**: what points at it (old resolutions, pinned character versions, which freeze their own copy of the pictures) still reads, its slug is never given to another outfit, and it is no longer offered, resolved to or frozen into a new version. A project that is already made is never changed by an edit or a delete. (2) **One new column on `project`**, `presenter_named_look_id` (Section 4.1; FK to `character_named_look.id`, `SET NULL`, NULL by default): the saved outfit an explainer's presenter wears in every scene. Only an explainer has it, and it is never set together with `presenter_outfit`. (3) **One new global setting**, `vision_llm_model` (Section 6; group `LLM`, default `deepseek-ai/DeepSeek-V4.1-Flash-1017`): the Bitdeer model that reads a reference photo. It always uses Bitdeer at `llm_base_url` with the same key, and its job counts in the `paid_api` pool. (4) **One new job type**, `describe_photo` (Section 5): a job of no project, `provider='llm'`, restart rule `never_rerun`, that returns text for a character's or an outfit's form.

**Update (SCN-001 dialogue check fair on short lines, 2026-11-04):** no migration, no new table, no new column, no new job type, no new setting. **The speech check forgives spelling, digits, homophones and one-word near misses, passes one-word lines it cannot hear, stops retrying when two takes hear the same words, and can be scored again from its stored transcript.** (1) **`shot_take.dialogue_check` is version 2** (JSON, so nothing in the schema changes; shape in Section 5, "The dialogue check"). A version 1 check reads as it was: the API gives it `outcome` `matched`, or `no_speech` / `mismatch` from its problem code. (2) **`services/dialogue_matching.py`** holds the word lists and rules (numbers, UK and US spelling, homophone groups, the short-line rule, interjections); `services/dialogue_check.compare` tries them in order and stores the first step that reached the threshold as `rule`. (3) **"Speech not verifiable":** an empty transcript on a line of one word, or of only interjections, passes (`passed` true, `outcome` `not_verifiable`, problem code `speech_not_verifiable`) so the take is selectable and rendered. Any other empty transcript still fails (`no_speech`). (4) **Same answer twice** is computed on read and never stored: when a shot's two newest takes were made from the same prompt, both failed the dialogue check and have the same `matched_heard`, `shot_takes.queue_retry` queues no further take, and the shot entry has `needs_review`. (5) **`POST /api/projects/{id}/shot-takes/rescore-dialogue`** judges every failed check again from its stored `heard_words`, with no transcription, no GPU work and no job (S-11). A passing check is never touched; a re-scored check keeps `checked_at` and any `accepted_at` and gets `rescored_at`; a shot with no selected take and nothing being made or checked gets its newest take that passes now as its selected take.

**Update (SCN-002 GPU priority by scene, 2026-11-04):** migration `0084`. **Every request to the GPU server carries the server's `priority` (1 most urgent, 10 least), clips of earlier scenes are sent before clips of later ones, and the owner can push one scene to the front.** (1) **One new column on `project`** (Section 4.1): `pushed_scene_id` (TEXT, NULL by default), the id (in the scene discovery) of the scene pushed to the front; at most one per project. It is set by `POST /api/projects/{id}/shot-takes/{scene_id}/push` (and by "Generate scene") and cleared by `DELETE /api/projects/{id}/shot-takes/push`; nothing else ends it. (2) **No new table, job type or setting.** `services/gpu_priority.level_for(session, job)` maps a job to the level, when the job's handler starts: 1 for a clip of the pushed scene; 2 for short work (speech, transcription, pictures, calls to Qwen3.8, and the Video lab on H3 and the Music lab); 3 to 9 for the other clips by the scene's place in story order (`3 + floor(position * 7 / scene_count)`); none sent (the server's 10) for the music of a story; none sent for LTX requests, which the server ignores. (3) **Job JSON.** `input.body` of a job on the server (a clip, a speech, a transcription, a picture, a music run) is the exact request sent, so it holds `priority` when one was sent (a picture and a music run now record `body` always). The local `input.priority` of a clip (`shot_takes._chain_priority`) is only for our own dispatcher and is never sent. `output.remote` (the server's status, kept by the polls of clips, pictures and music) gains `priority` and `queue_state` (`scheduling`, `model_limit`, `gpu_limit`, `priority`, `slurm_pending`, `model_loading`, or null). (4) The Activity API's job summary gains `server_priority` and `queue_state`, read from those two places.

**Update (SCN-003 scene render, 2026-11-04):** migration `0085`. **The owner can render one scene at any time and watch it, with a placeholder for every shot that has no clip yet.** (1) **One new table, `scene_render`** (Section 4.79): one row per finished render of one scene, numbered from 1 for each `(project_id, scene_id)` (`UNIQUE (project_id, scene_id, render_number)`). It is **not** a `story_render` row: a project counts as complete once it has a `story_render` row (Q-9), and every reader of that table means a whole video. Like a story render it is written only when the job succeeds, in the same transaction that finishes it, and a stored render is never changed or deleted: **every scene render is kept** (owner decision). (2) **`job.type` gains `render_scene`**: the CHECK is rebuilt in batch mode, so `job` now has sixty types. It is a job of the project, `provider='local'`, restart rule `start_again`, deduped by `scene_id` (one render of a scene at a time, scenes side by side). It uses FFmpeg only, no GPU and no language model. (3) **The frozen timeline is still version 5.** A scene render's `inputs` is the same timeline (Section 5, "The scene render") with the scene starting at frame 0, and two **optional** keys that a story render never has: `shots[].placeholder` and `narration.entries[].stand_in`. A story render's timeline is unchanged. (4) **Out of date is worked out on every read (D-3)**: a scene render is out of date when the scene's shot plan, a shot's selected take (or graphic), the narration, or the music placement differs from `inputs`, including a placeholder that now has a clip. Nothing is stored. (5) Nothing starts by itself: `POST /api/projects/{id}/scene-renders/{scene_id}/run` (202 `{job_id}`); `GET /api/projects/{id}/scene-renders` lists every scene with its renders. No new setting; no existing row is changed and nothing is backfilled. See Sections 4.79 and 5.

**Update (SCN-004 run one scene, 2026-11-04): no migration, no new table, no new column, no new job type, no new setting.** A `story_pipeline` run can be limited to some scenes, kept only in JSON. (1) `job.input` gains `scenes` (the ids of the scenes the run is limited to, in story order; an empty list, or no key in a run made before this phase, is the whole story) and `remake_from` (the key of one step whose targets in those scenes are made again once, although they are up to date; null otherwise; one of `scene_definitions`, `events`, `scene_staging`, `speech_units`, `shot_plans`, `shot_definitions` or `prompts`). (2) A run of some scenes looks only at the targets of those scenes (and the places they are set in) and at story-wide targets that are **missing** (never at one that only exists and is out of date); it marks the music steps (`music_bible` to `music_placement`) and `render` as `skipped` and makes no job in them. (3) **A new step, `scene_render`** ("Render the scenes", after `shot_generation`), is a new key of `job.output.steps` (the pipeline has 38 steps): in a run of some scenes it has one target per chosen scene and calls `scene_renders.start_render` (SCN-003); in a run of the whole story it is one target that is already done, so it reads `skipped`. A run stored before this phase reads `scene_render` as `pending`. (4) A run of exactly one scene also sets `project.pushed_scene_id` to that scene (SCN-002), as **Generate scene** does. The run writes no row of its own: its jobs and rows are the ones each stage's own start function makes. See Section 5, "`job.input` and `job.output` for a `story_pipeline` job".

**Update (SCN-006 group shots, 2026-11-04): no migration, no new table, no new column, no new job type, no new setting.** One new field in JSON that already exists. (1) `scene_staging.content` gains `presence` (see "The scene staging"): the placed characters who arrive or leave during the scene. It is always written by a staging made or edited from now on (an empty list when nobody comes or goes). A row written before this phase has no `presence` key, and is read exactly as before. (2) `shot_staging.for_shot` (the `staging` of a shot's definition job input, and the source of `staging.sha256`) gains `presence: {"present": [...], "away": [...]}` **only when the scene's staging has `presence`**, so no stored shot definition reads out of date because of this phase. (3) No stored shape of a shot definition, generation request or prompt changes; a prompt gets one more sentence of code-written text (the head count) the next time it is compiled.

**Update (SCN-007 places inside places, 2026-11-04): no migration, no new table, no new column, no new job type, no new setting.** Three new keys in JSON that already exists, each **written only when it is set**, so every row, hash and "accept as is" record made before this phase reads exactly as before. (1) `scene_definition.content` gains `inner_places` (see "The scene definition"): the other environments some of the scene's shots happen inside (a car parked in the garage). It is absent when there are none. An inner place is a chosen environment: it is linked and defined before the scene can be defined, and it counts in "where used". (2) A shot of `shot_plan.content` gains `place` (an inner place id) **only when the shot is inside one**; the shot definition copies it. (3) A `shot_definition` of such a shot gains `place` in its content and `inputs.inner_place` (`{"sha256"}`: the place, its relation and its views), so it reads out of date when the place, its relation or its views change. A shot with a `place` has no zone staging (`staging` is absent), its views are the inner place's, and its reference pictures are the inner place's own, in its default state. A prompt gets one more rule of code-written text (the enclosed space) the next time it is compiled.

**Update (SCN-009 unwanted speech, 2026-11-05):** no migration, no new table, no new column, no new job type, no new setting. **The speech check now also catches words that should not be there: silent shots are transcribed and fail when words are heard, and in a dialogue shot words heard outside every line's own time fail as "extra speech".** (1) **`shot_take.dialogue_check` is version 3** (JSON; shape in Section 5, "The dialogue check"): it adds `mode` (`dialogue` or `silent`), `extra_text`, `windows` and, on a report, `report_only`; its `outcome` gains `extra_speech`, `silent` and `speech_heard`, and its problem codes `extra_speech` and `speech_in_silent_shot`. A version 1 or 2 check reads as it was. (2) **`shot_take.inputs.silent_check`** (true): written on a new take of a shot with no dialogue lines. Such a take whose clip has a sound track is sent to the existing `check_take_dialogue` job and is selected only when no words were heard (filler sounds such as "mm" are not counted); a failed one is retried like any failed clip, with the same limit and the same-answer stop. Takes made before the phase have no flag, so they are never "not checked" and no shot status changes. (3) **Line windows:** `shot_take.inputs.dialogue[*]` gains `duration_s` (written only when known). A line's window runs from its start less 0.3 s to its start plus its length plus 0.7 s. Two or more words (not fillers, not words of the lines themselves) heard outside every window fail the take; a take that fails inside the windows still passes when the whole clip matches (H3 may place a line late). Takes made before the phase have no `duration_s` and are compared as before. (4) **A report on older silent takes:** `POST /api/projects/{id}/shot-takes/check-silent-speech` (body `{scene_id?}`; 202 `{job_ids}`, 422 when none needs it) queues one `check_take_dialogue` job per selected silent take that has no check, with `input.report_only` true. Its result is stored with `report_only: true` and `kind: null`: it is shown on the take, but the take stays selected and no retry is queued. (5) `GET .../shot-takes` gives each take `checks_speech` and `can_audit_speech`, and the project `silent_unchecked_count`.

**Update (SCN-010 scene lanes, 2026-11-05): no migration, no new table, no new column, no new job type, no new setting.** A `story_pipeline` run moves scene by scene, kept only in JSON. (1) `job.output` gains `made_in` (by step, the ids of the scenes the run started work for), `scene_reviewed` (by review point held scene by scene, the scenes that passed it), `scene_review_at` (scene id to the review point it waits at), `lanes` (one entry per scene of the run: `scene`, `status` of `waiting`, `going`, `review`, `problem` or `done`, `step`, `review`, `done`, `total`) and `answers_applied` (how many entries of `job.input.scene_answers` the run has applied). A run stored before this phase has none of these keys and reads as having none. (2) `job.input` gains `scene_answers`, a list of `{scene, rejected}` appended while the run is going (`rejected` is by step, the target keys to make again; an empty one approves the scene). The run saves the whole `output` on every poll, so the answers are kept in `input` and applied on its next look. (3) The step list has the kind of each step (story, scene or cross-scene) and the review points `scenes`, `staging`, `shot_plans` and `shots` are held scene by scene; `story_structure` and `images` still stop the whole run. No row of any story table is written differently: a scene step starts for a scene as soon as the scenes it needs are done, through the same start functions. (4) **`scene_render` in a full run** is now one target per scene (it was one done target), started when the scene's clips, graphics, callout plan and shot plans are done; a scene that cannot be rendered is reported as a warning and counts as done. See Section 5, "`job.input` and `job.output` for a `story_pipeline` job".

**Update (SCN-011 music in scene renders, 2026-11-05): no migration, no new table, no new column, no new job type, no new setting.** A scene render has music before every clip exists. (1) `scene_render.inputs.music` (the frozen scene timeline) may have a `provisional` key, the inputs a provisional music placement was made from; nothing else is stored, and `music_placement` gets no row. (2) The placement is worked out when a scene render is started (the button, or the `scene_render` step of a run) and not stored. No `place_music` job is made and no model is asked. See Section 5, "The scene render".

**Update (SCN-012 continuity across scene boundaries, 2026-11-05): no migration, no new table, no new column, no new job type, no new setting.** A scene that continues straight from the scene before it has its first cut checked against that scene's last shot. (1) `scene_definition.content` gains `continues_previous` (`true`), written **only when true**, so every row, hash and "accept as is" record made before this phase reads as before (see "The scene definition"). (2) `shot_continuity_check.content.boundaries[0]` of such a scene is `previous_scene` instead of `scene_start`, with extra keys `previous_shot`, `time` and `environment_state`; `inputs.artifacts` gains a `previous_shot_definition` record (see "The shot continuity check"). A check made before this phase has neither and reads as it was. Looks are compared by code on read and stored nowhere.

**Update (SCN-013 final assembly, 2026-11-05): no migration, no new table, no new column, no new job type, no new setting.** (1) The frozen render timeline (`story_render.inputs`, `scene_render.inputs`; `version` stays 5) gains, **only on the first and the last shot of each scene that plays its clip's own sound** (no graphic, no placeholder, no presenter shot of a continuous explainer, a clip with sound), the optional numbers `sound_fade_in_s` (first shot) and `sound_fade_out_s` (last shot): the fade of the clip's sound at the scene's edge, 0.15 s at most, shorter when a line of dialogue of the shot is closer to the edge, never under 0.02 s. A timeline made before the phase has neither and renders as it did (the usual 20 ms fade). `constants` gains `scene_cut_fade_s` (0.15); it is not compared, so no stored render reads out of date because of it. Nothing that reads a timeline for placing music (`timeline_sha256`) uses the new keys. (2) A scene render that is out of date **only** because the final music placement exists now ("The final music placement was made since this video was made." or "Music has been placed since this video was made.") counts as done in a run of the whole story; it is still listed out of date in the scene render list. (3) `GET /api/projects/{id}/story-renders` gains `changed_scenes`, worked out on every read and stored nowhere (see Section 5, "The story render").

**Update (CAP-001 caption mode, 2026-11-05):** migration `0087`. **An explainer chooses whether its captions are burned into the picture or delivered as a caption file, and the caption track is now always frozen for an explainer.** (1) **`project.caption_mode`** (Section 4.1; TEXT NOT NULL DEFAULT `'burned'`, CHECK `burned` or `ytt`) replaces **`project.captions`**, which is dropped. The migration fills it from the old column (1 becomes `burned`, 0 becomes `ytt`); the downgrade brings `captions` back from it. No new table, no new job type. (2) **The frozen timeline** (`story_render.inputs`, `scene_render.inputs`; `version` stays 5): `captions` is built for every explainer and gains `burned`. A timeline whose `captions` has no `burned` key is from before this change and reads as `true`. With `burned` false and no callouts the render writes no ASS file and uses no `subtitles` filter. The render job's `output.captions` gains `burned`. (3) **Word timings** are made for every explainer (`word_timings.wanted`), so an explainer that had captions and callouts both off now gets its speech timed. (4) **Out of date**: a render is out of date for captions only when its picture is wrong for the mode now: burned in a render but mode `ytt` now ("Captions are burned into this video, but the project now uses a caption file."), or not burned (or no track) but mode `burned` now ("The project now burns captions into the video."). A render with no track in `ytt` mode is not out of date. The same rules apply to scene renders. See Sections 4.1, 4.68 and 5.

**Update (CAP-002 YTT file download, 2026-11-05): no migration, no new table, no new column, no new job type, no new setting.** (1) **A caption file is written on request and never stored.** `GET /api/projects/{id}/story-renders/{render_number}/captions.ytt` reads `story_render.inputs["captions"]` through `caption_plan.parse_track` and returns the YouTube caption file (YTT, `application/xml`, `Content-Disposition: attachment`, file name `<slug of the project name>-render-<n>.ytt`, only `[a-z0-9-]`) made by the pure `services/caption_ytt.py`. It changes nothing in the database. 404 for an unknown project or render, or a render with no caption track (a story, or an explainer render made with captions off before CAP-001); 422 when the stored track cannot be read. (2) **`GET .../story-renders`** gains, on each render, `caption_file_available` (the render recorded a caption track) and `captions_burned` (its track has no `burned` key or `burned` is true; false when there is no track). The list reads the stored track as it is and does not parse it. (3) A track from before CAP-001 (no `burned` key) offers the file and reads as burned, so the panel warns that captions would show twice.

**Update (CAP-003 SRT file download, 2026-11-05): no migration, no new table, no new column, no new job type, no new setting.** (1) **Each caption word of the frozen track gains an optional `raw`**: the word as the script has it, with its casing and punctuation (`"rates,"`), next to `text` (upper case, punctuation removed). It is written for every explainer render made from now on and is read as optional: a track without it is from before CAP-003 (`parse_track` gives `raw` None, and a `raw` that is not text is refused as unreadable). Nothing that burns or compares the track reads it. (2) **`GET /api/projects/{id}/story-renders/{render_number}/captions.srt`** is written on request and never stored, like the YTT file: `application/x-subrip`, `Content-Disposition: attachment`, file name `<slug of the project name>-render-<n>.srt`, made by the pure `services/caption_srt.py` from the stored track. The words are joined into sentence-sized cues (at most 2 lines of 42 characters, 1 to 7 s on screen, ended at `.`, `!`, `?` or `…`, a pause of 0.30 s or more, or a change of speech; none overlap). A track with no `raw` gives the same cues from the caption text, without the sentence marks. The 404 and 422 answers are those of the YTT file.

**Update (CMO-002 callout style and callout look, 2026-11-06):** migration `0089`. **A continuous explainer with graphics on can choose motion callouts and get a callout look; every table and job type the whole motion callouts plan needs exists.** (1) **One new column on `project`** (Section 4.1): `callout_style` (TEXT, NOT NULL, default `'boxes'`, CHECK `boxes` or `motion`; every project made before this reads `boxes`). `PATCH /api/projects/{id}` may change it at any time for an explainer. `motion` is refused (422) unless the project is an explainer with a continuous voice, `graphics` on and `callouts` on, so a PATCH that switches `callouts` off on a `motion` project is refused unless it also sends `boxes`. (2) **Three new tables**, `callout_look` (Section 4.82), `callout_graphic` (4.83) and `callout_graphic_choice` (4.84). All three belong to a project and are deleted with it (`CASCADE`). Only `callout_look` is written in this phase; the other two are written from CMO-003 on. (3) **`job.type` gains `write_callout_look`** (one paid call on the story model, restart rule `never_rerun`): the CHECK is rebuilt in batch mode, so `job` now has sixty-two types. No row changes. (4) Preview files of `callout_graphic.preview_path` are stored under `media/<project_id>/`, which the project's deletion removes.

**Update (CMO-003 generated component version of a callout, 2026-11-06):** migration `0090`. **Every callout of a motion project can get a generated component with a preview.** (1) **`job.type` gains `write_callout_component`** (paid, story model, restart rule `never_rerun`) **and `render_callout_preview`** (local, restart rule `start_again`; at most `graphics_max_parallel_renders` at once): the CHECK is rebuilt in batch mode, so `job` now has sixty-four types. No row changes. Migration `0089` had added only `write_callout_look`. (2) **`callout_graphic` is written** (Section 4.83), with `engine = generated_component` only until CMO-004. `callout_graphic_choice` is still not written. (3) **A newer graphics look no longer makes the callout look out of date** (Section 4.82); it makes the callouts' previews not current, and the next Make draws them again from the same code. (4) No new column, table or setting: the repair budget is the existing `graphics_component_repairs`.

**Update (CMO-004 building-blocks version of a callout and the choice, 2026-11-06):** migration `0091`. **Every callout of a motion project also gets a block scene, and the owner chooses per callout which version the video uses.** (1) **`job.type` gains `write_callout_scene`** (paid, story model, restart rule `never_rerun`): the CHECK is rebuilt in batch mode, so `job` now has sixty-five types. No row changes. Its preview is drawn by the existing `render_callout_preview`. (2) **`callout_graphic` is written with `engine = remotion_blocks`** (Section 4.83): `input` is the block scene `{blocks_version, elements, layout}`, and a scene is never repaired (a scene that cannot be drawn is `failed_outright`). The resolved callout in `inputs.resolved` gains `frame_width` and `motion`, so existing component attempts read "out of date" once and are drawn again from the same code, with no model call. (3) **`callout_graphic_choice` is written** (Section 4.84) by `PUT /api/projects/{id}/callout-graphics/{callout_id}/choice`. (4) No new column, table or setting.

**Update (Text lab chat, 2026-11-08):** migration `0095`. **The Lab gets a Text tab: a chat with a language model chosen for every message.** (1) `job.type` gains `write_chat_reply` (a paid call to the chosen model, or a Qwen3.8 call on the GPU server; the job belongs to no project and saves the answer as it streams). (2) Two tables: `lab_chat` (one conversation) and `lab_chat_message` (its messages; Section 4.88 and 4.89). The server builds the whole history from these rows on every message, so the page never sends it.


---

## 3. Entity-relationship overview

A `project` owns its `asset` rows and, from PHASE-004, its `story_bible` rows and, from PHASE-005, its `character_discovery` and `environment_discovery` rows and, from PHASE-006, its `scene_discovery` rows and, from PHASE-014, its `scene_definition` rows (one version of one scene's definition each) and, from PHASE-015, its `scene_events` rows (one version of one scene's events each) and, from PHASE-018, its `speech_units` rows (one version of one scene's speech units each) and, from PHASE-019, its `speech_unit_audio` rows (one speech of one unit each) and, from PHASE-020, its `shot_plan` rows (one version of one scene's shot plan each) and, from PHASE-022, its `shot_definition` rows (one version of one shot's specification each) and, from PHASE-023, its `shot_continuity_check` rows (one check of one scene's shots each) and, from PHASE-024, its `shot_reference_manifest` rows (one selection of one shot's reference pictures each) and, from PHASE-025, its `generation_request` rows (one planning of one shot's request to the video model each) and, from PHASE-026, its `shot_prompt` rows (one compilation of one shot's H3 prompt each) and, from PHASE-027, its `shot_take` rows (one run of one shot's generation each) and, from PHASE-028, its `story_render` rows (one finished story video each) and, from PHASE-016, its `look_state_resolution` rows (one version of the resolution of the looks and states its scenes asked for) and, from PHASE-008, its `project_character_link` rows (each links one of its discovered characters to a library character and pins a version of it) and, from PHASE-013, its `project_environment_link` rows (the same for its discovered environments) and, from PHASE-047, its `character_relations` rows (the relations between its discovered characters) and, from PHASE-011, its `narrator_voice` rows (the versions of its narrator's voice). Every other table is global and holds no `project_id`, except `job`, whose `project_id` is nullable: the tables are `setting`, `api_snapshot`, and, from Phase 13, `lab_run` and `lab_image`, from Phase 19, `lab_video_run`, from Phase 21, `voice` and `lab_voice_run` (since PHASE-011 a run the story pipeline made for a project names that project in its nullable `project_id`), and the Character lab's own tables (`library_character`, `character_look`, `character_look_candidate`, `character_reference`, `character_take` and, from PHASE-007, `library_character_version`, and, from PHASE-012, `library_environment`, `library_environment_version`, `environment_reference` and `environment_reference_candidate`, and, from PHASE-016, `character_named_look` and `environment_state`, the library's named looks and states). They describe the app, the GPU server or a manual test, not one video. The labs' jobs are rows of `job` too, with a NULL `project_id` (Phase 19). Migration `0022` dropped the tables of the narration pipeline: `transcript`, `scene`, `character`, `location` and `scene_character`.

```mermaid
erDiagram
    PROJECT {
        integer id PK
        text orientation
    }
    ASSET {
        integer id PK
        integer project_id FK
        text kind
    }
    JOB {
        integer id PK
        integer project_id FK
        integer result_asset_id FK
    }
    SETTING {
        text key PK
    }
    API_SNAPSHOT {
        integer id PK
    }
    LAB_VIDEO_RUN {
        integer id PK
        integer job_id FK
    }
    STORY_BIBLE {
        integer id PK
        integer project_id FK
        integer job_id FK
    }
    CHARACTER_DISCOVERY {
        integer id PK
        integer project_id FK
        integer job_id FK
    }
    ENVIRONMENT_DISCOVERY {
        integer id PK
        integer project_id FK
        integer job_id FK
    }
    SCENE_DISCOVERY {
        integer id PK
        integer project_id FK
        integer job_id FK
    }
    LIBRARY_CHARACTER {
        integer id PK
        integer voice_id FK
        integer current_look_id FK
        integer origin_project_id FK
    }
    PROJECT_CHARACTER_LINK {
        integer id PK
        integer project_id FK
        integer character_id FK
        integer pinned_version
    }
    CHARACTER_LOOK {
        integer id PK
        integer character_id FK
    }
    LIBRARY_CHARACTER_VERSION {
        integer id PK
        integer character_id FK
        integer voice_id FK
        integer look_id FK
    }
    PROJECT_ENVIRONMENT_LINK {
        integer id PK
        integer project_id FK
        integer environment_id FK
        integer pinned_version
    }
    LIBRARY_ENVIRONMENT {
        integer id PK
        integer origin_project_id FK
    }
    LIBRARY_ENVIRONMENT_VERSION {
        integer id PK
        integer environment_id FK
        integer reference_image_id FK
        integer job_id FK
    }
    ENVIRONMENT_REFERENCE {
        integer id PK
        integer environment_id FK
        integer version_id FK
        integer prompt_job_id FK
        integer project_id FK
    }
    ENVIRONMENT_REFERENCE_CANDIDATE {
        integer id PK
        integer reference_id FK
        integer lab_run_id FK
    }

    PROJECT ||--o{ ASSET         : "owns"
    PROJECT ||--o{ JOB           : "owns"
    PROJECT ||--o{ STORY_BIBLE   : "owns"
    PROJECT ||--o{ CHARACTER_DISCOVERY   : "owns"
    PROJECT ||--o{ ENVIRONMENT_DISCOVERY : "owns"
    PROJECT ||--o{ SCENE_DISCOVERY       : "owns"
    PROJECT ||--o{ PROJECT_CHARACTER_LINK : "owns"
    LIBRARY_CHARACTER ||--o{ PROJECT_CHARACTER_LINK : "used by"
    PROJECT ||--o{ PROJECT_ENVIRONMENT_LINK : "owns"
    LIBRARY_ENVIRONMENT ||--o{ PROJECT_ENVIRONMENT_LINK : "used by"
    LIBRARY_ENVIRONMENT }o--o| PROJECT : "origin_project_id"
    LIBRARY_ENVIRONMENT_VERSION }o--o| JOB : "job_id"
    ENVIRONMENT_REFERENCE }o--o| PROJECT : "project_id"
    LIBRARY_CHARACTER }o--o| PROJECT : "origin_project_id"
    JOB     }o--o| ASSET         : "result_asset_id"
    LAB_VIDEO_RUN }o--o| JOB     : "job_id"
    STORY_BIBLE }o--o| JOB       : "job_id"
    CHARACTER_DISCOVERY   }o--o| JOB : "job_id"
    ENVIRONMENT_DISCOVERY }o--o| JOB : "job_id"
    SCENE_DISCOVERY       }o--o| JOB : "job_id"
    LIBRARY_CHARACTER ||--o{ CHARACTER_LOOK : "has looks"
    LIBRARY_CHARACTER ||--o{ LIBRARY_CHARACTER_VERSION : "has versions"
    LIBRARY_CHARACTER }o--o| CHARACTER_LOOK : "current_look_id"
    LIBRARY_CHARACTER_VERSION }o--o| CHARACTER_LOOK : "look_id"
    LIBRARY_ENVIRONMENT ||--o{ LIBRARY_ENVIRONMENT_VERSION : "has versions"
    LIBRARY_ENVIRONMENT ||--o{ ENVIRONMENT_REFERENCE : "has attempts"
    LIBRARY_ENVIRONMENT_VERSION ||--o{ ENVIRONMENT_REFERENCE : "made for"
    ENVIRONMENT_REFERENCE ||--o{ ENVIRONMENT_REFERENCE_CANDIDATE : "has candidates"
```

`SETTING` and `API_SNAPSHOT` have no edges to `PROJECT` — they are global, as described in Sections 3.7 and 6.5.

**Foreign keys, precisely** (the diagram above is a visual aid; this list is authoritative):

| From | Column | To | Nullable |
|---|---|---|---|
| `asset` | `project_id` | `project.id` | No |
| `job` | `project_id` | `project.id` | Yes: a lab job belongs to no project, so it is NULL (Phase 19). A story job (`write_story_bible`, PHASE-004) belongs to its project. |
| `job` | `result_asset_id` | `asset.id` | Yes (until the job succeeds) |
| `story_bible` | `project_id` | `project.id` | No (`CASCADE`). PHASE-004 |
| `story_bible` | `job_id` | `job.id` | Yes (the `write_story_bible` job that wrote the version; `SET NULL` if that job row is ever removed, and NULL for a manual version). PHASE-004 |
| `music_bible` | `project_id` | `project.id` | No (`CASCADE`). MUSIC-006 |
| `music_bible` | `job_id` | `job.id` | Yes (the `write_music_bible` job that wrote the version; `SET NULL` if that job row is ever removed, and NULL for a manual version). MUSIC-006 |
| `music_plan` | `project_id` | `project.id` | No (`CASCADE`). MUSIC-008 |
| `music_plan` | `job_id` | `job.id` | Yes (the `write_music_plan` job that wrote the version; `SET NULL`, and NULL for a manual version). MUSIC-008 |
| `music_cue` | `project_id` | `project.id` | No (`CASCADE`). MUSIC-009 |
| `music_cue` | `plan_id` | `music_plan.id` | No (`CASCADE`; the plan version the cue was detailed for). MUSIC-009 |
| `music_cue` | `job_id` | `job.id` | Yes (the job that wrote the row; `SET NULL`). MUSIC-009 |
| `music_cue_audit` | `project_id` | `project.id` | No (`CASCADE`). MUSIC-009 |
| `music_cue_audit` | `plan_id` | `music_plan.id` | No (`CASCADE`). MUSIC-009 |
| `music_cue_audit` | `job_id` | `job.id` | Yes (the `audit_music_cues` job; `SET NULL`). MUSIC-009 |
| `music_take` | `project_id` | `project.id` | No (`CASCADE`). MUSIC-010 |
| `music_take` | `plan_id` | `music_plan.id` | No (`CASCADE`; the plan version the take was made for). MUSIC-010 |
| `music_take` | `cue_row_id` | `music_cue.id` | Yes (the cue row the take was made from; `SET NULL`). MUSIC-010 |
| `music_take` | `retry_of_id` | `music_take.id` | Yes (the failed take this one makes again; `SET NULL`). MUSIC-010 |
| `music_take` | `lab_run_id` | `lab_music_run.id` | Yes (the recording; `SET NULL`). MUSIC-010 |
| `music_placement` | `project_id` | `project.id` | No (`CASCADE`). MUSIC-011 |
| `music_placement` | `plan_id` | `music_plan.id` | No (`CASCADE`; the plan version the placement was made for). MUSIC-011 |
| `music_placement` | `job_id` | `job.id` | Yes (the `place_music` job; `SET NULL`). MUSIC-011 |
| `music_theme` | `project_id` | `project.id` | No (`CASCADE`). MUSIC-007 |
| `music_theme` | `bible_id` | `music_bible.id` | No (`CASCADE`; the Bible version the row was made from). MUSIC-007 |
| `music_theme` | `prompt_job_id` | `job.id` | Yes (the `write_music_theme_prompt` job that wrote the fields; `SET NULL`). MUSIC-007 |
| `music_theme` | `chosen_candidate_id` | `music_theme_candidate.id` | Yes (the canonical recording; `SET NULL`, and NULL until one is chosen). MUSIC-007 |
| `music_theme_candidate` | `theme_row_id` | `music_theme.id` | No (`CASCADE`). MUSIC-007 |
| `music_theme_candidate` | `lab_run_id` | `lab_music_run.id` | Yes (the recording; `SET NULL`). MUSIC-007 |
| `music_theme_version` | `theme_row_id` | `music_theme.id` | No (`CASCADE`). MUSIC-007 |
| `music_theme_version` | `candidate_id` | `music_theme_candidate.id` | No (`CASCADE`; the canonical candidate it was made from). MUSIC-007 |
| `music_theme_version` | `prompt_job_id` | `job.id` | Yes (`SET NULL`; NULL for a version made again with a new seed). MUSIC-007 |
| `music_theme_version` | `lab_run_id` | `lab_music_run.id` | Yes (the recording; `SET NULL`). MUSIC-007 |
| `character_discovery` | `project_id` | `project.id` | No (`CASCADE`). PHASE-005 |
| `character_discovery` | `job_id` | `job.id` | Yes (the `discover_characters` job that wrote the version; `SET NULL` if that job row is ever removed, and NULL for a manual version). PHASE-005 |
| `character_relations` | `project_id` | `project.id` | No (`CASCADE`). PHASE-047 |
| `character_relations` | `job_id` | `job.id` | Yes (the `discover_relations` job that wrote the version; `SET NULL`, and NULL for a manual version). PHASE-047 |
| `environment_discovery` | `project_id` | `project.id` | No (`CASCADE`). PHASE-005 |
| `environment_discovery` | `job_id` | `job.id` | Yes (the `discover_environments` job that wrote the version; `SET NULL` if that job row is ever removed, and NULL for a manual version). PHASE-005 |
| `scene_discovery` | `project_id` | `project.id` | No (`CASCADE`). PHASE-006 |
| `scene_discovery` | `job_id` | `job.id` | Yes (the `discover_scenes` job that wrote the version; `SET NULL` if that job row is ever removed, and NULL for a manual version). PHASE-006 |
| `lab_video_run` | `job_id` | `job.id` | Yes (the `lab_video` job that makes the run's clip; `SET NULL` if that job row is ever removed). Phase 19 |
| `lab_music_run` | `source_run_id` | `lab_music_run.id` | Yes (the run an edit started from; `SET NULL`). MUSIC-004 |
| `lab_music_run` | `source_id` | `lab_music_source.id` | Yes (the recording or join an edit started from; `SET NULL`). MUSIC-004 |
| `lab_voice_run` | `job_id` | `job.id` | Yes (the `lab_voice` job that makes the run's speech; `SET NULL` if that job row is ever removed). Phase 21 |
| `lab_voice_run` | `voice_id` | `voice.id` | Yes (the saved voice that read the text; `SET NULL`). Phase 21 |
| `lab_voice_run` | `project_id` | `project.id` | Yes (the project the pipeline made the sample for; `SET NULL`; NULL for a run made by hand). PHASE-011 |
| `lab_voice_run` | `design_job_id` | `job.id` | Yes (the `design_voice` job that wrote the description; `SET NULL`). PHASE-011 |
| `lab_graphic_run` | `voice_id` | `voice.id` | Yes (the saved voice that speaks the line; `SET NULL`). GFX-002 |
| `lab_graphic_run` | `speech_run_id` | `lab_voice_run.id` | Yes (the Voice lab speech of the line; `SET NULL`). GFX-002 |
| `lab_graphic_run` | `timing_job_id` | `job.id` | Yes (the `time_lab_graphic_words` job; `SET NULL`). GFX-002 |
| `lab_graphic_run` | `brief_job_id` | `job.id` | Yes (the `write_lab_graphic_brief` job; `SET NULL`). GFX-002 |
| `lab_graphic_render` | `run_id` | `lab_graphic_run.id` | No (`CASCADE`). GFX-002 |
| `lab_graphic_render` | `input_job_id` | `job.id` | Yes (the job that wrote the engine's input; `SET NULL`). GFX-002 |
| `lab_graphic_render` | `repeat_of` | `lab_graphic_render.id` | Yes (the render a "render again" was made from; `SET NULL`). GFX-002 |
| `lab_graphic_render` | `render_job_id` | `job.id` | Yes (the `render_lab_graphic` job; `SET NULL`). GFX-002 |
| `graphic_theme` | `project_id` | `project.id` | No (`CASCADE`). EXG-001 |
| `graphic_theme` | `job_id` | `job.id` | Yes (the `write_graphic_theme` job; `SET NULL`). EXG-001 |
| `shot_graphic_brief` | `project_id` | `project.id` | No (`CASCADE`). EXG-001 |
| `shot_graphic_brief` | `shot_plan_id` | `shot_plan.id` | Yes (the plan the brief was written for; `SET NULL`). EXG-001 |
| `shot_graphic_brief` | `job_id` | `job.id` | Yes (the `write_shot_graphic_brief` job; `SET NULL`). EXG-001 |
| `shot_graphic` | `project_id` | `project.id` | No (`CASCADE`). EXG-001 |
| `shot_graphic` | `brief_id` | `shot_graphic_brief.id` | No (`CASCADE`). EXG-001 |
| `shot_graphic` | `repair_of` | `shot_graphic.id` | Yes (the attempt a repair was made from; `SET NULL`). EXG-001 |
| `shot_graphic` | `input_job_id` | `job.id` | Yes (the model call that wrote the input; `SET NULL`). EXG-001 |
| `shot_graphic` | `render_job_id` | `job.id` | Yes (the `render_shot_graphic` job; `SET NULL`). EXG-001 |
| `shot_graphic_choice` | `project_id` | `project.id` | No (`CASCADE`). EXG-001 |
| `shot_graphic_choice` | `brief_id` | `shot_graphic_brief.id` | No (`CASCADE`). EXG-001 |
| `callout_look` | `project_id` | `project.id` | No (`CASCADE`). CMO-002 |
| `callout_look` | `job_id` | `job.id` | Yes (the `write_callout_look` job; `SET NULL`). CMO-002 |
| `callout_graphic` | `project_id` | `project.id` | No (`CASCADE`). CMO-002 |
| `callout_graphic` | `plan_id` | `callout_plan.id` | Yes (the plan version the attempt was made for; `SET NULL`). CMO-002 |
| `callout_graphic` | `repair_of` | `callout_graphic.id` | Yes (the attempt a repair was made from; `SET NULL`). CMO-002 |
| `callout_graphic` | `input_job_id` | `job.id` | Yes (the model call that wrote the input; `SET NULL`). CMO-002 |
| `callout_graphic` | `preview_job_id` | `job.id` | Yes (the `render_callout_preview` job; `SET NULL`). CMO-002 |
| `callout_graphic_choice` | `project_id` | `project.id` | No (`CASCADE`). CMO-002 |
| `narrator_voice` | `project_id` | `project.id` | No (`CASCADE`). PHASE-011 |
| `narrator_voice` | `voice_id` | `voice.id` | Yes (the saved voice; `SET NULL`). PHASE-011 |
| `narrator_voice` | `job_id` | `job.id` | Yes (the `design_voice` job of an `ai` version; `SET NULL`; NULL for a manual one). PHASE-011 |
| `lab_character` | `voice_id` | `voice.id` | Yes (the character's default saved voice; `SET NULL`). Phase 24 |
| `lab_talk_run` | `character_id` | `lab_character.id` | Yes (the cast character the take started from; `SET NULL`). Phase 24 |
| `lab_talk_run` | `voice_id` | `voice.id` | Yes (the saved voice that reads the line; `SET NULL`). Phase 24 |
| `lab_talk_run` | `prompt_job_id` | `job.id` | Yes (the `write_talk_prompts` job; `SET NULL`). Phase 24 |
| `lab_talk_run` | `voice_run_id` | `lab_voice_run.id` | Yes (the speech the take made or reuses; `SET NULL`). Phase 24 |
| `lab_talk_run` | `video_run_id` | `lab_video_run.id` | Yes (the lip-synced clip; `SET NULL`). Phase 24 |

(The five rows above for `lab_character` and `lab_talk_run` describe the Talking character lab's first tables, which migration `0016` replaced by the Character lab's tables below; see Sections 4.13 and 4.14.)

The Character lab's own foreign keys (documented in PHASE-007; the tables are Sections 4.22 to 4.27):

| From | Column | To | Nullable |
|---|---|---|---|
| `library_character` | `voice_id` | `voice.id` | Yes (the character's saved voice; `SET NULL`) |
| `library_character` | `current_look_id` | `character_look.id` | Yes (the look new takes are made from; `SET NULL`) |
| `character_look` | `character_id` | `library_character.id` | No (`CASCADE`) |
| `character_look` | `prompt_job_id` | `job.id` | Yes (the `write_character_look_prompt` job; `SET NULL`) |
| `character_look` | `reference_image_id` | `lab_image.id` | Yes (the author's own picture the look was started from; `SET NULL`) |
| `character_look` | `project_id` | `project.id` | Yes (the project the story pipeline made the look for; `SET NULL`). PHASE-010 |
| `character_look` | `named_look_id` | `character_named_look.id` | Yes (the named look whose pictures this look holds; `SET NULL`). PHASE-017 |
| `character_look_candidate` | `look_id` | `character_look.id` | No (`CASCADE`) |
| `character_look_candidate` | `lab_run_id` | `lab_run.id` | Yes (`SET NULL`) |
| `character_reference` | `look_id` | `character_look.id` | No (`CASCADE`) |
| `character_reference` | `lab_run_id` | `lab_run.id` | Yes (`SET NULL`) |
| `character_reference` | `lab_image_id` | `lab_image.id` | Yes (`SET NULL`) |
| `character_take` | `character_id` | `library_character.id` | No (`CASCADE`) |
| `character_take` | `look_id` | `character_look.id` | Yes (the look the take was made from; `SET NULL`) |
| `character_take` | `prompt_job_id` | `job.id` | Yes (`SET NULL`) |
| `character_take` | `image_run_id`, `last_frame_run_id` | `lab_run.id` | Yes (`SET NULL`) |
| `character_take` | `voice_run_id` | `lab_voice_run.id` | Yes (`SET NULL`) |
| `character_take` | `video_run_id` | `lab_video_run.id` | Yes (`SET NULL`) |
| `library_character_version` | `character_id` | `library_character.id` | No (`CASCADE`). PHASE-007 |
| `library_character_version` | `voice_id` | `voice.id` | Yes (the voice the version froze; `SET NULL`). PHASE-007 |
| `library_character_version` | `look_id` | `character_look.id` | Yes (the look the version froze; `SET NULL`). PHASE-007 |
| `library_character_version` | `job_id` | `job.id` | Yes (the `define_character` job that wrote the version; NULL for a manual version; `SET NULL`). PHASE-009 |
| `library_character` | `origin_project_id` | `project.id` | Yes (the project the pipeline made the character for; NULL for a character made in the lab; `SET NULL`). PHASE-008 |
| `project_character_link` | `project_id` | `project.id` | No (`CASCADE`). PHASE-008 |
| `project_character_link` | `character_id` | `library_character.id` | No (`CASCADE`). PHASE-008. The pinned version is **not** a foreign key: it is the number `pinned_version`, found by `(character_id, pinned_version)` |
| `project_environment_link` | `project_id` | `project.id` | No (`CASCADE`). PHASE-013 |
| `project_environment_link` | `environment_id` | `library_environment.id` | No (`CASCADE`). PHASE-013. The pinned version is **not** a foreign key: it is the number `pinned_version`, found by `(environment_id, pinned_version)` |
| `library_environment` | `origin_project_id` | `project.id` | Yes (the project the pipeline made this environment for; `SET NULL`). PHASE-013 |
| `library_environment_version` | `environment_id` | `library_environment.id` | No (`CASCADE`). PHASE-012 |
| `library_environment_version` | `reference_image_id` | `lab_image.id` | Yes (the canonical picture chosen for this version; `SET NULL`). PHASE-012 |
| `library_environment_version` | `job_id` | `job.id` | Yes (the `define_environment` job that wrote this version; `SET NULL`). PHASE-013 |
| `environment_reference` | `project_id` | `project.id` | Yes (the project whose pipeline made the attempt; `SET NULL`; a non-NULL value marks a pipeline attempt). PHASE-013 |
| `scene_definition` | `project_id` | `project.id` | No (`CASCADE`). PHASE-014 |
| `scene_definition` | `job_id` | `job.id` | Yes (the `define_scene` job that wrote the version; `SET NULL`, and NULL for a manual version). PHASE-014 |
| `scene_events` | `project_id` | `project.id` | No (`CASCADE`). PHASE-015 |
| `scene_events` | `job_id` | `job.id` | Yes (the `extract_events` job that wrote the version; `SET NULL`, and NULL for a manual version). PHASE-015 |
| `speech_units` | `project_id` | `project.id` | No (`CASCADE`). PHASE-018 |
| `speech_units` | `job_id` | `job.id` | Yes (`SET NULL`; always NULL, because the plan is made by code inside the request, not by a job). PHASE-018 |
| `speech_unit_audio` | `project_id` | `project.id` | No (`CASCADE`). PHASE-019 |
| `speech_unit_audio` | `voice_id` | `voice.id` | Yes (the saved voice that spoke the unit; `SET NULL`). PHASE-019 |
| `speech_unit_audio` | `job_id` | `job.id` | Yes (the `synthesize_speech_unit` job that made it; `SET NULL`). PHASE-019 |
| `speech_word_timing` | `project_id` | `project.id` | No (`CASCADE`). EXPLAINER-007 |
| `speech_word_timing` | `speech_unit_audio_id` | `speech_unit_audio.id` | No (`CASCADE`; one timing per speech, `UNIQUE`). EXPLAINER-007 |
| `speech_word_timing` | `job_id` | `job.id` | Yes (the `time_speech_words` job that made it; `SET NULL`). EXPLAINER-007 |
| `callout_plan` | `project_id` | `project.id` | No (`CASCADE`). EXPLAINER-009 |
| `callout_plan` | `job_id` | `job.id` | Yes (the `write_callout_plan` job that made it; `SET NULL`; NULL for a manual version). EXPLAINER-009 |
| `shot_plan` | `project_id` | `project.id` | No (`CASCADE`). PHASE-020 |
| `shot_plan` | `job_id` | `job.id` | Yes (the `plan_shots` job that wrote the version; `SET NULL`). PHASE-020 |
| `shot_definition` | `project_id` | `project.id` | No (`CASCADE`). PHASE-022 |
| `shot_definition` | `shot_plan_id` | `shot_plan.id` | Yes (the plan row the shot was defined from; `SET NULL`). PHASE-022 |
| `shot_definition` | `job_id` | `job.id` | Yes (the `define_shot` job that wrote the version; `SET NULL`). PHASE-022 |
| `shot_continuity_check` | `project_id` | `project.id` | No (`CASCADE`). PHASE-023 |
| `shot_continuity_check` | `shot_plan_id` | `shot_plan.id` | Yes (the plan row the checked shots belong to; `SET NULL`). PHASE-023 |
| `shot_continuity_check` | `job_id` | `job.id` | Yes (the `check_shot_continuity` job that wrote the check; `SET NULL`). PHASE-023 |
| `shot_reference_manifest` | `project_id` | `project.id` | No (`CASCADE`). PHASE-024 |
| `shot_reference_manifest` | `shot_definition_id` | `shot_definition.id` | Yes (the specification row the pictures were chosen for; `SET NULL`). PHASE-024 |
| `shot_reference_manifest` | `job_id` | `job.id` | Yes (the `select_shot_references` job that made it, PHASE-033; NULL when the fixed rule made it; `SET NULL`). PHASE-024 |
| `generation_request` | `project_id` | `project.id` | No (`CASCADE`). PHASE-025 |
| `generation_request` | `shot_reference_manifest_id` | `shot_reference_manifest.id` | Yes (the manifest row the request was planned from; `SET NULL`). PHASE-025 |
| `generation_request` | `job_id` | `job.id` | Yes (always NULL for now: no job makes a request; `SET NULL`). PHASE-025 |
| `shot_prompt` | `project_id` | `project.id` | No (`CASCADE`). PHASE-026 |
| `shot_prompt` | `generation_request_id` | `generation_request.id` | Yes (the request row the prompt was compiled for; `SET NULL`). PHASE-026 |
| `shot_prompt` | `job_id` | `job.id` | Yes (the `compile_shot_prompt` job that made it; `SET NULL`). PHASE-026 |
| `shot_take` | `project_id` | `project.id` | No (`CASCADE`). PHASE-027 |
| `shot_take` | `shot_prompt_id` | `shot_prompt.id` | Yes (the prompt row the take was made from; `SET NULL`). PHASE-027 |
| `shot_take` | `generation_request_id` | `generation_request.id` | Yes (the request row the take was made from; `SET NULL`). PHASE-027 |
| `shot_take` | `job_id` | `job.id` | Yes (the `generate_shot` job that made it; `SET NULL`). PHASE-027 |
| `shot_voice_source` | `project_id` | `project.id` | No (`CASCADE`). FLOW-008 |
| `shot_voice_source` | `shot_plan_id` | `shot_plan.id` | No (the plan the switch was set on; `CASCADE`). FLOW-008 |
| `story_render` | `project_id` | `project.id` | No (`CASCADE`). PHASE-028 |
| `story_render` | `job_id` | `job.id` | Yes (the `render_story` job that made it; `SET NULL`). PHASE-028 |
| `scene_render` | `project_id` | `project.id` | No (`CASCADE`). SCN-003 |
| `scene_render` | `job_id` | `job.id` | Yes (the `render_scene` job that made it; `SET NULL`). SCN-003 |
| `look_state_resolution` | `project_id` | `project.id` | No (`CASCADE`). PHASE-016 |
| `look_state_resolution` | `job_id` | `job.id` | Yes (the `resolve_looks_states` job that wrote the version; `SET NULL`, and NULL for a manual version). PHASE-016 |
| `character_named_look` | `character_id` | `library_character.id` | No (`CASCADE`). PHASE-016 |
| `character_named_look` | `origin_project_id` | `project.id` | Yes (the project whose resolution created it; `SET NULL`). PHASE-016 |
| `character_named_look` | `job_id` | `job.id` | Yes (the `resolve_looks_states` job that created it; `SET NULL`). PHASE-016 |
| `project` | `presenter_named_look_id` | `character_named_look.id` | Yes (the saved outfit of an explainer's presenter; `SET NULL`). Migration `0083` |
| `character_named_look` | `look_id` | `character_look.id` | Yes (the look that holds its pictures; `SET NULL`; NULL until its five pictures exist, PHASE-017). PHASE-016 |
| `environment_state` | `environment_id` | `library_environment.id` | No (`CASCADE`). PHASE-016 |
| `environment_state` | `origin_project_id` | `project.id` | Yes (the project whose resolution created it; `SET NULL`). PHASE-016 |
| `environment_state` | `job_id` | `job.id` | Yes (the `resolve_looks_states` job that created it; `SET NULL`). PHASE-016 |
| `environment_state` | `reference_image_id` | `lab_image.id` | Yes (the state's picture; `SET NULL`; NULL until its picture is stored, PHASE-017). PHASE-016 |
| `environment_state` | `lab_run_id` | `lab_run.id` | Yes (the edit run that makes the state's picture; `SET NULL`). PHASE-017 |
| `environment_reference` | `environment_id` | `library_environment.id` | No (`CASCADE`). PHASE-012 |
| `environment_reference` | `version_id` | `library_environment_version.id` | No (the version the attempt was made for; `CASCADE`). PHASE-012 |
| `environment_reference` | `prompt_job_id` | `job.id` | Yes (the `write_environment_prompt` job; `SET NULL`). PHASE-012 |
| `environment_reference_candidate` | `reference_id` | `environment_reference.id` | No (`CASCADE`). PHASE-012 |
| `environment_reference_candidate` | `lab_run_id` | `lab_run.id` | Yes (the text-to-image run that makes the candidate; `SET NULL`). PHASE-012 |

Migration `0022` also removed the circular references the narration tables created (`project.voiceover_asset_id` and `asset`, `scene.description_job_id` and `job.scene_id`, and the project cast's): none is left.

---

## 4. Tables

Each table below shows: its purpose, a column reference table, and illustrative SQL DDL (SQLite dialect). Model names below match the PascalCase names used in `ANALYSIS.md` Section 4.3; table names are the lowercase `snake_case` SQL identifiers I'm proposing for them (see Section 8).

### 4.1 `project`

One row per project. Since migration `0022` it holds only the name, the orientation and the sizes it is made at, the frame rate and an optional story text (`script_text`, shown as "Story" in the app). From PHASE-003 the project page is the story workspace: it edits the story text and shows its estimated length (Section 6, group `Story`). The story's own stage artifacts follow the convention in Section 2.1.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `name` | TEXT | NOT NULL | — | The project's name |
| `created_at` | DATETIME | NOT NULL | now | |
| `orientation` | TEXT | NOT NULL | — | `portrait` \| `landscape` — chosen first (decision 2) |
| `gen_width` | INTEGER | NOT NULL | from orientation | The size a clip is made at; multiple of 64 |
| `gen_height` | INTEGER | NOT NULL | from orientation | Same rule as `gen_width` |
| `out_width` | INTEGER | NOT NULL | from orientation | Final video width |
| `out_height` | INTEGER | NOT NULL | from orientation | Final video height |
| `fps` | INTEGER | NOT NULL | 24 | Frame rate |
| `script_text` | TEXT | NULL | — | The story text, kept exactly as pasted (no trimming); `NULL` until then, and when it is only whitespace. At most 100,000 characters. The column keeps its name; the app calls it the story |
| `speech_mode` | TEXT | NOT NULL | `'both'` | `both` \| `no_dialogue` \| `no_narration` — how the story is spoken (PHASE-049). Chosen when the project is created and never changed: `PATCH /api/projects/{id}` refuses it. `no_dialogue`: only a narrator speaks, and a character's lines are narration events. `no_narration`: nobody narrates, and what the text only tells is shown with action and sound events |
| `kind` | TEXT | NOT NULL | `'story'` | `story` \| `explainer` — what the project is (EXPLAINER-002). Chosen when the project is created and never changed. An `explainer` is spoken by one presenter from the Character Lab (on camera in some passages, as a voice-over over B-roll in the others), has its cast fixed at creation and always has `speech_mode = 'both'` |
| `review_points` | JSON | NOT NULL | `'[]'` | The review points the project has enabled (PHASE-041): a list of `story_structure` \| `images` \| `scenes` \| `shot_plans` \| `shots`, in the order of the pipeline, without repeats. A run of the story pipeline stops at each one, once, after every step of that stage is complete and the run made something in it, and goes on when the user presses Continue. None by default. Changed by `PATCH /api/projects/{id}` (the whole list) |
| `music_enabled` | BOOLEAN | NOT NULL | `1` | MUSIC-006. Whether the story gets planned music. On for every project, new and existing. `PATCH /api/projects/{id}` may change it at any time (a JSON `true` or `false`; anything else is refused with 422). When it is `0`, the pipeline step `music_bible` is skipped as complete and the Music Bible panel only says music is off. The rows already made are kept |
| `ambience_enabled` | BOOLEAN | NOT NULL | `1` | MUSIC-012. Whether a render includes the ambience beds and the point sounds Stable Audio makes. On for every project, new and existing. `PATCH /api/projects/{id}` may change it at any time (a JSON `true` or `false`; anything else is refused with 422). It matters only while `music_enabled` is on, and it changes the render, not the placement: a render made with another value is out of date, the music is not placed again |
| `caption_mode` | TEXT | NOT NULL | `'burned'` | Migration `0087` (CAP-001). How an explainer's captions are delivered, `CHECK (caption_mode IN ('burned', 'ytt'))`: `burned` (drawn on the picture) or `ytt` (nothing is drawn; the captions come as a file). It replaces the BOOLEAN `captions` (EXPLAINER-007), which `0087` dropped: a project that had captions on became `burned`, one that had them off became `ytt`. It is only read for an explainer, at render time. `PATCH /api/projects/{id}` may change it at any time for an explainer (`"burned"` or `"ytt"`; anything else, or any PATCH of a story, is refused with 422), and `POST /api/projects` keeps `burned` for a story. Every explainer's speeches get word timings (Section 4.68) and every explainer render freezes the full caption track, whatever the mode. Changing it never touches a stored render; it makes a render out of date only when its picture no longer fits (Section 5, `story_render`) |
| `callouts` | BOOLEAN | NOT NULL | `1` | EXPLAINER-007. Whether an explainer's render draws callouts. The same rules as `caption_mode` |
| `callout_style` | TEXT | NOT NULL | `'boxes'` | Migration `0089` (CMO-002). How an explainer's callouts are drawn, `CHECK (callout_style IN ('boxes', 'motion'))`: `boxes` (short text boxes) or `motion` (small animated graphics in the video's graphics look). `motion` is allowed only for an explainer with `voice_track = continuous`, `graphics` on and `callouts` on (`validate_project`), so it is never stored on a project that cannot have it. `PATCH /api/projects/{id}` may change it at any time for an explainer; `POST /api/projects` keeps `boxes` for a story. Nothing reads it yet in this phase |
| `voice_track` | TEXT | NOT NULL | `'lines'` | `lines` \| `continuous` — how an explainer's speech is made (FLOW-002). Chosen when the project is created and never changed: `PATCH /api/projects/{id}` refuses it. `lines`: each line is its own speech (what every project did until now). `continuous`: one voice take per scene, the picture cut on top of it. A new explainer defaults to `continuous`; a story, and every project made before this column, is `lines` |
| `presenter_delivery` | TEXT | NULL | — | FLOW-002. The owner's text that steers the voice of every take of a `continuous` explainer, at most 500 characters. NULL means the Story Bible's `storytelling_style.narration`, or a fixed default. Set only on a continuous explainer. `PATCH /api/projects/{id}` may change it at any time for one (a blank text clears it; any other project gets 422) |
| `presenter_staging` | TEXT | NULL | — | Migration `0081`. The owner's text for how an explainer's presenter is placed and moves on camera (for example "seated at a desk, still"), at most 500 characters, trimmed; a blank text is stored as NULL. NULL means the presenter stands. Set only on an explainer (any other project gets 422). `PATCH /api/projects/{id}` may change it at any time. It is sent to the definition of every explainer shot as `PRESENTER STAGING`, and each definition records its SHA-256 in `inputs.presenter_staging.sha256`; a presenter shot whose recorded hash differs from the current text is out of date (B-roll is not). A studio designed from the script (no set chosen) is designed with it, but is not made out of date when it changes |
| `presenter_outfit` | TEXT | NULL | — | Migration `0082`. The owner's text for what an explainer's presenter wears (for example "a navy blazer over a white shirt"), at most 300 characters (the longest named-look description), trimmed; a blank text is stored as NULL. NULL means the presenter's default outfit. Set only on an explainer (any other project gets 422). `PATCH /api/projects/{id}` may change it at any time. The look resolution uses it as the presenter's look request in every scene, in place of what the scene definitions asked for, so it resolves to one named look (with its own pictures) shared by every scene. The resolution records its SHA-256 in `inputs.presenter_outfit.sha256` and is out of date when the text changes |
| `presenter_named_look_id` | INTEGER, FK → `character_named_look.id` | NULL | — | Migration `0083`. The saved outfit (a named look of the presenter) an explainer's presenter wears in every scene, picked from the presenter's outfits in the Character Lab. NULL means the typed `presenter_outfit` or the default outfit. Never set together with `presenter_outfit` (422), and only on an explainer. `ON DELETE SET NULL` (the outfit's deletion in the lab only hides it, so this normally stays set). The look resolution uses it as the presenter's look in every scene, with no model matching, and records its id in `inputs.presenter_named_look`; the resolution is out of date when the pick changes |
| `graphics` | BOOLEAN | NOT NULL | `0` | EXG-001. Whether a continuous explainer gets graphic shots (charts, diagrams and text cards drawn by code). Chosen when the project is created and never changed: `PATCH /api/projects/{id}` refuses it. Only an explainer with `voice_track = continuous` can have it on (`validate_project`). A new continuous explainer defaults to on; every other project, and every project made before this column, is off. Off, the project gets exactly the instructions, jobs and FFmpeg commands it got before |
| `evidence` | BOOLEAN | NOT NULL | `0` | Migration `0098` (EVD-001). Whether a continuous explainer has the evidence layer (proof shown on screen for claims that can be checked). A new continuous explainer defaults to on (the create form shows the switch, on); every other project, and every project made before this column, is off. Only an explainer with `voice_track = continuous` can have it on (`validate_project`; `POST` and `PATCH` refuse it elsewhere). `PATCH /api/projects/{id}` may change it at any time; switching it off deletes nothing, the evidence is kept and ignored, and counts again when it is switched back on. Nothing reads it yet in this phase |
| `sound_effects` | BOOLEAN | NOT NULL | `0` | Migration `0104` (EXM-006). Whether a continuous explainer has its own graphic and evidence sound effects, made once for the project (`sound_effect_take`, Section 4.99). A new continuous explainer defaults to on (the create form shows the switch, on); every other project, and every project made before this column, is off. Only an explainer with `voice_track = continuous` can have it on (`validate_project`; `POST` and `PATCH` refuse it elsewhere). `PATCH /api/projects/{id}` may change it at any time; switching it off deletes nothing, the sounds are kept and ignored |
| `footage` | BOOLEAN | NOT NULL | `0` | Migration `0106` (FTG-001). Whether a continuous explainer has footage (real pictures shown full screen while the narrator talks; the tables are Sections 4.100 to 4.105). A new continuous explainer defaults to on (the create form shows the switch, on); every other project, and every project made before this column, is off. Only an explainer with `voice_track = continuous` can have it on (`validate_project`; `POST` and `PATCH` refuse it elsewhere). `PATCH /api/projects/{id}` may change it at any time; switching it off deletes nothing, the footage is kept and ignored. Nothing reads it yet |
| `generated_take_scenes` | JSON | NOT NULL | `'[]'` | Migration `0105` (REC-007). The ids of the scenes (in the scene discovery) of a project with `take_source = recorded` that use the generated take instead of the recorded one. Only read while `take_source` is `recorded`. Both kinds of take are kept, so a scene can be switched back |
| `take_source` | TEXT | NOT NULL | `'generated'` | Migration `0092` (REC-002). Where a continuous explainer's takes come from, `CHECK (take_source IN ('generated', 'recorded'))`: `generated` (the speech model, as before) or `recorded` (a person records the script). `recorded` is allowed only for an explainer with `voice_track = continuous` (`validate_project`). `PATCH /api/projects/{id}` may change it at any time for such a project; switching deletes nothing, and the other kind's takes stop counting until it is switched back. Every project made before this column is `generated` |
| `pushed_scene_id` | TEXT | NULL | — | Migration `0084` (SCN-002). The id, in the scene discovery, of the scene the owner pushed to the front of the GPU server's queue. Its clips are sent with priority 1 and the ones already waiting on the server are moved up. NULL means none is pushed. Set by the push and by "Generate scene", cleared by "Stop pushing" or by pushing another scene |

```sql
CREATE TABLE project (
    id                 INTEGER PRIMARY KEY,
    name               TEXT NOT NULL,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    orientation        TEXT NOT NULL CHECK (orientation IN ('portrait', 'landscape')),
    gen_width          INTEGER NOT NULL,
    gen_height         INTEGER NOT NULL,
    out_width          INTEGER NOT NULL,
    out_height         INTEGER NOT NULL,
    fps                INTEGER NOT NULL DEFAULT 24,
    script_text        TEXT,
    speech_mode        TEXT NOT NULL DEFAULT 'both'
        CHECK (speech_mode IN ('both', 'no_dialogue', 'no_narration')),
    kind               TEXT NOT NULL DEFAULT 'story'
        CHECK (kind IN ('story', 'explainer')),
    review_points      JSON NOT NULL DEFAULT '[]',
    music_enabled      BOOLEAN NOT NULL DEFAULT 1,
    ambience_enabled   BOOLEAN NOT NULL DEFAULT 1,
    caption_mode       TEXT NOT NULL DEFAULT 'burned'
        CHECK (caption_mode IN ('burned', 'ytt')),
    callouts           BOOLEAN NOT NULL DEFAULT 1,
    callout_style      TEXT NOT NULL DEFAULT 'boxes'
        CHECK (callout_style IN ('boxes', 'motion')),
    voice_track        TEXT NOT NULL DEFAULT 'lines'
        CHECK (voice_track IN ('lines', 'continuous')),
    presenter_delivery TEXT,
    graphics           BOOLEAN NOT NULL DEFAULT 0,
    presenter_staging  TEXT,
    presenter_outfit   TEXT,
    presenter_named_look_id INTEGER REFERENCES character_named_look(id) ON DELETE SET NULL,
    pushed_scene_id    TEXT,
    take_source        TEXT NOT NULL DEFAULT 'generated'
        CHECK (take_source IN ('generated', 'recorded'))
);
```

The twelve columns migration `0022` dropped (`min_scene_seconds`, `max_scene_seconds`, `style_prefix`, `prompt_suffix`, `negative_prompt`, `clip_sound_volume`, `cut_instructions`, `description_instructions`, `video_model`, `language`, `voiceover_asset_id`, `voice_id`) are documented at the tag `narration-final`.

### 4.2 `asset`

Any file on disk — uploaded or generated — that belongs to one project. The Image lab's project-frames picker reads a project's `frame` assets. Since migration `0022` no code writes an `asset` row (`services/assets.add_asset` stays for a later phase), and the table is unchanged: its CHECK constraints keep every `kind` and `source`, so a `voiceover`, `clip`, `final` or `reference` asset made earlier stays valid, and its file stays on disk. (Source: Section 4.2 and 4.3.)

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | Owning project |
| `kind` | TEXT | NOT NULL | — | `voiceover` \| `frame` \| `clip` \| `final` \| `reference` (`reference`: the reference picture of a cast member of the retired narration pipeline) |
| `path` | TEXT | NOT NULL | — | Server-generated (UUID) path on the `data` volume |
| `mime` | TEXT | NOT NULL | — | MIME type |
| `size_bytes` | INTEGER | NOT NULL | — | File size |
| `duration_s` | REAL | NULL | — | Audio/video kinds only |
| `width` | INTEGER | NULL | — | Image/video kinds only. For an uploaded frame: the size as displayed, after the EXIF orientation is applied (Phase 8) |
| `height` | INTEGER | NULL | — | Image/video kinds only. Same rule as `width` |
| `sha256` | TEXT | NOT NULL | — | Content hash |
| `source` | TEXT | NOT NULL | — | `upload` \| `ai` \| `derived` |
| `provenance` | JSON | NULL | empty | provider/model/prompt/seed — empty (NULL) for uploads. An asset made earlier by a model keeps the provenance it was written with (Section 5) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE asset (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL CHECK (kind IN ('voiceover', 'frame', 'clip', 'final', 'reference')),
    path        TEXT NOT NULL,
    mime        TEXT NOT NULL,
    size_bytes  INTEGER NOT NULL,
    duration_s  REAL,
    width       INTEGER,
    height      INTEGER,
    sha256      TEXT NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('upload', 'ai', 'derived')),
    provenance  JSON,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### 4.3 `transcript`

**Removed in migration `0022`.** The table held the transcription endpoint's word times and the script words matched onto them. The full text of this section is at the tag `narration-final`.

### 4.4 `scene`

**Removed in migration `0022`.** The table held one cut of a story with its description, frames and chosen clip. The full text of this section is at the tag `narration-final`.

### 4.5 `job`

Every unit of background work. This is where running-job information lives, so a restart never loses track of a 5–10 minute GPU job. Since migration `0022` the only job types were the six lab ones, migration `0023` (PHASE-004) added the first story job, `write_story_bible`, migration `0024` (PHASE-005) added `discover_characters` and `discover_environments`, migration `0025` (PHASE-006) added `discover_scenes`, migration `0028` (PHASE-009) added `define_character`, migration `0030` (PHASE-047) added `discover_relations`, migration `0031` (PHASE-011) added `design_voice`, migration `0032` (PHASE-012) added `write_environment_prompt`, migration `0033` (PHASE-013) added `define_environment`, migration `0034` (PHASE-014) added `define_scene`, migration `0035` (PHASE-015) added `extract_events`, migration `0036` (PHASE-016) added `resolve_looks_states`, migration `0039` (PHASE-019) added `synthesize_speech_unit`, migration `0040` (PHASE-020) added `plan_shots`, and migration `0041` (PHASE-022) added `define_shot`, migration `0042` (PHASE-023) added `check_shot_continuity`, and migration `0045` (PHASE-023, cut repair) added `repair_shot_cut`, and migration `0046` (PHASE-026) added `compile_shot_prompt`, and migration `0047` (PHASE-027) added `generate_shot`, and migration `0048` (PHASE-028) added `render_story`, and migration `0049` (PHASE-029) added `check_shot_takes`, and migration `0050` (PHASE-030) added `story_pipeline`, and migration `0051` (PHASE-031) added `check_take_dialogue`, and migration `0052` (PHASE-033) added `select_shot_references`. (Source: Section 3.3, 4.2, 4.3.)

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NULL | — | Owning project. NULL for the labs' jobs, which belong to no project; the Activity page shows them under the lab's name (Phases 19 and 21). Set for a story job (`write_story_bible`, PHASE-004; `discover_characters` and `discover_environments`, PHASE-005; `discover_scenes`, PHASE-006; `define_character`, PHASE-009; `discover_relations`, PHASE-047; `design_voice`, PHASE-011), which the Activity page shows under the project's name |
| `type` | TEXT | NOT NULL | — | `lab_image` \| `lab_video` \| `write_lab_video_prompt` \| `lab_voice` \| `write_character_look_prompt` \| `write_character_take_prompt` \| `write_story_bible` \| `discover_characters` \| `discover_environments` \| `discover_scenes` \| `define_character` \| `discover_relations` \| `design_voice` \| `write_environment_prompt` \| `define_environment` \| `define_scene` \| `extract_events` \| `resolve_looks_states` \| `synthesize_speech_unit` \| `plan_shots` \| `define_shot` \| `check_shot_continuity` \| `repair_shot_cut` \| `compile_shot_prompt` \| `generate_shot` \| `render_story` \| `check_shot_takes` \| `story_pipeline` \| `check_take_dialogue` \| `write_music_bible` (`write_music_plan`: MUSIC-008, the language model's music plan for the whole story, the four critics' notes and the revisions, a job of the project, `provider='llm'`, restart rule `never_rerun`, deduped per project; migration `0067`) \| `write_music_cue` (`write_music_cue`: MUSIC-009, the language model's detail and prompt wordings for one cue of the music plan, a job of the project, `provider='llm'`, restart rule `never_rerun`, deduped by `cue_id`, so the cues run side by side; migration `0068`) \| `audit_music_cues` (`audit_music_cues`: MUSIC-009, the language model's check of every cue's prompts against the Music Bible, a job of the project, `provider='llm'`, restart rule `never_rerun`, deduped per project; migration `0068`) \| `rewrite_music_prompt` (`rewrite_music_prompt`: MUSIC-010, the language model's new prompt for a music take the owner rejected, from the owner's note, a job of the project, `provider='llm'`, restart rule `never_rerun`, deduped by `item_key`, so an item is rewritten once at a time; migration `0069`) \| `write_music_bible` (`write_music_bible`: MUSIC-006, the language model's four score directions, its choice and the Music Bible, a job of the project, `provider='llm'`, restart rule `never_rerun`, deduped per project; the CHECK in migration `0065` lists every type) \| `write_music_theme_prompt` (`write_music_theme_prompt`: MUSIC-007, the language model's ACE-Step fields for one music theme's recording, or the captions of the missing emotional versions, a job of the project, `provider='llm'`, restart rule `never_rerun`, deduped by `theme_id`, so a theme is written once at a time and themes run side by side; migration `0066`) \| `select_shot_references` (`select_shot_references`: PHASE-033, the language model's choice of one shot's reference pictures, a job of the project, `provider='llm'`, restart rule `never_rerun`, deduped by `shot_key`, so a shot is chosen once at a time and shots run side by side; `check_take_dialogue`: PHASE-031, the speech-recognition check of one take whose shot carries dialogue, a job of the project, `provider='gpu'`, restart rule `resume`, deduped by `take_id`, so a take is checked once at a time; `story_pipeline`: PHASE-030, one run of the whole story pipeline from the story's text to the rendered video, a job of the project, `provider='local'`, restart rule `resume`; it writes no story rows of its own and queues the stages' own jobs, its progress being its `output`; `check_shot_takes`: PHASE-029, the technical check of the takes that have none, a job of the project, `provider='local'`; `render_scene`: SCN-003, one scene's own video made by FFmpeg from its selected clips (a placeholder for a shot with none) and its narration, a job of the project, `provider='local'`, restart rule `start_again`, deduped by `scene_id`; `render_story`: PHASE-028, the story's finished video made by FFmpeg from the selected clips and the narration, a job of the project, `provider='local'`; `generate_shot`: PHASE-027, one take of one shot's clip made by MiniMax H3, a job of the project, `provider='gpu'`; `compile_shot_prompt`: PHASE-026, the compiled H3 prompt of one shot, a job of the project, `provider='llm'`; `repair_shot_cut`: PHASE-023 (cut repair), the repair of one cut between two shots of a story scene, a job of the project, `provider='llm'`; `check_shot_continuity`: PHASE-023, the continuity check of one story scene's shots, a job of the project, `provider='llm'`; `define_shot`: PHASE-022, the definition of one planned shot, a job of the project, `provider='llm'`; `plan_shots`: PHASE-020, the shot plan of one story scene, a job of the project, `provider='llm'`; `synthesize_speech_unit`: PHASE-019, the speech of one speech unit, a job of the project, `provider='gpu'`; `resolve_looks_states`: PHASE-016, the resolution of the looks and states of all the scenes, one job per project, `provider='llm'`; `lab_video` and `write_lab_video_prompt`: Phase 19, the Video lab; `lab_voice`: Phase 21, Breeze TTS; `lab_image`: Phase 22, a run of the Image lab on the GPU server; the two `write_character_*` types: the Character lab's prompt writers; `write_story_bible`: PHASE-004, the Story Bible stage; `discover_characters` and `discover_environments`: PHASE-005, character and environment discovery; `discover_scenes`: PHASE-006, scene discovery; `define_character`: PHASE-009, the definition of one character; `discover_relations`: PHASE-047, the relations between the characters; `design_voice`: PHASE-011, the description of one story voice; `define_environment`: PHASE-013, the definition of one story environment (a job of the project, `provider='llm'`); `extract_events`: PHASE-015, the events of one story scene (a job of the project, `provider='llm'`); `write_environment_prompt`: PHASE-012, the prompt of a library environment's reference picture, a lab job with no project). The narration types (`transcribe`, `plan_scenes`, `draft_descriptions`, `write_image_prompt`, `generate_frame`, `generate_clip`, `render_final`, `auto_pipeline`, `generate_voiceover`, `write_last_frame_prompt`, `generate_last_frame`, `extract_cast`, `write_character_reference_prompt`, `generate_character_reference`, `assign_cast`) were removed in migration `0022`, with their rows Migration `0098` (EVD-001) added `suggest_evidence_claims`, `write_evidence_brief`, `import_evidence` and `render_evidence_clip` (Sections 4.93 to 4.98 and 5). Migration `0104` (EXM-006) added `write_sound_effect` (Sections 4.99 and 5). Migration `0106` (FTG-001) added `suggest_footage_marks`, `write_footage_brief`, `import_footage`, `prepare_footage_file` and `render_footage_clip` (Sections 4.100 to 4.105). Migration `0107` added `suggest_graphic_suggestions` (Section 4.106). |
| `status` | TEXT | NOT NULL | `'queued'` | `queued` \| `running` \| `succeeded` \| `failed` \| `cancelled` |
| `phase` | TEXT | NULL | — | Free-text UI label, e.g. "queued on cluster" |
| `provider` | TEXT | NOT NULL | — | `gpu` \| `llm` \| `image` (Phase 17: the image model at the Bitdeer address; **no job uses it since Phase 22**, and the CHECK keeps it) \| `local` (no job type is local now, and the CHECK keeps it) |
| `provider_job_id` | TEXT | NULL | — | The external server's job id, once submitted |
| `input` | JSON | NOT NULL | — | Exact request sent: prompt, seed, server URL, etc. |
| `output` | JSON | NULL | — | Raw provider answer (LLM JSON, token usage, etc.) |
| `result_asset_id` | INTEGER, FK → `asset.id` | NULL | — | Set on success |
| `attempt` | INTEGER | NOT NULL | 1 | Retry counter |
| `error` | TEXT | NULL | — | The server's error text, if failed |
| `created_at` | DATETIME | NOT NULL | now | |
| `started_at` | DATETIME | NULL | — | |
| `finished_at` | DATETIME | NULL | — | |
| `last_checked_at` | DATETIME | NULL | — | Last time the dispatcher polled this job |

```sql
CREATE TABLE job (
    id               INTEGER PRIMARY KEY,
    project_id       INTEGER REFERENCES project(id) ON DELETE CASCADE,
    type             TEXT NOT NULL CHECK (type IN ('lab_image', 'lab_video', 'write_lab_video_prompt', 'lab_voice', 'write_character_look_prompt', 'write_character_take_prompt', 'write_story_bible', 'discover_characters', 'discover_environments', 'discover_scenes', 'define_character', 'discover_relations', 'design_voice', 'write_environment_prompt', 'define_environment', 'define_scene', 'extract_events', 'resolve_looks_states', 'synthesize_speech_unit', 'plan_shots', 'define_shot', 'check_shot_continuity', 'repair_shot_cut', 'compile_shot_prompt', 'generate_shot', 'render_story')),
    status           TEXT NOT NULL DEFAULT 'queued'
                       CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
    phase            TEXT,
    provider         TEXT NOT NULL CHECK (provider IN ('gpu', 'llm', 'image', 'local')),
    provider_job_id  TEXT,
    input            JSON NOT NULL,
    output           JSON,
    result_asset_id  INTEGER REFERENCES asset(id) ON DELETE SET NULL,
    attempt          INTEGER NOT NULL DEFAULT 1,
    error            TEXT,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    started_at       DATETIME,
    finished_at      DATETIME,
    last_checked_at  DATETIME
);
```

The dispatcher loop (Section 3.3) is the main reader/writer of this table: each tick it checks every `running` job, starts downloads for finished ones, resubmits pre-empted ones, and starts `queued` jobs, oldest first, while their pool has a free slot. There are **two shared pools** (`jobs/pools.py`): `gpu`, every job whose handler's provider is `gpu` (the labs' images, clips and speeches), limited by the setting `max_parallel_gpu_jobs`; and `paid_api`, every job whose provider is `llm` or `image` (every language model call set to Bitdeer, the story stages included; one whose role is set to Qwen3.8 counts in `gpu` instead), limited by `max_parallel_paid_api_calls`. A job type has no limit of its own and no handler names a group: a new job type joins the pool of its provider. A `local` job type would be a pool of its own, and its handler's `concurrency_limit` says how many; none exists now. A queued job whose pool is full shows the phase "waiting for a free GPU server slot" or "waiting for a free paid API slot". Both limits are read at every tick, and a lower number never stops a job that is running. A tick uses a handful of database sessions however many jobs there are: it reads the jobs, the limits and the server addresses in one session, the polls (at most 20 at once) only collect what they found and `store.record_polls` writes it in one transaction before any `finish` starts, and the "waiting for a free slot" phases of the queued jobs are written in one transaction (`store.set_phases`). The phase a running job shows is written in batches by `jobs/phase_writer.py` (every second, in one transaction; a phase that blocks cancelling or starts with `paused:` is written at once), and a job whose task ends has its last phase written then. Files go to the GPU server and results come from it at most 5 at a time each (`providers/gpu_server.py`).

**Purging a job on the GPU server.** The app never deletes a job on the GPU server by itself, whether the job succeeded, failed or was pre-empted: the server keeps its output, logs and uploads until its own retention (`job_retention_days`, shown by `GET /v1/health`) removes them, so a failed job's `run.log` can still be read there. A purge (`DELETE /v1/jobs/{id}/purge`, which cannot be undone) happens only when the user asks: from the Activity page (tick finished GPU jobs, then **Purge on GPU server**, `POST /api/jobs/purge`), or with the delete dialogs' optional checkbox ("also delete what is left on the GPU server"). Both write the server's answer to `job.output.purge` (`{"removed_asset_ids": [...], "kept_asset_ids": [...]}`, a list of them for a speech job, `{"error": "..."}` for a call that failed, and `"already_gone": true` for a job the server no longer had). A job whose `output.purge` holds a successful answer is not offered again. The job list's `can_purge` is true for a `provider='gpu'` job that is not queued or running, has a server job id (`provider_job_id`, or `input.done` for a speech) and was not purged yet. It is worked out when read: no column holds it.

### 4.6 `setting`

Global settings edited in the UI (Section 3.7) — a simple key/value table. **Project-scoped** settings are **not** stored here; they live as columns directly on `project` (Section 4.1 above). See Section 6 below for exactly which keys live in this table.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `key` | TEXT | NOT NULL (PK) | — | e.g. `gpu_api_base_url` |
| `value` | JSON | NOT NULL | — | The setting's value |
| `updated_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE setting (
    key        TEXT PRIMARY KEY,
    value      JSON NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

### 4.7 `api_snapshot`

The recorded GPU API contract (Section 6.5) — the guide, the OpenAPI spec, and any other swagger document you add. Checked before every submission so a server update can't silently change what gets sent.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `source` | TEXT | NOT NULL | — | `guide` \| `openapi` \| a custom name you add |
| `url` | TEXT | NOT NULL | — | The source's path, relative to the server URL its `base` names (so a new tunnel address doesn't invalidate it). Includes any query string, for example `/v1/guide?format=json`. (Phase 4) |
| `fetched_at` | DATETIME | NOT NULL | now | |
| `fingerprint` | TEXT | NOT NULL | — | The document's `content_hash` if present, else SHA-256 of the canonical JSON |
| `server_content_hash` | TEXT | NULL | — | The server's own hash field, if the document has one |
| `api_version` | TEXT | NULL | — | Version string from the guide, if present |
| `body` | JSON | NOT NULL | — | The fetched document |
| `state` | TEXT | NOT NULL | `'pending'` | `approved` \| `pending` |
| `approved_at` | DATETIME | NULL | — | Set when you click Approve |

```sql
CREATE TABLE api_snapshot (
    id                  INTEGER PRIMARY KEY,
    source              TEXT NOT NULL,
    url                 TEXT NOT NULL,
    fetched_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fingerprint         TEXT NOT NULL,
    server_content_hash TEXT,
    api_version         TEXT,
    body                JSON NOT NULL,
    state               TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('approved', 'pending')),
    approved_at         DATETIME
);
```

Older snapshots are kept as history (Section 6.5: "Older versions stay as history") — rows are never overwritten, only inserted. To find the current baseline for a source, read the most recently **approved** row with that `source` **and** `url`, ordered by `fetched_at` and then `id`. Matching on `url` as well means a source whose path changes has no baseline and is "not approved", instead of showing a huge difference against a different document. (Phase 4.)

A changed source is stored once as a `pending` row per version: the guard inserts a pending row only if none with the same `fingerprint`, `source` and `url` exists that is newer than the latest approved row. A pending row is never converted to approved. Approving inserts a new `approved` row, so a simulated or real change always leaves the earlier approved, pending and approved rows behind as history.

### 4.8 `lab_run`

One manual test of an image model from the Image lab page (Phase 13, extended in Phase 22). A **Seedream** run is one synchronous call and **not** a `job` in the sense of the other labs: a call of 25 to 40 s that the page waits for. A **Qwen-Image-2.1** run (Phase 22) takes minutes, so it is a `lab_image` job (`job_id` set, `job.project_id` NULL) and its row is created `running`; the job's `finish` step stores the image, sets `status='succeeded'`, `seconds` and `response`, and adds the `lab_image`, in one transaction with the finished job. **A job that fails or is cancelled leaves the row `running`**, so the page reads the job's status as well (`api/image_lab.py`). Which model made a run is its `endpoint`: `/v1/qwen-image21/images/generate`, or a Bitdeer path. A row keeps what is needed to compare runs later: the exact request, the raw response, the timing and the usage. Runs are never deleted in iteration 1.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `mode` | TEXT | NOT NULL | — | `text_to_image` \| `image_to_image` (the `image` field on `/images/generations`) \| `edit` (`POST /images/edits`, multipart). A Qwen run is always `text_to_image` |
| `endpoint` | TEXT | NOT NULL | — | The path called, for example `/images/generations` |
| `model` | TEXT | NOT NULL | — | The model sent, for example `seedream-5.0-lite` |
| `prompt` | TEXT | NOT NULL | — | |
| `params` | JSON | NOT NULL | — | What the form held besides the prompt: `size`, `watermark` (true, false or null for "not sent"), `seed`, `sequential_max_images`, `image_field_as`, `edit_field_name`, `extra`. A Qwen run holds `engine: "qwen"`, `qwen_mode` (`quality` or `fast`), `aspect_ratio`, `expected_size`, `seed` and `steps` instead |
| `reference_images` | JSON | NOT NULL | — | `[{"source": "lab" \| "asset", "id": 7}]`, in the order they were sent. Not named `references`, which is an SQL keyword |
| `status` | TEXT | NOT NULL | — | `running` (Phase 22: a Qwen run whose job has not finished it) \| `succeeded` \| `failed` |
| `http_status` | INTEGER | NULL | — | Absent when there was no answer at all (a timeout or a refused connection), and always absent for a Qwen run |
| `error` | TEXT | NULL | — | A readable message, including the Cloudflare and Bitdeer cases |
| `seconds` | REAL | NULL | — | How long the call took |
| `request_bytes` | INTEGER | NULL | — | The size of the body that was sent |
| `usage` | JSON | NULL | — | The `usage` block of the answer, as returned |
| `request` | JSON | NOT NULL | — | The request as sent, with every image replaced by `<image: N bytes>` |
| `response` | JSON | NULL | — | The answer, with every `b64_json` replaced by `<image: N bytes>`. For a Qwen run: the server's last status (`remote`), `expected_size` and `returned_size` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `lab_image` job that makes a run on the GPU server (Phase 22). NULL for a Seedream run. `ON DELETE SET NULL` |

```sql
CREATE TABLE lab_run (
    id               INTEGER PRIMARY KEY,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    mode             TEXT NOT NULL CHECK (mode IN ('text_to_image', 'image_to_image', 'edit')),
    endpoint         TEXT NOT NULL,
    model            TEXT NOT NULL,
    prompt           TEXT NOT NULL,
    params           JSON NOT NULL,
    reference_images JSON NOT NULL,
    status           TEXT NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
    http_status      INTEGER,
    error            TEXT,
    seconds          REAL,
    request_bytes    INTEGER,
    usage            JSON,
    request          JSON NOT NULL,
    response         JSON,
    job_id           INTEGER REFERENCES job(id) ON DELETE SET NULL
);
```

### 4.9 `lab_image`

An image the lab holds: one the user uploaded, or one a run produced. Files live under `media/lab/` and are served at `/media/lab/...`. A project's frames are **not** copied here: a run refers to them by their `asset` id in `lab_run.reference_images`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `origin` | TEXT | NOT NULL | — | `upload` \| `result` |
| `run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The run that produced a result. NULL for an upload. `ON DELETE SET NULL` |
| `output_index` | INTEGER | NULL | — | The position among the run's results, from 0 |
| `path` | TEXT | NOT NULL | — | Relative to the media folder, for example `lab/3f9c....jpg` |
| `mime` | TEXT | NOT NULL | — | |
| `width`, `height` | INTEGER | NOT NULL | — | As displayed |
| `size_bytes` | INTEGER | NOT NULL | — | |
| `sha256` | TEXT | NOT NULL | — | |

```sql
CREATE TABLE lab_image (
    id           INTEGER PRIMARY KEY,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    origin       TEXT NOT NULL CHECK (origin IN ('upload', 'result')),
    run_id       INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    output_index INTEGER,
    path         TEXT NOT NULL,
    mime         TEXT NOT NULL,
    width        INTEGER NOT NULL,
    height       INTEGER NOT NULL,
    size_bytes   INTEGER NOT NULL,
    sha256       TEXT NOT NULL
);
```

### 4.10 `lab_video_run`

One video the Video lab made, or is making (Phase 19). The lab belongs to no project, so its work runs as `lab_video` jobs with a NULL `project_id`. The job holds the status, the phase, the exact request and the server's answers (so a run resumes after a restart or a pre-emption); this row holds what the page lists and compares. The runs that one "run on both models" click starts share a `group_key`, and have the same prompt, first frame, size, length, recipe and seed, so the clips differ only by the model. Nothing is deleted in this iteration. Files live under `media/lab/` and are served at `/media/lab/...`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `lab_video` job. `ON DELETE SET NULL` |
| `group_key` | TEXT | NULL | — | Shared by the runs one click started (a random hex string) |
| `video_model` | TEXT | NOT NULL | — | `ltx-2.3` \| `ltx-2.5` |
| `endpoint` | TEXT | NOT NULL | — | The GPU server path the request goes to, for example `/v1/ltx25/videos/generate` |
| `prompt` | TEXT | NOT NULL | — | The prompt as sent (trimmed) |
| `params` | JSON | NOT NULL | — | What the form held and what was sent: `mode`, `orientation`, `width`, `height`, `fps`, `duration_s`, `num_frames`, `seed` and `negative_prompt` (only an LTX-2.3 run has one) |
| `first_frame` | JSON | NULL | — | `{"source": "lab" \| "asset", "id": n}`: an Image lab image, or a project's frame asset. NULL for text-to-video. Never copied: the run refers to it |
| `last_frame` | JSON | NULL | — | Same shape as `first_frame`. Only on a run that moves from a first to a last frame (needs a first frame): LTX-2.5 uses `POST /v1/ltx25/videos/interpolate`, LTX-2.3 keyframe interpolation. Phase 21 |
| `audio_input` | JSON | NULL | — | `{"source": "voice_run" \| "voice", "id": n}`: the recorded speech a lip-synced clip was made to match (`POST /v1/ltx/videos/audio-to-video`, LTX-2.3 only). NULL for every other clip. Never copied: the run refers to a Voice lab run, or to a saved voice. Phase 24. For a MiniMax H3 reference clip it holds the first of `audio_references`, or NULL when there is none |
| `audio_references` | JSON | NULL | — | A list of `{"source": "voice_run" \| "voice", "id": n}`: the audios of a MiniMax H3 reference clip, in the order the prompt names them (`<Audio 1>`, `<Audio 2>`), sent as `audio_asset_ids`. NULL for every other clip and for a reference clip made without audio. Migration `0020` |
| `path` | TEXT | NULL | — | The stored clip, relative to the media folder (`lab/<32 hex>.mp4`). NULL until the job has finished |
| `size_bytes` | INTEGER | NULL | — | |
| `sha256` | TEXT | NULL | — | |
| `width`, `height` | INTEGER | NULL | — | As ffprobe reads the clip |
| `frame_count` | INTEGER | NULL | — | Counted from the file |
| `duration_s` | REAL | NULL | — | |
| `audio` | JSON | NULL | — | `{codec, sample_rate, channels}`, NULL when the clip has no sound |

```sql
CREATE TABLE lab_video_run (
    id           INTEGER PRIMARY KEY,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    job_id       INTEGER REFERENCES job(id) ON DELETE SET NULL,
    group_key    TEXT,
    video_model  TEXT NOT NULL CHECK (video_model IN ('ltx-2.3', 'ltx-2.5')),
    endpoint     TEXT NOT NULL,
    prompt       TEXT NOT NULL,
    params       JSON NOT NULL,
    first_frame  JSON,
    last_frame   JSON,
    audio_input  JSON,
    audio_references JSON,
    path         TEXT,
    size_bytes   INTEGER,
    sha256       TEXT,
    width        INTEGER,
    height       INTEGER,
    frame_count  INTEGER,
    duration_s   REAL,
    audio        JSON
);
```

### 4.11 `voice`

A saved voice (Phase 21): a clean recording and its exact transcript, which Breeze TTS 2 clones. A voice comes from an upload (`POST /api/voices`: the recording is received, checked with ffprobe: WAV, MP3, M4A or FLAC and audio only, and stored under `media/lab/`) or from a Voice lab run (`POST /api/lab/voices/runs/{id}/save-voice`: the voice points at the run's own file, nothing is copied). A voice is never deleted, like every stored file; its name and transcript can be edited, its recording never changes. A job copies the recording's path and the transcript into its own `input` when it is created, so editing a voice changes nothing for a speech already under way.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `name` | TEXT | NOT NULL | — | At most 80 characters |
| `path` | TEXT | NOT NULL | — | The stored recording, relative to the media folder (`lab/<32 hex>.<ext>`) |
| `mime` | TEXT | NOT NULL | — | `audio/wav`, `audio/mpeg`, `audio/mp4` or `audio/flac` |
| `size_bytes` | INTEGER | NOT NULL | — | |
| `sha256` | TEXT | NOT NULL | — | |
| `duration_s` | REAL | NOT NULL | — | |
| `transcript` | TEXT | NOT NULL | — | What the recording says, word for word (at most 1,000 characters: the server's limit for `reference_text`) |
| `origin` | TEXT | NOT NULL | — | `upload` \| `lab_run` |
| `lab_voice_run_id` | INTEGER | NULL | — | The run the recording came from (`origin='lab_run'`). Not a foreign key: only a note |

```sql
CREATE TABLE voice (
    id               INTEGER PRIMARY KEY,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    name             TEXT NOT NULL,
    path             TEXT NOT NULL,
    mime             TEXT NOT NULL,
    size_bytes       INTEGER NOT NULL,
    sha256           TEXT NOT NULL,
    duration_s       REAL NOT NULL,
    transcript       TEXT NOT NULL,
    origin           TEXT NOT NULL CHECK (origin IN ('upload', 'lab_run')),
    lab_voice_run_id INTEGER
);
```

### 4.12 `lab_voice_run`

One speech the Voice lab made, or is making (Phase 21). Like `lab_video_run`, the lab belongs to no project, so its work runs as `lab_voice` jobs with a NULL `project_id`; the job holds the status, the phase and the exact request. A run is one request, so its text is at most 1,000 characters.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `lab_voice` job. `ON DELETE SET NULL` |
| `mode` | TEXT | NOT NULL | — | `design` (a voice made from a description), `clone` (a saved voice reads the text) \| `direction` (a saved voice, steered by the instruction) |
| `text` | TEXT | NOT NULL | — | The text to speak (trimmed) |
| `instruction` | TEXT | NULL | — | design: the voice description (optional). direction: how to say it. clone: NULL |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The saved voice (clone and direction). `ON DELETE SET NULL` |
| `params` | JSON | NOT NULL | — | `{"seed": n, "cfg_scale": x}`. The seed is random when the form left it empty; `cfg_scale` is 4 with an instruction and 1 without, as the server recommends |
| `path` | TEXT | NULL | — | The stored WAV, relative to the media folder (`lab/<32 hex>.wav`). NULL until the job has finished |
| `size_bytes` | INTEGER | NULL | — | |
| `sha256` | TEXT | NULL | — | |
| `duration_s` | REAL | NULL | — | As ffprobe reads the file |
| `project_id` | INTEGER, FK → `project.id` | NULL | — | PHASE-011 (migration `0031`). The project the story pipeline made this sample for. NULL for a run made by hand in the Voice lab or the Character Lab. `ON DELETE SET NULL` (named `fk_lab_voice_run_project_id_project`), indexed by `idx_lab_voice_run_project` |
| `subject` | TEXT | NULL | — | PHASE-011. `character` or `narrator` (`CHECK`, `ck_lab_voice_run_subject_valid`, NULL allowed): what the pipeline's sample is the voice of. NULL for a run made by hand |
| `discovery_id` | TEXT | NULL | — | PHASE-011. The slug of the discovered character a `character` sample is for. NULL otherwise |
| `design_job_id` | INTEGER, FK → `job.id` | NULL | — | PHASE-011. The `design_voice` job that wrote this run's description. `ON DELETE SET NULL` (named `fk_lab_voice_run_design_job_id_job`) |
| `inputs` | JSON | NULL | — | PHASE-011, the D-3 inputs of the voice that is made from this run: for a character `{"project_id", "discovery_id", "character_id", "character_version", "voice_facts_sha256"}`, for the narrator `{"project_id", "story_bible_version", "narration_sha256"}`. `voice_facts_sha256` and `narration_sha256` are the SHA-256 of the facts the model was shown. NULL for a run made by hand. It is what the voice's "out of date" is worked out from |

A run with `project_id` set is the sample the pipeline made. Its `design_job_id` job wrote `instruction`, and its `text` is the fixed sentence of a character (`voice_design_writer.CHARACTER_LINE`) or the start of the story (at most 300 characters) for the narrator. The saved voice made from it names the run in `voice.lab_voice_run_id`.

```sql
CREATE TABLE lab_voice_run (
    id           INTEGER PRIMARY KEY,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    job_id       INTEGER REFERENCES job(id) ON DELETE SET NULL,
    mode         TEXT NOT NULL CHECK (mode IN ('design', 'clone', 'direction')),
    text         TEXT NOT NULL,
    instruction  TEXT,
    voice_id     INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    params       JSON NOT NULL,
    path         TEXT,
    size_bytes   INTEGER,
    sha256       TEXT,
    duration_s   REAL,
    -- PHASE-011 (migration 0031); NULL for a run made by hand
    project_id    INTEGER REFERENCES project(id) ON DELETE SET NULL,
    subject       TEXT CHECK (subject IS NULL OR subject IN ('character', 'narrator')),
    discovery_id  TEXT,
    design_job_id INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs        JSON
);
```

### 4.13 `lab_character`

**Replaced in migration `0016`:** this table no longer exists. Its place is taken by `library_character` and its looks (Sections 4.22 to 4.25). The text below is the original description, kept for history.

A character of the Talking character lab's cast (Phase 24): a name, the picture that pins how it looks, and what to say about it to the language model that writes a take's prompts (it cannot see the picture, so the description is all it knows). Like every lab table it belongs to no project. A character is created and edited, never deleted in this iteration.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `name` | TEXT | NOT NULL | — | At most 80 characters |
| `description` | TEXT | NOT NULL | `''` | Who they are and what they look like. At most 2,000 characters |
| `image` | JSON | NOT NULL | — | `{"source": "lab" \| "asset", "id": n}`: an Image lab image, or a project's frame asset. Never copied: the character refers to it |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The default saved voice (clone, or direction when `voice_instruction` is set). `ON DELETE SET NULL` |
| `voice_instruction` | TEXT | NULL | — | A description of the voice: with a saved voice it steers the delivery (direction); alone it makes a new voice (design). At most 500 characters |

```sql
CREATE TABLE lab_character (
    id                 INTEGER PRIMARY KEY,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    name               TEXT NOT NULL,
    description        TEXT NOT NULL DEFAULT '',
    image              JSON NOT NULL,
    voice_id           INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    voice_instruction  TEXT
);
```

### 4.14 `lab_talk_run`

**Replaced in migration `0016`:** this table no longer exists. Its place is taken by `character_take` (Section 4.26). The text below is the original description, kept for history.

One take of the Talking character lab (Phase 24): a line of dialogue spoken by a character picture. A take is made in up to three steps, each a job the other labs already run, so the take row only links them: `prompt_job_id` (a `write_talk_prompts` job), `voice_run_id` (a `lab_voice_run`, made for the take or reused from an earlier one) and `video_run_id` (a `lab_video_run` made by the audio-to-video endpoint). The speech and the clip are therefore also listed by the Voice lab and the Video lab. Each step is a paid call and starts only from a click; with `auto_continue` the backend starts the next one by itself when the prompts job finishes and when the speech is stored. Nothing is deleted in this iteration.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `dialogue` | TEXT | NOT NULL | — | The line the character says (trimmed, at most 1,000 characters: one request of the speech model) |
| `character_id` | INTEGER, FK → `lab_character.id` | NULL | — | The cast character the take started from. `ON DELETE SET NULL` |
| `image` | JSON | NOT NULL | — | `{"source": "lab" \| "asset", "id": n}`: the picture the speaker is made from (the video's literal first frame) |
| `character_note` | TEXT | NULL | — | What the author said about the character, word for word. It wins over the cast character's description; with neither, the prompt of the Image lab run that made the picture is used |
| `delivery_note` | TEXT | NULL | — | How the line is said |
| `voice_mode` | TEXT | NULL | — | `design` \| `clone` \| `direction` when the take makes a new speech. NULL when it reuses one |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The saved voice (clone and direction). `ON DELETE SET NULL` |
| `voice_instruction` | TEXT | NULL | — | What steers the speech model. Written by the author, or copied from the prompts job's output only where it was empty |
| `video_prompt` | TEXT | NULL | — | What the video model shows. Same rule as `voice_instruction` |
| `orientation` | TEXT | NOT NULL | — | `portrait` \| `landscape` |
| `video_seed` | INTEGER | NULL | — | NULL: a random seed for each clip |
| `negative_prompt` | TEXT | NULL | — | NULL: the pipeline's own default |
| `auto_continue` | BOOLEAN | NOT NULL | 0 | 1 for a take made with "run all" |
| `last_error` | TEXT | NULL | — | Why the take could not start its next step by itself. NULL when there is nothing to say |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_talk_prompts` job. NULL when the prompts were written by hand. `ON DELETE SET NULL` |
| `voice_run_id` | INTEGER, FK → `lab_voice_run.id` | NULL | — | The take's speech. `ON DELETE SET NULL` |
| `video_run_id` | INTEGER, FK → `lab_video_run.id` | NULL | — | The take's clip. `ON DELETE SET NULL` |

Which step is next is never stored: it is worked out from the rows. The video prompt is always needed, and so is a voice instruction while a speech is still to be made from a description or directed; then the speech, then the clip.

```sql
CREATE TABLE lab_talk_run (
    id                 INTEGER PRIMARY KEY,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dialogue           TEXT NOT NULL,
    character_id       INTEGER REFERENCES lab_character(id) ON DELETE SET NULL,
    image              JSON NOT NULL,
    character_note     TEXT,
    delivery_note      TEXT,
    voice_mode         TEXT CHECK (voice_mode IS NULL OR voice_mode IN ('design', 'clone', 'direction')),
    voice_id           INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    voice_instruction  TEXT,
    video_prompt       TEXT,
    orientation        TEXT NOT NULL CHECK (orientation IN ('portrait', 'landscape')),
    video_seed         INTEGER,
    negative_prompt    TEXT,
    auto_continue      BOOLEAN NOT NULL DEFAULT 0,
    last_error         TEXT,
    prompt_job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    voice_run_id       INTEGER REFERENCES lab_voice_run(id) ON DELETE SET NULL,
    video_run_id       INTEGER REFERENCES lab_video_run(id) ON DELETE SET NULL
);
```

### Recommended indexes

Not specified explicitly in `ANALYSIS.md`, but implied by the access patterns it describes (the dispatcher repeatedly scanning jobs by status/type — Section 3.3):

```sql
CREATE INDEX idx_asset_project       ON asset (project_id);
CREATE INDEX idx_job_project         ON job (project_id);
CREATE INDEX idx_job_status          ON job (status);
CREATE INDEX idx_job_type_status     ON job (type, status);
CREATE INDEX idx_api_snapshot_source ON api_snapshot (source, fetched_at);
CREATE INDEX idx_lab_run_created     ON lab_run (created_at);
CREATE INDEX idx_lab_run_job         ON lab_run (job_id);
CREATE INDEX idx_lab_image_run       ON lab_image (run_id);
CREATE INDEX idx_lab_image_created   ON lab_image (created_at);
CREATE INDEX idx_lab_video_run_created ON lab_video_run (created_at);
CREATE INDEX idx_lab_video_run_group   ON lab_video_run (group_key);
CREATE INDEX idx_lab_video_run_job     ON lab_video_run (job_id);
CREATE INDEX idx_voice_created         ON voice (created_at);
CREATE INDEX idx_lab_voice_run_created ON lab_voice_run (created_at);
CREATE INDEX idx_lab_voice_run_job     ON lab_voice_run (job_id);
CREATE INDEX idx_lab_voice_run_project ON lab_voice_run (project_id);
CREATE INDEX idx_lab_character_created ON lab_character (created_at);
CREATE INDEX idx_lab_talk_run_created  ON lab_talk_run (created_at);
CREATE INDEX idx_lab_talk_run_voice_run ON lab_talk_run (voice_run_id);
CREATE INDEX idx_story_bible_project   ON story_bible (project_id);
CREATE INDEX idx_scene_discovery_project ON scene_discovery (project_id);
CREATE INDEX idx_library_character_created ON library_character (created_at);
CREATE INDEX idx_character_look_character ON character_look (character_id);
CREATE INDEX idx_character_look_project ON character_look (project_id);
CREATE INDEX idx_character_look_named_look ON character_look (named_look_id);
CREATE INDEX idx_character_look_candidate_look ON character_look_candidate (look_id);
CREATE INDEX idx_character_take_character ON character_take (character_id);
CREATE INDEX idx_character_take_created ON character_take (created_at);
CREATE INDEX idx_library_character_version_character ON library_character_version (character_id);
CREATE INDEX idx_project_character_link_character ON project_character_link (character_id);
CREATE INDEX idx_project_environment_link_environment ON project_environment_link (environment_id);
CREATE INDEX idx_library_environment_created ON library_environment (created_at);
CREATE INDEX idx_library_environment_version_environment ON library_environment_version (environment_id);
CREATE INDEX idx_environment_reference_environment ON environment_reference (environment_id);
CREATE INDEX idx_scene_definition_project_scene ON scene_definition (project_id, scene_id);
CREATE INDEX idx_scene_events_project_scene ON scene_events (project_id, scene_id);
CREATE INDEX idx_speech_units_project_scene ON speech_units (project_id, scene_id);
CREATE INDEX idx_speech_unit_audio_project_key ON speech_unit_audio (project_id, audio_key);
CREATE INDEX idx_speech_unit_audio_project_scene ON speech_unit_audio (project_id, scene_id);
CREATE INDEX idx_look_state_resolution_project ON look_state_resolution (project_id);
CREATE INDEX idx_environment_reference_project ON environment_reference (project_id);
CREATE INDEX idx_environment_reference_candidate_reference ON environment_reference_candidate (reference_id);
```

(The `lab_character` and `lab_talk_run` indexes above went with those tables in migration `0016`.)

### 4.15 `character`

**Removed in migration `0022`.** The table held a project's characters and their reference pictures. The full text is at the tag `narration-final`.

### 4.16 `location`

**Removed in migration `0022`.** The table held a project's places and their reference pictures. The full text is at the tag `narration-final`.

### 4.17 `scene_character`

**Removed in migration `0022`.** The table held the characters each scene showed. The full text is at the tag `narration-final`.

### 4.18 `story_bible`

*Added in PHASE-004 (migration `0023`).* The Story Bible stage's result: one row per **version** of a project's StoryBible (`Path_ahead.md` Section 6), written by the `write_story_bible` job. It follows the artifact provenance convention of Section 2.1: every run adds a new row with the next `version`, and a stored row is never changed, so version 1 stays readable after version 2 exists. A manual version (a later phase, PHASE-037) is another row with `source='manual'` and a NULL `job_id`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | The story project. `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 and so on, per project (`UNIQUE (project_id, version)`). The job reads the highest version and adds one; one job runs per project at a time |
| `source` | TEXT | NOT NULL | — | `ai` \| `manual` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_story_bible` job. `ON DELETE SET NULL`. The job holds the attempts, the token usage and the request |
| `inputs` | JSON | NOT NULL | — | `{"story_sha256": "<hex>", "artifacts": []}`. `story_sha256` is the SHA-256 (hex, UTF-8) of the exact story text the job read, which is the text saved when Run was pressed. `artifacts` is empty: the bible reads nothing but the story |
| `content` | JSON | NOT NULL | — | The bible (see below) |
| `created_at` | DATETIME | NOT NULL | now | |

`content`, checked by `services/story_bible_writer.check_bible` before it is stored:

```json
{
  "title": "The Seventh Floor",
  "language": "en",
  "genre": ["supernatural horror", "psychological mystery"],
  "tone": ["slow burn", "ominous", "increasingly disturbing"],
  "visual_style": "photorealistic cinematic horror",
  "time_period": "present day",
  "storytelling_style": { "narration": "controlled storyteller whose tension increases gradually" },
  "world_rules": ["Supernatural events should initially appear plausible."]
}
```

| Field | Rule |
|---|---|
| `title` | text, 1 to 120 characters |
| `language` | always `"en"`, written by the code (the app works in English only); the model is not asked for it |
| `genre` | 1 to 4 texts of at most 60 characters |
| `tone` | 1 to 5 texts of at most 60 characters |
| `visual_style` | text, 1 to 300 characters |
| `time_period` | text, 1 to 120 characters |
| `storytelling_style.narration` | text, 1 to 400 characters |
| `world_rules` | 0 to 10 texts of at most 300 characters (a missing list is stored as `[]`) |

Every text is stored on one line (whitespace collapsed), and a repeat in a list that differs only in case is dropped. An answer that breaks a rule is not stored: the attempt counts as unusable and is retried within the job's two attempts.

```sql
CREATE TABLE story_bible (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
```

**Out of date** is never stored. `GET /api/projects/{id}/story-bible` says the newest version is out of date when `sha256(project.script_text)` differs from its `inputs.story_sha256`, or when the story is now empty (`services/story_bible.is_out_of_date`).

### 4.19 `character_discovery`

*Added in PHASE-005 (migration `0024`).* The character discovery stage's result (`Path_ahead.md` Section 7): one row per **version of the project's list of characters**, written by the `discover_characters` job. It follows the artifact provenance convention of Section 2.1 exactly as `story_bible` does (Section 4.18): every run adds a new row with the next `version`, and a stored row is never changed, so version 1 stays readable after version 2 exists. The characters of one run are **one row**: the set carries the version, the provenance and the list, and there is no row per character. (A later phase that links a character to the Character Lab, PHASE-008, refers to a character by its `id` slug inside a version.)

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | The story project. `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 and so on, per project (`UNIQUE (project_id, version)`); separate from the environments' numbering. The job reads the highest version and adds one; one `discover_characters` job runs per project at a time |
| `source` | TEXT | NOT NULL | — | `ai` \| `manual` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `discover_characters` job. `ON DELETE SET NULL`. The job holds the attempts, the token usage and the request |
| `inputs` | JSON | NOT NULL | — | `{"story_sha256": "<hex>", "artifacts": [{"kind": "story_bible", "id": 7, "version": 2}]}`. `story_sha256` is the SHA-256 (hex, UTF-8) of the exact story text the job read (the text saved when Run was pressed). `artifacts` names the StoryBible version the job read |
| `content` | JSON | NOT NULL | — | `{"characters": [ {"id", "name", "description"}, ... ]}` (see below) |
| `created_at` | DATETIME | NOT NULL | now | |

`content`, checked by `services/discovery_writer.check_items` before it is stored:

```json
{
  "characters": [
    { "id": "arjun", "name": "Arjun", "description": "Young man who moves into the apartment." },
    { "id": "landlord", "name": "Landlord", "description": "Gives Arjun a strange warning about upstairs." },
    { "id": "arjuns_mother", "name": "Arjun's mother", "description": "Only heard, as the voice Arjun recognises at the end." }
  ]
}
```

| Field | Rule |
|---|---|
| list | 1 to 30 items |
| `id` | a slug: lower case letters, digits and underscores, starting with a letter, at most 48 characters. The model's text is trimmed and lower-cased first. Every id in the list is different (a repeat is an error, never merged silently) |
| `name` | text, 1 to 80 characters |
| `description` | text, 1 to 300 characters |

Every text is stored on one line (whitespace collapsed). Nothing else is asked for or stored: no appearance, wardrobe, voice or height (the definition stage, PHASE-009, adds those), and **no relation between characters** (a project's relations are their own artifact, Section 4.29, D-14). A character at another age ("Young Arjun") is a separate item. An answer that breaks a rule is not stored: the attempt counts as unusable and is retried within the job's two attempts. A bare list is accepted in place of the object.

```sql
CREATE TABLE character_discovery (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
CREATE INDEX idx_character_discovery_project ON character_discovery (project_id);
```

**Out of date** is never stored. `GET /api/projects/{id}/discovery/characters` says the newest version is out of date when `sha256(project.script_text)` differs from its `inputs.story_sha256`, when the story is now empty, or when the project's newest `story_bible` version is higher than the one in `inputs.artifacts` (`services/discovery.is_out_of_date`).

### 4.20 `environment_discovery`

*Added in PHASE-005 (migration `0024`).* The environment discovery stage's result (`Path_ahead.md` Section 8), written by the `discover_environments` job. **Exactly the shape of `character_discovery`** (Section 4.19): the same columns, the same `UNIQUE (project_id, version)`, the same provenance and the same out-of-date rule, with its own version numbering and its own index (`idx_environment_discovery_project`). Only `content` differs:

```json
{
  "environments": [
    { "id": "arjun_apartment", "name": "Arjun's Apartment", "description": "Large, sparse apartment on the top floor." },
    { "id": "arjun_bedroom", "name": "Arjun's Bedroom", "description": "Bedroom where the footsteps are heard." }
  ]
}
```

The rules for the list and for each item are those of Section 4.19. An environment is a place a film would build and show again when the story returns to it; a room inside a larger place is its own item when the story spends time in it. States of an environment (night, fire damage) are a later phase (PHASE-016).

### 4.21 `scene_discovery`

*Added in PHASE-006 (migration `0025`).* The scene discovery stage's result (`Path_ahead.md` Section 9): one row per **version of the project's list of scenes**, written by the `discover_scenes` job. It has **exactly the columns, constraints and provenance** of `character_discovery` (Section 4.19): `id`, `project_id` (`CASCADE`), `version` (`UNIQUE (project_id, version)`, numbered separately from the other two lists), `source` (`ai` or `manual`), `job_id` (`SET NULL`), `inputs` and `created_at`; `inputs` is `{"story_sha256": "<hex>", "artifacts": [{"kind": "story_bible", "id": 7, "version": 2}]}`. The scenes of one run are one row, and a stored row is never changed. Only `content` differs. It is checked and built by `services/scene_discovery_writer.check_scenes`:

```json
{
  "scenes": [
    {
      "index": 1,
      "id": "scene_move_in",
      "title": "The Warning",
      "description": "Arjun moves in and the landlord warns him never to go upstairs.",
      "starts_with": "When Arjun moved into his new apartment",
      "start": 0,
      "end": 224,
      "text": "When Arjun moved into his new apartment, ... “Exactly.”\n\n"
    },
    {
      "index": 2,
      "id": "scene_first_night",
      "title": "The First Footsteps",
      "description": "At 2:17 AM Arjun hears footsteps above and a voice like his mother's.",
      "starts_with": "Then, at exactly 2:17 AM, Arjun heard",
      "start": 224,
      "end": 391,
      "text": "Then, at exactly 2:17 AM, Arjun heard footsteps ... exactly like his mother.\n"
    }
  ]
}
```

| Field | Set by | Rule |
|---|---|---|
| list | the model | 1 to 60 scenes, in story order. The prompt asks for no number of scenes (it defines a scene: one place during one unbroken stretch of time); 60 only refuses a broken answer |
| `id` | the model | a slug, as for the other discovery lists (lower case letters, digits and underscores, starting with a letter, at most 48 characters); every id in the list is different. A scene is referred to by this id, within a version |
| `title` | the model | text, 1 to 80 characters, on one line (the prompt asks for English) |
| `description` | the model | text, 1 to 300 characters, on one line (the prompt asks for English) |
| `starts_with` | the model | the scene's opening words copied from the story: 1 to 200 characters, and at least 5 words (fewer only when fewer words are left in the story). It is kept as the model gave it, so the record shows what the model pointed at |
| `index` | code | 1, 2, 3 ... in list order (any `index` the model sends is ignored) |
| `start`, `end` | code | character offsets into the story the row was made from (`inputs.story_sha256`); `[start, end)` |
| `text` | code | exactly `story[start:end]`. **Never written by the model** |

**How the slices are made.** Words are the runs of non-whitespace characters of the story. When the opening words are looked for, case, punctuation and the style of quotation marks and apostrophes are ignored (`“Exactly.”` matches `"exactly"`, and `don’t` matches `don't`), and a mark that is nothing but punctuation (a lone `…`) is not a word. Scene 1 starts at character 0, and its `starts_with` must be the first words of the story. Every later scene starts at the **first character of the word** where its `starts_with` is found, looking forward from the start of the scene before it, so an opening quotation mark stays with the scene it opens, and a scene may begin in the middle of a paragraph. Each scene ends where the next one starts, and the last ends at the end of the story. So **the `text` of all the scenes, joined in order, is the whole story, byte for byte**: no gap, no overlap, no word skipped, whitespace between scenes kept at the end of the earlier scene. `check_scenes` checks that on every run before a version is stored.

An answer fails (and is retried within the job's two attempts) when the list is empty, longer than 60 or not a list; an `id` is badly formed or repeated; a `title`, `description` or `starts_with` is missing, empty or too long; the opening words have fewer than 5 words; the first scene does not begin at the story's first words; or the opening words of a later scene are not found after the start of the scene before it, or only found before it (the scenes are out of order). Nothing is stored for a failed run. A bare list is accepted in place of the object.

**Why `text` is stored as well as `start` and `end`.** `project.script_text` is edited in place and has no versions. Once the story changes the offsets point into a different text, but an older version of the scenes must stay readable (Section 2.1). The slice keeps each version self-contained, and it is what later stages read as the scene's part of the story: PHASE-015 checks a scene's speech events against it. Scenes carry **no character or environment ids** (D-15).

```sql
CREATE TABLE scene_discovery (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
CREATE INDEX idx_scene_discovery_project ON scene_discovery (project_id);
```

**Out of date** is never stored, and is worked out exactly as for the two lists of PHASE-005: `GET /api/projects/{id}/scenes` says the newest version is out of date when `sha256(project.script_text)` differs from its `inputs.story_sha256`, when the story is now empty, or when the project's newest `story_bible` version is higher than the one in `inputs.artifacts` (`services/discovery.is_out_of_date`).

### 4.22 `library_character`

*Documented in PHASE-007; the table was added by migration `0016` (Phase 25), and extended by `0027` (`origin_project_id`, `origin_discovery_id`) and `0028` (`definition`).* A character of the Character lab's library: reusable, and built once (profile, look, voice) to make pictures, speeches and clips from. Like every lab table it belongs to no project: a story project **links** its discovered characters to library characters and pins a version of each (Section 4.28), and a character the pipeline made for a project only records where it came from (`origin_*`). A character is never deleted, only archived (`archived`). The table is the **editable head** of the character: every change of what defines it for production is also kept as an immutable version (Section 4.27). The rules for the fields are in `services/character_library.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `updated_at` | DATETIME | NOT NULL | now | Set by code on every change |
| `name` | TEXT | NOT NULL | — | At most 80 characters |
| `age` | INTEGER | NULL | — | 0 to 2,000 |
| `gender` | TEXT | NOT NULL | `''` | Free text, at most 40 characters. The API offers every value already used as a suggestion (computed, no table) |
| `species` | TEXT | NOT NULL | `''` | Free text, at most 40 characters. The form requires one. Suggested the same way as `gender`. Empty for a character the pipeline made from a discovered character, until PHASE-009 writes it (the lab form still asks for it when the character is edited) |
| `era_kind` | TEXT | NOT NULL | `'present'` | `present` \| `past` \| `future` (`CHECK`) |
| `era_years` | INTEGER | NULL | — | 1 to 10,000 years for `past` and `future`; NULL for `present` |
| `era_setting` | TEXT | NULL | — | What that time looks like. At most 200 characters |
| `appearance` | TEXT | NOT NULL | `''` | The form requires it. At most 2,000 characters. Empty for a character the pipeline made from a discovered character, until PHASE-009 writes it |
| `outfit` | TEXT | NULL | — | At most 500 characters |
| `personality` | TEXT | NULL | — | At most 1,000 characters |
| `notes` | TEXT | NULL | — | Anything else that keeps the character consistent. At most 1,000 characters. For a character made from a discovered character it starts as the discovery's one-line description |
| `has_visible_mouth` | BOOLEAN | NOT NULL | 1 | 0 for a character with no mouth to lip-sync (a robot's screen face, an animal) |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The saved voice. NULL: the character is mute. `ON DELETE SET NULL` |
| `voice_description` | TEXT | NULL | — | What a voice audition's samples are made from. At most 500 characters |
| `current_look_id` | INTEGER, FK → `character_look.id` | NULL | — | The look new takes are made from. NULL until a look is ready. `ON DELETE SET NULL`. A circular reference with `character_look.character_id`, added by a second `ALTER` in migration `0016` |
| `archived` | BOOLEAN | NOT NULL | 0 | |
| `origin_project_id` | INTEGER, FK → `project.id` | NULL | — | PHASE-008 (migration `0027`). The project the pipeline made this character for (`project_character_link.how = 'created'`). NULL for a character made in the lab. `ON DELETE SET NULL`. Provenance only: it does not say which projects use the character (Section 4.28 does) |
| `origin_discovery_id` | TEXT | NULL | — | PHASE-008. The slug `id` of the discovered character it was made from, in that project |
| `definition` | JSON | NULL | — | PHASE-009 (migration `0028`). The character's current **structured definition** (Section 5, "The character definition"), written by a project's `define_character` job together with the profile fields it fills, or NULL when none was written. Read-only in the lab: no form edits it (editing definitions is PHASE-037). A lab edit leaves it as it is, and the new version carries it forward (Section 4.27) |

```sql
CREATE TABLE library_character (
    id                 INTEGER PRIMARY KEY,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    name               TEXT NOT NULL,
    age                INTEGER,
    gender             TEXT NOT NULL DEFAULT '',
    species            TEXT NOT NULL DEFAULT '',
    era_kind           TEXT NOT NULL DEFAULT 'present' CHECK (era_kind IN ('present', 'past', 'future')),
    era_years          INTEGER,
    era_setting        TEXT,
    appearance         TEXT NOT NULL DEFAULT '',
    outfit             TEXT,
    personality        TEXT,
    notes              TEXT,
    has_visible_mouth  BOOLEAN NOT NULL DEFAULT 1,
    voice_id           INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    voice_description  TEXT,
    current_look_id    INTEGER REFERENCES character_look(id) ON DELETE SET NULL,
    archived           BOOLEAN NOT NULL DEFAULT 0,
    origin_project_id  INTEGER REFERENCES project(id) ON DELETE SET NULL,
    origin_discovery_id TEXT,
    definition         JSON
);
```

### 4.23 `character_look`

*Documented in PHASE-007; added by migration `0016`, with `reference_image_id` added by `0018`, `project_id`, `discovery_id` and `inputs` added by `0029` (PHASE-010) and `named_look_id` added by `0037` (PHASE-017).* One attempt at a library character's reference pictures: a master picture on a white backdrop, plus four more angles made by editing it. **`version` numbers a character's looks from 1 and is not the character's version** (Section 4.27): a look is one set of pictures, a character version is a snapshot of the whole character. `status` starts at `waiting` for a same-face variant the story pipeline makes while its base's images are still being made (PHASE-047; no job exists yet, and it moves to `writing_prompt` by one conditional update when the base's pin has moved, or is replaced by a newer run), then moves `writing_prompt` → `choosing` (the candidates are ready and wait for one to be picked as the master) → `making_angles` → `ready`, or `failed`. The look becomes the character's `current_look_id` each time it turns `ready`. Redoing one angle of a `ready` look sets it back to `making_angles` until the new picture is stored.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `character_id` | INTEGER, FK → `library_character.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | The look's number within its character: the highest so far plus 1 |
| `status` | TEXT | NOT NULL | `'writing_prompt'` | `waiting` (PHASE-047) \| `writing_prompt` \| `choosing` \| `making_angles` \| `ready` \| `failed` (`CHECK`) |
| `prompt` | TEXT | NULL | — | The master prompt, once the language model has written it |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_character_look_prompt` job. `ON DELETE SET NULL` |
| `error` | TEXT | NULL | — | Why the look failed |
| `reference_image_id` | INTEGER, FK → `lab_image.id` | NULL | — | The author's own picture the look was started from: its candidates are edits of it. NULL for a look made from the profile alone. `ON DELETE SET NULL` |
| `project_id` | INTEGER, FK → `project.id` | NULL | — | PHASE-010 (migration `0029`). The project the **story pipeline** made this look for. NULL for a look made in the lab. A look with a `project_id` makes one candidate, chooses its master by itself and, once `ready`, moves that project's pin (Section 7). `ON DELETE SET NULL` (the look then behaves as a lab look) |
| `discovery_id` | TEXT | NULL | — | PHASE-010. The slug id of the discovered character in that project. Together with `project_id` it finds the `project_character_link` to move |
| `inputs` | JSON | NULL | — | PHASE-010. The D-3 provenance of a pipeline look: `{"project_id", "discovery_id", "character_version", "definition_sha256"}`. NULL for a lab look. "Out of date" images are worked out by comparing `definition_sha256` with the definition the project pins now. A look for a named look (PHASE-017) records `{"project_id", "discovery_id", "slug", "source_version", "source_image_id", "resolution_version", "named_look_id"}` instead |
| `named_look_id` | INTEGER, FK → `character_named_look.id` | NULL | — | PHASE-017 (migration `0037`). Set only for a look that holds the pictures of a **named look** ("night clothes"). Such a look is made from a template prompt (no `write_character_look_prompt` job, so `prompt_job_id` stays NULL), starts at `choosing`, makes one candidate that is an edit of the canonical front picture (`reference_image_id`), takes it as its master by itself and, once `ready`, sets `character_named_look.look_id`. **It never becomes `current_look_id`**, and it is left out of the canonical look readings (the lab's looks list, the canonical-images status, "use this look"). `ON DELETE SET NULL` (named `fk_character_look_named_look_id_character_named_look`) |

```sql
CREATE TABLE character_look (
    id                  INTEGER PRIMARY KEY,
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    character_id        INTEGER NOT NULL REFERENCES library_character(id) ON DELETE CASCADE,
    version             INTEGER NOT NULL,
    status              TEXT NOT NULL DEFAULT 'writing_prompt'
                        CHECK (status IN ('waiting', 'writing_prompt', 'choosing', 'making_angles', 'ready', 'failed')),
    prompt              TEXT,
    prompt_job_id       INTEGER REFERENCES job(id) ON DELETE SET NULL,
    error               TEXT,
    reference_image_id  INTEGER REFERENCES lab_image(id) ON DELETE SET NULL,
    project_id          INTEGER REFERENCES project(id) ON DELETE SET NULL,
    discovery_id        TEXT,
    inputs              JSON,
    named_look_id       INTEGER REFERENCES character_named_look(id) ON DELETE SET NULL
);
CREATE INDEX idx_character_look_character ON character_look (character_id);
CREATE INDEX idx_character_look_project ON character_look (project_id);
CREATE INDEX idx_character_look_named_look ON character_look (named_look_id);
```

### 4.24 `character_look_candidate`

*Documented in PHASE-007; added by migration `0016`.* One of the (usually four) master pictures made for a look to choose from. A pure link to the `lab_run` that made it: its status is read from that run, never copied here.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `look_id` | INTEGER, FK → `character_look.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `lab_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The Image lab run that made the picture. `ON DELETE SET NULL` |

```sql
CREATE TABLE character_look_candidate (
    id          INTEGER PRIMARY KEY,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    look_id     INTEGER NOT NULL REFERENCES character_look(id) ON DELETE CASCADE,
    lab_run_id  INTEGER REFERENCES lab_run(id) ON DELETE SET NULL
);
CREATE INDEX idx_character_look_candidate_look ON character_look_candidate (look_id);
```

### 4.25 `character_reference`

*Documented in PHASE-007; added by migration `0016`.* One angle picture of a look: the master (`front`) or one of the four edited angles. `UNIQUE (look_id, angle)`: **redoing an angle updates this row in place**, so the character keeps its old picture of that angle until the new one is ready. That is why a character version (Section 4.27) copies the picture ids instead of pointing at this row.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `look_id` | INTEGER, FK → `character_look.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `angle` | TEXT | NOT NULL | — | `front` \| `three_quarter` \| `profile` \| `back` \| `face` (`CHECK`) |
| `lab_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The run that is making, or made, the picture. `ON DELETE SET NULL` |
| `lab_image_id` | INTEGER, FK → `lab_image.id` | NULL | — | The picture exactly as the image model made it, on its white backdrop. NULL until it is stored. Later edits (another angle, a take's picture) are made from it. `ON DELETE SET NULL` |
| `cutout_path` | TEXT | NULL | — | The same picture with its backdrop removed, for display. NULL when the cut-out could not be made (the picture on white is still a usable reference) |
| `cutout_mime` | TEXT | NULL | — | |
| `cutout_width` | INTEGER | NULL | — | |
| `cutout_height` | INTEGER | NULL | — | |
| `cutout_size_bytes` | INTEGER | NULL | — | |
| `cutout_sha256` | TEXT | NULL | — | |

```sql
CREATE TABLE character_reference (
    id                 INTEGER PRIMARY KEY,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    look_id            INTEGER NOT NULL REFERENCES character_look(id) ON DELETE CASCADE,
    angle              TEXT NOT NULL CHECK (angle IN ('front', 'three_quarter', 'profile', 'back', 'face')),
    lab_run_id         INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    lab_image_id       INTEGER REFERENCES lab_image(id) ON DELETE SET NULL,
    cutout_path        TEXT,
    cutout_mime        TEXT,
    cutout_width       INTEGER,
    cutout_height      INTEGER,
    cutout_size_bytes  INTEGER,
    cutout_sha256      TEXT,
    UNIQUE (look_id, angle)
);
```

### 4.26 `character_take`

*Documented in PHASE-007; added by migration `0016`, extended by `0019` (MiniMax H3) and by `0026` (`character_version`).* One thing made from a library character in the Character lab: a line of dialogue spoken (`audio`), a picture (`image`), or a clip (`video`), with or without dialogue. A take is made in up to four steps, each a job or run the other labs already run, so the row only links them: `prompt_job_id` (a `write_character_take_prompt` job writing the texts the other steps need, stored in `prompts`), then `image_run_id` (the first frame), `last_frame_run_id` (an optional last frame made by editing the first), `voice_run_id` (the speech) and `video_run_id` (the clip). Which step is next is never stored: it is worked out from the rows. `look_id` freezes the look the take was made from, and `character_version` the character's version at that moment, so a later look or version never changes an old take. `auto_continue` is 1 for a take made with "run all": each step starts by itself when the one before it ends.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `character_id` | INTEGER, FK → `library_character.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `look_id` | INTEGER, FK → `character_look.id` | NULL | — | The look the take was made from. `ON DELETE SET NULL` |
| `character_version` | INTEGER | NULL | — | The character's newest version number when the take was made (PHASE-007). NULL for a take made before the character had a version. A plain number, not a link: the version is found by `(character_id, character_version)` |
| `output` | TEXT | NOT NULL | — | `image` \| `audio` \| `video` (`CHECK`) |
| `action` | TEXT | NULL | — | What happens in the picture or clip, in the author's words. Ignored for audio |
| `dialogue` | TEXT | NULL | — | What the character says. NULL: no dialogue |
| `video_model` | TEXT | NULL | — | Video only: `ltx-2.3` \| `ltx-2.5` \| `minimax-h3` (`CHECK`, or NULL) |
| `lip_sync` | BOOLEAN | NOT NULL | 0 | |
| `framing` | TEXT | NOT NULL | `'medium'` | `close_up` \| `medium` \| `wide` (`CHECK`) |
| `orientation` | TEXT | NOT NULL | `'portrait'` | `portrait` \| `landscape` (`CHECK`) |
| `seed` | INTEGER | NULL | — | |
| `duration_s` | REAL | NULL | — | A clip with no dialogue (or an H3 clip not made to match its speech): its length in seconds. NULL when it follows the speech |
| `negative_prompt` | TEXT | NULL | — | LTX-2.3 only |
| `auto_continue` | BOOLEAN | NOT NULL | 0 | |
| `prompts` | JSON | NULL | — | `{"image_prompt", "last_frame_prompt", "video_prompt", "delivery_instruction"}`: only the texts this take's steps need, written by the language model or by hand |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_character_take_prompt` job. `ON DELETE SET NULL` |
| `image_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The first frame the take made. `ON DELETE SET NULL` |
| `voice_run_id` | INTEGER, FK → `lab_voice_run.id` | NULL | — | The speech the take made. `ON DELETE SET NULL` |
| `video_run_id` | INTEGER, FK → `lab_video_run.id` | NULL | — | The clip. `ON DELETE SET NULL` |
| `audio_marker` | TEXT | NULL | — | MiniMax H3 with dialogue: `fully_copy` \| `partially_copy` \| `reference` \| `weak_reference` (`CHECK`, or NULL) |
| `match_audio_duration` | BOOLEAN | NOT NULL | 0 | The clip is as long as the speech |
| `num_inference_steps` | INTEGER | NULL | — | MiniMax H3: 4 to 100, or NULL for the pipeline's own default |
| `identity_refs` | BOOLEAN | NOT NULL | 0 | The look's pictures are sent as extra references after the frames |
| `first_frame` | JSON | NULL | — | `{"source": "lab" \| "asset", "id": n}` when the author picked the first frame instead of having one made |
| `make_last_frame` | BOOLEAN | NOT NULL | 0 | The last frame is made from the first |
| `last_frame` | JSON | NULL | — | The last frame, picked: the shape of `first_frame` |
| `last_frame_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The last frame the take made. `ON DELETE SET NULL` |
| `audio_input` | JSON | NULL | — | `{"source": "voice_run" \| "voice", "id": n}` when the author picked the speech instead of having one made |
| `last_error` | TEXT | NULL | — | Why the take could not start its next step by itself |

```sql
CREATE TABLE character_take (
    id                    INTEGER PRIMARY KEY,
    created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    character_id          INTEGER NOT NULL REFERENCES library_character(id) ON DELETE CASCADE,
    look_id               INTEGER REFERENCES character_look(id) ON DELETE SET NULL,
    character_version     INTEGER,
    output                TEXT NOT NULL CHECK (output IN ('image', 'audio', 'video')),
    action                TEXT,
    dialogue              TEXT,
    video_model           TEXT CHECK (video_model IS NULL OR video_model IN ('ltx-2.3', 'ltx-2.5', 'minimax-h3')),
    lip_sync              BOOLEAN NOT NULL DEFAULT 0,
    framing               TEXT NOT NULL DEFAULT 'medium' CHECK (framing IN ('close_up', 'medium', 'wide')),
    orientation           TEXT NOT NULL DEFAULT 'portrait' CHECK (orientation IN ('portrait', 'landscape')),
    seed                  INTEGER,
    duration_s            REAL,
    negative_prompt       TEXT,
    auto_continue         BOOLEAN NOT NULL DEFAULT 0,
    prompts               JSON,
    prompt_job_id         INTEGER REFERENCES job(id) ON DELETE SET NULL,
    image_run_id          INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    voice_run_id          INTEGER REFERENCES lab_voice_run(id) ON DELETE SET NULL,
    video_run_id          INTEGER REFERENCES lab_video_run(id) ON DELETE SET NULL,
    audio_marker          TEXT CHECK (audio_marker IS NULL OR audio_marker IN
                              ('fully_copy', 'partially_copy', 'reference', 'weak_reference')),
    match_audio_duration  BOOLEAN NOT NULL DEFAULT 0,
    num_inference_steps   INTEGER,
    identity_refs         BOOLEAN NOT NULL DEFAULT 0,
    first_frame           JSON,
    make_last_frame       BOOLEAN NOT NULL DEFAULT 0,
    last_frame            JSON,
    last_frame_run_id     INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    audio_input           JSON,
    last_error            TEXT
);
CREATE INDEX idx_character_take_character ON character_take (character_id);
CREATE INDEX idx_character_take_created ON character_take (created_at);
```

### 4.27 `library_character_version`

*Added in PHASE-007 (migration `0026`) and extended by `0028` (`definition`, `job_id`, `inputs`) and `0037` (`named_looks`, PHASE-017).* One **immutable snapshot of what defines a library character for production**: its profile, its structured definition (PHASE-009), its voice and its current look with that look's exact pictures. A row is added (never changed) whenever one of those changes, so a project can later pin a version (PHASE-008) and still read exactly what it was. `library_character` (Section 4.22) stays the editable head; the newest version normally equals it. It follows the provenance convention of Section 2.1: `source`, `version` and `created_at`, and, since PHASE-009, `job_id` and `inputs`. Both are NULL for a version made by hand in the lab (nothing upstream), and set for a version a `define_character` job wrote: the job, and what the definition was made from. `UNIQUE (character_id, version)` numbers a character's versions from 1.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `character_id` | INTEGER, FK → `library_character.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1 for the first, then the newest number plus 1 |
| `source` | TEXT | NOT NULL | `'manual'` | `ai` or `manual` (`CHECK`). `manual` for every change made in the lab. `ai` for the version 1 of a character the pipeline made from a discovered character (PHASE-008), and for every version a `define_character` job writes (PHASE-009), whose text came from the model |
| `created_at` | DATETIME | NOT NULL | now | |
| `profile` | JSON | NOT NULL | — | The twelve profile fields by their column names in `library_character`: `name`, `age`, `gender`, `species`, `era_kind`, `era_years`, `era_setting`, `appearance`, `outfit`, `personality`, `notes`, `has_visible_mouth` |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The saved voice at that moment (NULL: mute). `ON DELETE SET NULL` |
| `voice_description` | TEXT | NULL | — | The voice description at that moment |
| `look_id` | INTEGER, FK → `character_look.id` | NULL | — | The current look at that moment, when it was `ready`; NULL when the character had none. `ON DELETE SET NULL` |
| `look_references` | JSON | NOT NULL | — | The look's pictures as they were: `[{"angle": "front", "lab_image_id": 41, "cutout_path": "lab/ab12.png" or null}, ...]`, sorted by angle name; `[]` when there is no look. Copied, not linked, so a later redo of an angle (which updates `character_reference` in place) never changes it |
| `definition` | JSON | NULL | — | PHASE-009. The structured definition the character held at that moment (Section 5, "The character definition"), or NULL when it had none. A version made by a lab edit **carries forward** the definition the character already has |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | PHASE-009. The `define_character` job that wrote this version. NULL for a version made by hand. `ON DELETE SET NULL` (named `fk_library_character_version_job_id_job`) |
| `named_looks` | JSON | NOT NULL | `'[]'` | PHASE-017 (migration `0037`). The pictures of the character's named looks as the version froze them: `[{"slug", "named_look_id", "look_id", "references": [{"angle", "lab_image_id", "cutout_path"}]}]`, sorted by `slug`, only for a look that is `ready` (a named look whose pictures are being redone keeps the entry of the newest version). Copied, not linked, like `look_references` |
| `inputs` | JSON | NULL | — | PHASE-009, the D-3 inputs (Section 2.1): `{"project_id", "discovery_id", "story_sha256", "entry_sha256", "artifacts": [{"kind": "story_bible", "id", "version"}, {"kind": "character_discovery", "id", "version"}]}`. `entry_sha256` is the SHA-256 of the entry's name and one-line description as the model saw them. Since PHASE-047 it also has `relations_sha256` (the SHA-256 of the relations that name this character, as the model saw them; a version without it reads as having none) and, when the project had relations, `{"kind": "character_relations", "id", "version"}` in `artifacts`. NULL for a version made by hand. It is what "out of date" is worked out from, and it also says which project and which character of its list the definition was written for |

```sql
CREATE TABLE library_character_version (
    id                 INTEGER PRIMARY KEY,
    character_id       INTEGER NOT NULL REFERENCES library_character(id) ON DELETE CASCADE,
    version            INTEGER NOT NULL,
    source             TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('ai', 'manual')),
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    profile            JSON NOT NULL,
    voice_id           INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    voice_description  TEXT,
    look_id            INTEGER REFERENCES character_look(id) ON DELETE SET NULL,
    look_references    JSON NOT NULL,
    definition         JSON,
    job_id             INTEGER,
    inputs             JSON,
    named_looks        JSON NOT NULL DEFAULT '[]',
    UNIQUE (character_id, version),
    CONSTRAINT fk_library_character_version_job_id_job
        FOREIGN KEY (job_id) REFERENCES job(id) ON DELETE SET NULL
);
CREATE INDEX idx_library_character_version_character ON library_character_version (character_id);
```

**What adds a version** (`services/character_versions.record_version_if_changed`, called before the commit of the change itself, so the change and its version are saved together):

| Change | Where |
|---|---|
| The character is created | `character_library.create_character`: version 1 |
| The pipeline makes the character from a discovered character (PHASE-008) | `character_library.create_from_discovery`: version 1 with `source='ai'` |
| An existing character with no version is linked to a project (PHASE-008) | `character_links.map_to_existing`: version 1, so there is a version to pin |
| The profile is edited | `character_library.update_character` |
| The voice is set, cleared or chosen from an audition | `character_library.set_voice`, `choose_audition` |
| The voice description is edited | `character_library.set_voice_description` |
| A look turns `ready` (it becomes the current look), or an angle redone on a look turns it `ready` again | `character_looks._maybe_mark_ready` |
| An earlier ready look is made current again | `character_looks.use_look` (`PUT /api/lab/characters/{id}/current-look`) |
| The five pictures of a named look exist (PHASE-017) | `character_looks._finish_named_look`: sets `character_named_look.look_id`, then `pin_new_version` writes a version with `source='ai'` (no job) and the `inputs` of the pinned version, and moves the project's pin. The character's current look is not touched |
| A `define_character` job saves a definition (PHASE-009) | `character_definitions.save_definition`: writes `library_character.definition` and the profile fields it fills, then adds a version with `source='ai'`, `job_id` and `inputs`, in the same transaction that marks the job succeeded. It also moves the project's pin to that version |

The code builds the snapshot of the character as it is now and compares it with the newest version; a version is added **only when something differs**, so saving the same form twice adds none. The comparison includes the `definition`. When the caller passes `inputs` (a definition run), the `inputs` are compared too: the same definition made again from newer inputs (a changed story, a re-written StoryBible) is a new version, so the pinned version always says what it was made from. Archiving is not a version change. A look that is not `ready` is never frozen: while the current look is being redone (`making_angles`) its pictures are half old and half new, so the newest version's look part is carried forward, and the redo adds its own version when the look is ready again. **What a version changed** (`created`, `profile`, `definition`, `look`, `voice`, `named_looks`) is worked out on read by comparing a version with the one before it (`character_versions.changes_between`), never stored. The newest number is also `CharacterOut.version` in the API. The version number is the newest plus 1, as looks are numbered, so two changes committed at the same instant could collide on the unique constraint and one of them would fail; with one backend process that is very unlikely and it is accepted. There is no backfill: a character made before this migration has no version (`version: null`) until its next change.

### 4.28 `project_character_link`

*Added in PHASE-008 (migration `0027`).* Links one of a story project's **discovered characters** (Section 4.19) to a **library character** (Section 4.22) and **pins one version** of it (Section 4.27), so the Character Lab can change a character without silently changing a project (`Path_ahead.md` Sections 11 and 38). A row is found by `(project_id, discovery_id)`: `discovery_id` is the slug `id` of the discovered character inside `character_discovery.content`, and it is the **only** thing that ties the link to the list. So when discovery is run again, every id that is still in the newest list keeps its link with no matching code, a new id starts unlinked, and a link whose id is no longer in the list is kept and reported as "not in the newest list" (it applies again if a later run brings the id back). The rules are in `services/character_links.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `discovery_id` | TEXT | NOT NULL | — | The discovered character's slug `id` (`^[a-z][a-z0-9_]*$`, at most 48 characters) |
| `character_id` | INTEGER, FK → `library_character.id` | NOT NULL | — | The library character that backs it. `ON DELETE CASCADE` (a character is never deleted, only archived) |
| `pinned_version` | INTEGER | NOT NULL | — | The `library_character_version.version` the project uses. A plain number, found by `(character_id, pinned_version)`, as `character_take.character_version` is. **Never changed by a lab edit.** A mapping to a different character sets it to that character's newest version; moving it to another version of the same character is adoption (PHASE-042, `POST /api/lab/characters/{id}/adopt` for several projects, `PUT /api/projects/{id}/character-links/{discovery_id}/version` for one) |
| `how` | TEXT | NOT NULL | — | `created`: the pipeline made the library character from the discovery entry (`library_character.origin_*` name this project). `mapped`: the user chose an existing character (`CHECK`) |
| `provenance_version` | INTEGER | NULL | — | PHASE-042 (migration `0056`). A plain number. The `library_character_version.version` whose `inputs` stand for this project's own definition of the entry, set when the project adopts a version that has no `inputs` of its own (one made by hand in the lab). NULL: the pinned version's own `inputs` are used. Read by `library_adoption.effective_inputs`; cleared when a stage writes a new version that carries the project's `inputs`, and when the entry is mapped to another character |
| `discovery_version` | INTEGER | NOT NULL | — | The version of the discovered list (`character_discovery.version`) the link was made from. Provenance only |
| `created_at` | DATETIME | NOT NULL | now | |
| `updated_at` | DATETIME | NOT NULL | now | Set by code when an entry is mapped to another character or its pin moves |

```sql
CREATE TABLE project_character_link (
    id                INTEGER PRIMARY KEY,
    project_id        INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    discovery_id      TEXT NOT NULL,
    character_id      INTEGER NOT NULL REFERENCES library_character(id) ON DELETE CASCADE,
    pinned_version    INTEGER NOT NULL,
    how               TEXT NOT NULL CHECK (how IN ('created', 'mapped')),
    discovery_version INTEGER NOT NULL,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    provenance_version INTEGER,
    CONSTRAINT uq_project_character_link_discovery UNIQUE (project_id, discovery_id),
    CONSTRAINT uq_project_character_link_character UNIQUE (project_id, character_id)
);
CREATE INDEX idx_project_character_link_character ON project_character_link (character_id);
```

`UNIQUE (project_id, discovery_id)`: a discovered character is linked once. `UNIQUE (project_id, character_id)`: a project uses a library character for one discovered character only, so "Young Arjun" and "Arjun" stay two characters (D-14: a relation between them is kept on the project, Section 4.29, never on the library character). The two unique keys are named explicitly because both would otherwise get the name `uq_project_character_link_project_id`.

**"A newer version is available"** is worked out on every read (`character_links.LinkInfo.newer_version_available`): the character's newest `library_character_version.version` is higher than `pinned_version`. It is information only and is never stored (Section 2.1). "Used by projects" in the lab is the same table read from the other side (`GET /api/lab/characters/{id}/projects`, `library_adoption.candidates`, which adds whether each project is complete, that is, has a `story_render` row, and whether it can adopt the newest version now).

**Adopting (PHASE-042).** `library_adoption.adopt_many` (several projects, all or none) and `adopt_one` (one entry) set `pinned_version` to the chosen version, which may be older or newer, and set `provenance_version`: NULL when the chosen version's own `inputs` name this project and entry; otherwise the previous pin's version when its `inputs` name them; otherwise the value it already had. An adoption is refused when the version does not exist, when the project has a `queued` or `running` job, or (environments) when the version has no picture. Nothing is made again.

---

### 4.29 `character_relations`

*Added in PHASE-047 (migration `0030`).* The project's relations between its discovered characters: one row per **version of the whole list of relations**, written by the `discover_relations` job (`ai`) or saved by the user from the Character relations panel (`manual`). It follows Section 2.1 exactly as `character_discovery` does (Section 4.19): a stored row is never changed, a new run or edit adds the next version, and "out of date" is never stored. A relation is kept on the project and keyed by the discovery slug ids, **never on a library character** (D-14, amended), so reusing a library character in another project brings no relation along.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 and so on, per project (`UNIQUE (project_id, version)`) |
| `source` | TEXT | NOT NULL | — | `ai` \| `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `discover_relations` job. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | `{"story_sha256": "<hex>", "artifacts": [{"kind": "story_bible", "id", "version"}, {"kind": "character_discovery", "id", "version"}]}`: the story and the versions the list was made from (a manual version records the newest at the time of the edit) |
| `content` | JSON | NOT NULL | — | `{"relations": [ {"character", "kind", "of"}, ... ]}` (see below) |
| `created_at` | DATETIME | NOT NULL | now | |

`content`, checked by `services/character_relation_writer.check_relations` before it is stored (for the model's answer and for the user's edit alike):

```json
{
  "relations": [
    { "character": "young_arjun", "kind": "younger_self", "of": "arjun" },
    { "character": "mother", "kind": "parent", "of": "arjun" }
  ]
}
```

`{"character": A, "kind": K, "of": B}` reads "A is the K of B", and **B is the base**. Kinds: `younger_self`, `older_self` and `twin` (the same face: the picture is an edit of B's front picture), `parent`, `sibling` and `grandparent` (family: only B's traits are added to the prompt as words). `child` and `grandchild` are accepted and stored swapped (`parent`, `grandparent`).

| Rule | |
|---|---|
| ids | `character` and `of` are ids of the newest list of characters (slugs, trimmed and lower-cased first) |
| self | nobody is related to themselves |
| pair | one relation per pair of characters; the same fact written both ways (a twin or sibling, or a child and a parent) is kept once |
| same-face base | a character is the same-face variant of at most one other, and a base is never itself a variant, so there are no chains or loops |
| size | at most 60 relations |

```sql
CREATE TABLE character_relations (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
CREATE INDEX idx_character_relations_project ON character_relations (project_id);
```

**Out of date** is never stored. `GET /api/projects/{id}/character-relations` says the newest version is out of date when the story, the Story Bible or the list of characters is newer than `inputs` says, and lists the relations that name a character no longer in the list as `dropped` (they stand for nothing). A definition (Section 4.27) is out of date when the hash of the relations that name its character (`inputs.relations_sha256`) changed; a ready look (Section 4.23) when its relation or its base's front picture changed, or when a relative's traits did.

### 4.30 `narrator_voice`

*Added in PHASE-011 (migration `0031`).* One **version of the project's narrator voice**: the saved voice the story is narrated in. It follows Section 2.1 exactly as `story_bible` does (Section 4.18): a stored row is never changed, every derivation or hand choice adds the next `version`, the newest row is the current one, and "out of date" is never stored. A project with no row has no narrator voice yet.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3, … per project. `UNIQUE (project_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). `ai`: derived from the StoryBible by a `design_voice` job. `manual`: a saved voice the user chose |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The saved voice. `ON DELETE SET NULL` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `design_voice` job of an `ai` version. NULL for a manual one. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | An `ai` version: `{"project_id", "story_bible_version", "narration_sha256"}`; `narration_sha256` is the SHA-256 of the narration style, tone and genres the model was shown. A `manual` version: `{}` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE narrator_voice (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    voice_id    INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
CREATE INDEX idx_narrator_voice_project ON narrator_voice (project_id);
```

**Out of date** is never stored. `GET /api/projects/{id}/narrator-voice` reports an `ai` version as out of date when the newest StoryBible's narration facts no longer hash to `inputs.narration_sha256`. A `manual` version is never out of date (the user chose it), and deriving a voice over it asks the user to confirm first. A character's voice has no table of its own: it is the library character's `voice_id` (Section 4.22), and its status is worked out on read from the newest `design_voice` job, the run it queued and the pinned version's `inputs`.

### 4.31 `library_environment`

*Added in PHASE-012 (migration `0032`).* The editable head of an **environment** in the Character Lab: a place that is kept, versioned and illustrated. It is global (no `project_id`); a story project links its discovered environments to library environments and pins a version of each (Section 4.35, PHASE-013). An environment is never deleted: `archived` hides it.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `updated_at` | DATETIME | NOT NULL | now | Set on every change |
| `name` | TEXT | NOT NULL | — | Required, at most 80 characters |
| `description` | TEXT | NOT NULL | `''` | What the place looks like. Required, at most 2,000 characters. The reference picture is drawn from it |
| `era_kind` | TEXT | NOT NULL | `'present'` | `present`, `past` or `future` (`CHECK`) |
| `era_years` | INTEGER | NULL | — | 1 to 10,000; needed when `era_kind` is `past` or `future`, and NULL for `present` |
| `era_setting` | TEXT | NULL | — | Optional, for example "Victorian London". At most 200 characters |
| `atmosphere` | TEXT | NULL | — | Optional, its usual mood and light. At most 500 characters |
| `notes` | TEXT | NULL | — | Optional. At most 1,000 characters |
| `archived` | BOOLEAN | NOT NULL | `0` | Hidden from the library list when true. Archiving is not a version change |
| `origin_project_id` | INTEGER, FK → `project.id` | NULL | — | PHASE-013 (migration `0033`). The project the pipeline made this environment for (`project_environment_link.how = 'created'`). NULL for an environment made in the lab. `ON DELETE SET NULL`. Provenance only: it does not say which projects use the environment (Section 4.35 does) |
| `origin_discovery_id` | TEXT | NULL | — | PHASE-013. The slug `id` of the discovered environment it was made from. Set together with `origin_project_id` |
| `definition` | JSON | NULL | — | PHASE-013. The **newest structured definition** the Environment Definition stage wrote (`Path_ahead.md` Section 13; the shape is in Section 5). NULL until one is written, and for an environment made by hand. It is the same document as the newest version's `definition`; the head carries it so the lab can show it without reading a version |

```sql
CREATE TABLE library_environment (
    id          INTEGER PRIMARY KEY,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    era_kind    TEXT NOT NULL DEFAULT 'present' CHECK (era_kind IN ('present', 'past', 'future')),
    era_years   INTEGER,
    era_setting TEXT,
    atmosphere  TEXT,
    notes       TEXT,
    archived    BOOLEAN NOT NULL DEFAULT 0,
    origin_project_id   INTEGER REFERENCES project(id) ON DELETE SET NULL,
    origin_discovery_id TEXT,
    definition  JSON
);
CREATE INDEX idx_library_environment_created ON library_environment (created_at);
```

The head is the **current** profile. Every change that alters one of the seven profile fields, or the definition, adds a row to `library_environment_version` (Section 4.32) in the same transaction. A definition run **overwrites the profile fields it fills** (`description`, `atmosphere` and the era, from the definition) and never `name` or `notes`; a later lab edit **carries the definition forward** into its own version, so a hand edit does not lose it.

### 4.32 `library_environment_version`

*Added in PHASE-012 (migration `0032`) and extended by `0033` and, for `states`, `0037` (PHASE-017).* One **immutable snapshot of an environment's profile**, the same pattern as `library_character_version` (Section 4.27): `environment_versions.record_version_if_changed` adds the next `version` only when the profile differs from the newest one's (so saving the same form twice adds none), flushes and never commits. A stored row is never changed, except that `reference_image_id` is set when its canonical picture is chosen. What a version changed is **worked out on read**, never stored.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `environment_id` | INTEGER, FK → `library_environment.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3, … per environment. `UNIQUE (environment_id, version)` |
| `source` | TEXT | NOT NULL | `'manual'` | `ai` or `manual` (`CHECK`). `manual` for every change made in the lab. `ai` (PHASE-013) for version 1 of an environment the pipeline created from a discovered environment, and for a version a definition run writes |
| `created_at` | DATETIME | NOT NULL | now | |
| `profile` | JSON | NOT NULL | — | The seven profile fields as they were: `name`, `description`, `era_kind`, `era_years`, `era_setting`, `atmosphere`, `notes` (Section 5) |
| `reference_image_id` | INTEGER, FK → `lab_image.id` | NULL | — | The **canonical picture** of this version: the candidate the author chose, or the one picture the pipeline made, for this version's text. NULL until one is set, and always NULL on a version just added by an edit. `ON DELETE SET NULL` |
| `definition` | JSON | NULL | — | PHASE-013 (migration `0033`). The structured definition as the head held it when this version was written (Section 5). NULL for a version with none. A lab edit copies the head's definition forward unchanged |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | PHASE-013. The `define_environment` job that wrote this version. NULL for a manual version and for the first version of an environment the pipeline created. `ON DELETE SET NULL` |
| `inputs` | JSON | NULL | — | PHASE-013. The D-3 inputs of Section 2.1 the definition was made from: `project_id`, `discovery_id`, the story hash, the entry's hash and the artifacts read (the StoryBible, the list of environments and the scenes, each with its version). NULL for a version made by hand |
| `states` | JSON | NOT NULL | `'[]'` | PHASE-017 (migration `0037`). The pictures of the environment's named states as the version froze them: `[{"slug", "state_id", "reference_image_id"}]`, sorted by `slug`, only for a state that has a picture |
| `views` | JSON | NOT NULL | `'[]'` | PHASE-052 (migration `0059`). The pictures of the environment's views as the version froze them: `[{"slug", "view_id", "reference_image_id", "states": [{"slug", "state_id", "reference_image_id"}]}]`, sorted by `slug`, only for a view that has a picture; `states` (PHASE-053) are the view's pictures in the environment's named states. The master picture is `reference_image_id` of the version itself, never an entry here |

```sql
CREATE TABLE library_environment_version (
    id                 INTEGER PRIMARY KEY,
    environment_id     INTEGER NOT NULL REFERENCES library_environment(id) ON DELETE CASCADE,
    version            INTEGER NOT NULL,
    source             TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('ai', 'manual')),
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    profile            JSON NOT NULL,
    reference_image_id INTEGER REFERENCES lab_image(id) ON DELETE SET NULL,
    definition         JSON,
    job_id             INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs             JSON,
    states             JSON NOT NULL DEFAULT '[]',
    views              JSON NOT NULL DEFAULT '[]',
    UNIQUE (environment_id, version)
);
CREATE INDEX idx_library_environment_version_environment ON library_environment_version (environment_id);
```

`environment_versions.record_version_if_changed` compares the profile and the `definition`, and, when a definition run passes `inputs`, those too: the same text made from newer inputs (the story changed) is a new version, so the pinned version always says what it was made from. What a version changed (`created`, `profile`, `definition`, `states`) is worked out on read. A version also freezes the pictures of the states the environment has (`states`), so a lab edit made after a state's picture exists keeps it, and a version written for a state's picture carries the canonical `reference_image_id` forward (`record_version_if_changed(..., carry_picture=True)`, only when the profile and the definition equal the newest version's); no other writer carries a picture forward.

**A picture belongs to the version it was made for.** An edit never copies the picture forward: the new version starts with none and the older version keeps its own. A picture can be chosen or replaced only while the version is **not frozen**, and a version is frozen when **either** holds (`environment_references.is_frozen` and the "newest" check): (1) it is no longer the environment's newest version, or (2) **a project pins it and it already has a picture**. So a pipeline picture cannot be swapped under a project, and a pinned version with no picture yet can still be given one. (`environment_references.choose` and the start of a lab attempt both refuse a frozen version.) The "chosen" candidate of an attempt is not stored: it is the candidate whose picture is the version's `reference_image_id`.

### 4.33 `environment_reference`

*Added in PHASE-012 (migration `0032`).* One **attempt to make the canonical picture** of one version: a model writes a prompt, then four pictures are drawn. The attempt belongs to the version it was started for (`version_id`), which is always the environment's newest version at that moment. Pressing the button again adds another attempt; none is ever changed after it is `ready` or `failed`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `environment_id` | INTEGER, FK → `library_environment.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version_id` | INTEGER, FK → `library_environment_version.id` | NOT NULL | — | The version the picture is made for. `ON DELETE CASCADE` |
| `status` | TEXT | NOT NULL | `'writing_prompt'` | `writing_prompt`, `ready` or `failed` (`CHECK`). `ready` means the four pictures were started, not that they are finished: each candidate's own state is read live from its `lab_run` |
| `prompt` | TEXT | NULL | — | The image prompt the model wrote, set when it is written |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_environment_prompt` job. `ON DELETE SET NULL` |
| `error` | TEXT | NULL | — | Why the attempt failed, in words for the user |
| `project_id` | INTEGER, FK → `project.id` | NULL | — | PHASE-013 (migration `0033`). The project whose Environment Definition stage made this attempt. **A non-NULL `project_id` is what makes it a pipeline attempt**: it starts one candidate (a lab attempt starts four) and, once that picture is stored, the version takes it as its canonical picture itself (D-5). NULL for an attempt made in the lab. `ON DELETE SET NULL`, indexed |
| `discovery_id` | TEXT | NULL | — | PHASE-013. The slug id of the discovered environment in that project. With `project_id` it finds the `project_environment_link` |

```sql
CREATE TABLE environment_reference (
    id             INTEGER PRIMARY KEY,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    environment_id INTEGER NOT NULL REFERENCES library_environment(id) ON DELETE CASCADE,
    version_id     INTEGER NOT NULL REFERENCES library_environment_version(id) ON DELETE CASCADE,
    status         TEXT NOT NULL DEFAULT 'writing_prompt'
                   CHECK (status IN ('writing_prompt', 'ready', 'failed')),
    prompt         TEXT,
    prompt_job_id  INTEGER REFERENCES job(id) ON DELETE SET NULL,
    error          TEXT,
    project_id     INTEGER REFERENCES project(id) ON DELETE SET NULL,
    discovery_id   TEXT
);
CREATE INDEX idx_environment_reference_environment ON environment_reference (environment_id);
CREATE INDEX idx_environment_reference_project ON environment_reference (project_id);
```

An attempt is **frozen** when its version is no longer the environment's newest, **or** a project pins the version and it already has its picture (Section 4.32): this is worked out on read and not stored. The prompt of an attempt is written from **its own version's** frozen profile, not from the head, so a later edit never changes what a pinned version's picture was asked to show.

**Pipeline attempts.** A pipeline attempt reads as `ready` after its one candidate has been started. When that candidate's picture is stored (`jobs/generate_lab_image.py` calls `environment_references.on_candidate_image_stored`), the version's `reference_image_id` is set to it in the same step, if the version still has none. "Picture is `failed`" for a project is worked out on read from the attempt's own status and the jobs of its prompt and candidate (a `lab_image` job that fails leaves its `lab_run` `running`, so the job's status is the truth), and the author can press **Retry the picture**, which adds another attempt.

### 4.34 `environment_reference_candidate`

*Added in PHASE-012 (migration `0032`).* One of the **four candidate pictures** of an attempt. It holds nothing but the link to the text-to-image run: the run's status, error and picture are read live from `lab_run`, its `lab_image` and its job, the same way a character look's candidates are.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `reference_id` | INTEGER, FK → `environment_reference.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `lab_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The Qwen-Image text-to-image run (16:9, its own random seed). `ON DELETE SET NULL` |

```sql
CREATE TABLE environment_reference_candidate (
    id           INTEGER PRIMARY KEY,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reference_id INTEGER NOT NULL REFERENCES environment_reference(id) ON DELETE CASCADE,
    lab_run_id   INTEGER REFERENCES lab_run(id) ON DELETE SET NULL
);
CREATE INDEX idx_environment_reference_candidate_reference ON environment_reference_candidate (reference_id);
```

The candidates are also in the Image lab's history, as any run is. Choosing one does not copy it: the version points at its `lab_image`. A pipeline attempt (Section 4.33) has exactly one.

### 4.35 `project_environment_link`

*Added in PHASE-013 (migration `0033`).* The environment twin of `project_character_link` (Section 4.28). Links one of a story project's **discovered environments** (`environment_discovery.content`) to a **library environment** (Section 4.31) and **pins one version** of it (Section 4.32), so the Character Lab can change a place without silently changing a project. A row is found by `(project_id, discovery_id)`; `discovery_id` is the slug `id` of the discovered environment, the only thing that ties the link to the list, so a re-run of discovery that keeps an id keeps its link, a new id starts unlinked, and a link whose id has left the list is kept and reported as "not in the newest list". The rules are in `services/environment_links.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `discovery_id` | TEXT | NOT NULL | — | The discovered environment's slug `id` (`^[a-z][a-z0-9_]*$`, at most 48 characters) |
| `environment_id` | INTEGER, FK → `library_environment.id` | NOT NULL | — | The library environment that backs it. `ON DELETE CASCADE` (an environment is never deleted, only archived) |
| `pinned_version` | INTEGER | NOT NULL | — | The `library_environment_version.version` the project uses. A plain number, found by `(environment_id, pinned_version)`. **Never changed by a lab edit.** It moves when the pipeline writes a new version for this project (the definition is saved), when the entry is mapped to another environment (which pins that environment's newest version), and when the project adopts a version (PHASE-042; the version needs a picture) |
| `how` | TEXT | NOT NULL | — | `created`: the pipeline made the library environment from the discovery entry (`library_environment.origin_*` name this project). `mapped`: the user chose an existing environment (`CHECK`) |
| `provenance_version` | INTEGER | NULL | — | PHASE-042 (migration `0056`). The environment twin of `project_character_link.provenance_version`: the `library_environment_version.version` whose `inputs` stand for this project's own definition, set when the project adopts a version made by hand in the lab. NULL: the pinned version's own `inputs` are used |
| `discovery_version` | INTEGER | NOT NULL | — | The version of the discovered list (`environment_discovery.version`) the link was made from. Provenance only |
| `created_at` | DATETIME | NOT NULL | now | |
| `updated_at` | DATETIME | NOT NULL | now | Set by code when an entry is mapped to another environment or its pin moves |

```sql
CREATE TABLE project_environment_link (
    id                INTEGER PRIMARY KEY,
    project_id        INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    discovery_id      TEXT NOT NULL,
    environment_id    INTEGER NOT NULL REFERENCES library_environment(id) ON DELETE CASCADE,
    pinned_version    INTEGER NOT NULL,
    how               TEXT NOT NULL CHECK (how IN ('created', 'mapped')),
    discovery_version INTEGER NOT NULL,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    provenance_version INTEGER,
    CONSTRAINT uq_project_environment_link_discovery UNIQUE (project_id, discovery_id),
    CONSTRAINT uq_project_environment_link_environment UNIQUE (project_id, environment_id)
);
CREATE INDEX idx_project_environment_link_environment ON project_environment_link (environment_id);
```

`UNIQUE (project_id, discovery_id)`: a discovered environment is linked once. `UNIQUE (project_id, environment_id)`: a project uses a library environment for one discovered environment only, so "Apartment" and "Apartment at night" stay two environments. The two unique keys are named explicitly because both would otherwise get the name `uq_project_environment_link_project_id`.

**"A newer version is available"** is worked out on every read (`environment_links.LinkInfo.newer_version_available`): the environment's newest `library_environment_version.version` is higher than `pinned_version`. It is information only and is never stored (Section 2.1). "Used by projects" in the lab is the same table read from the other side (`GET /api/lab/environments/{id}/projects`, `environment_links.used_by`), and a version's "pinned by" list is the same rows grouped by `pinned_version`.

---

### 4.36 `scene_definition`

*Added in PHASE-014 (migration `0034`).* The Scene Definition stage's result (`Path_ahead.md` Section 16): one row per **version of one scene's definition**, written by the `define_scene` job. It has the provenance of the other story stages (Section 2.1): `source`, `job_id`, `version`, `inputs`, `created_at`. A scene's versions are numbered from 1 (`UNIQUE (project_id, scene_id, version)`), and a stored row is never changed: running a scene again adds the next version. `scene_id` is the slug `id` of the scene inside the project's newest `scene_discovery.content` and is the only thing that ties the row to the list, so a re-run of scene discovery that keeps an id keeps its definitions. It is not a foreign key. The rules are in `services/scene_definitions.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` (`^[a-z][a-z0-9_]*$`, at most 48 characters) |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this scene (the highest plus 1 when the job saves) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). Always `ai` until definitions can be edited (PHASE-037) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `define_scene` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the version was built from (Section 5, "The scene definition") |
| `content` | JSON | NOT NULL | — | The definition (Section 5, "The scene definition") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE scene_definition (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id    TEXT NOT NULL,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_scene_definition_project_id UNIQUE (project_id, scene_id, version)
);
CREATE INDEX idx_scene_definition_project_scene ON scene_definition (project_id, scene_id);
```

### 4.37 `scene_events`

*Added in PHASE-015 (migration `0035`).* The Event Extraction stage's result (`Path_ahead.md` Section 17): one row per **version of one scene's list of events**, written by the `extract_events` job. It has exactly the shape and provenance of `scene_definition` (Section 4.36): `source`, `job_id`, `version`, `inputs`, `created_at`. A scene's versions are numbered from 1 (`UNIQUE (project_id, scene_id, version)`), and a stored row is never changed: running a scene again adds the next version. `scene_id` is the slug `id` of the scene inside the project's newest `scene_discovery.content` and is not a foreign key. The rules are in `services/scene_events.py` and `services/event_extraction_writer.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this scene (the highest plus 1 when the job saves) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). Always `ai` until events can be edited (PHASE-037) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `extract_events` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the version was built from (Section 5, "The scene events") |
| `content` | JSON | NOT NULL | — | The events and the uncovered text (Section 5, "The scene events") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE scene_events (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id    TEXT NOT NULL,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_scene_events_project_id UNIQUE (project_id, scene_id, version)
);
CREATE INDEX idx_scene_events_project_scene ON scene_events (project_id, scene_id);
```

---

### 4.38 `character_named_look`

*Added in PHASE-016 (migration `0036`).* A **named look of a library character** ("night clothes", "wet from the rain"). **Decision Q-2 (owner, 2026-10-21): a named look is a new record that points at a look**, so `character_look` (one image-making attempt, Section 4.23) is not changed. The character's canonical look is the implicit **`default`** and has **no row**. The table belongs to the **library character, not to one of its versions**: any project that links the character sees the same named looks, and creating one adds no `library_character_version` and moves no pin (PHASE-017 does that when its pictures exist: Section 4.23, `named_look_id`). Rows are written by the `resolve_looks_states` job (Section 4.40) in the transaction that saves the resolution; nothing edits a row in this phase. The rules are in `services/look_state_resolution.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `character_id` | INTEGER, FK → `library_character.id` | NOT NULL | — | The library character. `ON DELETE CASCADE` |
| `slug` | TEXT | NOT NULL | — | The look's id, `^[a-z][a-z0-9_]{0,39}$`, unique for the character (`UNIQUE (character_id, slug)`). `CHECK (slug <> 'default')` |
| `name` | TEXT | NOT NULL | — | A short name for people to read (up to 60 characters) |
| `description` | TEXT | NOT NULL | — | One line saying what the look is (up to 300 characters) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). Always `ai` in this phase |
| `origin_project_id` | INTEGER, FK → `project.id` | NULL | — | The project whose resolution created it. `ON DELETE SET NULL` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `resolve_looks_states` job that created it. `ON DELETE SET NULL` |
| `look_id` | INTEGER, FK → `character_look.id` | NULL | — | The look that holds its pictures. NULL until its five pictures exist; set by PHASE-017 (`character_looks._finish_named_look`) to the newest attempt that finished. `ON DELETE SET NULL` |
| `created_at` | DATETIME | NOT NULL | now | |
| `note` | TEXT | NULL | — | Migration `0083`. A short text (at most 120 characters) that helps pick the outfit when a project is made. NULL when there is none |
| `deleted_at` | DATETIME | NULL | — | Migration `0083`. Set when the author deletes the outfit. The row stays; the outfit is no longer listed, offered, resolved to or frozen into a new version of the character. Its slug stays taken. NULL for an outfit in use |
| `updated_at` | DATETIME | NULL | — | Migration `0083`. When the author last edited the name, note or description. NULL until then |

```sql
CREATE TABLE character_named_look (
    id                INTEGER PRIMARY KEY,
    character_id      INTEGER NOT NULL REFERENCES library_character(id) ON DELETE CASCADE,
    slug              TEXT NOT NULL CHECK (slug <> 'default'),
    name              TEXT NOT NULL,
    description       TEXT NOT NULL,
    source            TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    origin_project_id INTEGER REFERENCES project(id) ON DELETE SET NULL,
    job_id            INTEGER REFERENCES job(id) ON DELETE SET NULL,
    look_id           INTEGER REFERENCES character_look(id) ON DELETE SET NULL,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    note              TEXT,
    deleted_at        DATETIME,
    updated_at        DATETIME,
    CONSTRAINT uq_character_named_look_character_id UNIQUE (character_id, slug)
);
```

---

### 4.39 `environment_state`

*Added in PHASE-016 (migration `0036`).* The same for environments: a **named state of a library environment** ("night", "after the storm"). The environment's canonical reference is the implicit **`default`** and has no row. It belongs to the library environment, not to one of its versions, and is written by the same job. Its picture link is `reference_image_id` (a `lab_image`), NULL until PHASE-017 stores the picture (migration `0037` also added `lab_run_id` and `inputs`).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `environment_id` | INTEGER, FK → `library_environment.id` | NOT NULL | — | The library environment. `ON DELETE CASCADE` |
| `slug` | TEXT | NOT NULL | — | The state's id, same pattern as `character_named_look.slug`; `UNIQUE (environment_id, slug)`; `CHECK (slug <> 'default')` |
| `name` | TEXT | NOT NULL | — | Up to 60 characters |
| `description` | TEXT | NOT NULL | — | Up to 300 characters |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `origin_project_id` | INTEGER, FK → `project.id` | NULL | — | `ON DELETE SET NULL` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | `ON DELETE SET NULL` |
| `reference_image_id` | INTEGER, FK → `lab_image.id` | NULL | — | The state's picture. NULL until it is stored (PHASE-017, `look_state_images.on_state_image_stored`). `ON DELETE SET NULL` |
| `lab_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | PHASE-017 (migration `0037`). The edit run (16:9, an edit of the pinned version's canonical picture) that makes the picture. NULL until a picture is started; pressing the button again after a failure replaces it. `ON DELETE SET NULL` (named `fk_environment_state_lab_run_id_lab_run`) |
| `inputs` | JSON | NULL | — | PHASE-017. What the picture was made from: `{"project_id", "discovery_id", "slug", "source_version", "source_image_id", "resolution_version", "environment_version"}`. It also says which project's link to move when the picture is stored |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE environment_state (
    id                 INTEGER PRIMARY KEY,
    environment_id     INTEGER NOT NULL REFERENCES library_environment(id) ON DELETE CASCADE,
    slug               TEXT NOT NULL CHECK (slug <> 'default'),
    name               TEXT NOT NULL,
    description        TEXT NOT NULL,
    source             TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    origin_project_id  INTEGER REFERENCES project(id) ON DELETE SET NULL,
    job_id             INTEGER REFERENCES job(id) ON DELETE SET NULL,
    reference_image_id INTEGER REFERENCES lab_image(id) ON DELETE SET NULL,
    lab_run_id         INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    inputs             JSON,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_environment_state_environment_id UNIQUE (environment_id, slug)
);
```

---

### 4.40 `look_state_resolution`

*Added in PHASE-016 (migration `0036`).* The Look and Environment-State Resolution stage's result: one row per **version of the project's resolution**, written by the `resolve_looks_states` job. It follows Section 2.1 (`source`, `job_id`, `version`, `inputs`, immutable) and, unlike the scene tables, is one per **project**, so versions are numbered `UNIQUE (project_id, version)`. Running again adds the next version. The rules are in `services/look_state_resolution.py` and `services/look_state_resolution_writer.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... (the highest plus 1 when the job saves) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). Always `ai` in this phase |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `resolve_looks_states` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the version was built from (Section 5, "The look and state resolution") |
| `content` | JSON | NOT NULL | — | What every scene's requests resolved to (Section 5) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE look_state_resolution (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_look_state_resolution_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_look_state_resolution_project ON look_state_resolution (project_id);
```

---

### 4.41 `speech_units`

*Added in PHASE-018 (migration `0038`).* The Speech Planning stage's result (`Path_ahead.md` Section 19): one row per **version of one scene's plan of speech units**. It has the shape and provenance of `scene_events` (Section 4.37): `source`, `job_id`, `version`, `inputs`, `created_at`. A scene's versions are numbered from 1 (`UNIQUE (project_id, scene_id, version)`), and a stored row is never changed: planning a scene again adds the next version. `scene_id` is the slug `id` of the scene inside the project's newest `scene_discovery.content` and is not a foreign key. **There is no job**: the plan is made by code inside the request, so `job_id` is NULL. The rules are in `services/speech_units.py` and `services/speech_unit_planner.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this scene (the highest plus 1 when planned) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). Always `ai` until units can be edited (PHASE-037) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | Always NULL (no job). `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | The events and the rules the plan was made from (Section 5, "The speech units") |
| `content` | JSON | NOT NULL | — | The units and the warnings (Section 5, "The speech units") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE speech_units (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id    TEXT NOT NULL,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_speech_units_project_id UNIQUE (project_id, scene_id, version)
);
CREATE INDEX idx_speech_units_project_scene ON speech_units (project_id, scene_id);
```

---

### 4.42 `speech_unit_audio`

*Added in PHASE-019 (migration `0039`).* The Speech stage's result (`Path_ahead.md` Sections 20 and 21): one row per **speech made, or being made, for one speech unit**. `synthesize_speech_unit` writes the row's file and measured length in the same transaction that finishes its job, so a finished job always has a stored speech. The file is stored under the project's folder in `media/`. `scene_id` and `unit_id` say which unit of which scene the speech was made for, but **the key is `audio_key`**, a hash of the text, the voice, the mode and the instruction: a re-plan renumbers the unit ids, and audio is found by its key, so a unit that did not change keeps its audio (and two lines with the same text in the same voice share one). A speech made again adds a row. The rules are in `services/speech_synthesis.py`.

*Changed in FLOW-003 (migration `0077`).* A continuous explainer (`project.voice_track`) speaks each **scene** as one **take**, which is a row with `kind = 'take'` and no `unit_id`: its `text` is the scene's unit texts joined with one space, its `mode` is `direction`, its `instruction` is the project's presenter delivery, and its `audio_key` also records that it is a take, so it never equals a unit's key. A take is found, and is out of date, by the same rules as a unit's, with the scene instead of the unit.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `unit_id` | TEXT | NULL | — | The unit's id in the plan it was made from (`su_1`, ...). NULL for a take |
| `kind` | TEXT | NOT NULL | — | `narration`, `dialogue` or `take` (`CHECK`) |
| `speaker_id` | TEXT | NULL | — | The discovered character's slug id; NULL for narration and for a take |
| `text` | TEXT | NOT NULL | — | The text that was spoken, as it was when the speech was queued |
| `mode` | TEXT | NOT NULL | — | `clone` (no delivery emotion) or `direction` (steered by `instruction`); `recorded` (REC-002, migration `0092`) for a take a person recorded, with `voice_id` and `instruction` NULL (`CHECK`) |
| `instruction` | TEXT | NULL | — | What steered a `direction` speech, written from the unit's emotion |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The saved voice that spoke it. `ON DELETE SET NULL` |
| `audio_key` | TEXT | NOT NULL | — | SHA-256 of `{text, voice_id, mode, instruction}` (of `{take: true, text, voice_id, mode, instruction}` for a take) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `synthesize_speech_unit` job. `ON DELETE SET NULL` |
| `path` | TEXT | NULL | — | The stored WAV, relative to `media/`. NULL until the job has stored it |
| `size_bytes` | INTEGER | NULL | — | Set with `path` |
| `sha256` | TEXT | NULL | — | Set with `path` |
| `duration_s` | FLOAT | NULL | — | The length **measured** with ffprobe. Set with `path` |
| `sample_rate` | INTEGER | NULL | — | Set with `path` |
| `inputs` | JSON | NOT NULL | — | The plan and the voice it was made from (Section 5, "The speech unit audio") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE speech_unit_audio (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id    TEXT NOT NULL,
    unit_id     TEXT,
    kind        TEXT NOT NULL CHECK (kind IN ('narration', 'dialogue', 'take')),
    speaker_id  TEXT,
    text        TEXT NOT NULL,
    mode        TEXT NOT NULL CHECK (mode IN ('clone', 'direction', 'recorded')),
    instruction TEXT,
    voice_id    INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    audio_key   TEXT NOT NULL,
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    path        TEXT,
    size_bytes  INTEGER,
    sha256      TEXT,
    duration_s  FLOAT,
    sample_rate INTEGER,
    inputs      JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_speech_unit_audio_project_key ON speech_unit_audio (project_id, audio_key);
CREATE INDEX idx_speech_unit_audio_project_scene ON speech_unit_audio (project_id, scene_id);
```

---

### 4.43 `shot_plan`

*Added in PHASE-020 (migration `0040`).* The Shot Planning stage's result (`Path_ahead.md` Sections 22, 23 and 39): one row per **version of one scene's list of shot skeletons**. It has the shape and provenance of `scene_events` (Section 4.37): `source`, `job_id`, `version`, `inputs`, `created_at`. A scene's versions are numbered from 1 (`UNIQUE (project_id, scene_id, version)`), and a stored row is never changed: planning a scene again adds the next version. `scene_id` is the slug `id` of the scene inside the project's newest `scene_discovery.content` and is not a foreign key. The row is written by `services/shot_plans.save_shot_plan` in the same transaction that finishes its `plan_shots` job. The rules are in `services/shot_plans.py` and `services/shot_planning_writer.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this scene (the highest plus 1 when saved) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). `manual` when the user edited the shots (PHASE-038) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `plan_shots` job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the plan was made from (Section 5, "The shot plan") |
| `content` | JSON | NOT NULL | — | `{scene_id, shots}` (Section 5, "The shot plan") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_plan (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id    TEXT NOT NULL,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shot_plan_project_id UNIQUE (project_id, scene_id, version)
);
CREATE INDEX idx_shot_plan_project_scene ON shot_plan (project_id, scene_id);
```

### 4.44 `shot_definition`

*Added in PHASE-022 (migration `0041`).* The Shot Definition stage's result (`Path_ahead.md` Sections 26 and 27): one row per **version of one shot's cinematic specification**. It has the shape and provenance of `shot_plan` (Section 4.43): `source`, `job_id`, `version`, `inputs`, `created_at`. A shot's versions are numbered from 1 (`UNIQUE (project_id, scene_id, shot_id, version)`), and a stored row is never changed: defining a shot again adds the next version. `scene_id` is the slug `id` of the scene and `shot_id` the shot's id inside that scene's shot plan (`shot_1`, ...); neither is a foreign key. `shot_plan_id` names the plan row the shot was read from. The row is written by `services/shot_definitions.save_shot_definition` in the same transaction that finishes its `define_shot` job. The rules are in `services/shot_definitions.py` and `services/shot_definition_writer.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's shot plan |
| `shot_plan_id` | INTEGER, FK → `shot_plan.id` | NULL | — | The plan row the shot was defined from. `ON DELETE SET NULL` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this shot (the highest plus 1 when saved) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). `manual` when the user edited the specification (PHASE-038) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `define_shot` job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the specification was made from (Section 5, "The shot definition") |
| `content` | JSON | NOT NULL | — | The specification (Section 5, "The shot definition") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_definition (
    id            INTEGER PRIMARY KEY,
    project_id    INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id      TEXT NOT NULL,
    shot_id       TEXT NOT NULL,
    shot_plan_id  INTEGER REFERENCES shot_plan(id) ON DELETE SET NULL,
    version       INTEGER NOT NULL,
    source        TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id        INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs        JSON NOT NULL,
    content       JSON NOT NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shot_definition_project_id UNIQUE (project_id, scene_id, shot_id, version)
);
CREATE INDEX idx_shot_definition_project_scene ON shot_definition (project_id, scene_id);
```

### 4.45 `shot_continuity_check`

*Added in PHASE-023 (migration `0042`).* The continuity check's result (`Path_ahead.md` Section 26, "Shot continuity"): one row per **check of one scene's shots**. It has the shape and provenance of `shot_plan` (Section 4.43): `source`, `job_id`, `version`, `inputs`, `created_at`. A scene's checks are numbered from 1 (`UNIQUE (project_id, scene_id, version)`), and a stored row is never changed: checking again adds the next version. `scene_id` is the slug `id` of the scene (not a foreign key). `shot_plan_id` names the plan row the checked shots belong to. `round` is how many waves of cut repairs for continuity came before this check: 0 for a check after a definition the user made or a button the user pressed (**Fix this cut** included), and the round of the repairs when the check followed them. The row is written by `services/shot_continuity.save_check` in the same transaction that finishes its `check_shot_continuity` job. The rules are in `services/shot_continuity.py` and `services/shot_continuity_writer.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `shot_plan_id` | INTEGER, FK → `shot_plan.id` | NULL | — | The plan row the checked shots belong to. `ON DELETE SET NULL` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this scene (the highest plus 1 when saved) |
| `round` | INTEGER | NOT NULL | — | How many waves of cut repairs for continuity came before this check |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). Always `ai` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `check_shot_continuity` job that wrote it. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the check was made from (Section 5, "The shot continuity check") |
| `content` | JSON | NOT NULL | — | The verdict (Section 5, "The shot continuity check") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_continuity_check (
    id            INTEGER PRIMARY KEY,
    project_id    INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id      TEXT NOT NULL,
    shot_plan_id  INTEGER REFERENCES shot_plan(id) ON DELETE SET NULL,
    version       INTEGER NOT NULL,
    round         INTEGER NOT NULL,
    source        TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id        INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs        JSON NOT NULL,
    content       JSON NOT NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shot_continuity_check_project_id UNIQUE (project_id, scene_id, version)
);
CREATE INDEX idx_shot_continuity_check_project_scene ON shot_continuity_check (project_id, scene_id);
```

### 4.46 `shot_reference_manifest`

*Added in PHASE-024 (migration `0043`).* The reference manifest of a shot (`Path_ahead.md` Section 28): one row per **selection of one shot's reference pictures**. It has the shape and provenance of `shot_definition` (Section 4.44): `source`, `job_id`, `version`, `inputs`, `created_at`. A shot's manifests are numbered from 1 (`UNIQUE (project_id, scene_id, shot_id, version)`), and a stored row is never changed: choosing again adds the next version. `scene_id` is the slug `id` of the scene and `shot_id` the shot's id in the scene's shot plan (neither is a foreign key). `shot_definition_id` names the specification row the pictures were chosen for. `source` is `ai`, or `manual` when the user chose the pictures (PHASE-038; `PUT .../shot-references/{scene_id}/{shot_id}` with the picture ids in order, from 1 to 9, each from the shot's catalog and none twice, with no job and `method = "manual"`). **Two methods make an `ai` row** (the `reference_selection_method` setting, PHASE-033): the fixed rule writes it in the request (or right after a `define_shot` job has committed) with **no job**, so `job_id` is NULL; the language model's choice is made by a `select_shot_references` job that writes it in the transaction that finishes the job, so `job_id` is that job (the fallback to the fixed rule inside that job also records it). The rule is in `services/reference_selection.py`, the model's request and its checks in `services/reference_selection_writer.py`, and the catalog and storage in `services/shot_references.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's shot plan |
| `shot_definition_id` | INTEGER, FK → `shot_definition.id` | NULL | — | The specification the pictures were chosen for. `ON DELETE SET NULL` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this shot (the highest plus 1 when saved) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). `manual` when the user chose the pictures (PHASE-038) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `select_shot_references` job that chose it (PHASE-033). NULL for the fixed rule and for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the selection was made from (Section 5, "The shot reference manifest") |
| `content` | JSON | NOT NULL | — | The manifest (Section 5, "The shot reference manifest") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_reference_manifest (
    id                  INTEGER PRIMARY KEY,
    project_id          INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id            TEXT NOT NULL,
    shot_id             TEXT NOT NULL,
    shot_definition_id  INTEGER REFERENCES shot_definition(id) ON DELETE SET NULL,
    version             INTEGER NOT NULL,
    source              TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id              INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs              JSON NOT NULL,
    content             JSON NOT NULL,
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shot_reference_manifest_project_id UNIQUE (project_id, scene_id, shot_id, version)
);
CREATE INDEX idx_shot_reference_manifest_project_scene ON shot_reference_manifest (project_id, scene_id);
```

### 4.47 `generation_request`

*Added in PHASE-025 (migration `0044`).* The generation request of a shot (`Path_ahead.md` Section 29): one row per **planning of one shot's request to the video model**. It has the shape and provenance of `shot_reference_manifest` (Section 4.46): `source`, `job_id`, `version`, `inputs`, `created_at`. A shot's requests are numbered from 1 (`UNIQUE (project_id, scene_id, shot_id, version)`), and a stored row is never changed: planning again adds the next version. `scene_id` is the slug `id` of the scene and `shot_id` the shot's id in the scene's shot plan (neither is a foreign key). `shot_reference_manifest_id` names the manifest row the request was planned from. There is **no job**: the row is written by `services/generation_requests` in the request (or right after a manifest is chosen), so `job_id` is always NULL for now and `source` is always `ai`. The rule is in `services/generation_planner.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's shot plan |
| `shot_reference_manifest_id` | INTEGER, FK → `shot_reference_manifest.id` | NULL | — | The manifest the request was planned from. `ON DELETE SET NULL` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this shot (the highest plus 1 when saved) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). Always `ai` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | Always NULL for now. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the request was planned from (Section 5, "The generation request") |
| `content` | JSON | NOT NULL | — | The request (Section 5, "The generation request") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE generation_request (
    id                          INTEGER PRIMARY KEY,
    project_id                  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id                    TEXT NOT NULL,
    shot_id                     TEXT NOT NULL,
    shot_reference_manifest_id  INTEGER REFERENCES shot_reference_manifest(id) ON DELETE SET NULL,
    version                     INTEGER NOT NULL,
    source                      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id                      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs                      JSON NOT NULL,
    content                     JSON NOT NULL,
    created_at                  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_generation_request_project_id UNIQUE (project_id, scene_id, shot_id, version)
);
CREATE INDEX idx_generation_request_project_scene ON generation_request (project_id, scene_id);
```

### 4.48 `shot_prompt`

*Added in PHASE-026 (migration `0046`).* The compiled H3 prompt of a shot (`Path_ahead.md` Section 30): one row per **compilation of one shot's prompt**. It has the shape and provenance of `generation_request` (Section 4.47): `source`, `job_id`, `version`, `inputs`, `created_at`. A shot's prompts are numbered from 1 (`UNIQUE (project_id, scene_id, shot_id, version)`), and a stored row is never changed: compiling again adds the next version. `scene_id` is the slug `id` of the scene and `shot_id` the shot's id in the scene's shot plan (neither is a foreign key). `generation_request_id` names the request row the prompt was compiled for. The row is written by `services/shot_prompts.save_shot_prompt` in the same transaction that marks its `compile_shot_prompt` job succeeded, so `job_id` is set and `source` is `ai`; a prompt the user edited (PHASE-038, `PUT .../shot-prompts/{scene_id}/{shot_id}` with the pieces) is a row with `source = 'manual'` and `job_id` NULL, whose text code rebuilds from the edited pieces.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's shot plan |
| `generation_request_id` | INTEGER, FK → `generation_request.id` | NULL | — | The request the prompt was compiled for. `ON DELETE SET NULL` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this shot (the highest plus 1 when saved) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`). `manual` when the user edited the pieces (PHASE-038) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `compile_shot_prompt` job that made it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the prompt was compiled from (Section 5, "The shot prompt") |
| `content` | JSON | NOT NULL | — | The prompt (Section 5, "The shot prompt") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_prompt (
    id                     INTEGER PRIMARY KEY,
    project_id             INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id               TEXT NOT NULL,
    shot_id                TEXT NOT NULL,
    generation_request_id  INTEGER REFERENCES generation_request(id) ON DELETE SET NULL,
    version                INTEGER NOT NULL,
    source                 TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id                 INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs                 JSON NOT NULL,
    content                JSON NOT NULL,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shot_prompt_project_id UNIQUE (project_id, scene_id, shot_id, version)
);
CREATE INDEX idx_shot_prompt_project_scene ON shot_prompt (project_id, scene_id);
```

### 4.49 `shot_take`

*Added in PHASE-027 (migration `0047`).* One take of a shot (`Path_ahead.md` Section 31): one row per **run of the video model for one shot**. `scene_id` is the slug `id` of the scene and `shot_id` the shot's id in the scene's shot plan (neither is a foreign key). A shot's takes are numbered from 1 (`UNIQUE (project_id, scene_id, shot_id, take_number)`). The row is added when the job is queued (by `services/shot_takes._queue`, in the same transaction as the job) and `path`, `size_bytes`, `sha256`, `width`, `height`, `frame_count`, `duration_s` and `audio` are NULL until the job finishes: `jobs/generate_shot.py` fills them in, and sets `selected_at`, in the transaction that marks the job succeeded. A take whose job failed or was cancelled keeps NULL there and reads as `failed`. Stored clips are never deleted. It follows the provenance convention of Section 2.1 in this shape: `shot_prompt_id`, `generation_request_id`, `job_id`, `seed` and `inputs`. A stored take is never changed, except that `selected_at` is set again each time the user selects it.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's shot plan |
| `take_number` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this shot (the highest plus 1 when queued) |
| `shot_prompt_id` | INTEGER, FK → `shot_prompt.id` | NULL | — | The prompt the clip was generated from. `ON DELETE SET NULL` |
| `generation_request_id` | INTEGER, FK → `generation_request.id` | NULL | — | The request the clip was generated from. `ON DELETE SET NULL` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `generate_shot` job that makes it. `ON DELETE SET NULL` |
| `seed` | INTEGER | NOT NULL | — | The seed sent. A new random one for every take |
| `inputs` | JSON | NOT NULL | — | What the take was made from (Section 5, "The shot take") |
| `path` | TEXT | NULL | — | The clip, under the project's media folder (`media/{project_id}/...mp4`). NULL until ready |
| `size_bytes` | INTEGER | NULL | — | |
| `sha256` | TEXT | NULL | — | |
| `width`, `height` | INTEGER | NULL | — | Measured with ffprobe |
| `frame_count` | INTEGER | NULL | — | Measured with ffprobe. A clip is not trimmed here (the render trims it, D-9) |
| `duration_s` | FLOAT | NULL | — | Measured with ffprobe |
| `audio` | JSON | NULL | — | `{codec, sample_rate, channels}` of the clip's audio stream, or NULL when it has none |
| `validation` | JSON | NULL | — | The technical check of the clip (PHASE-029, shape in Section 5, "The shot take"). NULL: not checked; such a take is never selected by itself, never selectable and never rendered |
| `dialogue_check` | JSON | NULL | — | The speech-recognition check of the shot's dialogue (PHASE-031, shape in Section 5, "The shot take"). NULL: not checked, and always NULL for a take whose shot has no dialogue. A take with dialogue is selected, selectable and rendered only when this passed too **SCN-009:** also written for a take of a shot with no dialogue made after the phase (`inputs.silent_check`), where it checks that nobody speaks; a check with `report_only` never decides the selection |
| `selected_at` | DATETIME | NULL | — | When the take was last chosen: set when the job finishes **if the take passed its check (and, with no dialogue, at once; with dialogue, when its dialogue check passes)**, and again when the user selects a take that passed |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_take (
    id                     INTEGER PRIMARY KEY,
    project_id             INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id               TEXT NOT NULL,
    shot_id                TEXT NOT NULL,
    take_number            INTEGER NOT NULL,
    shot_prompt_id         INTEGER REFERENCES shot_prompt(id) ON DELETE SET NULL,
    generation_request_id  INTEGER REFERENCES generation_request(id) ON DELETE SET NULL,
    job_id                 INTEGER REFERENCES job(id) ON DELETE SET NULL,
    seed                   INTEGER NOT NULL,
    inputs                 JSON NOT NULL,
    path                   TEXT,
    size_bytes             INTEGER,
    sha256                 TEXT,
    width                  INTEGER,
    height                 INTEGER,
    frame_count            INTEGER,
    duration_s             FLOAT,
    audio                  JSON,
    selected_at            DATETIME,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shot_take_project_id UNIQUE (project_id, scene_id, shot_id, take_number)
);
CREATE INDEX idx_shot_take_project_scene ON shot_take (project_id, scene_id);
```

### 4.50 `story_render`

*Added in PHASE-028 (migration `0048`).* One finished story video (`Path_ahead.md` Section 32): the selected clip of every shot, trimmed to its shot, with the narration on top, joined into one MP4 (H.264 and AAC at the project's `fps`, `out_width` and `out_height`). Renders are numbered per project (`UNIQUE (project_id, render_number)`) and are never changed or deleted; a newer render does not replace an older one. **A row exists only for a render that succeeded:** `jobs/render_story.py` adds it in the transaction that marks the job succeeded (`services/story_renders.save_story_render`, which numbers it), so a failed or cancelled job leaves no row and its temporary files are discarded. The video file is stored under `media/{project_id}/` and has no `asset` row. It follows the provenance convention of Section 2.1 with `job_id` and `inputs`. **Out of date is computed on read:** the scenes that were rendered, their shot plans, or any shot's selected take differ from `inputs` (Section 5, "The story render").

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `render_number` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this project (the highest plus 1) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `render_story` job that made it. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | The timeline the render was made from (Section 5, "The story render") |
| `levels` | JSON | NOT NULL | — | What was measured and changed per shot and for the narration (Section 5) |
| `path` | TEXT | NOT NULL | — | The video, under the project's media folder (`media/{project_id}/...mp4`) |
| `size_bytes` | INTEGER | NOT NULL | — | |
| `sha256` | TEXT | NOT NULL | — | |
| `width`, `height` | INTEGER | NULL | — | Measured with ffprobe |
| `frame_count` | INTEGER | NULL | — | Measured with ffprobe; equals `inputs.total_frames` (the job checks it) |
| `duration_s` | FLOAT | NULL | — | Measured with ffprobe |
| `audio` | JSON | NULL | — | `{codec, sample_rate, channels}` of the audio stream |
| `created_at` | DATETIME | NOT NULL | now | |

*Changed in MUSIC-012 (migration `0071`; no column changed).* `inputs` is now timeline **version 2** and `levels` gains `music` and `master` (Section 5, "The story render"). **Out of date** has more reasons: another music placement is current (or the placement is out of date), the music or the ambience switch changed, or a mix or loudness setting changed. A render made as version 1 keeps its old shape and is read with `.get`; it is not marked out of date for the loudness step it never had.

```sql
CREATE TABLE story_render (
    id             INTEGER PRIMARY KEY,
    project_id     INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    render_number  INTEGER NOT NULL,
    job_id         INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs         JSON NOT NULL,
    levels         JSON NOT NULL,
    path           TEXT NOT NULL,
    size_bytes     INTEGER NOT NULL,
    sha256         TEXT NOT NULL,
    width          INTEGER,
    height         INTEGER,
    frame_count    INTEGER,
    duration_s     FLOAT,
    audio          JSON,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_story_render_project_id UNIQUE (project_id, render_number)
);
CREATE INDEX idx_story_render_project ON story_render (project_id);
```

### 4.51 `scene_staging`

*Added in PHASE-051 (migration `0058`).* One row per **version of one scene's staging** (`Path_ahead.md` Section 46): where each character of the scene stands in the place, which way they face, which side of the screen they appear on and which side of the place is behind them, plus the axis of the main conversation, the side seen behind the group and the moves that change a placement. It has the shape and provenance of `scene_definition` (Section 4.36): `source`, `job_id`, `version`, `inputs`, `created_at`, and a stored row is never changed. `scene_id` is the slug `id` of the scene (not a foreign key). Written by `services/scene_staging.save_staging` in the same transaction that finishes its `stage_scene` job, or by the user's edit (`source = 'manual'`). The rules are in `services/scene_staging.py` and `services/scene_staging_writer.py`. A shot reads the placements at its first event (`scene_staging_writer.staging_at`).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug `id` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this scene. `UNIQUE (project_id, scene_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `stage_scene` job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | The story hash and the artifacts read: the StoryBible, the scene's definition, its events and the environment's definition (Section 5, "The scene staging") |
| `content` | JSON | NOT NULL | — | The staging (Section 5, "The scene staging") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE scene_staging (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id    TEXT NOT NULL,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, scene_id, version)
);
CREATE INDEX idx_scene_staging_project_scene ON scene_staging (project_id, scene_id);
```

### 4.52 `environment_view`

*Added in PHASE-052 (migration `0059`).* A **named view of a library environment**: the place seen from another direction than its master picture, for example "the wall behind the stove". Like a state (Section 4.39) it belongs to the library environment and not to one version: creating one adds no version and moves no pin until its picture is stored, and then `environment_versions.record_version_if_changed` freezes it into the next version's `views` (Section 4.32). The master picture is the implicit view `establishing` and has no row (`CHECK (slug <> 'establishing')`). A view's picture is a **Qwen edit of the master picture** (`reference_image_id`, made by the lab run `lab_run_id`); a `behind` view is edited from the master and the left and right views of its plan. The edit prompt (`prompt`) is written per view by a `write_environment_view_prompt` job (`prompt_job_id`). A picture is out of date when `inputs.source_image_id` is no longer the pinned master (worked out on read).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `environment_id` | INTEGER, FK → `library_environment.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `slug` | TEXT | NOT NULL | — | The view's id, unique for the environment (`UNIQUE (environment_id, slug)`); never `establishing` |
| `name` | TEXT | NOT NULL | — | Shown to the user |
| `side` | TEXT | NOT NULL | — | Relative to the master picture: `ahead`, `left`, `right` or `behind` (`CHECK`) |
| `framing` | TEXT | NOT NULL | — | `wide`, `medium` or `close` (`CHECK`) |
| `zone` | TEXT | NULL | — | The id of the zone of the spatial plan the view looks at, when it looks at one |
| `description` | TEXT | NOT NULL | — | What the view shows |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `origin_project_id` | INTEGER, FK → `project.id` | NULL | — | The project whose plan made the view. `ON DELETE SET NULL` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `plan_environment_views` job that planned it. `ON DELETE SET NULL` |
| `prompt` | TEXT | NULL | — | The written edit prompt |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_environment_view_prompt` job that wrote it. `ON DELETE SET NULL` |
| `reference_image_id` | INTEGER, FK → `lab_image.id` | NULL | — | The view's picture, once stored. `ON DELETE SET NULL` |
| `lab_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The Qwen edit run that made it. `ON DELETE SET NULL` |
| `inputs` | JSON | NULL | — | `{"project_id", "discovery_id", "master_version", "source_image_id", "plan_version"}`; NULL for a view made by hand |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE environment_view (
    id                 INTEGER PRIMARY KEY,
    environment_id     INTEGER NOT NULL REFERENCES library_environment(id) ON DELETE CASCADE,
    slug               TEXT NOT NULL,
    name               TEXT NOT NULL,
    side               TEXT NOT NULL CHECK (side IN ('ahead', 'left', 'right', 'behind')),
    framing            TEXT NOT NULL CHECK (framing IN ('wide', 'medium', 'close')),
    zone               TEXT,
    description        TEXT NOT NULL,
    source             TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    origin_project_id  INTEGER REFERENCES project(id) ON DELETE SET NULL,
    job_id             INTEGER REFERENCES job(id) ON DELETE SET NULL,
    prompt             TEXT,
    prompt_job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    reference_image_id INTEGER REFERENCES lab_image(id) ON DELETE SET NULL,
    lab_run_id         INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    inputs             JSON,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (slug <> 'establishing'),
    UNIQUE (environment_id, slug)
);
```

### 4.53 `environment_view_plan`

*Added in PHASE-052 (migration `0059`).* One row per **version of the plan of the views one environment needs in one project**: which views the environment has for the project's scenes (new ones and library ones reused) and, for every scene, which views cover each side that is behind a character and the group. It has the shape and provenance of `scene_staging` (Section 4.51). `discovery_id` is the slug `id` of the environment in the project's `environment_discovery` (not a foreign key). Written by `services/environment_views.save_plan` in the same transaction that finishes its `plan_environment_views` job, or by the user's edit. A plan is out of date when a staging row it was built from, the environment's definition or the pinned master picture changed (worked out on read). A shot reads the plan to know which views may stand behind each character.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `discovery_id` | TEXT | NOT NULL | — | The environment's slug `id` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this environment in this project. `UNIQUE (project_id, discovery_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `plan_environment_views` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | The artifacts read: each staging row of a scene that uses the place, and the environment's definition (Section 5, "The environment view plan") |
| `content` | JSON | NOT NULL | — | The plan (Section 5, "The environment view plan") |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE environment_view_plan (
    id            INTEGER PRIMARY KEY,
    project_id    INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    discovery_id  TEXT NOT NULL,
    version       INTEGER NOT NULL,
    source        TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id        INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs        JSON NOT NULL,
    content       JSON NOT NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, discovery_id, version)
);
CREATE INDEX idx_environment_view_plan_project_discovery ON environment_view_plan (project_id, discovery_id);
```

### 4.54 `environment_view_state`

*Added in PHASE-053 (migration `0060`).* The **picture of one view of an environment in one named state of it** (for example the stove wall at night): an edit of the view's picture in the condition the state's picture shows, with the references `[view picture, state picture]`. Like a state or a view it belongs to the library environment (through its view): creating a row adds no version and moves no pin until its picture is stored, and then the next version freezes it as `views[].states` (Section 4.32). A picture is out of date when either source picture was replaced since (`inputs.view_image_id`, `inputs.state_image_id`, worked out on read). Made by `services/look_state_images.start_view_state_record` and stored by `on_view_state_image_stored`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `view_id` | INTEGER, FK → `environment_view.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `state_id` | INTEGER, FK → `environment_state.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (view_id, state_id)` |
| `reference_image_id` | INTEGER, FK → `lab_image.id` | NULL | — | The picture, once stored. `ON DELETE SET NULL` |
| `lab_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The Qwen edit run that made it. `ON DELETE SET NULL` |
| `inputs` | JSON | NULL | — | `{"project_id", "discovery_id", "slug", "resolution_version", "view_image_id", "state_image_id", "environment_version"}` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE environment_view_state (
    id                 INTEGER PRIMARY KEY,
    view_id            INTEGER NOT NULL REFERENCES environment_view(id) ON DELETE CASCADE,
    state_id           INTEGER NOT NULL REFERENCES environment_state(id) ON DELETE CASCADE,
    reference_image_id INTEGER REFERENCES lab_image(id) ON DELETE SET NULL,
    lab_run_id         INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    inputs             JSON,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (view_id, state_id)
);
```

### 4.55 `project_missing_library_item`

*Added in PHASE-055 (migration `0061`).* A **library character or environment that a story project used and that was deleted from the library.** `services/library_deletion` writes one row per project that used the item (a link, the cast, or both) before it deletes the library row. The row is what the project's link panel shows as "deleted from the library", and the user then creates the item again from the discovered entry or picks another library item: either clears the row's `discovery_id` (`services/missing_items.clear_for_entry`). While an entry has such a row and no link, `link_all` skips it and the pipeline's links step is blocked on it. What the project already made is untouched: its scenes, shots and takes read as out of date through the ordinary staleness rules, because the entry is no longer linked to the item they were made with.

`in_cast` is true when the item was in the project's cast. Such a row stays, without its `discovery_id`, after the entry is linked again, because `services/discovery.current_cast_sha256` counts its `library_id`: the discovered list is then not made out of date by the deletion. A project has at most one row per deleted item.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `kind` | TEXT | NOT NULL | — | `character` or `environment` (CHECK) |
| `library_id` | INTEGER | NOT NULL | — | The deleted item's id. Not a foreign key: the row is gone. `UNIQUE (project_id, kind, library_id)` |
| `discovery_id` | TEXT | NULL | — | The slug `id` of the discovered entry that was linked to it; NULL when the item was only in the cast, or once the entry is linked again. `UNIQUE (project_id, kind, discovery_id)` |
| `name` | TEXT | NOT NULL | — | The item's name when it was deleted |
| `in_cast` | BOOLEAN | NOT NULL | `0` | Whether the item was in the project's cast |
| `deleted_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE project_missing_library_item (
    id           INTEGER PRIMARY KEY,
    project_id   INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    kind         TEXT NOT NULL CHECK (kind IN ('character', 'environment')),
    library_id   INTEGER NOT NULL,
    discovery_id TEXT,
    name         TEXT NOT NULL,
    in_cast      BOOLEAN NOT NULL DEFAULT 0,
    deleted_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, kind, library_id),
    UNIQUE (project_id, kind, discovery_id)
);
```

### 4.56 `audio_measurement`

*Added in MUSIC-003 (migration `0062`).* **What was measured in one audio file.** `services/audio_measurements.measure(session, path, sha256)` reads the row for the file's hash and the current `analysis_version`, or measures the file and writes the row. FFmpeg measures the loudness (`ebur128`, `astats`) and decodes the sound to mono samples; `services/audio_analysis` does the rest on those samples. A video file is measured on its first audio stream.

The row belongs to the *content*, not to a table that holds the file: the key is the SHA-256 that `lab_music_run.sha256`, `speech_unit_audio.sha256`, `shot_take.sha256` and `asset.sha256` already hold, so the same bytes are measured once however many rows point at them. A stored row is never changed. When the analysis changes (`ANALYSIS_VERSION` is raised), files are measured again and the old rows are not read. A row whose file was deleted stays; it is small and harmless.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `sha256` | TEXT | NOT NULL | — | The hash of the file's bytes. `UNIQUE (sha256, analysis_version)` |
| `analysis_version` | INTEGER | NOT NULL | — | `audio_analysis.ANALYSIS_VERSION` when the row was made |
| `content` | JSON | NOT NULL | — | The result (below) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE audio_measurement (
    id               INTEGER PRIMARY KEY,
    sha256           TEXT NOT NULL,
    analysis_version INTEGER NOT NULL,
    content          JSON NOT NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (sha256, analysis_version)
);
```

**`content`.** Times are seconds from the start of the file, levels are dB relative to full scale unless a field says LUFS. Every list is in time order.

```json
{
  "analysis_version": 1,
  "parameters": {"sample_rate": 22050, "frame_s": 0.02, "silence_below_loud_db": 40.0, "...": "every threshold used"},
  "sample_rate": 48000, "channels": 2, "duration_s": 36.0,
  "leading_silence_s": 0.06, "trailing_silence_s": 1.98,
  "silences": [{"start_s": 1.6, "end_s": 2.38}],
  "loudness": {
    "integrated_lufs": -14.8, "loudness_range_lu": 7.2,
    "true_peak_dbtp": -1.0, "sample_peak_dbfs": -1.0,
    "clipping": false, "clipped_sample_count": 0
  },
  "short_term_loudness": {"step_s": 0.5, "lufs": [null, null, "...", -19.3]},
  "loudest_moment": {"time_s": 17.13, "level_db": -5.5},
  "onsets": [{"time_s": 17.083, "strength": 3.8}],
  "quiet_points": [{"time_s": 33.71, "level_db": -48.9}],
  "change_points": [{"time_s": 20.2, "strength": 1.8}],
  "ending": {"kind": "decay", "end_level_db": -48.8, "drop_db": 38.4}
}
```

- `silences` lists only silences inside the sound. The leading and trailing ones are the two fields before it (a file that is all silence has both equal to its length). A frame is silent when it is 40 dB or more under the loud level of the file (the 95th percentile of the frame levels) and never above -70 dB; a silence is listed from 0.25 s.
- `loudness.integrated_lufs` is null for silence or a file under 400 ms; `true_peak_dbtp` and `sample_peak_dbfs` are null for digital silence. `clipping` is true when the sample peak is -0.1 dBFS or higher, and `clipped_sample_count` is then how many samples sit at the peak.
- `short_term_loudness.lufs[i]` is the loudness of the 3 seconds that end at `i * step_s`, so the first 6 values are null and so is silence.
- `loudest_moment` is the middle of the loudest 100 ms (not the 3 s short-term loudness), so the crack of an effect is found where it is. Null for silence or a file under 100 ms.
- `onsets` are the sudden sounds, good to about 50 ms; a sound already playing at the start of the file is an onset at about 0.03 s. `change_points` are where the sound changes character (the spectrum, and so the level, moves); none is reported in the first or last 2 seconds. For both, `strength` is how many standard deviations the point stands above the file's typical value. `quiet_points` are the lowest stretches of the sound between its leading and trailing silence.
- `ending.kind` is `decay` when the last 0.5 s before the trailing silence is 6 dB or more under the loud level of the piece (the sound dies away, a real ending or a fade) and `cut` when it stops while still loud. It is null for silence. A cut in the middle of a quiet passage reads as a decay.

### 4.57 `lab_music_source`, and the editing columns of `lab_music_run`

*Added in MUSIC-004 (migration `0063`).* `lab_music_run` has no section of its own (it was made in MUSIC-001); only what MUSIC-004 added is described here.

**`lab_music_source`** is an audio file made for editing. A lab run that is already finished can be edited as it is, so it needs no row. A row is made by `POST /api/lab/music/sources/upload` (a recording sent as the raw request body) or `POST /api/lab/music/sources/join` (two finished runs, with an optional silence between them and after them, put end to end by `ffmpeg.join_audio` as a 48 kHz stereo 24-bit FLAC). The file is under `media/lab/`. Rows are never changed or deleted.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | Indexed by `idx_lab_music_source_created` |
| `kind` | TEXT | NOT NULL | — | `upload` or `join` (`CHECK`, `ck_lab_music_source_kind_valid`) |
| `label` | TEXT | NOT NULL | — | A name for the list: what the person typed, or "Run 1 + run 2" for a join |
| `path` | TEXT | NOT NULL | — | The file, relative to the media folder (`lab/<hash>.<ext>`) |
| `size_bytes` | INTEGER | NOT NULL | — | |
| `sha256` | TEXT | NOT NULL | — | The hash of the file's bytes |
| `duration_s` | REAL | NOT NULL | — | The length of the sound |
| `sample_rate` | INTEGER | NULL | — | |
| `channels` | INTEGER | NULL | — | |
| `recipe` | JSON | NULL | — | A join only (below). NULL for an upload |

```json
{"parts": [{"run_id": 28, "start_s": 0.0, "end_s": 30.0},
           {"run_id": 30, "start_s": 30.5, "end_s": 48.0}],
 "gap_s": 0.5, "tail_s": 2.0}
```

`start_s` and `end_s` are seconds in the joined file. The place where the two runs meet (the seam) is `parts[0].end_s + gap_s / 2`; it is not stored. The file is `tail_s` longer than the last part.

**New columns of `lab_music_run`.**

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `operation` | TEXT | NULL | NULL | `repaint`, `cover`, `inpaint` or `transform` (`CHECK`, `ck_lab_music_run_operation_valid`). NULL for a run made from text |
| `source_run_id` | INTEGER, FK → `lab_music_run.id` | NULL | NULL | The run the edit started from. `ON DELETE SET NULL` (`fk_lab_music_run_source_run_id_lab_music_run`) |
| `source_id` | INTEGER, FK → `lab_music_source.id` | NULL | NULL | The recording or join the edit started from. `ON DELETE SET NULL` (`fk_lab_music_run_source_id_lab_music_source`) |

`ck_lab_music_run_source_matches_operation` says: no operation means neither source is set; an operation means exactly one of the two is set. (Nothing is ever deleted, so `SET NULL` is a safeguard, not a flow.)

**What an edit stores.** `fields` holds the model's own fields for the operation: `repaint_start` and `repaint_end` (repaint, seconds), `cover_strength` (cover, 0 to 1), `mask_start`, `mask_end` and `duration` (inpaint, seconds; a window past the end of the source extends it), `init_noise_level` (transform) and the prompt fields of the model. `params` holds `{"seed": n}`. `model` is the model that did the edit and `endpoint` the endpoint it used. `brief` holds only the description the person typed, and `kind` is the kind chosen for the edit.

**`job.input` of an edit** (a `lab_music` job; a run made from text has the same keys without `operation` and `source`):

```json
{"requested": "lab_music", "run_id": 41, "model": "ace-step-1.5", "operation": "repaint",
 "endpoint": "/v1/ace-step15/music/repaint",
 "request": {"seed": 7, "caption": "...", "lyrics": "", "instrumental": true,
             "repaint_start": 2.0, "repaint_end": 5.0},
 "source": {"path": "lab/<hash>.flac", "filename": "lab-source-run-1.flac",
            "mime": "audio/flac", "label": "Run 1"}}
```

`request` is the body without the source: the GPU server's upload does not outlive 60 minutes, so the handler uploads `source.path` when the job starts (and again if the job is queued again), and adds `source_audio_asset_id` to a copy of `request`. Once the job has submitted, its input also records `uploads` (the assets uploaded) and `body` (the body as sent, with the asset id).

**Join changes (MUSIC-005).** A join has one or two parts. With one part (a run and a silent `tail_s`) `parts` has one entry and there is no seam (`seam_s` is null). `recipe.crossfade_s` (optional, absent or 0 for no crossfade) means the second part starts `crossfade_s` before the first ends, and the two fade into each other over that time; it cannot be combined with `gap_s`. With a crossfade the second part's `start_s` is `parts[0].end_s - crossfade_s`, and the seam is the middle of the overlap.

### 4.58 `lab_music_trial_case`

*Added in MUSIC-005 (migration `0064`).* One case of a Music lab trial round (Appendix C of `Music_implementation_phases.md`). The trial helper (`music_lab_trials/trigger.py`) writes the row with `PUT /api/lab/music/trials/{id}` when it starts the case, and the person sets `answer` and `answer_note` on the review screen. The runs keep their own `verdict` and `note`. A case is never deleted.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | TEXT | NOT NULL | — | Primary key, a short name such as `I2-fear` |
| `created_at` | DATETIME | NOT NULL | now | |
| `updated_at` | DATETIME | NOT NULL | now | Set when the helper rewrites the case or the answer changes |
| `trial_group` | TEXT | NOT NULL | — | The group letter (`I`, `J`, `K`, `L`, `M`) |
| `sort_order` | INTEGER | NOT NULL | — | The order on the screen. Indexed by `idx_lab_music_trial_case_order` |
| `title` | TEXT | NOT NULL | — | |
| `guide` | JSON | NOT NULL | — | The text of the screen (below) |
| `run_ids` | JSON | NOT NULL | `[]` | The lab runs the case started, in the order to show them |
| `source_ids` | JSON | NOT NULL | `[]` | The recordings the case made locally (crossfades), in the order to show them |
| `answer` | TEXT | NULL | NULL | `yes`, `partly` or `no` (`CHECK`, `ck_lab_music_trial_case_answer_valid`) |
| `answer_note` | TEXT | NULL | NULL | |

```json
{"question": "Is the melody still recognisable, and does the feeling change?",
 "verify": ["Play the source first.", "Then play each output and compare."],
 "did": "We gave ACE-Step the music box and asked for a fearful version.",
 "prompt_plain": "Fearful, tense, the same tune.",
 "sources": [{"run_id": 75, "source_id": null, "label": "The music box (run 75)"}],
 "run_labels": {"101": "Strength 0.3"},
 "source_labels": {"7": "2 s crossfade"}}
```

### 4.59 `music_bible`

*Added in MUSIC-006 (migration `0065`).* The Music Bible stage's result: one row per **version** of a project's Music Bible, written by the `write_music_bible` job (or by the owner's edit). It follows Section 2.1 exactly as `story_bible` does (Section 4.18): every run, choice or edit adds a new row with the next `version`, and a stored row is never changed. One row holds all three levels of the stage: **0a** the four directions, **0b** the choice (which one, and why) and **0c** the Bible written for the chosen direction. Later music steps read the newest row.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3, ... per project. `UNIQUE (project_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`, `ck_music_bible_source_valid`). A version made when the owner chose another direction is `ai`: the model wrote the Bible, and `choice.by` says the owner chose |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_music_bible` job. `ON DELETE SET NULL`. NULL for a manual version |
| `inputs` | JSON | NOT NULL | — | Provenance (below) |
| `directions` | JSON | NOT NULL | — | The four directions (below) |
| `choice` | JSON | NOT NULL | — | The chosen direction (below) |
| `content` | JSON | NOT NULL | — | The Bible (below) |
| `created_at` | DATETIME | NOT NULL | now | |

`inputs` is the artifact shape of D-3: `{"story_sha256": "<hex>", "artifacts": [...]}`. `artifacts` lists, by `kind`, `id` and `version`, the `story_bible`, the `scene_discovery`, the `character_discovery` and `environment_discovery` it read (when the project has them) and, for every scene, its `scene_definition` and its `scene_events` (each also with `scene_id`). A version made by the owner choosing a direction also has `directions_from: {"id", "version"}` (the version the four directions came from), and a manual version has `edited_from: {"id", "version"}`.

`directions` (`services/music_bible_writer.check_directions`): exactly four entries; the ids `d1` to `d4` are set by code in the order given, never by the model. `name`s are different.

```json
[{"id": "d1", "name": "Music box and rain", "summary": "A small, fragile score...",
  "instruments": ["music box", "felt piano", "soft strings"],
  "feel": "Intimate, slow, a little sad.",
  "differs_by": "The only direction with no percussion at all."}]
```

`choice`: `{"direction_id": "d2", "by": "ai", "reasons": "Why this one fits the story."}`. `by` is `ai` when the model chose and `owner` when the owner pressed "Choose this direction". `direction_id` is always one of the four ids of the same row.

`content` (`services/music_bible_writer.check_bible`; the manual save runs the same check):

```json
{"concept": "A few sentences on the idea of the score.",
 "sound_world": {"instruments": ["music box", "felt piano"], "avoid": ["electric guitar"]},
 "musical_feel": {"tempo": "slow, around 60 bpm", "mode_leaning": "minor, lifting at the end", "density": "sparse"},
 "themes": [{"id": "theme_1", "name": "Mira's theme", "main": true,
             "stands_for": {"kind": "character", "ref": "mira", "description": "Her stubborn hope."},
             "signature_instrument": "music box", "emotions": ["hope", "loss"]}],
 "arc": [{"scene_id": "scene_1", "music": "Almost silent; only the music box."}],
 "restraint": {"amount": "Music under about half of the film.", "silence_rules": ["No music under the confession."]},
 "ambience_signature": "Distant rain, always present."}
```

The rules: exactly one theme has `main: true`, and it comes first; there are at most `music_max_themes` themes (Section 6); the theme ids `theme_1`, `theme_2`, ... are set by code in that order. `stands_for.kind` is `character`, `place` or `idea`; for a character or place `ref` must be the `id` of one in the project's newest character or environment list, and for an idea `ref` is `null`. `arc` has **exactly one entry for every scene** of the newest scene list, in story order. Every text has a length limit (the writer module's constants) with a quarter of slack on top, for the model's answer and for the owner's edit alike.

**Out of date** is never stored. `GET /api/projects/{id}/music-bible` compares `inputs` with the rows that are newest now (`services/music_bible._out_of_date_reasons`, through `services/provenance`): the story text, the Story Bible, the scene, character and environment lists, and each scene's definition and events. It returns the reasons in plain words. It is not accepted from the staleness screen (a Bible must be written again, not accepted). With `project.music_enabled` off nothing is out of date and the step is skipped.

**The explainer Bible (EXM-002, no migration).** A project with `kind = explainer` and `voice_track = continuous` gets a Bible written for an explainer (`services/music_bible.explainer_music`). Its `job.input` has `explainer: true` (the key is absent for every other project, so their jobs and requests are exactly what they were). The three calls use explainer prompts (`services/music_bible_writer`), and `content` has this shape (`check_bible(..., explainer=True)`; the manual save runs the same check):

```json
{"concept": "A steady, sparse underscore under one presenter.",
 "sound_world": {"instruments": ["muted synth pulse", "soft piano"], "avoid": ["vocals", "lead melody in the voice's range"]},
 "musical_feel": {"tempo": "92 to 100 BPM", "mode_leaning": "D minor throughout", "density": "sparse"},
 "themes": [],
 "arc": [{"scene_id": "scene_1", "role": "hook", "energy": "medium", "music": "Tense pulse under the opening question."}],
 "restraint": {"amount": "Music under almost all of the video.", "silence_rules": ["A short drop just before the key line."]},
 "ambience_signature": "None: an explainer has no ambience under the voice."}
```

The palette every later cue must follow is `sound_world` and `musical_feel` (the same instruments, a narrow tempo and one key). `themes` is always `[]` and `ambience_signature` is always the fixed text above (code sets both; a non-empty `themes` is refused). Each `arc` entry also has a `role` (one of `hook`, `setup`, `explain`, `evidence`, `tension`, `reveal`, `takeaway`, `outro`) and an `energy` (`low`, `medium` or `high`). The pipeline step `music_themes` is complete with nothing made for such a project (`music_themes.wanted`), and the board shows it as off. A version of such a project whose arc entries have no `role` (written before EXM-002) is reported out of date with the reason "This Music Bible was written for a story. Write it again for an explainer."

```sql
CREATE TABLE music_bible (
    id          INTEGER NOT NULL PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    directions  JSON NOT NULL,
    choice      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE (project_id, version)
);
CREATE INDEX idx_music_bible_project ON music_bible (project_id);
```

### 4.60 `music_theme`

*Added in MUSIC-007 (migration `0066`).* One **recording of one theme** of a project's Music Bible: the ACE-Step fields the `write_music_theme_prompt` job wrote for it, what it was made from, and which candidate is canonical. It follows Section 2.1: recording a theme again (after the Bible's theme changed, or when the owner asks) adds a row with the next `version` for that theme, and a stored row is never changed except for its choice (`chosen_candidate_id`, `chosen_by`).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `bible_id` | INTEGER, FK → `music_bible.id` | NOT NULL | — | The Bible version the theme was read from. `ON DELETE CASCADE` |
| `theme_id` | TEXT | NOT NULL | — | The Bible's theme id (`theme_1`, ...) |
| `version` | INTEGER | NOT NULL | — | 1, 2, ... per project and theme. `UNIQUE (project_id, theme_id, version)` (`uq_music_theme_project_id`) |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_music_theme_prompt` job. `ON DELETE SET NULL` |
| `fields` | JSON | NOT NULL | — | The ACE-Step fields sent for every candidate: `caption`, `lyrics` (`[Instrumental]`), `instrumental` (true), `vocal_language` (`unknown`), `bpm`, `keyscale`, `time_signature` and `duration`. Code sets everything but the caption, bpm, key and time signature |
| `inputs` | JSON | NOT NULL | — | Provenance: `{"artifacts": [{"kind": "music_bible", "id", "version"}], "theme_sha256": "<hex>"}`. `theme_sha256` is a hash of the theme's own entry and the Bible's sound world, **not** of its emotions or its `main` flag |
| `chosen_candidate_id` | INTEGER, FK → `music_theme_candidate.id` | NULL | — | The canonical recording. `ON DELETE SET NULL` (a circular reference with the candidate table, so the foreign key is added after it, and the model uses `use_alter`). NULL until a candidate is chosen |
| `chosen_by` | TEXT | NULL | — | `auto` (the first candidate that passed its check, claimed with `UPDATE ... WHERE chosen_candidate_id IS NULL`, so two recordings stored at once cannot both win) or `owner`. `CHECK (chosen_by IS NULL OR chosen_by IN ('auto', 'owner'))`. An owner's choice is never replaced by an automatic one |
| `created_at` | DATETIME | NOT NULL | now | |

**Out of date** is never stored. A row is out of date when its `inputs.theme_sha256` no longer equals the hash of the theme in the newest Bible (`services/music_themes.theme_digest`). Adding an emotion to a theme only means a version is missing, so it does not make the row out of date. A row whose canonical recording the owner chose needs the owner's confirmation before it is recorded again (`needs_confirmation`).

```sql
CREATE TABLE music_theme (
    id                  INTEGER NOT NULL PRIMARY KEY,
    project_id          INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    bible_id            INTEGER NOT NULL REFERENCES music_bible(id) ON DELETE CASCADE,
    theme_id            TEXT NOT NULL,
    version             INTEGER NOT NULL,
    prompt_job_id       INTEGER REFERENCES job(id) ON DELETE SET NULL,
    fields              JSON NOT NULL,
    inputs              JSON NOT NULL,
    chosen_candidate_id INTEGER REFERENCES music_theme_candidate(id) ON DELETE SET NULL,
    chosen_by           TEXT CHECK (chosen_by IS NULL OR chosen_by IN ('auto', 'owner')),
    created_at          DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE (project_id, theme_id, version)
);
CREATE INDEX idx_music_theme_project ON music_theme (project_id, theme_id);
```

### 4.61 `music_theme_candidate`

*Added in MUSIC-007 (migration `0066`).* One candidate recording of a `music_theme` row: the same fields with its own seed. The recording is a Music lab run (`lab_music_run`, group key `theme:<music_theme.id>`), so the lab's player, measurements and rating apply to it. The default is 3 candidates (`music_theme_candidates`).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `theme_row_id` | INTEGER, FK → `music_theme.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `position` | INTEGER | NOT NULL | — | 1, 2, ... in the order made. `UNIQUE (theme_row_id, position)`. Recording more candidates of the same fields continues the numbering |
| `lab_run_id` | INTEGER, FK → `lab_music_run.id` | NULL | — | The recording. `ON DELETE SET NULL` |
| `seed` | INTEGER | NOT NULL | — | The seed sent |
| `check_result` | JSON | NULL | — | The technical check of the stored audio, written when the recording is stored: `{"passed": true, "problems": [], "duration_s": 30.0, "leading_silence_s": 0.1}`. It fails a recording shorter than 90% of the length asked, one with more than 1 s of silence at the start or a silence longer than 3 s inside, one that clips, and one that cannot be measured (`services/music_themes.check_recording`). NULL until the audio exists |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE music_theme_candidate (
    id           INTEGER NOT NULL PRIMARY KEY,
    theme_row_id INTEGER NOT NULL REFERENCES music_theme(id) ON DELETE CASCADE,
    position     INTEGER NOT NULL,
    lab_run_id   INTEGER REFERENCES lab_music_run(id) ON DELETE SET NULL,
    seed         INTEGER NOT NULL,
    check_result JSON,
    created_at   DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE (theme_row_id, position)
);
CREATE INDEX idx_music_theme_candidate_run ON music_theme_candidate (lab_run_id);
```

### 4.62 `music_theme_version`

*Added in MUSIC-007 (migration `0066`).* One **emotional version** of a theme: a fresh text-to-music recording whose caption is the canonical caption changed for the emotion, with the tempo, key, time signature and length unchanged (MD-6, changed 2026-10-25: not a `cover` or `transform` of the canonical recording). It is made from the canonical candidate that was chosen when its job was queued.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `theme_row_id` | INTEGER, FK → `music_theme.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `candidate_id` | INTEGER, FK → `music_theme_candidate.id` | NOT NULL | — | The canonical candidate it was made from. `ON DELETE CASCADE`. A version whose `candidate_id` is not the row's `chosen_candidate_id` is **out of date** (computed on read): it is shown until the new one replaces it |
| `emotion` | TEXT | NOT NULL | — | The emotion as the Bible spells it |
| `method` | TEXT | NOT NULL | — | `text`. `CHECK (method IN ('text'))`, so a later phase that adds another method must widen it |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_music_theme_prompt` job that wrote the caption. `ON DELETE SET NULL`. NULL for a version made again with a new seed |
| `fields` | JSON | NOT NULL | — | The ACE-Step fields sent (the canonical fields with this emotion's caption) |
| `lab_run_id` | INTEGER, FK → `lab_music_run.id` | NULL | — | The recording. `ON DELETE SET NULL` |
| `seed` | INTEGER | NOT NULL | — | The seed sent. It starts as the canonical candidate's seed and changes when the owner makes the version again |
| `check_result` | JSON | NULL | — | The same technical check as Section 4.61 |
| `created_at` | DATETIME | NOT NULL | now | |

Making one version again adds a new row for the same emotion and candidate with a new seed; the newest current row of an emotion is the one shown.

```sql
CREATE TABLE music_theme_version (
    id            INTEGER NOT NULL PRIMARY KEY,
    theme_row_id  INTEGER NOT NULL REFERENCES music_theme(id) ON DELETE CASCADE,
    candidate_id  INTEGER NOT NULL REFERENCES music_theme_candidate(id) ON DELETE CASCADE,
    emotion       TEXT NOT NULL,
    method        TEXT NOT NULL CHECK (method IN ('text')),
    prompt_job_id INTEGER REFERENCES job(id) ON DELETE SET NULL,
    fields        JSON NOT NULL,
    lab_run_id    INTEGER REFERENCES lab_music_run(id) ON DELETE SET NULL,
    seed          INTEGER NOT NULL,
    check_result  JSON,
    created_at    DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_music_theme_version_theme ON music_theme_version (theme_row_id);
CREATE INDEX idx_music_theme_version_run ON music_theme_version (lab_run_id);
```

### 4.63 `music_plan`

*Added in MUSIC-008 (migration `0067`).* The music plan stage's result: one row per **version** of a project's music plan, written by the `write_music_plan` job (or by the owner's edit). It follows Section 2.1 exactly as `music_bible` does (Section 4.59): every run or edit adds a new row with the next `version`, and a stored row is never changed. One row holds the whole stage: the plan as first written (level 1), what four critics said and how the plan was revised (level 1b), and the plan after the review. Later music steps read the newest row.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3, ... per project. `UNIQUE (project_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`, `ck_music_plan_source_valid`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_music_plan` job. `ON DELETE SET NULL`. NULL for a manual version |
| `inputs` | JSON | NOT NULL | — | Provenance (below) |
| `timeline` | JSON | NOT NULL | — | The condensed story timeline the plan was written against (below) |
| `draft` | JSON | NOT NULL | — | The plan as first written, in the shape of `content`. A manual version keeps the `draft` of the version it was edited from |
| `rounds` | JSON | NOT NULL | — | The review rounds (below). `[]` when there were none. A manual version keeps the `rounds` of the version it was edited from |
| `content` | JSON | NOT NULL | — | The final plan (below) |
| `facts` | JSON | NOT NULL | — | Numbers measured from `content` by code (below) |
| `created_at` | DATETIME | NOT NULL | now | |

`inputs` is the artifact shape of D-3: `{"artifacts": [...], "timeline_sha256": "<hex>"}`. `artifacts` lists, by `kind`, `id` and `version`, the `music_bible` and, for every scene, its `shot_plan`, `speech_units`, `scene_events` and `scene_definition` (each with `scene_id`). `timeline_sha256` is the hash of `timeline`. A manual version also has `edited_from: {"id", "version"}`.

**A continuous explainer's plan (EXM-003, no migration).** A project with `kind = explainer` and `voice_track = continuous` (`services/music_bible.explainer_music`) gets a plan made from the voice alone. Its `timeline` is made by `services/music_timeline.build_voice` and has the same keys as a story's, but `shots` and `events` are `[]`, every scene has `mood: null`, every unit is narration (`speaker: null`, `off_screen: false`), and it has one more key, `soundbites`: `[{"scene_id", "claim_id", "item_key", "start_s", "end_s"}]`, the real people's clips of the scenes in story seconds (no shot id, because shot ids are renumbered by every plan). `gaps` lists the pauses between units of at least 0.5 s (`EXPLAINER_MIN_GAP_S`), each with `length_s`, and none that overlaps a sound bite. `inputs` is `{"basis": "voice", "artifacts": [...], "voice": {"<scene_id>": {"take_id", "timing_id", "soundbites_sha256"}}, "timeline_sha256"}`: `artifacts` has only the `music_bible` and each scene's `speech_units` (with `scene_id`); `voice` is read from the scene's newest shot plan (its recorded take and timing, and the hash of the words its sound bites replace, null without one). No shot plan, events or scene definition is recorded, so a plan that moves no word of the voice (a graphic, an evidence shot, B-roll, a presenter cut) never makes the music plan, the cue details or the takes out of date. Out of date for such a project: the Music Bible, the scene list, a scene's speech units, take, timing or sound bites, or the timeline hash (the length of a clip). A plan without `basis` (made before EXM-003) is reported out of date once, with the reason "This plan was written before the music followed the voice, so it is made again once." The cue details of such a project are written without shot definitions and themes (`music_cue.inputs.shots` is `[]`, `theme` is null).

**The explainer plan's content (EXM-004, no migration).** For such a project the `write_music_plan` job has `input.explainer: true` (the key is absent for every other project, so their jobs and requests are exactly what they were), and the plan, critic and reviser calls use explainer prompts (`services/music_plan_writer`). `check_plan(..., explainer=True)` (the manual save runs the same check) allows only `score` and `silence` cues (no `bed`, `point` or `hit`, so no `maker` other than `ace_step`, no `sound_request`, `sound_requests` is `[]`), refuses any `theme_id` (the Bible has no themes) and any `shot:` or `event:` ref (the timeline has none), and refuses a score cue longer than `EXPLAINER_MAX_CUE_S` (120 s). Every cue of such a plan also has `posts`: `[{"after": "unit:<scene>/<unit>", "start_s", "end_s", "length_s"}]`, empty for a silence cue and for most score cues. A **post** is a planned short rise of the music in a real pause of the voice: it names the speech unit before the pause, the pause must be one of the timeline's `gaps` (found by its `after` ref) and lie inside the cue, and a unit may be named once per cue. The model writes `posts` as a list of `unit:` refs; code finds the gap and stores its span. A **drop** is a short `silence` cue just before a key line. The four critic lenses of an explainer are `section_fit`, `restraint`, `palette` and `joins` (`rounds[].critiques[].lens`); the number of rounds is the same setting, `music_plan_critic_rounds`.

`timeline` (`services/music_timeline.build`; pure code, no model): story seconds computed from the shot plans' measured timelines, with one entry per scene, shot, speech unit and event, and the gaps between speech units.

```json
{"total_s": 62.4,
 "scenes": [{"ref": "scene:scene_1", "id": "scene_1", "title": "The harbour", "start_s": 0.0, "end_s": 31.2,
             "mood": {"start": "calm", "middle": "tense", "end": "sad"}}],
 "shots": [{"ref": "shot:scene_1/shot_1", "scene_id": "scene_1", "type": "wide", "description": "...",
            "start_s": 0.0, "end_s": 8.0, "event_ids": ["evt_1"]}],
 "units": [{"ref": "unit:scene_1/su_1", "scene_id": "scene_1", "kind": "dialogue", "speaker": "Mira",
            "off_screen": false, "text": "...", "start_s": 1.2, "end_s": 4.0}],
 "events": [{"ref": "event:scene_1/evt_2", "scene_id": "scene_1", "type": "sound_event",
             "start_s": 8.0, "end_s": 12.0, "time_from": "shot", "shots": ["shot:scene_1/shot_2"],
             "description": "A door slams."}],
 "gaps": [{"after": "unit:scene_1/su_1", "before": "unit:scene_1/su_2", "start_s": 4.0, "end_s": 7.5}]}
```

References are story-wide: scene, shot, unit and event ids restart in every scene, so a reference carries the scene (`shot:<scene>/<shot>`). A unit's `speaker` not among the scene's characters makes it `off_screen`. `text` is cut at 200 characters. A gap is kept when it is at least 1 s.

`content` (`services/music_plan_writer.check_plan`; the manual save runs the same check):

```json
{"cues": [{"id": "cue_1", "kind": "score", "maker": "ace_step", "summary": "Soft piano under the opening.",
           "purpose": "Set the calm before the storm.", "theme_id": "theme_1", "emotion": "calm",
           "intensity": 2,
           "start": {"ref": "unit:scene_1/su_1", "edge": "start", "relation": "under", "strict": "loose", "seconds": 2.6},
           "end": {"ref": "scene:scene_1", "edge": "end", "relation": "on", "strict": "tight", "seconds": 31.2},
           "at": null, "start_style": "fade_in", "end_style": "fade_out",
           "sound_request": null, "rerouted": null, "reason": "Why this cue is here."},
          {"id": "cue_2", "kind": "point", "maker": "h3", "summary": "A door slams.", "purpose": "...",
           "theme_id": null, "emotion": null, "intensity": 3, "start": null, "end": null,
           "at": {"ref": "event:scene_1/evt_2", "edge": "start", "relation": "on", "strict": "tight", "seconds": 8.0},
           "start_style": null, "end_style": null,
           "sound_request": {"shot": "shot:scene_1/shot_2", "event": "event:scene_1/evt_2"},
           "rerouted": null, "reason": "..."}],
 "boundaries": [{"from_cue": "cue_1", "to_cue": "cue_3", "lane": "score", "join": "crossfade", "reason": "..."}],
 "sound_requests": [{"cue_id": "cue_2", "shot": "shot:scene_1/shot_2", "event": "event:scene_1/evt_2"}]}
```

The rules: `kind` is `score`, `bed`, `point`, `hit` or `silence`. `score` is made by ACE-Step (`maker` `ace_step`; `theme_id` is null or a theme of the newest Music Bible), `bed` and `hit` by Stable Audio 3, and a `point` by H3 or Stable Audio 3. `score`, `bed` and `silence` have `start` and `end` anchors; `point` and `hit` have one `at` anchor. An anchor is `{ref, edge: start|end, relation: before|just_before|on|after|under, strict: tight|loose}`; code adds `seconds`, the nominal second it resolves to (`services/music_timeline.resolve`; for `under` the middle of the span). Each `ref` must exist in `timeline`. `intensity` is 1 to 5. Code, not the model, sets the ids `cue_1`, `cue_2`, ... in time order, and checks that cues of one lane (`score`, `bed`) are in time order and only overlap at a `crossfade`, that a silence overlaps no score, and that the number of cues is at most 80. `start_style` (`fade_in`, `hard_start`, `rise_from_ambience`) and `end_style` (`fade_out`, `hard_stop`, `musical_ending`, `sting`) are for `score` and `bed` and are cleared where a boundary joins the cue. **Boundaries:** every neighbouring pair of cues in a lane has exactly one boundary, `join` being `crossfade`, `under_cover`, `through_silence` or `hard_cut` (the model-made joins `model_join` and `continuation` are refused until MUSIC-013). **Sounds H3 makes (QM-16, option b):** a `point` given to H3 must carry a `sound_request` naming a `sound_event` its shot already shows; any other is made by Stable Audio 3 instead, `maker` is changed, and `rerouted` is `{"from": "h3", "reason": "..."}`. `sound_requests` lists the H3 requests, one per cue.

`rounds` holds one entry per round, in the shape below. At most `music_plan_critic_rounds` rounds. In each, four critics, one per lens (`dramatic_fit`, `variety_restraint`, `theme_use`, `joins`), read the plan, then a reviser writes a new plan from the notes of the critics who asked for a change. The review ends early when no critic asks for a change.

```json
[{"round": 1, "revised": true, "failure": null,
  "critiques": [{"lens": "joins", "verdict": "change", "failure": null,
                 "notes": [{"target": "cue_1>cue_3", "problem": "...", "suggestion": "..."}]}]}]
```

`verdict` is `ok`, `change`, or `failed` (the critic's answer could not be used: it counts as no objection). A reviser whose answer cannot be used ends the review, keeps the last plan that passed the checks, and is recorded in `failure`.

`facts` (`services/music_plan_writer.facts`): `{"total_s", "score_coverage_pct", "bed_coverage_pct", "counts": {"score": 3, ...}, "silences": [{"cue_id", "start_s", "end_s"}], "longest_without_score": {"start_s", "end_s", "length_s"} | null, "rerouted": ["cue_5"]}`. They are measured from the nominal seconds, not from audio.

**Out of date** is never stored. `GET /api/projects/{id}/music-plan` compares `inputs` with the rows that are newest now (`services/music_plan._out_of_date_reasons`, through `services/provenance`): the Music Bible, the scene list, each scene's shot plan, speech units, events and definition, and the hash of the timeline built from them. It returns the reasons in plain words. A plan can be made only when every scene's shot plan is current and its timeline has no blocking problem, and the Music Bible exists; with `project.music_enabled` off the step is skipped.

```sql
CREATE TABLE music_plan (
    id          INTEGER NOT NULL PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    timeline    JSON NOT NULL,
    draft       JSON NOT NULL,
    rounds      JSON NOT NULL,
    content     JSON NOT NULL,
    facts       JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE (project_id, version)
);
CREATE INDEX idx_music_plan_project ON music_plan (project_id);
```

### 4.64 `music_cue`

*Added in MUSIC-009 (migration `0068`).* The detail and the prompts of one cue of the music plan: one row per **version** of one cue of one plan version, written by a `write_music_cue` job (or by the audit, when it fixes a wording). It follows Section 2.1: every run adds a new row with the next `version` for that plan version and cue, and a stored row is never changed. The newest row of each cue of the newest plan is the current one; a cue of an older plan version has no row for the newest plan.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `plan_id` | INTEGER, FK → `music_plan.id` | NOT NULL | — | The plan version the cue belongs to. `ON DELETE CASCADE` |
| `cue_id` | TEXT | NOT NULL | — | The id of the cue in that plan (`cue_1`, ...) |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3, ... per plan version and cue. `UNIQUE (plan_id, cue_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` (a cue job) or `audit` (the audit fixed a wording) (`CHECK`, `ck_music_cue_source_valid`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote the row. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | Provenance (below) |
| `detail` | JSON | NOT NULL | — | The cue's detail (level 2, below) |
| `items` | JSON | NOT NULL | — | The things to generate, with their wordings (level 3, below). `[]` while the cue waits for the plan to be revised |
| `pushback` | JSON | NULL | — | The cue's objection to the plan, or NULL (below) |
| `created_at` | DATETIME | NOT NULL | now | |

`inputs` records what the row was built from: `{"plan": {"id", "version"}, "bible": {"id", "version"}, "theme": {"theme_id", "row_id", "row_version", "version_id"} | null, "shots": [{"ref", "id", "version"}], "settings": {"wordings", "handles_s"}}`. `shots` are the definitions of the shots inside the cue's window (the cue's span and 10 s on each side), which is what the detail was written from. A row made by the audit also has `audit_of: {"id", "version"}`. **Out of date** is never stored: `GET /api/projects/{id}/music-cues` compares `inputs` with what is newest now (`services/music_cues._out_of_date_reasons`, through `services/provenance`): the Music Bible, the theme's recording (or its version for the cue's emotion), each shot definition in the window, and the two settings.

`detail` (`services/music_cue_writer.check_detail`): for a cue that spans time (`score`, `bed`), `{"start": anchor, "end": anchor, "span_s", "fade_in_s", "fade_out_s", "internal_order": [{"mood", "until": anchor | null}], "hit_requests": [{"id": "hit_1", "description", "at": anchor}], "mix": {"under_voice": "low" | "medium", "swell_in_gaps", "notes"}}`; for a point sound, `{"at": anchor, "description", "mix"}`. Anchors have the shape of Section 4.63 with the resolved `seconds`. An edge that a join fixes keeps the plan's anchor; a free edge moves at most 5 s. `internal_order` is the broad order of moods in words (MD-8): at most 5 steps, each ending at an anchor (the last has `until` null). At most 3 hit requests, each inside the cue.

**An explainer's cue detail and prompts (EXM-004).** For a continuous explainer the `write_music_cue`, `audit_music_cues` and `rewrite_music_prompt` jobs have `input.explainer: true` (absent for every other project). Its cues are always `score` cues with `source` text (no theme), so `items` has one item per cue and no hit. The `detail` is checked with `check_detail(..., explainer=True)`: `hit_requests` is always `[]` (a non-empty list from the model is refused), `mix.under_voice` is `low` unless the model said `medium`, and `mix.swell_in_gaps` is set by code, true only when the plan gave the cue `posts` (the model's own value is ignored). A free edge may not move a post out of the cue. The model reads a context of the voice alone (`services/music_cue_writer.span_context(..., explainer=True)`: sections without `mood`, lines, gaps with `length_s` and the `soundbites` in the window, and no `shots`, `events` or `first_appearances`), so no shot definition is an input. Every wording prompt carries the Bible's palette (`sound_world`, `musical_feel`); a wording whose `keyscale` is not the key named in `mode_leaning`, or whose `bpm` is outside the range read from `tempo`, gets a warning in its `warnings` (never a refusal). The audit and the owner's rewrite of a rejected take use explainer prompts and the same warnings.

`items` has one entry for the cue itself and one for each hit request (`id` `cue_3/hit_1`):

```json
[{"id": "cue_1", "role": "cue", "cue_id": "cue_1", "kind": "score", "model": "ace-step-1.5",
  "profile": {"id": "ace-step-1.5", "version": 2}, "source": "text",
  "theme": {"theme_id": "theme_1", "name": "Main", "emotion": "fear", "based_on": "canonical", "caption": "...",
            "fields": {"bpm": 60, "keyscale": "A minor", "time_signature": "4"}},
  "fixed": {"bpm": 60, "keyscale": "A minor", "time_signature": "4"},
  "span_s": 20.0, "requested_s": 28.0, "length_capped": false, "description": null,
  "wordings": [{"fields": {"caption": "...", "bpm": 60, "keyscale": "A minor", "time_signature": "4",
                           "lyrics": "[Instrumental]", "instrumental": true, "vocal_language": "unknown", "duration": 28.0},
                "warnings": ["It names \"harp\", which the Music Bible says to avoid."], "audit": null}]}]
```

`model` is chosen by code from the cue's kind (MD-9: `ace-step-1.5` for score, `stable-audio-3` for bed, point and hit). `source` is always `text` (a cue built on a theme is not converted, MD-6): `theme` and `fixed` are set for a themed score cue, whose tempo, key and time signature are copied from the theme's current version for the cue's emotion, or from its canonical recording when the emotion is not listed. `requested_s` is the span plus a handle (`music_cue_handles_s`) on each side, at least the model's shortest piece and at most its longest (`length_capped` is true when the limit cut it short); a point sound or a hit has no span (`span_s` null), so its length is the longest of its wordings' `duration`. `wordings` are `music_cue_wordings` different sets of fields that the music model's server accepts (the seed is added when a take is made); `warnings` are things that do not stop a wording (an instrument the Bible says to avoid); `audit` is `{"problem"}` when the audit fixed that wording.

`pushback` is `{"problem", "suggestion", "sent"}` or NULL. `sent` is true when the objection was sent back to the plan (the row then has no `items`) and false when no revision was allowed (the cue still has its prompts). A revision is allowed only for a plan written by the model and while `music_plan.inputs.pushback.round` is below `music_cue_pushback_rounds`.

```sql
CREATE TABLE music_cue (
    id          INTEGER NOT NULL PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    plan_id     INTEGER NOT NULL REFERENCES music_plan(id) ON DELETE CASCADE,
    cue_id      TEXT NOT NULL,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('ai', 'audit')),
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    detail      JSON NOT NULL,
    items       JSON NOT NULL,
    pushback    JSON,
    created_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE (plan_id, cue_id, version)
);
CREATE INDEX idx_music_cue_plan ON music_cue (plan_id, cue_id);
```

### 4.65 `music_cue_audit`

*Added in MUSIC-009 (migration `0068`).* One audit of all the prompts of a plan version, written by an `audit_music_cues` job. A row is never changed. The audit is current while every cue's newest row is one of `result_row_ids`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `plan_id` | INTEGER, FK → `music_plan.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `audit_music_cues` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | `{"row_ids": [...]}`: the `music_cue` rows that were audited |
| `findings` | JSON | NOT NULL | — | `{"verdict": "ok" | "change", "fixes": [{"item", "wording", "problem", "fields", "warnings"}]}`. A fix names an item and a wording (counted from 1) and holds the full new `fields`. Never a theme cue's tempo, key or time signature |
| `result_row_ids` | JSON | NOT NULL | — | The ids of the `music_cue` rows that stand after the fixes: each audited row that had no fix, and a new row (`source` `audit`) for each cue that did |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE music_cue_audit (
    id              INTEGER NOT NULL PRIMARY KEY,
    project_id      INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    plan_id         INTEGER NOT NULL REFERENCES music_plan(id) ON DELETE CASCADE,
    job_id          INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs          JSON NOT NULL,
    findings        JSON NOT NULL,
    result_row_ids  JSON NOT NULL,
    created_at      DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_music_cue_audit_plan ON music_cue_audit (plan_id);
```

### 4.66 `music_take`

*Added in MUSIC-010 (migration `0069`).* One recording (a take) of one item of the music plan: a cue, or a hit the cue asked for. A take is made for one wording of the item (or, after a rejection, for a prompt the model rewrote), with one seed. The audio is the take's Music lab run (`lab_music_run`, made by `music_lab.add_run`, so the lab's job, player, measurements and rating are the take's own). A row's identity never changes; only the check and the owner's choices are filled in later (`check_result`, `selected_at`, `rejected_at`, `reject_note`, `locked_at`). Nothing about being selected, rejected, locked or out of date is stored as a flag that can go stale: the **selected take** of an item is the one with the newest `selected_at` among those that are not rejected, and whether a take is out of date is worked out on read by comparing `detail_sha256` with the cue's newest detail.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `plan_id` | INTEGER, FK → `music_plan.id` | NOT NULL | — | The plan version the take was made for. `ON DELETE CASCADE` |
| `cue_id` | TEXT | NOT NULL | — | The id of the cue in that plan |
| `item_id` | TEXT | NOT NULL | — | The id of the item: the cue's id, or `<cue id>/<hit id>` for a hit |
| `cue_row_id` | INTEGER, FK → `music_cue.id` | NULL | — | The `music_cue` row the take was made from. `ON DELETE SET NULL` |
| `detail_sha256` | TEXT | NOT NULL | — | A hash of that row's `detail`: which version of the cue the take was made for. An older take is out of date, and never blocks a new one |
| `round` | INTEGER | NOT NULL | — | 1 for the first takes of an item for a detail; a rewritten prompt makes the next round. The retry budget is counted per round |
| `wording` | INTEGER | NULL | — | Which wording of the item (from 1) the take was made from; NULL for a rewritten prompt |
| `retry_of_id` | INTEGER, FK → `music_take.id` | NULL | — | The failed take this one makes again (same fields, new seed). `ON DELETE SET NULL` |
| `lab_run_id` | INTEGER, FK → `lab_music_run.id` | NULL | — | The recording. `ON DELETE SET NULL` |
| `seed` | INTEGER | NOT NULL | — | The seed sent to the music model |
| `fields` | JSON | NOT NULL | — | The fields sent to the music model's server, apart from the seed (the same shape as a wording's `fields`, Section 4.64) |
| `requested_s` | FLOAT | NOT NULL | — | The length asked for. The check compares the recording with it |
| `cue_snapshot` | JSON | NOT NULL | — | What lock matching reads about the item when the plan changes (below) |
| `feedback` | JSON | NULL | — | For a take made from a rejection: `{"of_take_id", "note", "job_id", "claim"}`. `claim` is false when the rejected take was not the selected one, so the new take is never selected by itself |
| `check_result` | JSON | NULL | — | `{"passed", "problems": [...], "facts": {...} \| null}` once the audio is stored and measured, else NULL |
| `selected_at` | DATETIME | NULL | — | When the take was selected (by the first-passing rule or by the owner) |
| `selected_by` | TEXT | NULL | — | `auto` or `owner` (`CHECK`, `ck_music_take_selected_by_valid`) |
| `rejected_at` | DATETIME | NULL | — | When the owner rejected it |
| `reject_note` | TEXT | NULL | — | The owner's note (1 to 1,000 characters), the input of the prompt rewrite |
| `locked_at` | DATETIME | NULL | — | When the owner locked it. Only a selected take can be (`CHECK`, `ck_music_take_lock_needs_selection`) |
| `created_at` | DATETIME | NOT NULL | now | |

`check_result` (`services/music_takes.check_take`, from the MUSIC-003 measurement): a score or an ambience bed passes when it is at least 90% of `requested_s`, starts within 1 s of silence, does not clip, has no silence of more than 3 s inside it and ends within 3 s of silence, and, when the plan asks for a musical ending, ends with a decay; a point sound or a hit passes on its length and on not clipping. `facts` are `{"duration_s", "leading_silence_s", "trailing_silence_s", "integrated_lufs", "true_peak_dbtp", "loudest_moment_s", "ending_kind"}`, or NULL when the recording could not be measured.

`cue_snapshot` is `{"role": "cue" | "hit", "kind", "theme_id", "emotion", "start_s", "end_s", "at_s", "end_style"}` (a hit also has `parent`, its cue's snapshot). A **lock carries over to a matching item of a later plan version** (`services/music_takes.match_score`): same role, kind, theme and emotion; a span overlapping the old one by at least half of the longer of the two and no longer than the take's audio; a moment (a point sound, or a hit inside a matching cue) within 2 s. Each lock matches at most one item. The match is worked out on read, so removing the lock removes the carry-over.

```sql
CREATE TABLE music_take (
    id             INTEGER NOT NULL PRIMARY KEY,
    project_id     INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    plan_id        INTEGER NOT NULL REFERENCES music_plan(id) ON DELETE CASCADE,
    cue_id         TEXT NOT NULL,
    item_id        TEXT NOT NULL,
    cue_row_id     INTEGER REFERENCES music_cue(id) ON DELETE SET NULL,
    detail_sha256  TEXT NOT NULL,
    round          INTEGER NOT NULL,
    wording        INTEGER,
    retry_of_id    INTEGER REFERENCES music_take(id) ON DELETE SET NULL,
    lab_run_id     INTEGER REFERENCES lab_music_run(id) ON DELETE SET NULL,
    seed           INTEGER NOT NULL,
    fields         JSON NOT NULL,
    requested_s    FLOAT NOT NULL,
    cue_snapshot   JSON NOT NULL,
    feedback       JSON,
    check_result   JSON,
    selected_at    DATETIME,
    selected_by    TEXT CHECK (selected_by IS NULL OR selected_by IN ('auto', 'owner')),
    rejected_at    DATETIME,
    reject_note    TEXT,
    locked_at      DATETIME CHECK (locked_at IS NULL OR selected_at IS NOT NULL),
    created_at     DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_music_take_item ON music_take (plan_id, cue_id, item_id);
CREATE INDEX idx_music_take_run ON music_take (lab_run_id);
CREATE INDEX idx_music_take_project ON music_take (project_id);
```

### 4.68 `speech_word_timing`

*Added in EXPLAINER-007 (migration `0073`).* The time of every script word of one speech of an explainer (E-12), so that captions and callouts can follow the presenter's voice. There is **one row per `speech_unit_audio` row** (`speech_unit_audio_id` is `UNIQUE`): the timing belongs to the audio, so a speech made again (a new audio row) gets new timings, and an unchanged unit keeps its old ones. The `time_speech_words` job writes the row in the same transaction that finishes it, and a row is never changed afterwards. *Also holds a take's timing (FLOW-004).* The row of a scene's take (`speech_unit_audio.kind = 'take'`) is made by the same job, whatever the caption mode and `callouts` say; its `words` are the scene's unit texts joined, and each unit's span inside them is worked out on every read (`services/take_timings.py`), never stored. The words are the **script's** (the audio row's `text`), never a transcript. Parakeet transcribes the stored WAV, the heard words are matched to the script's words (`services/word_timings.align`), and when too few words match, each word gets its share of the speech's length by character count instead (`source = 'estimated'`). The rules are in `services/word_timings.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `speech_unit_audio_id` | INTEGER, FK → `speech_unit_audio.id` | NOT NULL | — | The speech the times belong to. `UNIQUE`, `ON DELETE CASCADE` |
| `source` | TEXT | NOT NULL | — | `parakeet` (the heard times, matched to the script) or `estimated` (too few words matched, or nothing was heard) (`CHECK`) |
| `match_percent` | REAL | NOT NULL | — | The share of the script's words (tokens) that matched what was heard exactly, 0 to 100, one decimal. 0 when nothing was heard |
| `threshold` | INTEGER | NOT NULL | — | The `word_timing_match_threshold` setting when the row was made. `source` is `estimated` when `match_percent` is below it |
| `words` | JSON | NOT NULL | — | The script's words in order: `[{"text", "start", "end"}]`, times in seconds from the start of the file, three decimals, never going backwards, never past the speech's length |
| `heard_text` | TEXT | NOT NULL | `''` | What Parakeet heard, as it wrote it |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `time_speech_words` job. `ON DELETE SET NULL` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE speech_word_timing (
    id                   INTEGER PRIMARY KEY,
    project_id           INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    speech_unit_audio_id INTEGER NOT NULL UNIQUE REFERENCES speech_unit_audio(id) ON DELETE CASCADE,
    source               TEXT NOT NULL CHECK (source IN ('parakeet', 'estimated')),
    match_percent        REAL NOT NULL,
    threshold            INTEGER NOT NULL,
    words                JSON NOT NULL,
    heard_text           TEXT NOT NULL DEFAULT '',
    job_id               INTEGER REFERENCES job(id) ON DELETE SET NULL,
    created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_speech_word_timing_project ON speech_word_timing (project_id);
```

### 4.69 `callout_plan`

*Added in EXPLAINER-009 (migration `0074`).* The callouts of an explainer (E-14 to E-18): one row per **version** of a project's callout plan, written by the `write_callout_plan` job or by the owner's edit. It follows Section 2.1 exactly as `music_plan` does (Section 4.63): every run or edit adds a new row with the next `version`, and a stored row is never changed. The newest row is the current plan. Only an explainer with `project.callouts` on has one. Out of date is worked out on every read, never stored: the plan is out of date when the Story Bible or any scene's `speech_units` row was made again, the scenes changed, or the display limits changed. The rules are in `services/callout_plan.py` (the stage) and `services/callout_plan_writer.py` (the instructions and the checks).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... per project. `UNIQUE (project_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` (the model's answer) or `manual` (the owner's edit) (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_callout_plan` job. `ON DELETE SET NULL`. NULL for a manual version |
| `inputs` | JSON | NOT NULL | — | Provenance: `{"artifacts": [{"kind": "story_bible", "id", "version"}, {"kind": "speech_units", "id", "version", "scene_id"} ...], "rules": {"min_gap_ms", "per_minute_max"}}`. A manual version adds `"edited_from": {"id", "version"}` |
| `content` | JSON | NOT NULL | — | `{"accent": {"colour", "reason", "note"}, "callouts": [...]}`. See Section 5, "The callout plan" |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE callout_plan (
    id         INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version    INTEGER NOT NULL,
    source     TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id     INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
CREATE INDEX idx_callout_plan_project ON callout_plan (project_id);
```

### 4.70 `av_lab_test`

*Added in AVLAB (migration `0075`).* One test of the Audio video lab, inside a library character. The whole `text` is spoken as **one** Voice lab speech (`voice_run_id`: `direction` mode with `instruction`, the character's saved voice), Parakeet times its words (`timing_job_id`, `word_timing`), and every part the author marked (`parts`) becomes an H3 clip made from its slice of that speech (Section 4.71). `audio_marker` says how every clip uses its slice. The render then makes two videos: `mixed_path` (the speech in the gaps between the parts, each clip's own sound inside its part) and `tts_path` (the speech only, the clips muted). Both show the same picture: the still of the first frame in the gaps, the clip inside a part. What a test is doing is worked out on every read from the speech, the jobs and the takes (`services/av_lab.py`); only `last_error` is stored, for a failure that no job holds (the parts could not be cut, or a clip could not start). A test is never deleted by the labs. The rules are in `services/av_lab.py` and `services/av_lab_render.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `character_id` | INTEGER, FK → `library_character.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `text` | TEXT | NOT NULL | — | The whole text, trimmed. Its words are `text.split()` |
| `instruction` | TEXT | NOT NULL | — | How the text is spoken (tone, emotion, pace), at most 500 characters |
| `audio_marker` | TEXT | NOT NULL | — | How each clip uses its slice: `fully_copy` or `partially_copy` (`CHECK`) |
| `orientation` | TEXT | NOT NULL | — | `portrait` or `landscape` (`CHECK`) |
| `first_frame` | JSON | NOT NULL | — | `{"source": "lab" or "asset", "id"}`: the first frame of every clip, and the still shown in the gaps |
| `parts` | JSON | NOT NULL | — | `[{"start_word", "end_word"}]`, in order, not overlapping; the words counted from 0 in `text.split()`, the end included. One to eight |
| `voice_run_id` | INTEGER, FK → `lab_voice_run.id` | NULL | — | The speech of the whole text. `ON DELETE SET NULL` |
| `timing_job_id` | INTEGER, FK → `job.id` | NULL | — | The `time_lab_speech_words` job. `ON DELETE SET NULL` |
| `word_timing` | JSON | NULL | — | `{"source": "parakeet" or "estimated", "match_percent", "threshold", "heard_text", "words": [{"text", "start", "end"}]}`. NULL until timed; written once and never changed (the segments were cut from it) |
| `render_job_id` | INTEGER, FK → `job.id` | NULL | — | The newest `render_av_test` job. `ON DELETE SET NULL` |
| `mixed_path` | TEXT | NULL | — | The mixed video, under `media/lab/`. NULL until rendered; a render again replaces the path (the old file stays on disk) |
| `tts_path` | TEXT | NULL | — | The speech-only video |
| `render_info` | JSON | NULL | — | `{"fps", "frames", "duration_s", "width", "height", "pieces": [{"kind": "still" or "clip", "start_frame", "end_frame", "part"}], "clips_without_sound": [part numbers]}` |
| `last_error` | TEXT | NULL | — | A failure no job holds. Cleared when the timing is saved or a render is queued |
| `copied_from_id` | INTEGER | NULL | — | The test this one was copied from (same speech, word times, parts, slices and first frame; another `audio_marker`). A note, not a foreign key |

```sql
CREATE TABLE av_lab_test (
    id             INTEGER PRIMARY KEY,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    character_id   INTEGER NOT NULL REFERENCES library_character(id) ON DELETE CASCADE,
    text           TEXT NOT NULL,
    instruction    TEXT NOT NULL,
    audio_marker   TEXT NOT NULL CHECK (audio_marker IN ('fully_copy', 'partially_copy')),
    orientation    TEXT NOT NULL CHECK (orientation IN ('portrait', 'landscape')),
    first_frame    JSON NOT NULL,
    parts          JSON NOT NULL,
    voice_run_id   INTEGER REFERENCES lab_voice_run(id) ON DELETE SET NULL,
    timing_job_id  INTEGER REFERENCES job(id) ON DELETE SET NULL,
    word_timing    JSON,
    render_job_id  INTEGER REFERENCES job(id) ON DELETE SET NULL,
    mixed_path     TEXT,
    tts_path       TEXT,
    render_info    JSON,
    last_error     TEXT,
    copied_from_id INTEGER
);
CREATE INDEX idx_av_lab_test_character ON av_lab_test (character_id);
```

### 4.71 `av_lab_segment`

*Added in AVLAB (migration `0075`).* One marked part of a test. It holds the words, where they lie in the speech and the two things made for them: the **slice** of the speech and the **take** that makes the clip. `start_s` and `end_s` are seconds in the whole speech: the middle of the silence before the part's first word (0 for the first word of the text) and the middle of the silence after its last word (the end of the speech for the last word), from the word times, so two parts side by side meet at one point. `clip_frames` is the H3 length of the slice: the smallest `17n + 5` frames that hold the part (at most 345, 14.4 s; a longer part is refused before any clip is paid for). The slice is the part's audio placed at the start of silence of exactly that length, stored as a `lab_voice_run` row with a file and no job (`mode='direction'`, the test's `instruction`, `params` with `av_lab_test_id`, `start_s` and `end_s`), so a character take can use it as `audio_input` `{"source": "voice_run", "id"}` and the take's own check that a `fully_copy` dialogue equals the speech's text holds. The take is a normal `character_take` (`output='video'`, MiniMax H3, `match_audio_duration` true, the test's `audio_marker` and first frame); the character's takes gallery leaves it out. A copied test has segments of its own with the **same slice rows** and takes of its own.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `test_id` | INTEGER, FK → `av_lab_test.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (test_id, position)` |
| `position` | INTEGER | NOT NULL | — | 1, 2, 3 ... in order |
| `start_word` | INTEGER | NOT NULL | — | The first word of the part (from 0) |
| `end_word` | INTEGER | NOT NULL | — | The last word of the part |
| `text` | TEXT | NOT NULL | — | The part's words joined with one space: the dialogue of the take and the text of the slice |
| `start_s` | REAL | NOT NULL | — | Where the part starts in the speech, in seconds |
| `end_s` | REAL | NOT NULL | — | Where the part ends in the speech |
| `clip_frames` | INTEGER | NOT NULL | — | The H3 frame count of the clip and the slice (24 fps) |
| `slice_run_id` | INTEGER, FK → `lab_voice_run.id` | NULL | — | The slice. `ON DELETE SET NULL` |
| `take_id` | INTEGER, FK → `character_take.id` | NULL | — | The take that makes the clip. NULL until started. `ON DELETE SET NULL` |

```sql
CREATE TABLE av_lab_segment (
    id           INTEGER PRIMARY KEY,
    test_id      INTEGER NOT NULL REFERENCES av_lab_test(id) ON DELETE CASCADE,
    position     INTEGER NOT NULL,
    start_word   INTEGER NOT NULL,
    end_word     INTEGER NOT NULL,
    text         TEXT NOT NULL,
    start_s      REAL NOT NULL,
    end_s        REAL NOT NULL,
    clip_frames  INTEGER NOT NULL,
    slice_run_id INTEGER REFERENCES lab_voice_run(id) ON DELETE SET NULL,
    take_id      INTEGER REFERENCES character_take(id) ON DELETE SET NULL,
    UNIQUE (test_id, position)
);
CREATE INDEX idx_av_lab_segment_take ON av_lab_segment (take_id);
```

### 4.72 `shot_voice_source`

*Added in FLOW-008 (migration `0078`).* Which voice a **presenter shot** of a continuous explainer is heard with in the render (F-9). Only a shot switched to `clip` has a row: the scene's voice take is then silent for exactly the shot's span and the selected clip's own sound plays there (brought to the take's loudness over that span, with a 50 ms crossfade at both edges). A shot with no row is on `take`, the default: the take plays over it and the clip's own sound is dropped. The row is written by `PUT /api/projects/{id}/shot-takes/{scene_id}/{shot_id}/voice-source` and is deleted when the shot goes back to `take`. It counts only while `shot_plan_id` is the **newest** plan of the scene (worked out on every read), so planning the scene again, which makes new cut windows, puts every shot of the scene back on `take`. It is offered only for a `presenter` shot of a continuous explainer; a B-roll clip has no copy of the voice.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (project_id, scene_id, shot_id)` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug id |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's plan |
| `shot_plan_id` | INTEGER, FK → `shot_plan.id` | NOT NULL | — | The plan the switch was set on. `ON DELETE CASCADE` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_voice_source (
    id           INTEGER PRIMARY KEY,
    project_id   INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id     TEXT NOT NULL,
    shot_id      TEXT NOT NULL,
    shot_plan_id INTEGER NOT NULL REFERENCES shot_plan(id) ON DELETE CASCADE,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, scene_id, shot_id)
);
CREATE INDEX idx_shot_voice_source_project ON shot_voice_source (project_id);
```

### 4.73 `lab_graphic_run`

*Added in GFX-002 (migration `0079`).* One line of an explainer script that the Graphics lab makes graphics for. It belongs to no project. The owner types only `line_text` and `orientation`; the other columns are filled by later phases (GFX-003 the brief, GFX-004 the speech and the word times, GFX-012 the trial case). Asking the director again makes a **new** run, so a brief never changes under the renders made from it. What a run is doing (`new`, `writing_brief`, `brief_ready` or `brief_failed`) is worked out on every read from the jobs and the stored fields (`services/graphics_lab.run_state`); only `last_error` is stored, for a failure that no job holds. The size of every video of a run is worked out from `orientation` (landscape 1920 x 1080, portrait 1080 x 1920, 24 frames a second) and is not stored.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `line_text` | TEXT | NOT NULL | — | The line, trimmed, 1 to 3,000 characters (`graphics_lab.LINE_MAX_CHARS`; checked by the service) |
| `orientation` | TEXT | NOT NULL | — | `landscape` or `portrait` (`CHECK`) |
| `voice_id` | INTEGER, FK → `voice.id` | NULL | — | The saved voice that speaks the line (GFX-004). `ON DELETE SET NULL` |
| `speech_run_id` | INTEGER, FK → `lab_voice_run.id` | NULL | — | The Voice lab speech of the line (GFX-004). `ON DELETE SET NULL` |
| `timing_job_id` | INTEGER, FK → `job.id` | NULL | — | The `time_lab_graphic_words` job (GFX-004). `ON DELETE SET NULL` |
| `timing` | JSON | NULL | — | The start and end of each word of the line (Section 5, "The Graphics lab run"). Without a voice, estimated times are written when the brief is first asked for (GFX-003). With a voice, the `time_lab_graphic_words` job writes the Parakeet times (or estimated ones, with a note) before the brief can be asked for (GFX-004). NULL until then |
| `brief_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_lab_graphic_brief` job (GFX-003). `ON DELETE SET NULL` |
| `brief` | JSON | NULL | — | What the director model wrote, checked by code (GFX-003; shape in Section 5). NULL until written |
| `resolved` | JSON | NULL | — | The brief as code resolved it: frame count, beat frames, number texts, theme, safe area, caption zone (GFX-003; shape in Section 5). Every engine's input is checked against it |
| `trial_case_key` | TEXT | NULL | — | The trial batch the run belongs to, as `<set>:<case>` (for example `3:T05`: set 3, excerpt T05); NULL for a run made from the form (GFX-012). A set is found with `LIKE '<set>:%'` |
| `last_error` | TEXT | NULL | — | A failure that no job holds |

```sql
CREATE TABLE lab_graphic_run (
    id             INTEGER PRIMARY KEY,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    line_text      TEXT NOT NULL,
    orientation    TEXT NOT NULL CHECK (orientation IN ('landscape', 'portrait')),
    voice_id       INTEGER REFERENCES voice(id) ON DELETE SET NULL,
    speech_run_id  INTEGER REFERENCES lab_voice_run(id) ON DELETE SET NULL,
    timing_job_id  INTEGER REFERENCES job(id) ON DELETE SET NULL,
    timing         JSON,
    brief_job_id   INTEGER REFERENCES job(id) ON DELETE SET NULL,
    brief          JSON,
    resolved       JSON,
    trial_case_key TEXT,
    last_error     TEXT
);
CREATE INDEX idx_lab_graphic_run_created ON lab_graphic_run (created_at);
CREATE INDEX idx_lab_graphic_run_trial_case ON lab_graphic_run (trial_case_key);
```

### 4.74 `lab_graphic_render`

*Added in GFX-002 (migration `0079`).* One engine's attempt at a run. `engine` is `remotion_templates`, `python_templates`, `remotion_blocks` or `generated_component` (`CHECK`; the registry is `services/graphics_engines.ENGINES`). `attempt` counts the renders of one engine of a run from 1: asking the model again, or rendering again, adds one, and nothing is ever replaced. `input` is what the engine draws from (the template spec, the block scene or the component code) and `input_job_id` the model call that wrote it; the two template engines share one spec but have a render each. `repeat_of` names the render a "render again" was made from (the same input, no model call). `media_path` is the finished video under `media/lab/` (NULL until stored); `verdict` and `note` are what the owner decided after watching. Deleting the run deletes its renders (`CASCADE`); the video files are deleted by code, and only when no remaining row uses them.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `run_id` | INTEGER, FK → `lab_graphic_run.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (run_id, engine, attempt)` |
| `engine` | TEXT | NOT NULL | — | One of the four engine keys (`CHECK`) |
| `attempt` | INTEGER | NOT NULL | — | From 1, for each engine of a run |
| `input_job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote `input`. `ON DELETE SET NULL` |
| `input` | JSON | NULL | — | The engine's input |
| `repeat_of` | INTEGER, FK → `lab_graphic_render.id` | NULL | — | The render this one repeats. `ON DELETE SET NULL` |
| `render_job_id` | INTEGER, FK → `job.id` | NULL | — | The `render_lab_graphic` job. `ON DELETE SET NULL` |
| `media_path` | TEXT | NULL | — | The video, under `media/lab/` (`lab/<32 hex>.<ext>`) |
| `metrics` | JSON | NULL | — | What was measured on the video |
| `warnings` | JSON | NULL | — | What the checks found that is not an error |
| `verdict` | TEXT | NULL | — | `good`, `usable` or `bad` (`CHECK`); NULL until the owner decides. Changed with `PATCH /api/lab/graphics/renders/{id}` |
| `note` | TEXT | NULL | — | The owner's note, trimmed, at most 1000 characters (checked by the service) |
| `last_error` | TEXT | NULL | — | A failure no job holds |

```sql
CREATE TABLE lab_graphic_render (
    id            INTEGER PRIMARY KEY,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    run_id        INTEGER NOT NULL REFERENCES lab_graphic_run(id) ON DELETE CASCADE,
    engine        TEXT NOT NULL CHECK (engine IN ('remotion_templates', 'python_templates',
                                                  'remotion_blocks', 'generated_component')),
    attempt       INTEGER NOT NULL,
    input_job_id  INTEGER REFERENCES job(id) ON DELETE SET NULL,
    input         JSON,
    repeat_of     INTEGER REFERENCES lab_graphic_render(id) ON DELETE SET NULL,
    render_job_id INTEGER REFERENCES job(id) ON DELETE SET NULL,
    media_path    TEXT,
    metrics       JSON,
    warnings      JSON,
    verdict       TEXT CHECK (verdict IS NULL OR verdict IN ('good', 'usable', 'bad')),
    note          TEXT,
    last_error    TEXT,
    UNIQUE (run_id, engine, attempt)
);
CREATE INDEX idx_lab_graphic_render_run_engine ON lab_graphic_render (run_id, engine);
```

### 4.75 `graphic_theme`

*Added in EXG-001 (migration `0080`).* One version of the theme every graphic of a project uses: the palette, the accent, the background style, the motion and the mood, written once for the video (EG-7). It follows Section 2.1: every run or edit is a new row with the next `version`, and a stored row is never changed. `inputs` holds the Story Bible the version was written from, so it is out of date when the newest Story Bible is another one (worked out on read, never stored). `content` is `{theme, reason, notes}`. Since EXG-002 the `write_graphic_theme` job writes it (Section 5, `job.input` and `job.output` for a `write_graphic_theme` job); a `manual` version is allowed by the CHECK but nothing writes one (editing the theme by hand is out of scope).

**JSON shapes.**

- `inputs` is `{"artifacts": [{"kind": "story_bible", "id": 12, "version": 3}], "feedback": {"text": "...", "base_version": 1}}`. `feedback` is there only when the version was made with the owner's note (`user_feedback`). The version is **out of date** when the newest Story Bible is not the recorded one (`provenance.same_row`), worked out on every read in `services/graphic_theme.py`; nothing is stored. A new theme does not make any graphic write again (§3.3 of `Explainer_graphics_implementation_phases.md`).
- `content` is `{"theme": {"palette": "dark", "accent": "#2ED573", "background": "grid", "motion": "snappy", "mood": "confident, data-driven"}, "reason": "...", "notes": []}`. `palette` is `dark` or `light`, `background` is `solid`, `gradient`, `grid` or `glow`, `motion` is `snappy`, `smooth` or `calm`, `mood` is at most 40 characters and `reason` at most 200 (`services/graphic_theme_writer.py`, which reuses `graphics_brief_writer.check_theme`). **`theme.accent` is the accent after the contrast rule** of `graphics_resolve.theme_for`: the model's colour when its contrast on the palette's background is at least 3.0, otherwise the palette's default colour, and `notes` then holds one sentence naming the colour that was replaced. So `content["theme"]` can be passed straight to `theme_for` later without a second note.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (project_id, version)` |
| `version` | INTEGER | NOT NULL | — | From 1, for each project |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the version was built from (the Story Bible) |
| `content` | JSON | NOT NULL | — | `{theme, reason, notes}` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE graphic_theme (
    id         INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version    INTEGER NOT NULL,
    source     TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id     INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
CREATE INDEX idx_graphic_theme_project ON graphic_theme (project_id);
```

### 4.76 `shot_graphic_brief`

*Added in EXG-001 (migration `0080`).* One version of the brief of one **graphic shot**: what the graphic shows, its facts, derived values and beats. It follows Section 2.1 like `shot_definition`: every run is a new row with the next `version` of that shot, and a stored row is never changed. `scene_id` is the scene's slug id and `shot_id` the shot's id in that scene's shot plan; `shot_plan_id` is the plan the brief was written for (NULL once that plan row is deleted). `inputs` holds the plan, the shot's skeleton hash, the context (the sentences around the shot) and its hash, and the take and timing the plan used. A brief is out of date when any of them changed. `content` is the brief. Since EXG-004 the `write_shot_graphic_brief` job writes it (Section 5, `job.input` and `job.output` for a `write_shot_graphic_brief` job).

**`inputs` (EXG-004):** `{"artifacts": [{"kind": "shot_plan", "id", "version"}, {"kind": "story_bible", "id", "version"}, {"kind": "speech_take", "id", "timing_id"}], "skeleton_sha256": "...", "shot": {"start_word", "last_word", "start_s", "end_s"}, "words": [{"text", "start", "end"}, ...], "context": {"first_word", "last_word", "text", "sha256"}, "feedback"?}`. `skeleton_sha256` is a small hash of the stored cut shot's own fields (`type`, `start_word`, `last_word`, `start_s`, `end_s`, `spoken_text`, `description`), so planning a scene again with this shot unchanged keeps the brief current even though the plan row is new. The plan's `id` and `version` are recorded but are not compared. `words` are the shot's words with their times in the speech, which is what the beat times shown on the panel are worked out from. The context runs from the sentence before the shot's first sentence to the sentence after its last.

**`inputs` of an overlay's brief (OVL-004, `target = 'overlay'`):** `{"artifacts": [{"kind": "story_bible", "id", "version"}, {"kind": "speech_take", "id", "timing_id"}], "overlay": {"first_word", "last_word", "start_s", "end_s", "text"}, "words": [{"text", "start", "end"}], "context": {"first_word", "last_word", "text", "sha256"}}` and `feedback` when the owner wrote a note. There is **no `shot_plan` artifact and no `skeleton_sha256`**: an overlay depends on the take and on its own place, never on the shots, so a new shot plan never makes it out of date. `overlay.start_s` and `end_s` are seconds on the scene's clock (`graphic_overlays.Overlay`), and `words` are timed from `start_s`. It is out of date when `start_s` or `end_s`, the context hash, the take or the take's timing changed. Its `content` is the same as a shot's.

**`content` (EXG-004):** `{"kind", "intent", "visual_brief", "facts": [...], "derived": [...], "beats": [...]}`, the lab's brief (Section 5, the Graphics lab run) **without `theme`**: the video's theme is `graphic_theme`. A fact's `said_as` is found in the shot's words or in the sentences around them; a beat's `phrase` is found in the shot's own words only. Beat times are not stored: they are worked out on read.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug id |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's plan; for an overlay, `{first}-{last}` (OVL-001) |
| `target` | TEXT | NOT NULL | `'shot'` | `shot` or `overlay` (`CHECK`; since migration `0102`). `UNIQUE (project_id, target, scene_id, shot_id, version)` |
| `shot_plan_id` | INTEGER, FK → `shot_plan.id` | NULL | — | The plan it was written for. NULL for an overlay. `ON DELETE SET NULL` |
| `version` | INTEGER | NOT NULL | — | From 1, for each shot |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the version was built from |
| `content` | JSON | NOT NULL | — | The brief |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_graphic_brief (
    id           INTEGER PRIMARY KEY,
    project_id   INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id     TEXT NOT NULL,
    shot_id      TEXT NOT NULL,
    shot_plan_id INTEGER REFERENCES shot_plan(id) ON DELETE SET NULL,
    version      INTEGER NOT NULL,
    source       TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
    job_id       INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs       JSON NOT NULL,
    content      JSON NOT NULL,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    target       TEXT NOT NULL DEFAULT 'shot' CHECK (target IN ('shot', 'overlay')),
    UNIQUE (project_id, target, scene_id, shot_id, version)
);
CREATE INDEX idx_shot_graphic_brief_project_scene ON shot_graphic_brief (project_id, scene_id);
```

### 4.77 `shot_graphic`

*Added in EXG-001 (migration `0080`).* One attempt of one engine for the brief of a graphic shot. Every graphic shot gets both a **generated component** and a **block scene** (EG-4), and each attempt is a row. `engine` is `generated_component` or `remotion_blocks` (`CHECK`). `attempt` counts the attempts of one engine for a brief from 1: asking the model again, or repairing a component, adds one, and nothing is ever replaced. `repair_of` names the attempt a repaired component was made from. The row is made when its model call is queued, so the columns below `engine` stay NULL until they are written.

- **`input`** is what the engine draws from: the component code or the block scene, with its checks and warnings. `input_job_id` is the model call that wrote it.
- **`inputs`** records what the attempt was made with: the resolved brief and the version of the theme. A video is out of date when the brief resolved now differs from it (a new theme).
- **`media_path`** is the finished video, `media/<project_id>/<32 hex>.mp4`; `frame_count` is its measured frame count. `render_job_id` is the `render_shot_graphic` job.
- **`failed_outright`** is set on the newest attempt of a component that has no video and that nothing more will be tried for (its call, its browser check or its render still fails after the repairs). It is **not** set by warnings, by an unreachable motion service, or by a silent visual break. The rule that picks a shot's video (EXG-007) switches to the blocks only when it is set. Since EXG-006 the component jobs write it only after the chain's repairs (`graphics_component_repairs`) are used up, or at once when the component call gave no usable answer.

**What is stored (EXG-005).** `input`, `inputs`, `metrics` and `warnings` are written by the jobs:

- **`inputs`** (written when the attempt is made): `{"resolved": {...}, "resolved_sha256": "...", "brief": {"id", "version"}, "theme": {"id", "version"}, "rerender_of"?: <shot_graphic.id>}`. `resolved` is the Graphics lab's resolved brief (Section 5, the Graphics lab run) for this shot: `timing_source` is `take`, `frames` is the clip's length and the beats' frames are counted from the clip's first frame. `resolved_sha256` is the hash a video is compared with to know whether it is out of date. `rerender_of` is on an attempt made for a new theme: it draws again the `input` of that attempt, with no model call.
- **`input` of a component:** `{"code": "...", "checks": {"checked", "passed", "stage", "errors", "check_s", "asked_again", "repairs", "repair_limit", "reason"?}, "warnings": [...]}`. `checked` is false when the motion service could not be reached (the code is then kept "not checked"). `repairs` is how many repair asks the job that wrote this input made, `repair_limit` the setting it ran under, and `asked_again` is true when `repairs` is above 0. A component that still fails keeps its `code` and `checks.errors` and has no video.
- **`input` of a block scene:** the checked scene `{"elements": [...]}` with `"layout": {"checked", "problems": [...], "asked_again", ...}` added.
- **`metrics`** (written with the video): `{"engine", "composition", "render_s", "job_s", "size_bytes", "frames", "width", "height", "fps", "codec", "pix_fmt", "checks": {"frames", "size", "fps", "codec", "pix_fmt"}, "timing_source", "voice": false, "encoding", "versions", "layout_problems", "untraced_numbers"?}`. A video whose measured frames, size, rate, codec or pixel format are not the clip's is not kept: the job fails with the mismatch and the attempt keeps the metrics but no `media_path`.
- **`warnings`:** the layout problems of a scene, or the untraced numbers of a component (a number typed in the code, or in the text the browser showed, that neither a fact nor the sentences around the shot say).
- **`last_error`** holds the message of a failed attempt, or the errors of an outright failure.

Deleting a brief deletes its attempts (`CASCADE`). The video files are deleted by code, and by the project's folder when the project is deleted.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug id |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's plan; for an overlay, `{first}-{last}` (OVL-001) |
| `target` | TEXT | NOT NULL | `'shot'` | `shot` or `overlay`, the same as its brief's (`CHECK`; since migration `0102`) |
| `brief_id` | INTEGER, FK → `shot_graphic_brief.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (brief_id, engine, attempt)` |
| `engine` | TEXT | NOT NULL | — | `generated_component` or `remotion_blocks` (`CHECK`) |
| `attempt` | INTEGER | NOT NULL | — | From 1, for each engine of a brief |
| `repair_of` | INTEGER, FK → `shot_graphic.id` | NULL | — | The attempt this repairs. `ON DELETE SET NULL` |
| `input` | JSON | NULL | — | The component code or the block scene, with its checks and warnings |
| `input_job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote `input`. `ON DELETE SET NULL` |
| `render_job_id` | INTEGER, FK → `job.id` | NULL | — | The `render_shot_graphic` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NULL | — | The resolved brief and the theme version it was made with |
| `media_path` | TEXT | NULL | — | The video, under the project's media folder |
| `frame_count` | INTEGER | NULL | — | The video's measured frame count |
| `metrics` | JSON | NULL | — | What was measured on the video |
| `warnings` | JSON | NULL | — | What the checks found that is not an error |
| `last_error` | TEXT | NULL | — | A failure no job holds, or the errors of an outright failure |
| `failed_outright` | BOOLEAN | NOT NULL | `0` | See above |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_graphic (
    id              INTEGER PRIMARY KEY,
    project_id      INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id        TEXT NOT NULL,
    shot_id         TEXT NOT NULL,
    brief_id        INTEGER NOT NULL REFERENCES shot_graphic_brief(id) ON DELETE CASCADE,
    engine          TEXT NOT NULL CHECK (engine IN ('generated_component', 'remotion_blocks')),
    attempt         INTEGER NOT NULL,
    repair_of       INTEGER REFERENCES shot_graphic(id) ON DELETE SET NULL,
    input           JSON,
    input_job_id    INTEGER REFERENCES job(id) ON DELETE SET NULL,
    render_job_id   INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs          JSON,
    media_path      TEXT,
    frame_count     INTEGER,
    metrics         JSON,
    warnings        JSON,
    last_error      TEXT,
    failed_outright BOOLEAN NOT NULL DEFAULT 0,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    target          TEXT NOT NULL DEFAULT 'shot' CHECK (target IN ('shot', 'overlay')),
    UNIQUE (brief_id, engine, attempt)
);
CREATE INDEX idx_shot_graphic_brief_engine ON shot_graphic (brief_id, engine);
CREATE INDEX idx_shot_graphic_project_scene ON shot_graphic (project_id, scene_id);
```

### 4.78 `shot_graphic_choice`

*Added in EXG-001 (migration `0080`).* The version of a graphic shot the owner chose to use in the video, instead of the rule's pick (EG-5). One row per shot, like `shot_voice_source`. A row names the brief it was set on (`brief_id`) and counts only while that brief is still the shot's current one, so a new brief puts the shot back on the rule (worked out on every read). EXG-007 uses it: `PUT /api/projects/{id}/graphics/{scene_id}/{shot_id}/choice` writes or (for Automatic) deletes the row, and `shot_graphics.state` reads it.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (project_id, target, scene_id, shot_id)` |
| `scene_id` | TEXT | NOT NULL | — | The scene's slug id |
| `shot_id` | TEXT | NOT NULL | — | The shot's id in the scene's plan; for an overlay, `{first}-{last}` (OVL-001) |
| `target` | TEXT | NOT NULL | `'shot'` | `shot` or `overlay` (`CHECK`; since migration `0102`) |
| `brief_id` | INTEGER, FK → `shot_graphic_brief.id` | NOT NULL | — | The brief the choice was set on. `ON DELETE CASCADE` |
| `engine` | TEXT | NOT NULL | — | `generated_component` or `remotion_blocks` (`CHECK`) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE shot_graphic_choice (
    id         INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id   TEXT NOT NULL,
    shot_id    TEXT NOT NULL,
    brief_id   INTEGER NOT NULL REFERENCES shot_graphic_brief(id) ON DELETE CASCADE,
    engine     TEXT NOT NULL CHECK (engine IN ('generated_component', 'remotion_blocks')),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    target     TEXT NOT NULL DEFAULT 'shot' CHECK (target IN ('shot', 'overlay')),
    UNIQUE (project_id, target, scene_id, shot_id)
);
CREATE INDEX idx_shot_graphic_choice_project ON shot_graphic_choice (project_id);
```

### 4.79 `scene_render`

*Added in SCN-003 (migration `0085`).* One finished video of **one scene** (`Scene_pipeline_implementation_phases.md`, SCN-003): the scene's shots in order, each the selected clip trimmed to its shot, or a **placeholder** (a still picture with the shot's title, why it has no clip and its one-sentence description, silent, for the shot's planned length), with the scene's narration and the music of the current placement cut to the scene's window. Same size and codecs as a story render. Renders are numbered per scene (`UNIQUE (project_id, scene_id, render_number)`) and are never changed or deleted; a newer render does not replace an older one. **A row exists only for a render that succeeded** (`jobs/render_scene.py` adds it through `services/scene_renders.save_scene_render` in the transaction that marks the job succeeded); a failed or cancelled job leaves no row. The file is stored under `media/{project_id}/` and has no `asset` row. `scene_id` is the slug id of the scene in the project's scene discovery (it is not a foreign key). **Out of date is computed on read** (`services/scene_renders.state`).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NOT NULL | — | The scene's id in the scene discovery |
| `render_number` | INTEGER | NOT NULL | — | 1, 2, 3 ... for this scene (the highest plus 1) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `render_scene` job that made it. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | The timeline the render was made from, the scene starting at frame 0 (Section 5, "The scene render") |
| `levels` | JSON | NOT NULL | — | What was measured and changed per shot and for the narration; same shape as `story_render.levels`, with `placeholder: true` on a placeholder shot |
| `path` | TEXT | NOT NULL | — | The video, under the project's media folder |
| `size_bytes` | INTEGER | NOT NULL | — | |
| `sha256` | TEXT | NOT NULL | — | |
| `width`, `height` | INTEGER | NULL | — | Measured with ffprobe |
| `frame_count` | INTEGER | NULL | — | Measured with ffprobe; equals `inputs.total_frames` (the job checks it) |
| `duration_s` | FLOAT | NULL | — | Measured with ffprobe |
| `audio` | JSON | NULL | — | `{codec, sample_rate, channels}` of the audio stream |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE scene_render (
    id             INTEGER PRIMARY KEY,
    project_id     INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scene_id       TEXT NOT NULL,
    render_number  INTEGER NOT NULL,
    job_id         INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs         JSON NOT NULL,
    levels         JSON NOT NULL,
    path           TEXT NOT NULL,
    size_bytes     INTEGER NOT NULL,
    sha256         TEXT NOT NULL,
    width          INTEGER,
    height         INTEGER,
    frame_count    INTEGER,
    duration_s     FLOAT,
    audio          JSON,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_scene_render_project_id UNIQUE (project_id, scene_id, render_number)
);
CREATE INDEX idx_scene_render_project_scene ON scene_render (project_id, scene_id);
```

### 4.80 `thumbnail_concepts`

*Added with the thumbnail flow (migration `0086`).* One version of the four thumbnail concepts of a project. It follows Section 2.1: every run or edit is a new row with the next `version`, and a stored row is never changed. `source` is `ai` (the `write_thumbnail_concepts` job, a call to the Story-role text model; Section 5) or `manual` (the owner edited the concepts and saved). `inputs` is `{"artifacts": [{"kind": "story_bible", "id", "version"}], "script_sha256", "feedback"?, "edited_from"?}` (YTF-006; an older version may also list a `story_render` artifact, which is ignored, and may have no `script_sha256`). A version is **out of date** when the newest Story Bible is not the recorded one, or the project's script no longer has the recorded hash (worked out on read in `services/thumbnail_concepts.py`; nothing is stored); a render has no part in it. `content` is `{"hooks": {viewer, promise, hooks: [{id, hook, strategy, emotion, visual, delivered_by}]}, "concepts": [4 items]}`; each concept is `{label, strategy (one of the click playbook, four different in the four concepts), hook_id (a hook of `hooks`), click_reason, headline (may be empty), text_area, people: [{id, look}] (at most 1), environment (a place id or null), people_reason, image_prompt}`. A version made before the click hooks has no `hooks`; its concepts are `{label, idea, composition, background, mood, headline, text_area, people: [{id, look, expression, pose}], environment (missing in a still older version), people_reason}` with no `image_prompt`, and it is drawn from those fields but cannot be saved as an edit.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, 3 ... (the highest plus 1) |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote it; NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What it was written from |
| `content` | JSON | NOT NULL | — | The concepts |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE thumbnail_concepts (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    source      TEXT NOT NULL,
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_thumbnail_concepts_source_valid CHECK (source IN ('ai', 'manual')),
    CONSTRAINT uq_thumbnail_concepts_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_thumbnail_concepts_project ON thumbnail_concepts (project_id);
```

### 4.81 `thumbnails`

*Added with the thumbnail flow (migration `0086`).* One thumbnail picture made from one concept of one concept version. The owner's "Make images" press adds one row per ticked concept and starts one Image lab run for each (`lab_run_id`): text to image when the concept has no people, the edit endpoint with the people's look pictures when it has. When the picture is stored, `services/thumbnails.on_thumbnail_image_stored` sets `background_image_id` and draws the headline on it (`services/thumbnail_compose.py`), storing the finished PNG under `media/{project_id}/` (`path`, no `asset` row). `headline` and `text_area` start as the concept's; changing the headline draws the picture again with no GPU work. At most one thumbnail of a project is `chosen`. A thumbnail is out of date when its concept version is (worked out on read). The model's own picture stays in `media/lab/` like every other pipeline picture.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `concept_version` | INTEGER | NOT NULL | — | The `thumbnail_concepts.version` it was made from (not a foreign key) |
| `concept_index` | INTEGER | NOT NULL | — | The concept's place in that version, from 0 |
| `lab_run_id` | INTEGER, FK → `lab_run.id` | NULL | — | The run that makes the picture. `ON DELETE SET NULL` |
| `background_image_id` | INTEGER, FK → `lab_image.id` | NULL | — | The picture the run made; NULL until it is stored. `ON DELETE SET NULL` |
| `path` | TEXT | NULL | — | The finished PNG; NULL until it is drawn |
| `width`, `height` | INTEGER | NULL | — | Size of the finished PNG |
| `headline` | TEXT | NOT NULL | — | The text drawn on the picture (may be empty) |
| `text_area` | TEXT | NOT NULL | — | Where the headline goes: `left`, `right`, `top`, `bottom`, `top_left`, `top_right`, `bottom_left` or `bottom_right` |
| `chosen` | BOOLEAN | NOT NULL | `0` | The project's chosen thumbnail |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE thumbnails (
    id                  INTEGER PRIMARY KEY,
    project_id          INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    concept_version     INTEGER NOT NULL,
    concept_index       INTEGER NOT NULL,
    lab_run_id          INTEGER REFERENCES lab_run(id) ON DELETE SET NULL,
    background_image_id INTEGER REFERENCES lab_image(id) ON DELETE SET NULL,
    path                TEXT,
    width               INTEGER,
    height              INTEGER,
    headline            TEXT NOT NULL,
    text_area           TEXT NOT NULL,
    chosen              BOOLEAN NOT NULL DEFAULT 0,
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_thumbnails_project ON thumbnails (project_id);
CREATE INDEX idx_thumbnails_lab_run ON thumbnails (lab_run_id);
```

### 4.82 `callout_look`

*Added in CMO-002 (migration `0089`).* One version of the look every motion callout of a project shares: the panel, the corners, the entrance, how a key word stands out, the density and a note on what makes the callouts belong together, written once for the video (CM-7). It follows Section 2.1: every run is a new row with the next `version`, and a stored row is never changed. `inputs` holds the graphics look and the Story Bible the version was written from, so it is out of date when the graphics look is out of date, and carries a note when the newest graphics look is not the recorded one (worked out on read, never stored). `content` is `{look, reason}`. The `write_callout_look` job writes it (Section 5, `job.input` and `job.output` for a `write_callout_look` job); the only `source` is `ai`.

**JSON shapes.**

- `inputs` is `{"artifacts": [{"kind": "graphic_theme", "id": 3, "version": 2}, {"kind": "story_bible", "id": 12, "version": 3}], "feedback": {"text": "...", "base_version": 1}}`. `feedback` is there only when the version was made with the owner's note (`user_feedback`). The version is **out of date** only when the graphics look is itself out of date (the Story Bible changed). A newer graphics look than the recorded one leaves it current and sets a `theme_note` on the state (CMO-003), worked out on every read in `services/callout_look.py`; nothing is stored.
- `content` is `{"look": {"panel": "card", "corners": "soft", "entrance": "fade_up", "emphasis": "...", "density": "balanced", "notes": "..."}, "reason": "..."}`. `panel` is `none`, `card`, `glass`, `underline` or `ribbon`; `corners` is `sharp`, `soft` or `round`; `entrance` is `fade_up`, `wipe`, `pop` or `draw`; `density` is `airy`, `balanced` or `compact`; `emphasis` is at most 160 characters, `notes` at most 300 and `reason` at most 200 (`services/callout_look_writer.py`).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (project_id, version)` |
| `version` | INTEGER | NOT NULL | — | From 1, for each project |
| `source` | TEXT | NOT NULL | — | `ai` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote it. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the version was built from (the graphics look and the Story Bible) |
| `content` | JSON | NOT NULL | — | `{look, reason}` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE callout_look (
    id         INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version    INTEGER NOT NULL,
    source     TEXT NOT NULL CHECK (source IN ('ai')),
    job_id     INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, version)
);
CREATE INDEX idx_callout_look_project ON callout_look (project_id);
```

### 4.83 `callout_graphic`

*Added in CMO-002 (migration `0089`); written from CMO-003 (`generated_component`) and CMO-004 (`remotion_blocks`).* One attempt of one engine for one callout. Every callout of a `motion` project gets both a **generated component** and a **block scene**, and each attempt is a row, like `shot_graphic`. `engine` is `generated_component` or `remotion_blocks` (`CHECK`). `match_key` is a hash of the callout's scene, unit, phrase, type and number of items or sides, so an attempt can be used for any callout of any plan version with the same key (a manual edit of the words keeps its code). `attempt` counts the attempts of one engine for a match key from 1, and nothing is replaced. `repair_of` names the attempt a repaired component was made from. `input` is the component code or the block scene, `inputs` the resolved callout and its hash, `preview_path` the H.264 preview under `media/<project_id>/`, and `failed_outright` is set on the newest attempt of a version that nothing more will be tried for.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (project_id, match_key, engine, attempt)` |
| `plan_id` | INTEGER, FK → `callout_plan.id` | NULL | — | The plan version the attempt was made for. `ON DELETE SET NULL` |
| `callout_id` | TEXT | NOT NULL | — | The callout's id in that plan |
| `match_key` | TEXT | NOT NULL | — | See above |
| `engine` | TEXT | NOT NULL | — | `generated_component` or `remotion_blocks` (`CHECK`) |
| `attempt` | INTEGER | NOT NULL | — | From 1, for each engine of a match key |
| `repair_of` | INTEGER, FK → `callout_graphic.id` | NULL | — | The attempt this repairs. `ON DELETE SET NULL` |
| `input` | JSON | NULL | — | The component code or the block scene |
| `input_job_id` | INTEGER, FK → `job.id` | NULL | — | The job that wrote `input`. `ON DELETE SET NULL` |
| `preview_job_id` | INTEGER, FK → `job.id` | NULL | — | The `render_callout_preview` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NULL | — | The resolved callout and its hash |
| `preview_path` | TEXT | NULL | — | The preview, under the project's media folder |
| `metrics` | JSON | NULL | — | What was measured on the preview |
| `warnings` | JSON | NULL | — | What the checks found that is not an error |
| `last_error` | TEXT | NULL | — | A failure no job holds, or the errors of an outright failure |
| `failed_outright` | BOOLEAN | NOT NULL | `0` | See above |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE callout_graphic (
    id              INTEGER PRIMARY KEY,
    project_id      INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    plan_id         INTEGER REFERENCES callout_plan(id) ON DELETE SET NULL,
    callout_id      TEXT NOT NULL,
    match_key       TEXT NOT NULL,
    engine          TEXT NOT NULL CHECK (engine IN ('generated_component', 'remotion_blocks')),
    attempt         INTEGER NOT NULL,
    repair_of       INTEGER REFERENCES callout_graphic(id) ON DELETE SET NULL,
    input           JSON,
    input_job_id    INTEGER REFERENCES job(id) ON DELETE SET NULL,
    preview_job_id  INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs          JSON,
    preview_path    TEXT,
    metrics         JSON,
    warnings        JSON,
    last_error      TEXT,
    failed_outright BOOLEAN NOT NULL DEFAULT 0,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, match_key, engine, attempt)
);
CREATE INDEX idx_callout_graphic_project_key_engine ON callout_graphic (project_id, match_key, engine);
```

**JSON shapes (CMO-003).**

- `inputs` is `{"resolved": {...}, "resolved_sha256": "...", "plan": {"id", "version"}, "look": {"id", "version"}, "theme": {"id", "version"}, "rerender_of": 12}`. `resolved` is the callout as code worked out in `services/callout_graphics.resolve_callout`: `kind`, `frame_width`, `frame_height`, `motion` (the graphics look's `snappy`, `smooth` or `calm`; CMO-004), `fps`, `frames`, `exit_frame`, `parts` (`{id, text, role, colour, frame}`), `theme` (the seven colours), `fonts`, `look`, `zones` (`{placement, width, height}`; the first is the preview's), `look_version` and `theme_version`. An attempt is **current** when `resolved_sha256` is the hash of the resolved callout worked out now. `rerender_of` is there only on an attempt made for new words or colours, which has the code of an earlier attempt and no model call.
- `input` is `{"code": "...", "checks": {checked, passed, stage, errors, check_s, asked_again, repairs, repair_limit}, "warnings": [...]}`; on an outright failure it holds the last code and the errors. `checks.stage` is `transpile`, `render` or `rules` (a callout rule broken: a word of its own, too much opaque, cut text).
- For a block scene (CMO-004) `input` is `{"blocks_version": 1, "elements": [...], "layout": {checked, asked_again, problems, ...}}`. Its elements are `text`, `badge`, `node` (each with `"part": "pN"` instead of text), `arrow`, `highlight` and `panel`; every part is shown exactly once, no element has an exit, and the scene never holds a word of the model's own. A scene has no `checks` or repairs. `layout.problems` are the layout problems that remain after the one re-ask.
- `metrics` is what was measured on the preview: engine `callout_component` or `callout_blocks`, composition `Callout`, `zone`, `backdrop` (`#808080`), `render_s`, `size_bytes`, `frames`, `width`, `height`, `fps`, `codec`, `pix_fmt`, `checks`, `encoding`, `versions`.
- `match_key` is the SHA-256 of `{scene_id, unit_id, phrase, type, count}` (`count` is the number of items or sides, else 1). A failure counts as outright only while its newest attempt was written under the current callout look.

### 4.84 `callout_graphic_choice`

*Added in CMO-002 (migration `0089`); written from CMO-004.* The version of a callout the owner chose to use in the video, instead of the rule's pick (CM-4). One row per callout, named by its `match_key`; a choice counts only while the callout keeps that key. Choosing Automatic deletes the row.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE`. `UNIQUE (project_id, match_key)` |
| `match_key` | TEXT | NOT NULL | — | The callout's match key |
| `engine` | TEXT | NOT NULL | — | `generated_component` or `remotion_blocks` (`CHECK`) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE callout_graphic_choice (
    id         INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    match_key  TEXT NOT NULL,
    engine     TEXT NOT NULL CHECK (engine IN ('generated_component', 'remotion_blocks')),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (project_id, match_key)
);
```

### 4.85 `voice_recording`

*Added in REC-002 (migration `0092`); written from REC-003.* One row per recording of a person's voice for a continuous explainer with `project.take_source = 'recorded'`: received from the browser or an upload, or made by splicing a patch into a full recording. A stored row is never changed. The file is converted to the takes' format (mono, 24 kHz, 16-bit PCM WAV) and stored under the project's folder in `media/` (through `storage.save`), so deleting the project removes it with the folder.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scope` | TEXT | NOT NULL | — | `full` (the whole video in one flow), `scene` (one scene) or `patch` (a short passage that replaces a stretch of a full recording) (`CHECK`) |
| `scene_id` | TEXT | NULL | — | The scene's slug id. Set exactly when `scope = 'scene'` (`CHECK`) |
| `version` | INTEGER | NULL | — | The number of a full recording, from 1 per project. Set exactly when `scope = 'full'` (`CHECK`). `UNIQUE (project_id, version)` |
| `base_recording_id` | INTEGER, FK → `voice_recording.id` | NULL | — | For a spliced full version, the version it was made from; for a patch, the full version it patches. `ON DELETE SET NULL` |
| `patch_id` | INTEGER, FK → `voice_recording.id` | NULL | — | For a spliced full version, the patch it was made with. `ON DELETE SET NULL` |
| `text` | TEXT | NOT NULL | — | What the person was asked to read |
| `origin` | TEXT | NOT NULL | — | `browser`, `upload` or `splice` (`CHECK`) |
| `path` | TEXT | NOT NULL | — | The converted WAV, relative to `media/` |
| `size_bytes` | INTEGER | NOT NULL | — | Size of the stored file |
| `sha256` | TEXT | NOT NULL | — | Hash of the stored file |
| `duration_s` | REAL | NOT NULL | — | The length measured with ffprobe |
| `inputs` | JSON | NOT NULL | — | The speech units' rows and versions the text came from, and for a patch its region. A received recording (REC-003) also has `source`: `{"format", "size_bytes", "sha256"}` of the file as it was sent, before conversion. A full recording (REC-004) also has `scenes`: `[{"scene_id", "text", "plan_id", "plan_version"}]` in script order, the script as it was read, and `artifacts`: one `speech_units` entry for each scene. A patch (REC-006) has `region` instead of `scenes`, as described in the REC-006 update at the top; a spliced version has `scenes`, `artifacts`, `base` (`{id, version, sha256}`), `fade_samples` and `patches` |
| `created_at` | DATETIME | NOT NULL | now | |

A scene recording (REC-003) is written together with a recorded `speech_unit_audio` take that points at the same `path`; the take's `inputs.recording` names this row.

```sql
CREATE TABLE voice_recording (
    id                INTEGER PRIMARY KEY,
    project_id        INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    scope             TEXT NOT NULL CHECK (scope IN ('full', 'scene', 'patch')),
    scene_id          TEXT,
    version           INTEGER,
    base_recording_id INTEGER REFERENCES voice_recording(id) ON DELETE SET NULL,
    patch_id          INTEGER REFERENCES voice_recording(id) ON DELETE SET NULL,
    text              TEXT NOT NULL,
    origin            TEXT NOT NULL CHECK (origin IN ('browser', 'upload', 'splice')),
    path              TEXT NOT NULL,
    size_bytes        INTEGER NOT NULL,
    sha256            TEXT NOT NULL,
    duration_s        REAL NOT NULL,
    inputs            JSON NOT NULL,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((scope = 'scene') = (scene_id IS NOT NULL)),
    CHECK ((scope = 'full') = (version IS NOT NULL)),
    UNIQUE (project_id, version)
);
CREATE INDEX idx_voice_recording_project ON voice_recording (project_id);
```

### 4.86 `voice_recording_timing`

*Added in REC-002 (migration `0092`); written from REC-004.* The time of every script word of one recording, shaped like `speech_word_timing` (Section 4.68). It is a separate table so that `speech_word_timing`, which belongs to one `speech_unit_audio` row, is unchanged. One row per `voice_recording` row (`UNIQUE`). The words are the script's (the recording's `text`), never a transcript.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `voice_recording_id` | INTEGER, FK → `voice_recording.id` | NOT NULL | — | `UNIQUE`, `ON DELETE CASCADE` |
| `source` | TEXT | NOT NULL | — | `parakeet` or `estimated` (`CHECK`) |
| `match_percent` | REAL | NOT NULL | — | As in Section 4.68 |
| `threshold` | INTEGER | NOT NULL | — | The `word_timing_match_threshold` setting when the row was made |
| `words` | JSON | NOT NULL | — | `[{"text", "start", "end", "heard"}]` (REC-004). `heard` is true when every token of the word matched a heard word exactly, so its time was measured; false when the time was shared out between neighbours (a missed or replaced word, or the whole timing `estimated`). A timing without the flag is not trusted at a scene boundary |
| `heard_text` | TEXT | NOT NULL | `''` | What Parakeet heard |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The timing job. `ON DELETE SET NULL` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE voice_recording_timing (
    id                 INTEGER PRIMARY KEY,
    project_id         INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    voice_recording_id INTEGER NOT NULL UNIQUE REFERENCES voice_recording(id) ON DELETE CASCADE,
    source             TEXT NOT NULL CHECK (source IN ('parakeet', 'estimated')),
    match_percent      REAL NOT NULL,
    threshold          INTEGER NOT NULL,
    words              JSON NOT NULL,
    heard_text         TEXT NOT NULL DEFAULT '',
    job_id             INTEGER REFERENCES job(id) ON DELETE SET NULL,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_voice_recording_timing_project ON voice_recording_timing (project_id);
```

### 4.87 `recording_boundary_decision`

*Added in REC-002 (migration `0092`); written from REC-005.* The owner's decision on one scene boundary of one full recording version: `keep` (cut in the middle of the pause) or `cut_at` (cut at `cut_s`).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `recording_id` | INTEGER, FK → `voice_recording.id` | NOT NULL | — | The full recording version. `ON DELETE CASCADE` |
| `after_scene_id` | TEXT | NOT NULL | — | The scene before the boundary |
| `before_scene_id` | TEXT | NOT NULL | — | The scene after the boundary. `UNIQUE (recording_id, after_scene_id, before_scene_id)` |
| `decision` | TEXT | NOT NULL | — | `keep` or `cut_at` (`CHECK`) |
| `cut_s` | REAL | NULL | — | Seconds from the start of the recording. Set exactly when `decision = 'cut_at'` (`CHECK`) |
| `created_at` | DATETIME | NOT NULL | now | |
| `updated_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE recording_boundary_decision (
    id              INTEGER PRIMARY KEY,
    project_id      INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    recording_id    INTEGER NOT NULL REFERENCES voice_recording(id) ON DELETE CASCADE,
    after_scene_id  TEXT NOT NULL,
    before_scene_id TEXT NOT NULL,
    decision        TEXT NOT NULL CHECK (decision IN ('keep', 'cut_at')),
    cut_s           REAL,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((decision = 'cut_at') = (cut_s IS NOT NULL)),
    UNIQUE (recording_id, after_scene_id, before_scene_id)
);
CREATE INDEX idx_recording_boundary_decision_project ON recording_boundary_decision (project_id);
```

### 4.88 `lab_chat`

*Added in the Text lab (migration `0095`).* One conversation of the Text lab. It belongs to no project.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `created_at` | DATETIME | NOT NULL | now | |
| `updated_at` | DATETIME | NOT NULL | now | Set when a message is sent. Orders the list, newest first |
| `title` | TEXT | NOT NULL | — | The first words of the first message, or what the user typed when renaming |
| `model` | TEXT | NOT NULL | — | The chat model id of the last message (`services/chat_models.py`), which the page starts the next message with |

```sql
CREATE TABLE lab_chat (
    id         INTEGER PRIMARY KEY,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    title      TEXT NOT NULL,
    model      TEXT NOT NULL
);
CREATE INDEX idx_lab_chat_updated ON lab_chat (updated_at);
```

### 4.89 `lab_chat_message`

*Added in the Text lab (migration `0095`).* One message of a chat. A user message holds what was typed. An assistant message is created empty, with its `write_chat_reply` job, when the user sends a message; the job saves the answer here about once a second while it streams. Whether the reply is waiting, running, done or failed is the status of the job.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key. Messages are in the order of their ids |
| `created_at` | DATETIME | NOT NULL | now | |
| `chat_id` | INTEGER, FK → `lab_chat.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `role` | TEXT | NOT NULL | — | `user` or `assistant` (`CHECK`) |
| `content` | TEXT | NOT NULL | `''` | What was typed, or the answer so far (the whole answer once the job has finished) |
| `reasoning` | TEXT | NOT NULL | `''` | The model's thinking, when the server sent it. Assistant messages only |
| `model` | TEXT | NULL | — | The chat model id the reply was asked of. Assistant messages only |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_chat_reply` job that fills the message. `ON DELETE SET NULL` |
| `finish_reason` | TEXT | NULL | — | `stop`, `length`, ... from the model |
| `usage` | JSON | NULL | — | `{prompt_tokens, completion_tokens, reasoning_tokens}` (Section 5) |
| `history_dropped` | INTEGER | NOT NULL | 0 | How many of the oldest earlier messages were left out of the request because the chat was longer than the model accepts |

```sql
CREATE TABLE lab_chat_message (
    id              INTEGER PRIMARY KEY,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    chat_id         INTEGER NOT NULL REFERENCES lab_chat(id) ON DELETE CASCADE,
    role            TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content         TEXT NOT NULL DEFAULT '',
    reasoning       TEXT NOT NULL DEFAULT '',
    model           TEXT,
    job_id          INTEGER REFERENCES job(id) ON DELETE SET NULL,
    finish_reason   TEXT,
    usage           JSON,
    history_dropped INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_lab_chat_message_chat ON lab_chat_message (chat_id, id);
CREATE INDEX idx_lab_chat_message_job ON lab_chat_message (job_id);
```

### 4.90 `youtube_channel`

*Added for YouTube publishing (migration `0096`).* One connected YouTube channel of the owner. Each Google sign-in grants one channel. Connecting a channel that is already here (same `channel_id`) replaces its token and keeps one row. The refresh token is a Fernet token made with the key `YOUTUBE_TOKEN_KEY` from `.env`; it is never returned by the API, shown or logged, and the access token is never stored. If the key changes, the token cannot be read and the channel becomes `needs_reconnect`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `channel_id` | TEXT | NOT NULL | — | YouTube's id for the channel (`UC...`). `UNIQUE` |
| `title` | TEXT | NOT NULL | — | The channel's title, refreshed by **Check** |
| `thumbnail_url` | TEXT | NULL | — | The channel's picture (an `https` address), for the list in Settings |
| `token_encrypted` | TEXT | NOT NULL | — | The refresh token, encrypted |
| `scopes` | JSON | NOT NULL | — | The scopes Google granted, a list of strings (Section 5) |
| `status` | TEXT | NOT NULL | `'connected'` | `connected` or `needs_reconnect` (`CHECK`). `needs_reconnect` once Google refuses the token or it cannot be decrypted |
| `connected_at` | DATETIME | NOT NULL | now | When the channel was connected or last reconnected |
| `last_used_at` | DATETIME | NULL | — | When a call with the token last succeeded (**Check** in YT-002) |

```sql
CREATE TABLE youtube_channel (
    id              INTEGER PRIMARY KEY,
    channel_id      TEXT NOT NULL,
    title           TEXT NOT NULL,
    thumbnail_url   TEXT,
    token_encrypted TEXT NOT NULL,
    scopes          JSON NOT NULL,
    status          TEXT NOT NULL DEFAULT 'connected',
    connected_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at    DATETIME,
    CONSTRAINT ck_youtube_channel_status_valid CHECK (status IN ('connected', 'needs_reconnect')),
    CONSTRAINT uq_youtube_channel_channel_id UNIQUE (channel_id)
);
```

### 4.91 `youtube_draft`

*Added for YouTube publishing (migration `0096`; written since YT-003, by the `write_youtube_draft` job and by the owner's edit).* One version of a project's publish draft, following the provenance convention of Section 2.1: every AI draft or owner edit is a new row with the next `version`, and a stored row is never changed. `render_id` is the render it was drafted for, or NULL (migration `0097`, YTF-004) when it was drafted while its render was still being made; `inputs.render_job_id` then names the render job. Whether it is out of date is worked out on read from `inputs` (the Story Bible, the script or the scenes changed, or another render is being published); nothing is stored.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per project |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_youtube_draft` job that wrote it; NULL for a manual version. `ON DELETE SET NULL` |
| `render_id` | INTEGER, FK → `story_render.id` | NULL | — | The finished render the draft is for; NULL for a draft written while its render was still being made (`inputs.render_job_id`). `ON DELETE CASCADE` |
| `inputs` | JSON | NOT NULL | — | What it was written from (Section 5) |
| `content` | JSON | NOT NULL | — | Title, description, hashtags and tags (Section 5; a version made before YTF-002 may also hold the two old suggested declarations, which are ignored) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE youtube_draft (
    id         INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version    INTEGER NOT NULL,
    source     TEXT NOT NULL,
    job_id     INTEGER REFERENCES job(id) ON DELETE SET NULL,
    render_id  INTEGER REFERENCES story_render(id) ON DELETE CASCADE,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_youtube_draft_source_valid CHECK (source IN ('ai', 'manual')),
    CONSTRAINT uq_youtube_draft_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_youtube_draft_project ON youtube_draft (project_id);
```

### 4.92 `youtube_upload`

*Added for YouTube publishing (migration `0096`; written from YT-004).* One press of Upload. `sent` is a snapshot of exactly what was sent, so a later edit of the draft never changes the record. The result columns are filled in by the `publish_youtube` job as each step finishes. Deleting a channel sets `channel_row_id` to NULL; `sent` still names the channel. Deleting a project removes its upload rows and never touches the videos on YouTube.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `render_id` | INTEGER, FK → `story_render.id` | NOT NULL | — | The render that was uploaded. `ON DELETE CASCADE` |
| `channel_row_id` | INTEGER, FK → `youtube_channel.id` | NULL | — | The channel it went to. `ON DELETE SET NULL` |
| `draft_version` | INTEGER | NOT NULL | — | The `youtube_draft.version` the owner started from |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `publish_youtube` job. `ON DELETE SET NULL` |
| `sent` | JSON | NOT NULL | — | The snapshot (Section 5) |
| `video_id` | TEXT | NULL | — | YouTube's video id, stored the moment the insert returns |
| `privacy_applied` | TEXT | NULL | — | The visibility YouTube reports after the upload: `private`, `unlisted` or `public` (`CHECK`) |
| `processing` | TEXT | NULL | — | `waiting`, `processed`, `failed` or `gave_up` (`CHECK`). A video YouTube rejects is `failed`, with the reason in `error` |
| `thumbnail_result` | JSON | NULL | — | `{status, message, at, thumbnail_id, sha256, from_snapshot, later?}`, `status` one of `done`, `skipped`, `failed` (Section 5). NULL until the step has run |
| `captions_result` | JSON | NULL | — | The same shape (without the thumbnail's keys), for the SRT captions |
| `error` | TEXT | NULL | — | The sentence the upload failed with |
| `created_at` | DATETIME | NOT NULL | now | |
| `finished_at` | DATETIME | NULL | — | |

```sql
CREATE TABLE youtube_upload (
    id               INTEGER PRIMARY KEY,
    project_id       INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    render_id        INTEGER NOT NULL REFERENCES story_render(id) ON DELETE CASCADE,
    channel_row_id   INTEGER REFERENCES youtube_channel(id) ON DELETE SET NULL,
    draft_version    INTEGER NOT NULL,
    job_id           INTEGER REFERENCES job(id) ON DELETE SET NULL,
    sent             JSON NOT NULL,
    video_id         TEXT,
    privacy_applied  TEXT,
    processing       TEXT,
    thumbnail_result JSON,
    captions_result  JSON,
    error            TEXT,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at      DATETIME,
    CONSTRAINT ck_youtube_upload_privacy_applied_valid
        CHECK (privacy_applied IS NULL OR privacy_applied IN ('private', 'unlisted', 'public')),
    CONSTRAINT ck_youtube_upload_processing_valid
        CHECK (processing IS NULL OR processing IN ('waiting', 'processed', 'failed', 'gave_up'))
);
CREATE INDEX idx_youtube_upload_project ON youtube_upload (project_id);
```

---

### 4.93 `evidence_claim_list`

*Added for the evidence layer (migration `0098`; written from EVD-002).* One version of a project's evidence claims: the owner's marks, GLM's proposals and the owner's keep or drop choices. It follows the provenance convention of Section 2.1: every change is a new row with the next `version`, and a stored row is never changed. `source` is `manual` for the owner's marks and choices and `ai` for GLM's proposals. Out of date is worked out on read from `inputs`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per project. `UNIQUE (project_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `suggest_evidence_claims` job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | `{script_sha256, based_on_version}` (Section 5) |
| `content` | JSON | NOT NULL | — | `{next_id, claims}` (Section 5) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE evidence_claim_list (
    id         INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    version    INTEGER NOT NULL,
    source     TEXT NOT NULL,
    job_id     INTEGER,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_evidence_claim_list PRIMARY KEY (id),
    CONSTRAINT ck_evidence_claim_list_source_valid CHECK (source IN ('ai', 'manual')),
    CONSTRAINT fk_evidence_claim_list_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_claim_list_job_id_job
        FOREIGN KEY (job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_evidence_claim_list_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_evidence_claim_list_project ON evidence_claim_list (project_id);
```

### 4.94 `evidence_round`

*Added for the evidence layer (migration `0098`; written from EVD-003 by the `write_evidence_brief` job, Section 5).* One research brief written for one claim list version. The round's id in the brief is `r<round_no>`. Whether the round is imported or reviewed is worked out from the import and review rows, never stored here.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `round_no` | INTEGER | NOT NULL | — | From 1 per project. `UNIQUE (project_id, round_no)` |
| `claim_list_id` | INTEGER, FK → `evidence_claim_list.id` | NOT NULL | — | The claim list version the brief was written from. `ON DELETE CASCADE` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_evidence_brief` job. `ON DELETE SET NULL` |
| `folder` | TEXT | NOT NULL | — | The round folder, relative to the files folder (`evidence/<project_id>/r<round_no>`) |
| `brief` | JSON | NOT NULL | — | Exactly the `brief/claims.json` that was written (`Evidence_layer_implementation_phases.md` §4.4) |
| `brief_sha256` | TEXT | NOT NULL | — | The hash of that file |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE evidence_round (
    id            INTEGER NOT NULL,
    project_id    INTEGER NOT NULL,
    round_no      INTEGER NOT NULL,
    claim_list_id INTEGER NOT NULL,
    job_id        INTEGER,
    folder        TEXT NOT NULL,
    brief         JSON NOT NULL,
    brief_sha256  TEXT NOT NULL,
    created_at    DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_evidence_round PRIMARY KEY (id),
    CONSTRAINT fk_evidence_round_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_round_claim_list_id_evidence_claim_list
        FOREIGN KEY (claim_list_id) REFERENCES evidence_claim_list (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_round_job_id_job
        FOREIGN KEY (job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_evidence_round_project_id UNIQUE (project_id, round_no)
);
CREATE INDEX idx_evidence_round_project ON evidence_round (project_id);
```

### 4.95 `evidence_import`

*Added for the evidence layer (migration `0098`; written from EVD-006).* One import of one round's results. A stored row is never changed; importing again adds the next version.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `round_id` | INTEGER, FK → `evidence_round.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per round. `UNIQUE (round_id, version)` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `import_evidence` job. `ON DELETE SET NULL` |
| `results` | JSON | NOT NULL | — | Each claim's status, summary, attempts and problems (Section 5) |
| `report` | JSON | NOT NULL | — | The counts by status (Section 5) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE evidence_import (
    id         INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    round_id   INTEGER NOT NULL,
    version    INTEGER NOT NULL,
    job_id     INTEGER,
    results    JSON NOT NULL,
    report     JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_evidence_import PRIMARY KEY (id),
    CONSTRAINT fk_evidence_import_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_import_round_id_evidence_round
        FOREIGN KEY (round_id) REFERENCES evidence_round (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_import_job_id_job
        FOREIGN KEY (job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_evidence_import_round_id UNIQUE (round_id, version)
);
CREATE INDEX idx_evidence_import_project ON evidence_import (project_id);
```

### 4.96 `evidence_item`

*Added for the evidence layer (migration `0098`; written from EVD-006).* One piece of evidence of one import. `item_key` tells an item that is unchanged from one import to the next; the owner's decisions (`evidence_review`) name an item by it, so a new import keeps them. `kind`, `relation` and `source_tier` are NULL when the agent wrote a value the contract does not allow: the item is then stored with `usable` 0 and its reasons in `checks`, so the review screen can show why. A file column is NULL for a file that was not copied. Paths are relative to the media folder and generated by `Storage`; the agent's file names are never stored as paths (EV-7).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `import_id` | INTEGER, FK → `evidence_import.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `claim_id` | TEXT | NOT NULL | — | The claim's id in the brief (`c1`) |
| `evidence_id` | TEXT | NOT NULL | — | The piece's id in the result (`e1`). `UNIQUE (import_id, claim_id, evidence_id)` |
| `item_key` | TEXT | NOT NULL | — | The key that tells an unchanged item across imports: a SHA-256 of the claim, kind, relation, normalised quote, page, rectangles and the real file hashes (see the EVD-006 Update entry). A piece that is not usable has its `evidence_id` in the key too |
| `kind` | TEXT | NULL | — | `web`, `pdf` or `video` (`CHECK`; `video` since migration `0100`) |
| `relation` | TEXT | NULL | — | `supports`, `partly_supports`, `contradicts` or `context` (`CHECK`) |
| `source_tier` | TEXT | NULL | — | `primary`, `secondary` or `other` (`CHECK`) |
| `source` | JSON | NULL | — | The `source` object of the result |
| `quote` | TEXT | NULL | — | The exact words in the source |
| `what_it_says` | TEXT | NULL | — | The agent's plain sentence |
| `agent_notes` | TEXT | NULL | — | The agent's notes. Shown as text, never as HTML |
| `capture` | JSON | NULL | — | The `capture` object of the result (rectangles, image size, viewport, page, tool and version) |
| `image_path`, `image_sha256` | TEXT | NULL | — | The screenshot in `media/`, and its hash |
| `context_path`, `context_sha256` | TEXT | NULL | — | The context image, and its hash |
| `text_path`, `text_sha256` | TEXT | NULL | — | The text copy, and its hash |
| `pdf_path`, `pdf_sha256` | TEXT | NULL | — | The copied PDF, and its hash |
| `video_path`, `video_sha256` | TEXT | NULL | — | *Migration `0100`, written from SB-006.* The downloaded window of a `video` piece in `media/`, and its hash |
| `captions_path`, `captions_sha256` | TEXT | NULL | — | *Migration `0100`.* YouTube's caption track for the window, and its hash. The captions' plain text is in `text_path` |
| `heard_words` | JSON | NULL | — | *Migration `0100`.* What the app heard in the clip: `{"text", "words": [{"text", "start", "end"}]}`, seconds from the start of the window (Section 5) |
| `fidelity` | TEXT | NULL | — | *Migration `0100`.* How well the heard words match the claim: `exact`, `near`, `paraphrase` or `mismatch` (`CHECK`) |
| `proposed_trim` | JSON | NULL | — | *Migration `0100`.* The in and out points the app proposes (Section 5) |
| `flags` | JSON | NULL | — | *Migration `0100`.* What the owner must acknowledge before accepting the clip (Section 5) |
| `transcribe_job_id` | INTEGER, FK → `job.id` | NULL | — | *Migration `0100`.* The `transcribe_evidence_clip` job. `ON DELETE SET NULL` |
| `usable` | BOOLEAN | NOT NULL | `0` | Whether checks 1 to 4 of §4.6 passed |
| `checks` | JSON | NULL | — | The result of each check, with the reason of a failure |
| `warnings` | JSON | NULL | — | Warnings that do not refuse the item (for example a number the quote does not say) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE evidence_item (
    id             INTEGER NOT NULL,
    project_id     INTEGER NOT NULL,
    import_id      INTEGER NOT NULL,
    claim_id       TEXT NOT NULL,
    evidence_id    TEXT NOT NULL,
    item_key       TEXT NOT NULL,
    kind           TEXT,
    relation       TEXT,
    source_tier    TEXT,
    source         JSON,
    quote          TEXT,
    what_it_says   TEXT,
    agent_notes    TEXT,
    capture        JSON,
    image_path     TEXT,
    image_sha256   TEXT,
    context_path   TEXT,
    context_sha256 TEXT,
    text_path      TEXT,
    text_sha256    TEXT,
    pdf_path       TEXT,
    pdf_sha256     TEXT,
    video_path        TEXT,
    video_sha256      TEXT,
    captions_path     TEXT,
    captions_sha256   TEXT,
    heard_words       JSON,
    fidelity          TEXT,
    proposed_trim     JSON,
    flags             JSON,
    transcribe_job_id INTEGER,
    usable         BOOLEAN NOT NULL DEFAULT 0,
    checks         JSON,
    warnings       JSON,
    created_at     DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_evidence_item PRIMARY KEY (id),
    CONSTRAINT ck_evidence_item_kind_valid CHECK (kind IS NULL OR kind IN ('web', 'pdf', 'video')),
    CONSTRAINT ck_evidence_item_fidelity_valid
        CHECK (fidelity IS NULL OR fidelity IN ('exact', 'near', 'paraphrase', 'mismatch')),
    CONSTRAINT ck_evidence_item_relation_valid
        CHECK (relation IS NULL OR relation IN ('supports', 'partly_supports', 'contradicts', 'context')),
    CONSTRAINT ck_evidence_item_source_tier_valid
        CHECK (source_tier IS NULL OR source_tier IN ('primary', 'secondary', 'other')),
    CONSTRAINT fk_evidence_item_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_item_transcribe_job_id_job
        FOREIGN KEY (transcribe_job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT fk_evidence_item_import_id_evidence_import
        FOREIGN KEY (import_id) REFERENCES evidence_import (id) ON DELETE CASCADE,
    CONSTRAINT uq_evidence_item_import_id UNIQUE (import_id, claim_id, evidence_id)
);
CREATE INDEX idx_evidence_item_import ON evidence_item (import_id);
CREATE INDEX idx_evidence_item_project_key ON evidence_item (project_id, item_key);
```

### 4.97 `evidence_review`

*Added for the evidence layer (migration `0098`; written from EVD-007).* One version of the owner's decisions on one round's evidence. Every change is a new row, and a stored row is never changed. Every version is the owner's, so there is no `source`. A decision names an item by `item_key`, not by row id, so a new import keeps the decisions for the items that did not change. `done` is true on the version written by "Review done".

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `round_id` | INTEGER, FK → `evidence_round.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per project. `UNIQUE (project_id, version)` |
| `inputs` | JSON | NOT NULL | — | `{import_id}`: the import the decisions were made on |
| `content` | JSON | NOT NULL | — | The decisions (Section 5) |
| `done` | BOOLEAN | NOT NULL | `0` | Whether the owner ended the review with this version |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE evidence_review (
    id         INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    round_id   INTEGER NOT NULL,
    version    INTEGER NOT NULL,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    done       BOOLEAN NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_evidence_review PRIMARY KEY (id),
    CONSTRAINT fk_evidence_review_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_review_round_id_evidence_round
        FOREIGN KEY (round_id) REFERENCES evidence_round (id) ON DELETE CASCADE,
    CONSTRAINT uq_evidence_review_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_evidence_review_round ON evidence_review (round_id);
```

### 4.98 `evidence_clip`

*Added for the evidence layer (migration `0098`; written from EVD-008).* One rendered evidence video: a preview from the review screen, or the clip of an evidence shot at its exact length. The row is made when the render is queued, so the video columns are NULL until the `render_evidence_clip` job has written them, like `shot_graphic`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `purpose` | TEXT | NOT NULL | — | `preview`, `shot`, `card`, `soundbite` or `split` (`CHECK`; `split` since migration `0103`: the evidence side of a stretch where a graphic overlay and evidence share the screen, OVL-007; `soundbite` since migration `0100`: the trimmed, gain-matched clip of a sound bite and its overlay, SB-009; `card` since migration `0099`: a transparent clip laid over a presenter or B-roll shot, EVD-011) |
| `item_id` | INTEGER, FK → `evidence_item.id` | NULL | — | Set when the clip shows exactly one piece (always for a preview). `ON DELETE CASCADE` |
| `scene_id` | TEXT | NULL | — | The scene's slug id. NULL for a preview |
| `shot_id` | TEXT | NULL | — | The shot's id in the scene's shot plan. NULL for a preview |
| `shot_plan_id` | INTEGER, FK → `shot_plan.id` | NULL | — | The plan the clip was made for. `ON DELETE SET NULL` |
| `attempt` | INTEGER | NOT NULL | `1` | Counts the attempts for the same shot or item |
| `render_job_id` | INTEGER, FK → `job.id` | NULL | — | The `render_evidence_clip` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What the clip was made from; `inputs.items` is the ordered list of the pieces it shows (Section 5) |
| `media_path` | TEXT | NULL | — | The video in `media/`, relative path |
| `sha256` | TEXT | NULL | — | The video's hash |
| `frame_count` | INTEGER | NULL | — | Measured from the video |
| `metrics` | JSON | NULL | — | Measured facts, such as the quote's text height on the frame |
| `warnings` | JSON | NULL | — | For example the readability warning |
| `last_error` | TEXT | NULL | — | The sentence the render failed with |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE evidence_clip (
    id            INTEGER NOT NULL,
    project_id    INTEGER NOT NULL,
    purpose       TEXT NOT NULL,
    item_id       INTEGER,
    scene_id      TEXT,
    shot_id       TEXT,
    shot_plan_id  INTEGER,
    attempt       INTEGER NOT NULL DEFAULT 1,
    render_job_id INTEGER,
    inputs        JSON NOT NULL,
    media_path    TEXT,
    sha256        TEXT,
    frame_count   INTEGER,
    metrics       JSON,
    warnings      JSON,
    last_error    TEXT,
    created_at    DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_evidence_clip PRIMARY KEY (id),
    CONSTRAINT ck_evidence_clip_purpose_valid CHECK (purpose IN ('preview', 'shot', 'card', 'soundbite', 'split')),
    CONSTRAINT fk_evidence_clip_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_clip_item_id_evidence_item
        FOREIGN KEY (item_id) REFERENCES evidence_item (id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_clip_shot_plan_id_shot_plan
        FOREIGN KEY (shot_plan_id) REFERENCES shot_plan (id) ON DELETE SET NULL,
    CONSTRAINT fk_evidence_clip_render_job_id_job
        FOREIGN KEY (render_job_id) REFERENCES job (id) ON DELETE SET NULL
);
CREATE INDEX idx_evidence_clip_project_scene ON evidence_clip (project_id, scene_id);
CREATE INDEX idx_evidence_clip_item ON evidence_clip (item_id);
```

### 4.99 `sound_effect_take`

*Added in EXM-006 (migration `0104`).* One take of one of a continuous explainer's two sound effects: `role` is `graphic` or `evidence`. The audio is the take's Music lab run (`lab_music_run`, made by `music_lab.add_run`, kind `sfx`, model `stable-audio-3`, group key `sfx:{project_id}/{role}`), so the lab's job, player, measurements and rating are the take's own. It works like a `music_take` (Section 4.66) without a plan version: a row's identity never changes, only the check and the owner's choices are filled in later. Nothing about being selected, rejected or locked is stored as a flag that can go stale: the **selected take** of a sound is the one with the newest `selected_at` among those that are not rejected. Nothing makes a sound out of date. The rows go with the project (`CASCADE`); the lab runs are removed by `services/project_deletion.py`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `role` | TEXT | NOT NULL | — | `graphic` or `evidence` (`CHECK`, `ck_sound_effect_take_role_valid`) |
| `round` | INTEGER | NOT NULL | — | 1 for the first takes of a sound; a rewritten prompt or a new run makes the next round. The retry budget is counted per round |
| `retry_of_id` | INTEGER, FK → `sound_effect_take.id` | NULL | — | The failed take this one makes again (same fields, new seed). `ON DELETE SET NULL` |
| `lab_run_id` | INTEGER, FK → `lab_music_run.id` | NULL | — | The recording. `ON DELETE SET NULL` |
| `prompt_job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_sound_effect` job that wrote the prompt. `ON DELETE SET NULL` |
| `seed` | INTEGER | NOT NULL | — | The seed sent to the sound model |
| `fields` | JSON | NOT NULL | — | The fields sent to the model's server, apart from the seed: `{"prompt", "duration"}` |
| `requested_s` | FLOAT | NOT NULL | — | The length asked for (0.5 to 1.5 s). The check compares the recording with it |
| `feedback` | JSON | NULL | — | For a take made from a rejection: `{"of_take_id", "note", "job_id", "claim"}` |
| `check_result` | JSON | NULL | — | `{"passed", "problems": [...], "facts": {...} \| null}` once the audio is stored and measured, else NULL |
| `selected_at` | DATETIME | NULL | — | When the take was selected (by the first-passing rule or by the owner) |
| `selected_by` | TEXT | NULL | — | `auto` or `owner` (`CHECK`, `ck_sound_effect_take_selected_by_valid`) |
| `rejected_at` | DATETIME | NULL | — | When the owner rejected it |
| `reject_note` | TEXT | NULL | — | The owner's note (1 to 1,000 characters), the input of the prompt rewrite |
| `locked_at` | DATETIME | NULL | — | When the owner locked it. Only a selected take can be (`CHECK`, `ck_sound_effect_take_lock_needs_selection`) |
| `created_at` | DATETIME | NOT NULL | now | |

`check_result` (`services/sound_effects.check_take`, from the MUSIC-003 measurement; the limits are first guesses, to be tuned by ear): a take passes when it is at least 90% of `requested_s` long, does not clip, has at most 0.1 s of silence at the start, has a loudest moment that is not in the last 0.2 s, and ends with a decay. `facts` have the same keys as a music take's.

```sql
CREATE TABLE sound_effect_take (
    id             INTEGER NOT NULL PRIMARY KEY,
    project_id     INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    role           TEXT NOT NULL CHECK (role IN ('graphic', 'evidence')),
    round          INTEGER NOT NULL,
    retry_of_id    INTEGER REFERENCES sound_effect_take(id) ON DELETE SET NULL,
    lab_run_id     INTEGER REFERENCES lab_music_run(id) ON DELETE SET NULL,
    prompt_job_id  INTEGER REFERENCES job(id) ON DELETE SET NULL,
    seed           INTEGER NOT NULL,
    fields         JSON NOT NULL,
    requested_s    FLOAT NOT NULL,
    feedback       JSON,
    check_result   JSON,
    selected_at    DATETIME,
    selected_by    TEXT CHECK (selected_by IS NULL OR selected_by IN ('auto', 'owner')),
    rejected_at    DATETIME,
    reject_note    TEXT,
    locked_at      DATETIME CHECK (locked_at IS NULL OR selected_at IS NOT NULL),
    created_at     DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_sound_effect_take_role ON sound_effect_take (project_id, role);
CREATE INDEX idx_sound_effect_take_run ON sound_effect_take (lab_run_id);
```

### 4.100 `footage_mark_list`

*Added for footage (migration `0106`; written from FTG-002).* One version of a project's footage marks: the owner's marks, GLM's proposals and the owner's keep or drop choices. It follows the provenance convention of Section 2.1: every change is a new row with the next `version`, and a stored row is never changed. `source` is `manual` for the owner's marks and choices and `ai` for GLM's proposals. Out of date is worked out on read from `inputs`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per project. `UNIQUE (project_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `suggest_footage_marks` job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | `{script_sha256, based_on_version}` |
| `content` | JSON | NOT NULL | — | `{next_id, marks}`; a mark is `{id, origin, start, end, text, note, kind_hint, reason, kept}` (`origin` `owner` or `glm`; `kind_hint` `any`, `video`, `photo` or `page`; `kept` true for an owner's mark, NULL for a proposal not decided and false for a dropped one) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE footage_mark_list (
    id         INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    version    INTEGER NOT NULL,
    source     TEXT NOT NULL,
    job_id     INTEGER,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_footage_mark_list PRIMARY KEY (id),
    CONSTRAINT ck_footage_mark_list_source_valid CHECK (source IN ('ai', 'manual')),
    CONSTRAINT fk_footage_mark_list_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_mark_list_job_id_job
        FOREIGN KEY (job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_footage_mark_list_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_footage_mark_list_project ON footage_mark_list (project_id);
```

### 4.101 `footage_round`

*Added for footage (migration `0106`; written from FTG-007 by the `write_footage_brief` job).* One research brief written for one mark list version. The round's id in the brief is `r<round_no>`. `folder` is relative to the files folder (`footage/<project_id>/r<round_no>`). Whether the round is imported or reviewed is worked out from the import and decision rows, never stored here.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `round_no` | INTEGER | NOT NULL | — | From 1 per project. `UNIQUE (project_id, round_no)` |
| `mark_list_id` | INTEGER, FK → `footage_mark_list.id` | NOT NULL | — | The version the brief was written for. `ON DELETE CASCADE` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `write_footage_brief` job. `ON DELETE SET NULL` |
| `folder` | TEXT | NOT NULL | — | The round folder |
| `brief` | JSON | NOT NULL | — | Exactly the `brief/footage.json` written |
| `brief_sha256` | TEXT | NOT NULL | — | Its hash |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE footage_round (
    id           INTEGER NOT NULL,
    project_id   INTEGER NOT NULL,
    round_no     INTEGER NOT NULL,
    mark_list_id INTEGER NOT NULL,
    job_id       INTEGER,
    folder       TEXT NOT NULL,
    brief        JSON NOT NULL,
    brief_sha256 TEXT NOT NULL,
    created_at   DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_footage_round PRIMARY KEY (id),
    CONSTRAINT fk_footage_round_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_round_mark_list_id_footage_mark_list
        FOREIGN KEY (mark_list_id) REFERENCES footage_mark_list (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_round_job_id_job
        FOREIGN KEY (job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_footage_round_project_id UNIQUE (project_id, round_no)
);
CREATE INDEX idx_footage_round_project ON footage_round (project_id);
```

### 4.102 `footage_import`

*Added for footage (migration `0106`; written from FTG-011 by the `import_footage` job).* One import of one round's results. `version` counts the imports of the round from 1, and a stored row is never changed. `results` holds each mark's `{status, summary, attempts, problems, warnings}` (`status` is NULL when the mark has no usable result) and `report` is `{marks, by_status, items, usable_items}`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `round_id` | INTEGER, FK → `footage_round.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per round. `UNIQUE (round_id, version)` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `import_footage` job. `ON DELETE SET NULL` |
| `results` | JSON | NOT NULL | — | Per mark |
| `report` | JSON | NOT NULL | — | `{marks, by_status, items, usable_items}` |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE footage_import (
    id         INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    round_id   INTEGER NOT NULL,
    version    INTEGER NOT NULL,
    job_id     INTEGER,
    results    JSON NOT NULL,
    report     JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_footage_import PRIMARY KEY (id),
    CONSTRAINT fk_footage_import_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_import_round_id_footage_round
        FOREIGN KEY (round_id) REFERENCES footage_round (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_import_job_id_job
        FOREIGN KEY (job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_footage_import_round_id UNIQUE (round_id, version)
);
CREATE INDEX idx_footage_import_project ON footage_import (project_id);
```

### 4.103 `footage_item`

*Added for footage (migration `0106`; written from FTG-003 for the owner's files and FTG-011 for the agent's pieces).* One piece of footage. `origin` is `agent` for a piece of an import (`import_id` set) and `owner` for a file the owner added to a mark (`import_id` NULL; the app makes the `piece_id`); a `CHECK` ties the two together. `item_key` tells an item that is unchanged from one import to the next: the owner's decisions refer to it, not to the row id. `kind`, `tier`, `same_event` and `on_screen_text` are NULL when the agent wrote a value the contract does not allow; such an item is stored with `usable` false and its reasons in `checks`. The file columns hold paths relative to the media folder, each with its SHA-256, and are NULL for a file the piece does not have or that was not copied.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `import_id` | INTEGER, FK → `footage_import.id` | NULL | — | NULL for an owner's file. `ON DELETE CASCADE` |
| `mark_id` | TEXT | NOT NULL | — | The mark (`f3`) |
| `piece_id` | TEXT | NOT NULL | — | The piece in the result (`p1` to `p9`), or the app's own id for an owner's file. `UNIQUE (import_id, mark_id, piece_id)` |
| `item_key` | TEXT | NOT NULL | — | Stable from one import to the next while the piece is unchanged |
| `origin` | TEXT | NOT NULL | — | `agent` or `owner` (`CHECK`) |
| `kind` | TEXT | NULL | — | `video`, `image`, `page` or `pdf` (`CHECK`) |
| `tier` | TEXT | NULL | — | `official`, `press`, `commons`, `news`, `creator` or `other` (`CHECK`) |
| `source` | JSON | NULL | — | `{url, final_url, publisher, title, published, retrieved_at, licence, licence_url}` |
| `what_it_shows` | TEXT | NULL | — | The agent's words on what the picture shows |
| `same_event` | TEXT | NULL | — | `yes`, `no` (file footage) or `unknown` (`CHECK`) |
| `event_date` | TEXT | NULL | — | The date of the event shown |
| `on_screen_text` | TEXT | NULL | — | `none`, `small` or `large` (`CHECK`) |
| `credit` | TEXT | NULL | — | The owner's own credit line (at most 120 characters), for an owner's file |
| `agent_notes` | TEXT | NULL | — | |
| `capture` | JSON | NULL | — | What the capture tool wrote (the contract's `capture`) |
| `video_path`, `video_sha256` | TEXT | NULL | — | The stored video, with no sound |
| `strip_path`, `strip_sha256` | TEXT | NULL | — | The strip of frames 0.5 s apart |
| `image_path`, `image_sha256` | TEXT | NULL | — | An image, or the page's picture |
| `text_path`, `text_sha256` | TEXT | NULL | — | The page's text |
| `pdf_path`, `pdf_sha256` | TEXT | NULL | — | The PDF |
| `upload_path`, `upload_sha256` | TEXT | NULL | — | The owner's original video, kept for `prepare_footage_file` |
| `cuts` | JSON | NULL | — | The cut times, in seconds of the stored video |
| `prepare_job_id` | INTEGER, FK → `job.id` | NULL | — | The `prepare_footage_file` job that made the stored copy. `ON DELETE SET NULL` |
| `usable` | BOOLEAN | NOT NULL | `0` | Whether the checks passed |
| `checks` | JSON | NULL | — | The reasons a piece is unusable |
| `warnings` | JSON | NULL | — | Shown on the review card, never a refusal |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE footage_item (
    id             INTEGER NOT NULL,
    project_id     INTEGER NOT NULL,
    import_id      INTEGER,
    mark_id        TEXT NOT NULL,
    piece_id       TEXT NOT NULL,
    item_key       TEXT NOT NULL,
    origin         TEXT NOT NULL,
    kind           TEXT,
    tier           TEXT,
    source         JSON,
    what_it_shows  TEXT,
    same_event     TEXT,
    event_date     TEXT,
    on_screen_text TEXT,
    credit         TEXT,
    agent_notes    TEXT,
    capture        JSON,
    video_path     TEXT, video_sha256  TEXT,
    strip_path     TEXT, strip_sha256  TEXT,
    image_path     TEXT, image_sha256  TEXT,
    text_path      TEXT, text_sha256   TEXT,
    pdf_path       TEXT, pdf_sha256    TEXT,
    upload_path    TEXT, upload_sha256 TEXT,
    cuts           JSON,
    prepare_job_id INTEGER,
    usable         BOOLEAN NOT NULL DEFAULT 0,
    checks         JSON,
    warnings       JSON,
    created_at     DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_footage_item PRIMARY KEY (id),
    CONSTRAINT ck_footage_item_origin_valid CHECK (origin IN ('agent', 'owner')),
    CONSTRAINT ck_footage_item_import_matches_origin CHECK (
        (origin = 'agent' AND import_id IS NOT NULL) OR (origin = 'owner' AND import_id IS NULL)),
    CONSTRAINT ck_footage_item_kind_valid CHECK (kind IS NULL OR kind IN ('video', 'image', 'page', 'pdf')),
    CONSTRAINT ck_footage_item_tier_valid CHECK (
        tier IS NULL OR tier IN ('official', 'press', 'commons', 'news', 'creator', 'other')),
    CONSTRAINT ck_footage_item_same_event_valid CHECK (
        same_event IS NULL OR same_event IN ('yes', 'no', 'unknown')),
    CONSTRAINT ck_footage_item_on_screen_text_valid CHECK (
        on_screen_text IS NULL OR on_screen_text IN ('none', 'small', 'large')),
    CONSTRAINT fk_footage_item_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_item_import_id_footage_import
        FOREIGN KEY (import_id) REFERENCES footage_import (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_item_prepare_job_id_job
        FOREIGN KEY (prepare_job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_footage_item_import_id UNIQUE (import_id, mark_id, piece_id)
);
CREATE INDEX idx_footage_item_import ON footage_item (import_id);
CREATE INDEX idx_footage_item_project_key ON footage_item (project_id, item_key);
CREATE INDEX idx_footage_item_project_mark ON footage_item (project_id, mark_id);
```

### 4.104 `footage_decision`

*Added for footage (migration `0106`; written from FTG-003 and FTG-012).* One version of the owner's footage decisions for the **whole project**, not for one round, because an owner's own file has no round. Every change is a new row with the next `version`, and a stored row is never changed. Every version is the owner's, so there is no `source`. A decision names an item by `item_key`, so a new import keeps the decisions for unchanged items.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per project. `UNIQUE (project_id, version)` |
| `inputs` | JSON | NOT NULL | — | `{based_on_version}` |
| `content` | JSON | NOT NULL | — | `{marks: [{mark_id, items: [{item_key, verdict}], shown, use, framing, no_footage}], reviewed_rounds}`: `verdict` is `accepted` or `rejected`; `shown` the item keys to show, in order; `use` a moved start and end by item key; `framing` the portrait choice (`left`, `centre`, `right` or null); `no_footage` the owner's "no footage here"; `reviewed_rounds` the ids of the rounds marked reviewed (such as `r2`) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE footage_decision (
    id         INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    version    INTEGER NOT NULL,
    inputs     JSON NOT NULL,
    content    JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_footage_decision PRIMARY KEY (id),
    CONSTRAINT fk_footage_decision_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT uq_footage_decision_project_id UNIQUE (project_id, version)
);
```

### 4.105 `footage_clip`

*Added for footage (migration `0106`; written from FTG-005 by the `render_footage_clip` job).* One rendered footage video: `purpose` is `preview` (from the mark card or the review, with no scene) or `piece` (a placed piece drawn at its exact length; `placed_key` is `{run}:{item_key}`). A clip shows exactly one item. The row is made when its render is queued, so the video columns are NULL until the render has written them, like `evidence_clip`. Whether a clip is current is worked out on read from `inputs`.

**Shape of `inputs` (FTG-005, `CLIP_VERSION` 1).** `mark_id`, `orientation` and `length_s` (for information), and the look: `kind` (`video`, `image`, `page` or `pdf`), `item_key`, `media_sha256` (of the stored file the clip is drawn from), `frames` (the clip's length, one spare frame included), `width`, `height`, `fps` (24), `framing` (`left`, `centre` or `right`, only for a video or an image, else null), `clip_version`; for a video also `use` (`[start_s, end_s]` in seconds of the stored video) and `moment_s` (null for an owner's video); for a page or a PDF also `accent` (the highlight colour). A clip is current when every look key equals the value a clip made now would have. **Shape of `metrics`:** for a video `engine` `ffmpeg`, `source_px`, `start_s` (the cut rules' choice), `use`, `moment_s`, `cuts`, `cut_in_clip`, `framing`; for an image, a page or a PDF `engine` `footage_clip`, `composition` `Footage`, `mode`, `image_px`, `sent_px`, `picture_bytes`, `picture_mime`, `density`, `focus_lines`, `render_s`, `encoding`, `versions`; for both the probed `frames`, `width`, `height`, `fps`, `codec`, `pix_fmt`, `size_bytes`, `job_s` and `checks` (the video has no audio stream). `warnings` holds `{code, message}` entries such as `cut_in_clip`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `purpose` | TEXT | NOT NULL | — | `preview` or `piece` (`CHECK`) |
| `item_id` | INTEGER, FK → `footage_item.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `scene_id` | TEXT | NULL | — | NULL for a preview |
| `placed_key` | TEXT | NULL | — | `{scene_id}/{first}-{last}:{item_key}`; NULL for a preview |
| `shot_plan_id` | INTEGER, FK → `shot_plan.id` | NULL | — | The plan the clip was placed from. `ON DELETE SET NULL` |
| `attempt` | INTEGER | NOT NULL | `1` | |
| `render_job_id` | INTEGER, FK → `job.id` | NULL | — | The `render_footage_clip` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | The clip's look |
| `media_path` | TEXT | NULL | — | |
| `sha256` | TEXT | NULL | — | |
| `frame_count` | INTEGER | NULL | — | |
| `metrics` | JSON | NULL | — | |
| `warnings` | JSON | NULL | — | |
| `last_error` | TEXT | NULL | — | |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE footage_clip (
    id            INTEGER NOT NULL,
    project_id    INTEGER NOT NULL,
    purpose       TEXT NOT NULL,
    item_id       INTEGER NOT NULL,
    scene_id      TEXT,
    placed_key    TEXT,
    shot_plan_id  INTEGER,
    attempt       INTEGER NOT NULL DEFAULT 1,
    render_job_id INTEGER,
    inputs        JSON NOT NULL,
    media_path    TEXT,
    sha256        TEXT,
    frame_count   INTEGER,
    metrics       JSON,
    warnings      JSON,
    last_error    TEXT,
    created_at    DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT pk_footage_clip PRIMARY KEY (id),
    CONSTRAINT ck_footage_clip_purpose_valid CHECK (purpose IN ('preview', 'piece')),
    CONSTRAINT fk_footage_clip_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_clip_item_id_footage_item
        FOREIGN KEY (item_id) REFERENCES footage_item (id) ON DELETE CASCADE,
    CONSTRAINT fk_footage_clip_shot_plan_id_shot_plan
        FOREIGN KEY (shot_plan_id) REFERENCES shot_plan (id) ON DELETE SET NULL,
    CONSTRAINT fk_footage_clip_render_job_id_job
        FOREIGN KEY (render_job_id) REFERENCES job (id) ON DELETE SET NULL
);
CREATE INDEX idx_footage_clip_project_scene ON footage_clip (project_id, scene_id);
CREATE INDEX idx_footage_clip_item ON footage_clip (item_id);
```

### 4.106 `graphic_proposal_list`

*Added for the graphic suggester (migration `0107`).* One version of GLM's graphic proposals for a project, with the owner's keep or drop choices. It follows the provenance convention of Section 2.1: every change is a new row with the next `version`, and a stored row is never changed. Only proposals are stored here; a kept proposal is also copied into `project.graphic_suggestions`, the list that counts.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | auto | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | From 1 per project. `UNIQUE (project_id, version)` |
| `source` | TEXT | NOT NULL | — | `ai` or `manual` (`CHECK`) |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `suggest_graphic_suggestions` job that wrote it. NULL for a manual version. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | `{script_sha256, based_on_version}` |
| `content` | JSON | NOT NULL | — | `{next_id, proposals}`; a proposal is `{id, start, end, text, kind_hint, reason, kept}` (`kept` NULL until decided, true when kept, false when dropped) |
| `created_at` | DATETIME | NOT NULL | now | |

```sql
CREATE TABLE graphic_proposal_list (
    id INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    version INTEGER NOT NULL,
    source TEXT NOT NULL,
    job_id INTEGER,
    inputs JSON NOT NULL,
    content JSON NOT NULL,
    created_at DATETIME DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
    CONSTRAINT pk_graphic_proposal_list PRIMARY KEY (id),
    CONSTRAINT ck_graphic_proposal_list_source_valid CHECK (source IN ('ai', 'manual')),
    CONSTRAINT fk_graphic_proposal_list_project_id_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_graphic_proposal_list_job_id_job
        FOREIGN KEY (job_id) REFERENCES job (id) ON DELETE SET NULL,
    CONSTRAINT uq_graphic_proposal_list_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_graphic_proposal_list_project ON graphic_proposal_list (project_id);
```

---

## 5. JSON column shapes

The shapes of the narration jobs and of the assets they made were removed with migration `0022`: `transcript.words` and `script_words`, and the `job.input` and `job.output` of `transcribe`, `plan_scenes`, `draft_descriptions`, `write_image_prompt`, `generate_frame`, `write_last_frame_prompt`, `generate_last_frame`, `generate_clip`, `render_final`, `generate_voiceover`, the cast jobs and `auto_pipeline`. Their full text is at the tag `narration-final` (`git show narration-final:DATABASE_STRUCTURE.md`). The shapes of the lab jobs follow.

### `job.input` and `job.output` for a `lab_image` job (Phase 22)

A `lab_image` job is one run of the Image lab on Qwen-Image-2.1, with `project_id` NULL (so it is listed on the Activity page as "Image lab"). It is created together with its `lab_run` row (`lab_run.job_id`), with `dedupe=False`: each click is a GPU run of its own. The request is built and checked against the approved GPU API when the run is created, so `start` only submits it, and a later attempt sends the very same one:

```json
{
  "requested": "lab_image",
  "run_id": 14,
  "image_model": "qwen-image-2.1",
  "image_mode": "fast",
  "aspect_ratio": "9:16",
  "expected_size": { "width": 1536, "height": 2752 },
  "endpoint": "/v1/qwen-image21/images/generate",
  "request": { "prompt": "...", "mode": "fast", "seed": 91834, "aspect_ratio": "9:16" },
  "server_url": "http://host.docker.internal:8012"
}
```

`request` may also hold `num_inference_steps` (quality mode only, when the form set it) and `partition`. While it runs, `output` is the server's progress (`remote`). In one transaction at the end, the image goes into `media/lab/` as a `lab_image` (`origin='result'`, `output_index` 0, exactly as returned), the `lab_run` becomes `succeeded` (`seconds` is from the click, so it includes the wait for the GPU), and the job succeeds with `{"remote": {...}, "run_id": 14, "returned_size": {...}}`. At most 2 run at once (`jobs/generate_lab_image.CONCURRENCY_LIMIT`), in a pool of their own. The failure rules are those of `RemoteImageHandler` (`jobs/remote_image.py`).

### `asset.provenance`

An uploaded asset has no provenance. The shapes for an AI first frame, an AI last frame, the raw image behind them, a clip, a derived frame and the final video were removed with migration `0022`, because no code makes those assets now. An asset made earlier keeps the provenance it was written with. The shapes are at the tag `narration-final`.

### `job.input` and `job.output` for a `lab_video` job (Phase 19)

A `lab_video` job belongs to no project (`project_id` is NULL) and makes one clip on one model for the Video lab. It is a remote job (`provider='gpu'`: it is submitted, polled, downloaded, cleaned up and cancelled through the GPU server, with a retry after a pre-emption) and counts in the GPU pool (`max_parallel_gpu_jobs`) with every other GPU job. Its request is built and checked **when the run is created** (`services/video_lab.create_runs`, against the approved GPU API's limits, so a wrong request is refused before it costs a GPU run) and stored in `input` from the start. A resubmission sends that same request, with the same seed. Each click is a paid run of its own: none is merged into an earlier one.

```json
{
  "requested": "lab_video",
  "run_id": 2,
  "video_model": "ltx-2.5",
  "endpoint": "/v1/ltx25/videos/generate",
  "request": {
    "prompt": "A wide shot establishes ... A hard cut transitions to ...",
    "width": 1088, "height": 1920, "num_frames": 121, "frame_rate": 24.0, "seed": 42,
    "mode": "quality", "enhance_prompt": false
  },
  "first_frame": { "source": "lab", "id": 24 },
  "server_url": "http://host.docker.internal:8012",
  "uploads": [{ "filename": "lab-frame-lab-24.png", "remote_asset_id": "b8454c2be9594d408c8e4cb9c3157f76" }],
  "body": { "...": "request, plus images: [{asset_id, frame_idx: 0, strength: 1.0}] when there is a first frame" }
}
```

`first_frame` is null for text-to-video (no upload, and no `images` in the body). Since Phase 21 `last_frame` (same shape, null when there is none, and only with a first frame) names the image the clip ends on: both frames are fitted and uploaded, and the body goes to `/v1/ltx25/videos/interpolate` (`first_frame_asset_id`, `last_frame_asset_id`) or `/v1/ltx/videos/keyframe-interpolation` (`keyframes`). Each attempt fits the image to the run's size (centred) and uploads it again. An LTX-2.3 run has `negative_prompt` in `request` when the form gave one; an LTX-2.5 run never does. On success, in one transaction: `UPDATE lab_video_run` (`path`, `size_bytes`, `sha256`, `width`, `height`, `frame_count`, `duration_s`, `audio`), `UPDATE job` (`status='succeeded'`, `output`), and the clip is already in `media/lab/`:

```json
{
  "run_id": 2,
  "clip": { "frame_count": 121, "num_frames": 121, "width": 1088, "height": 1920, "fps": 24.0, "duration_s": 5.04,
            "size_bytes": 4119521, "audio": { "codec": "aac", "sample_rate": 48000, "channels": 2 } },
  "remote": { "status": "succeeded", "pipeline": "ltx25:text-to-video", "...": "..." }
}
```

The clip is not an `asset` (an asset belongs to a project): `lab_video_run.path` points at the file.

### `job.input` and `job.output` for a `write_lab_video_prompt` job (Phase 19)

One paid call to the language model that turns a short idea into a multi-shot prompt for LTX-2.5, for the Video lab. It belongs to no project, writes nothing to any table but its own `job` row, and is a local-style job (everything happens in `start`, no provider job id). It follows the other language model jobs: it starts only from a click, saves the exact request before the call and every answer the moment it arrives, tries at most twice (the second only for a rate limit, a server error, no answer or an unusable answer; a refusal is never retried), is never cached, and is never re-run by a restart (`never_rerun`). It uses `llm_base_url` and the `description_llm_model` setting.

```json
{
  "requested": "lab_video_prompt",
  "inputs": { "idea": "An old fisherman mends his net ...", "shots": 3, "duration_s": 9.0, "first_frame": "a grey harbour at dawn" },
  "profile": { "id": "ltx-2.5-multi-shot", "version": 1 },
  "instructions_sha256": "sha256:...",
  "server_url": "https://api-inference.bitdeer.ai/v1",
  "endpoint": "/chat/completions",
  "request": { "model": "zai-org/GLM-5.3", "messages": ["..."], "stream": true, "...": "..." }
}
```

`output` holds the attempts and token usage like the other model jobs, plus `answer` (the model's JSON, verbatim), and, on success, `prompt` (one line of text), `word_count`, `cuts` (how many cuts the prompt names), `warnings` (a list of text: the number of cuts differs from the shots asked for, a shot list, quoted words the idea did not give, a time, a word count outside 40 to 200) and `seconds`. The page puts `prompt` in the form only when the user chooses to.

**A lip-synced clip (Phase 24).** A `lab_video` job made for the Talking character lab has the endpoint `/v1/ltx/videos/audio-to-video` and one more key in `input`: `"audio": {"source": "voice_run" | "voice", "id": 3, "path": "lab/<32 hex>.wav", "mime": "audio/wav"}`, copied when the run is created (the same rule as a speech's reference voice). Its `request` has no `mode` and no `enhance_prompt` (the endpoint has neither), and `num_frames` is the smallest `8k + 1` that is at least as long as the speech. `start` uploads the first frame, then the speech, and sends `images` (the frame at index 0) and `audio_asset_id` with `audio_start_time: 0`; `submitted.uploads` lists both uploads. The finished clip keeps the speech as its sound, unchanged.

### `job.input` and `job.output` for a `write_talk_prompts` job (Phase 24)

One paid call to the language model that writes the two prompts of a take in the Talking character lab: `voice_instruction` (what steers Breeze TTS 2) and `video_prompt` (what the lip-sync video model shows: the speaker and the act of speaking, never the words, which it is given as audio). It belongs to no project and is a local-style job like `write_lab_video_prompt`, with the same rules (a click starts it, the request is saved before the call and every answer the moment it arrives, at most two tries, never cached, `never_rerun`). It is started by `POST /api/lab/talk/prompt-drafts` (the page fills its form from the output) or as the first step of a take, and then `lab_talk_run.prompt_job_id` points at it. When it finishes, the texts are copied onto that take where the take has none (what the author wrote stays), and a take set to continue by itself starts its next step.

```json
{
  "requested": "talk_prompts",
  "take_id": 7,
  "inputs": {
    "dialogue": "You shouldn't be up here after dark.",
    "character": "A lighthouse keeper in his sixties with a grey beard ...",
    "delivery": "Gruff but quietly worried.",
    "voice_kind": "design"
  },
  "profile": { "id": "ltx-2.3-audio-to-video", "version": 1 },
  "instructions_sha256": "sha256:...",
  "server_url": "https://api-inference.bitdeer.ai/v1",
  "endpoint": "/chat/completions",
  "request": { "model": "zai-org/GLM-5.3", "messages": ["..."], "stream": true, "...": "..." }
}
```

`take_id` is only there for a take's job. `character` is what the author wrote, else the cast character's description, else the prompt of the Image lab run that made the picture, else null. `voice_kind` is `design` (describe the voice and its delivery), `direction` (describe only the delivery) or `none` (a clone, or a reused speech: no instruction). `output` holds the attempts and token usage like the other model jobs, plus `answer` (the model's JSON, verbatim), and, on success, `voice_instruction` (empty when `voice_kind` is `none`), `video_prompt`, `word_count`, `warnings` (a list of text: a word count outside 40 to 140, quoted words, a cut or a time, subtitles) and `seconds`.

### `job.input` and `job.output` for a `lab_voice` job (Phase 21)

A `lab_voice` job is a remote job on the GPU server's Breeze TTS 2 endpoint (`POST /v1/breeze-tts/synthesize`), run by `jobs/synthesize_speech.py`. One request takes at most 1,000 characters of text, and makes about two minutes of speech at most (more is cut off by the server, not refused). The handler is written for a list of pieces made one after the other, each as a job on the server, all with the same recording, seed and guidance; a `lab_voice` run is always one piece. (Until migration `0022` a project's whole script was split into pieces here, to make its voiceover.)

`input` at creation (`reference` is null for `design`, and `instruction` null for `clone`):

```json
{
  "requested": "lab_voice",
  "run_id": 9,
  "mode": "clone",
  "chunks": ["The text to say."],
  "instruction": null,
  "seed": 42,
  "cfg_scale": 1.0,
  "reference": { "voice_id": 3, "path": "lab/5d1e...e2.wav", "mime": "audio/wav", "text": "Exactly what the recording says." }
}
```

`reference` copies the voice's path, mime and transcript as they are at that moment.

Each submission adds what was sent and where the job is:

```json
{
  "done": ["7a2c...", "b91d..."],
  "remote_reference_id": "3f2a9c1e4b7d4a6c9e8f1a2b3c4d5e6f",
  "server_url": "http://host.docker.internal:8012",
  "endpoint": "/v1/breeze-tts/synthesize",
  "body": { "text": "...", "seed": 42, "cfg_scale": 1.0,
            "reference_audio_asset_id": "3f2a...", "reference_text": "..." }
}
```

`done` holds the server's job ids of the pieces that are made, in order; `provider_job_id` is the piece being made. When it succeeds, `finish` adds it to `done` and submits the next piece (`UPDATE job` sets the new `provider_job_id` and `input` together), so a pre-emption (`requeue`, up to 3 attempts) or a restart continues with the first piece that is not in `done`, and the uploaded recording (`remote_reference_id`) is reused (a `400 invalid asset reference` uploads it again once). The job purges nothing on the server. A manual purge (Section 4.5, "Purging a job on the GPU server") removes every piece (`done`) together, because purging a piece also deletes the uploads no other job uses.

After the last piece: every piece is downloaded to a temp file, joined with FFmpeg's concat demuxer into one mono 24 kHz 16-bit WAV (a single piece is used as it is), checked with ffprobe, and then, in one transaction, the file moves to `media/lab/`, `UPDATE lab_voice_run` (`path`, `size_bytes`, `sha256`, `duration_s`) and `UPDATE job` (`status='succeeded'`, `output`). The server's jobs are left there for the server's own retention; a manual purge merges `output.purge` (one answer per piece) in later.

`output` of a `lab_voice` job is `{"run_id": 9, "speech": {"duration_s": 4.2, "sample_rate": 24000, "channels": 1, "size_bytes": 201644}}`. A job cannot be cancelled once it runs on the server.

### `job.input` and `job.output` for a `write_story_bible` job (PHASE-004)

A `write_story_bible` job belongs to a project (`project_id` set), is `provider='llm'` with the restart rule `never_rerun` (a backend restart fails it; the user presses Re-run), and is created with `dedupe=True`: while one is queued or running for the project, a second click returns that job. `services/story_bible.start_run` creates it with a **copy of the saved story**, so the version made is tied to the text saved when Run was pressed even if the story is edited while the job waits:

```json
{ "story_text": "When Arjun moved into his new apartment...", "story_sha256": "9f2c..." }
```

When the job starts it resolves the story model (`llm_target.resolve` with `STORY_MODEL_KEY`, the `llm_model` and `llm_provider` settings) and adds what it sent, before it sends it:

```json
{
  "story_text": "...", "story_sha256": "9f2c...",
  "instructions_sha256": "sha256:51ab...",
  "server_url": "https://api-inference.bitdeer.ai/v1",
  "endpoint": "/chat/completions",
  "request": { "model": "zai-org/GLM-5.3", "messages": [ {"role": "system", "content": "..."}, {"role": "user", "content": "<the story>"} ],
               "max_tokens": 12000, "stream": true, "response_format": {"type": "json_object"}, "reasoning_effort": "high" }
}
```

For Qwen3.8 `endpoint` is `/v1/qwen38/generate`, and only the messages of `request` are sent (the server uses its own token limit and always reasons). `jobs/llm_call.ask_model` makes at most two attempts: the second only for a rate limit, a server error, no answer, or an answer that cannot be used (cut off, not JSON, a missing field, a text over its limit). A refusal (HTTP 400, 401, 403, 404, 422) is never retried. After every attempt the job's `output` holds what is known so far:

```json
{
  "attempts": [ { "outcome": "answered", "http_status": 200, "message": null, "finish_reason": "stop",
                  "response_id": "...", "elapsed_s": 41.2,
                  "usage": { "prompt_tokens": 412, "completion_tokens": 903, "reasoning_tokens": 780 } } ],
  "answer": { "title": "...", "language": "en", "genre": ["..."], "...": "the checked content" },
  "answer_usable": true, "content": null, "usage": { "prompt_tokens": 412, "completion_tokens": 903, "reasoning_tokens": 780 }
}
```

`answer` is the **checked** content (the same object stored in `story_bible.content`), not the model's raw text; the raw text of the last unusable answer is kept in `content` (at most 20,000 characters) when no answer could be used. On success, in **one transaction**, the job inserts the `story_bible` row (the next version, `source='ai'`, `inputs.story_sha256` from the job's input) and finishes with `{...the output above, "content": null, "story_bible_id": 7, "version": 2, "seconds": 43.8}`. If the job was cancelled meanwhile, nothing is stored. If no answer could be used, the job fails with `error` = "The Story Bible could not be written: <why>", and no row is written.

### `job.input` and `job.output` for a `discover_characters` or `discover_environments` job (PHASE-005)

The two jobs have the same shape and differ only in the list they ask for. Each belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, and is created with `dedupe=True`: while one of **its own type** is queued or running for the project, a second click returns that job. A character job and an environment job do not merge, so both can run at the same time. `services/discovery.start_run` creates the job only when the project has a saved story and a StoryBible that is up to date with it (otherwise the API answers 422), with a **copy of the saved story** and the **id and version of the StoryBible it will read**:

```json
{ "story_text": "When Arjun moved into his new apartment...", "story_sha256": "9f2c...",
  "story_bible_id": 7, "story_bible_version": 2 }
```

When the job starts it resolves the story model (the same `llm_model` and `llm_provider` settings as the Story Bible, D-12), loads the StoryBible row named by `story_bible_id` (a stored row never changes, so this is the bible that was current at the click; the job fails with "The Story Bible this run was started with could not be found." if it is missing), and adds what it sent, before it sends it: `instructions_sha256`, `server_url`, `endpoint` and `request`, as for the Story Bible. The `request` has the same fields as the Story Bible's; its system message is the kind's own instructions (minimal output, no appearance, wardrobe, voice or relations) and its user message is `STORY BIBLE (JSON):` followed by the bible's `content`, then `STORY:` followed by the story text. `jobs/llm_call.ask_model` makes at most two attempts under the rules described for the Story Bible, and `output` holds what is known after every attempt (`attempts`, `answer` = the **checked** content, `answer_usable`, `content`, `usage`). On success, in **one transaction**, the job inserts the row (`character_discovery` or `environment_discovery`: the next version, `source='ai'`, `inputs.story_sha256` from the job's input, `inputs.artifacts` = the StoryBible id and version) and finishes with `{...the output above, "content": null, "discovery_id": 3, "version": 2, "count": 4, "story_bible_version": 2, "seconds": 38.1}`. If the job was cancelled meanwhile, nothing is stored. If no answer could be used, the job fails with `error` = "The characters could not be found: <why>" (or "The environments could not be found: <why>"), and no row is written. The phase labels are `preparing the prompt`, `asking the language model (attempt N of 2)` and `saving the characters` or `saving the environments`.

For Qwen3.8 the limit of 32,000 characters of messages (Section 6) applies to the instructions (about 1,700 characters), the StoryBible (about 1,000) and the story together, so a story of more than about 29,000 characters is refused with a readable failure on the job.

### `job.input` and `job.output` for a `discover_scenes` job (PHASE-006)

The job is the third of the discovery family and shares its steps (`jobs/discovery_job.py`). Its `input` before it starts, its `output`, its restart rule, its phase labels and its `dedupe` rule are those of `discover_characters` above: the copy of the saved story, `story_sha256`, `story_bible_id` and `story_bible_version`; after the start, `instructions_sha256`, `server_url`, `endpoint` and `request`. It is its own job type, so a project's scene job, character job and environment job can all run at the same time (D-15), when the pools allow. Two things differ:

- The `request`'s system message is the scene instructions (`services/scene_discovery_writer.py`), and its user message is `STORY BIBLE (JSON):` and the bible's `content`, then `STORY:` and the story **exactly as saved, with no numbering or markers**. The model is asked for `id`, `title`, `description` and `starts_with` of each scene, and is never asked to copy the story.
- The checked content that is stored (and shown in `output.answer`) has the scenes placed in the story (Section 4.21), so `output.answer.scenes[].text` repeats each slice. `output` on success: `{...the attempts, answer, usage, "content": null, "discovery_id": 5, "version": 2, "count": 8, "story_bible_version": 2, "seconds": 41.0}`. An answer whose opening words cannot be placed is an unusable attempt (`attempts[].message` says which scene and why), retried once with the same request; if no answer could be used, the job fails with `error` = "The scenes could not be found: <why>" and no row is written. The phase labels are `preparing the prompt`, `asking the language model (attempt N of 2)` and `saving the scenes`.

For Qwen3.8 the limit of 32,000 characters of messages (Section 6) applies to the instructions (about 3,800 characters), the StoryBible (about 1,000) and the story together, so a story of more than about 27,100 characters is refused with a readable failure on the job.

### `job.input` and `job.output` for a `define_character` job (PHASE-009)

One job per character. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, and is created with `dedupe_key="discovery_id"`: while a `define_character` job of **that character** (the same `input.discovery_id`) is queued or running for the project, a second click returns that job. A job for another character does not merge, so the characters of a story are defined side by side when the pool allows. `services/character_definitions.start_run` creates the job only when the project has a saved story, a StoryBible that is up to date with it, a list of characters, and a link for the character that is not archived (otherwise the API answers 422), with a copy of everything the job needs, **as it was when the button was pressed**:

```json
{ "story_text": "When Arjun moved into his new apartment...", "story_sha256": "9f2c...",
  "story_bible_id": 7, "story_bible_version": 2, "discovery_version": 3, "discovery_id": "arjun",
  "entry": { "id": "arjun", "name": "Arjun", "description": "A shy engineer in his thirties." },
  "others": [ { "id": "meera", "name": "Meera", "description": "..." } ],
  "character_id": 12,
  "inputs": { "project_id": 4, "discovery_id": "arjun", "story_sha256": "9f2c...", "entry_sha256": "51ab...",
              "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                             { "kind": "character_discovery", "id": 9, "version": 3 } ] } }
```

`inputs` is written onto the version the job makes (Section 4.27). When the job starts it resolves the story model (D-12), loads the StoryBible row named by `story_bible_id` and the library character named by `character_id` (the job fails with "The Story Bible this run was started with could not be found." or "The Character Lab character this run was started with could not be found." if either is missing), and adds what it sent, before it sends it: `instructions_sha256`, `server_url`, `endpoint` and `request`. The `request` is built by `services/character_definition_writer.build_request`. Its system message is the definition instructions (4,200 characters, which give the model the answer form, the limit of each text field and the era rules). Its user message is, in this order: `STORY BIBLE (JSON):` and the bible's `content`; `CHARACTER TO DEFINE (JSON):` and `entry`; `OTHER CHARACTERS (JSON):` and `others` (the model reads the story and these, so a younger self or a mother and son can resemble each other: relations are not stored, D-14); `CURRENT PROFILE:` and the library character's profile as text (`character_library.character_card`), **only when the character already has an appearance**, so the definition keeps to what a person wrote; `TODAY'S YEAR:`; and `STORY:` and the story text. The `request` asks for JSON, with `max_tokens` 12,000 and `reasoning_effort` `high`. `jobs/llm_call.ask_model` makes at most two attempts under the rules in Section 5 for the Story Bible, and `output` holds what is known after every attempt (`attempts`, `answer` = the **checked** definition, `answer_usable`, `content`, `usage`).

On success, in **one transaction**, `character_definitions.save_definition` writes the definition and the profile fields onto the library character and adds a `library_character_version` row (`source='ai'`, `job_id`, `inputs`), moves `project_character_link.pinned_version` to it, and the job finishes with `{...the output above, "content": null, "character_id": 12, "version": 4, "seconds": 52.3}`. If the job was cancelled meanwhile, nothing is stored. If the link was removed or moved to another character while the model was answering, the job fails with "The definition of Arjun could not be saved: <why>" and nothing is stored. If no answer could be used, the job fails with "The definition of Arjun could not be written: <why>". The phase labels are `preparing the prompt`, `asking the language model (attempt N of 2)` and `saving the definition`.

For Qwen3.8 the limit of 32,000 characters of messages (Section 6) applies to the instructions (4,200 characters), the StoryBible (about 1,000), the character, the other characters, the current profile and the story together, so a long story or a large cast can be refused with a readable failure on the job (this is an estimate: a story above about 25,000 characters is likely to fail).

### `job.input` and `job.output` for a `design_voice` job (PHASE-011)

One job per voice (one character, or the narrator). It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="target"`: while a `design_voice` job with the same `input.target` (`character:<discovery_id>` or `narrator`) is queued or running for the project, a second click returns that job. `services/story_voices` creates it only when the voice may start (the rules of Section 7), with a copy of everything it needs as it was when the button was pressed:

```json
{
  "target": "character:arjun",
  "subject": "character",
  "project_id": 1,
  "discovery_id": "arjun",
  "character_id": 3,
  "name": "Arjun",
  "facts": {"sex": "...", "species": "...", "apparent_age": 27, "age_character": "...", "pitch": "...", "texture": "...", "accent": "...", "default_energy": "...", "baseline_behavior": "..."},
  "line": "The sentence the sample will read.",
  "inputs": {"project_id": 1, "discovery_id": "arjun", "character_id": 3, "character_version": 4, "voice_facts_sha256": "..."}
}
```

For the narrator, `target` is `narrator`, `subject` is `narrator`, `discovery_id` and `character_id` are null, `facts` is `{"narration_style", "tone", "genre"}`, `line` is the start of the story and `inputs` is `{"project_id", "story_bible_version", "narration_sha256"}`. When the handler starts it adds `instructions_sha256`, `server_url`, `endpoint` and the exact `request` (D-3). `output` has the attempts, the usage counts and the answer (as every paid call, `jobs/llm_call.py`), plus `instruction` (the checked voice description: one line of at most 500 characters, the Breeze TTS limit) and `run_id` (the `lab_voice_run` queued in the same transaction that marked the job succeeded). The job's phases are `preparing the prompt`, `asking_model` (from `jobs/llm_call.py`) and `saving the voice description`.

### The character definition (PHASE-009)

`library_character.definition` and `library_character_version.definition` hold this JSON (`services/character_definition_writer.check_definition` makes it from the model's answer). **Code sets `id`** to the discovered character's slug and never reads it from the model; only the fields below are kept, in this order, and each text is a single line with a character limit:

```json
{
  "id": "arjun",
  "visual_identity": {
    "apparent_age": 31, "sex": "male", "species": "human", "has_visible_mouth": true,
    "build": "lean", "height_character": "tall", "skin_tone": "olive", "face_shape": "oval",
    "hair": "short black hair", "eyes": "dark brown", "distinctive_features": "a scar on the left cheek"
  },
  "default_wardrobe": { "upper": "grey coat", "lower": "dark trousers", "footwear": "leather boots" },
  "voice_identity": { "age_character": "adult", "pitch": "low", "texture": "warm", "accent": "neutral", "default_energy": "calm" },
  "behavior": { "baseline": "watchful and quiet", "gesture_style": "small and careful" },
  "era": { "kind": "present", "years": null, "setting": null }
}
```

`apparent_age` is a whole number or null; `sex` and `species` are lower case; `has_visible_mouth` must be a true or false value; `era.kind` is `present`, `past` or `future`, and `years` (1 to 10,000) is needed for the last two (a present era that came with years is accepted with the years dropped). `visual_identity.species`, `visual_identity.has_visible_mouth` and the top-level `era` go beyond `Path_ahead.md` Section 11 (owner decision, 2026-10-20), because the lab profile needs them. The text limits are: `build` 80, `height_character` 80, `skin_tone` 120, `face_shape` 120, `hair` 200, `eyes` 120, `distinctive_features` 300; `upper` 150, `lower` 150, `footwear` 100; `age_character` 60, `pitch` 40, `texture` 120, `accent` 80, `default_energy` 60; `baseline` 300, `gesture_style` 200. They are chosen so that every profile field written from them fits that field's own limit in `services/character_library.py` (`check_definition` checks it).

**The mapping into the profile** (`character_definition_writer.to_profile`, pure: the same definition always gives the same text). It overwrites exactly these fields of `library_character` and never `name` or `notes`:

| Profile field | Written from |
|---|---|
| `age`, `gender`, `species`, `has_visible_mouth` | `apparent_age`, `sex`, `species`, `has_visible_mouth` |
| `appearance` | `Build: … Height: … Skin tone: … Face shape: … Hair: … Eyes: … Distinctive features: ….` |
| `outfit` | `Upper: …; Lower: …; Footwear: ….` |
| `personality` | `{baseline}. Gesture style: {gesture_style}.` |
| `voice_description` | `Age: … Pitch: … Texture: … Accent: … Default energy: ….` |
| `era_kind`, `era_years`, `era_setting` | `era.kind`, `era.years`, `era.setting` |

The longest the four text fields can be is 1,105 (`appearance`), 429 (`outfit`), 518 (`personality`) and 414 (`voice_description`) characters, all inside their limits. `character_card` and the lab's prompt writers read these fields as they always did, so a defined character works with them unchanged.

**When a definition is current.** A project's definition of a character is the **pinned version**, when that version has a `definition` and its `inputs` name this project and this character of the list. A pinned version made by hand, or defined for another project, is not shown as this project's definition. It is out of date when, **on this read**: the story text hashes differently from `inputs.story_sha256`; or the newest StoryBible is newer than the one in `inputs.artifacts` (or none is recorded); or `inputs.entry_sha256` differs from the hash of the entry's current name and description. Nothing of this is stored (Section 2.1).

### `library_environment_version.profile` (PHASE-012)

The profile as it was when the version was added. It always has all seven keys, whatever they hold:

```json
{
  "name": "Old apartment",
  "description": "A third-floor flat with peeling green wallpaper, a cast-iron radiator under a tall window and a worn oak floor.",
  "era_kind": "past",
  "era_years": 40,
  "era_setting": "A city in the 1980s",
  "atmosphere": "Dusty afternoon light, quiet",
  "notes": null
}
```

`era_kind` is `present`, `past` or `future`; `era_years` (1 to 10,000) is a whole number for `past` and `future` and null for `present`; the other optional fields are null when empty. The text is trimmed before it is stored (the optional fields also have their runs of spaces made single), so two forms that differ only in spaces make one version.

### `job.input` and `job.output` for a `write_environment_prompt` job (PHASE-012)

One job per attempt. It is a lab job (`project_id` NULL), `provider='llm'`, restart rule `never_rerun`, uses the **image-prompt model** (the same setting as the Character lab's prompt writers) and is created with `dedupe=False`, so two presses make two jobs (a press while a prompt is being written for the same version is refused before that). `input` starts as `{"environment_id", "reference_id", "version"}`; when the job starts it adds `profile` (`{"id": "qwen-image-2.1-environment-sheet", "version": 1}`, the prompt profile), `instructions_sha256`, `server_url`, `endpoint` and the exact chat `request`. `output` holds the model's answer record and: `image_prompt` (the text saved as `environment_reference.prompt`), `word_count`, `warnings` and `seconds`. The prompt describes the empty place only, wide and with no people, because the place is the background of later pictures. A failed job marks its attempt `failed` with the reason. Since PHASE-013 the job reads the profile of **the attempt's own version** (`environment_reference.version_id`) and not the head, so a version's picture is always drawn from the text that version froze; it falls back to the head only for an attempt with no version, which cannot be made.

### The environment definition (PHASE-013)

`library_environment.definition` and `library_environment_version.definition` hold this JSON (`services/environment_definition_writer.check_definition` makes it from the model's answer). **Code sets `id`** to the discovered environment's slug and never reads it from the model; only the fields below are kept, in this order, and each text is a single line with a character limit. It follows `Path_ahead.md` Section 13 and adds one top-level key, `era` (owner decision, 2026-10-21), because the lab profile needs it, as the character definition does. Section 13's "scenes using the environment" is **not stored**: scene discovery records no environment ids (D-15), so the model works out for itself in which scenes the place appears and designs it for all of them.

```json
{
  "id": "apartment",
  "architecture": "A small mid-century brick apartment block.",
  "layout": "One bedroom, a narrow hall and an open kitchen with a window onto the lane.",
  "visual_identity": {
    "walls": "Cream plaster, stained near the ceiling.",
    "floor": "Red oxide tiles.",
    "windows": "Two wooden shuttered windows.",
    "doors": "One heavy teak front door.",
    "furniture": "A steel cot and a small wooden table.",
    "color_palette": "Cream, red oxide, teak brown."
  },
  "important_landmarks": ["teak front door", "steel cot"],
  "atmosphere": { "baseline": "Quiet and warm, lit by soft daylight." },
  "continuity_rules": ["The teak door is always on the left."],
  "era": { "kind": "past", "years": 20, "setting": "2000s Mumbai" }
}
```

**The spatial plan (PHASE-050).** `spatial_plan` maps the place from the camera of its master picture, so later pictures and the staging of scenes agree on where things are: `{"master_view": "...", "sides": {"ahead": "...", "left": "...", "right": "...", "behind": "..."}, "zones": [{"id": "by_window", "name": "...", "side": "ahead", "description": "..."}]}` (from `ZONES_MIN_ITEMS` to `ZONES_MAX_ITEMS` zones with unique slug ids; `side` is one of the four sides). It is part of the definition, so a change to it is a new version like any other, and the master picture is drawn from `master_view` and `sides`. A definition made before PHASE-050 has no `spatial_plan` and must be defined again before scenes can be staged.

The text limits are: `architecture` 140, `layout` 240, `walls` 130, `floor` 90, `windows` 90, `doors` 90, `furniture` 160, `color_palette` 120, `atmosphere.baseline` 300; `important_landmarks` holds from 1 to 6 items of at most 50 characters and `continuity_rules` from 1 to 4 items of at most 100. `era.kind` is `present`, `past` or `future`, and `years` (1 to 10,000) is needed for the last two (a present era that came with years is accepted with the years dropped). They are chosen so that the two profile fields written from them fit the lab's own limits (`check_definition` checks it).

**The mapping into the profile** (`environment_definition_writer.to_profile`, pure: the same definition always gives the same text). It overwrites exactly these fields of `library_environment` and never `name` or `notes`:

| Profile field | Written from |
|---|---|
| `description` | `Architecture: … Layout: … Walls: … Floor: … Windows: … Doors: … Furniture: … Colour palette: … Landmarks: …; …. Continuity: …; ….` |
| `atmosphere` | `{atmosphere.baseline}.` |
| `era_kind`, `era_years`, `era_setting` | `era.kind`, `era.years`, `era.setting` |

The longest the description can be is 1,897 characters and the atmosphere 301, both inside their limits (2,000 and 500). The lab's prompt writer reads `description`, `atmosphere` and the era as it always did, so a defined environment works with it unchanged.

**When a definition is current.** A project's definition of an environment is the **pinned version**, when that version has a `definition` and its `inputs` name this project and this entry of the list. A pinned version made by hand, or defined for another project, is not shown as this project's definition. It is out of date when, **on this read**: the story text hashes differently from `inputs.story_sha256`; or the newest StoryBible is newer than the one in `inputs.artifacts`; or the newest list of scenes is newer than the one in `inputs.artifacts` (or none is recorded); or `inputs.entry_sha256` differs from the hash of the entry's current name and description. Nothing of this is stored (Section 2.1).

### `job.input` and `job.output` for a `define_environment` job (PHASE-013)

One job per environment. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="discovery_id"`: while a `define_environment` job of **that environment** (the same `input.discovery_id`) is queued or running for the project, a second click returns that job; jobs for other environments run side by side when the pool allows. `services/environment_definitions.start_run` creates the job only when the project has a saved story, a StoryBible and a list of scenes that are up to date with it, a list of environments, and a link for the environment that is not archived (otherwise the API answers 422), with a copy of everything the job needs, **as it was when the button was pressed**:

```json
{ "story_text": "Maya lives in a small apartment in Mumbai...", "story_sha256": "9f2c...",
  "story_bible_id": 7, "story_bible_version": 2, "discovery_version": 3, "discovery_id": "apartment",
  "entry": { "id": "apartment", "name": "Apartment", "description": "Maya's flat." },
  "others": [ { "id": "bakery", "name": "Bakery", "description": "Where she works." } ],
  "scenes": [ { "index": 1, "id": "morning-walk", "title": "Morning walk", "description": "...", "starts_with": "Every morning" } ],
  "environment_id": 12,
  "inputs": { "project_id": 4, "discovery_id": "apartment", "story_sha256": "9f2c...", "entry_sha256": "51ab...",
              "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                             { "kind": "environment_discovery", "id": 9, "version": 3 },
                             { "kind": "scene_discovery", "id": 5, "version": 1 } ] } }
```

`inputs` is written onto the version the job makes (Section 4.32). When the job starts it resolves the story model (D-12), loads the StoryBible row named by `story_bible_id` and the library environment named by `environment_id` (the job fails with "The Story Bible this run was started with could not be found." or "The Character Lab environment this run was started with could not be found." if either is missing), and adds what it sent, before it sends it: `instructions_sha256`, `server_url`, `endpoint` and `request`. The `request` is built by `services/environment_definition_writer.build_request`. Its system message is the definition instructions (about 3,700 characters, which give the model the answer form, the limit of each text field and the era rules). Its user message is, in this order: `STORY BIBLE (JSON):` and the bible's `content`; `ENVIRONMENT TO DEFINE (JSON):` and `entry`; `OTHER ENVIRONMENTS (JSON):` and `others` (so a room inside a building can share its style); `SCENES (JSON):` and `scenes` (the position, id, title, description and opening words of each scene, without its text); `CURRENT PROFILE:` and the library environment's profile as text (`environment_library.card_from_profile`), **only when the environment already has a definition or its newest version was made by hand**, so the definition keeps to what a person wrote and a brand-new pipeline environment is not tied to the placeholder era it started with; `TODAY'S YEAR:`; and `STORY:` and the story text. The `request` asks for JSON, with `max_tokens` 12,000 and `reasoning_effort` `high`. `jobs/llm_call.ask_model` makes at most two attempts, and `output` holds what is known after every attempt (`attempts`, `answer` = the **checked** definition, `answer_usable`, `content`, `usage`).

On success, in **one transaction**, `environment_definitions.save_definition` writes the definition and the profile fields onto the library environment, adds a `library_environment_version` row (`source='ai'`, `job_id`, `inputs`), moves `project_environment_link.pinned_version` to it, and, when that version has no picture, `INSERT environment_reference` (`project_id`, `discovery_id`, `status='writing_prompt'`, `version_id` = the new version) and `INSERT job` (`type='write_environment_prompt'`) for its canonical picture. The job finishes with `{...the output above, "content": null, "environment_id": 12, "version": 2, "seconds": 41.0}`. If the job was cancelled meanwhile, nothing is stored. If the link was removed or moved to another environment while the model was answering, the job fails with "The definition of Apartment could not be saved: <why>" and nothing is stored. If no answer could be used, the job fails with "The definition of Apartment could not be written: <why>". The phase labels are `preparing the prompt`, `asking the language model (attempt N of 2)` and `saving the environment definition`. If the picture cannot be started (for example the GPU image endpoint is missing), the definition is still saved, and the stage shows the picture as `failed` with a Retry button.

For Qwen3.8 the limit of 32,000 characters of messages (Section 6) applies to the instructions (about 3,700 characters), the StoryBible (about 1,000), the environment, the other environments, the scenes (roughly 250 characters each, estimated), the current profile and the story together, so a long story or many scenes can be refused with a readable failure on the job (this is an estimate, not measured: a story above about 20,000 characters is likely to fail).

### The scene definition (PHASE-014)

`scene_definition.content` is the `Path_ahead.md` Section 16 shape. Code sets `id` (the scene's slug); the model chooses the rest; code checks it (`services/scene_definition_writer.check_definition`) before anything is stored:

```json
{ "id": "footsteps", "story_context": { "before": "...", "current": "...", "after": "..." },
  "environment_id": "bedroom", "environment_state": "night",
  "time": { "time_of_day": "2:17 AM", "lighting_state": "dark room, weak light from the street" },
  "characters": ["arjun", "meera"], "character_looks": { "arjun": "night clothes" },
  "mood": { "start": "anticipatory fear", "middle": "terror", "end": "deeply personal horror" },
  "dramatic_goal": "...",
  "continuity_start": { "arjun": "awake and waiting" }, "continuity_end": { "arjun": "terrified" } }
```

**`inner_places` (SCN-007).** Optional list of up to 3 `{ "environment_id": "garage_car", "relation": "parked in the garage" }`: environments (other than `environment_id`, each once) that some shots of the scene happen inside, with how each stands in the main place (up to 100 characters). It sits after `environment_state` and is written only when the list is not empty, so a definition made before SCN-007 has no key. Each `environment_id` must be an id of the newest list of environments. `environment_id` itself is the larger place.

**`continues_previous` (SCN-012).** Optional `true`, written by the model (or the user's editor) only when this scene picks up exactly where the scene before it ends: the same moment, the same place or a place inside it, no jump in time. It sits last in the definition and is **left out when false**, so a definition made before SCN-012 has no key and is never treated as following a scene. Code also requires the same place before it acts on the flag: the same `environment_id`, or one scene's main place is an `inner_places` entry of the other, and neither scene's edge shot (the previous scene's last planned shot, this scene's first) is a graphic shot (`shot_continuity_writer.follows_directly`).

`environment_id` must be an id of the newest list of environments, every `characters` id one of the newest list of characters (each once; the list may be empty), and every key of `character_looks`, `continuity_start` and `continuity_end` one of `characters` (a character may be left out of them). Each text is one line with a size limit (the constants in the writer). `environment_state` (`"default"` when the place is shown as defined) and the look names are **requests in the model's own words**: they are not matched with anything here; PHASE-016 resolves them.

`scene_definition.inputs`:

```json
{ "project_id": 4, "scene_id": "footsteps", "story_sha256": "9f2c...", "scene_sha256": "51ab...",
  "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                 { "kind": "character_discovery", "id": 3, "version": 1 },
                 { "kind": "environment_discovery", "id": 9, "version": 1 },
                 { "kind": "scene_discovery", "id": 5, "version": 1 },
                 { "kind": "environment_definition", "id": 12, "version": 2, "discovery_id": "bedroom", "name": "Bedroom", "definition_sha256": "ab12..." },
                 { "kind": "character_definition", "id": 8, "version": 3, "discovery_id": "arjun", "name": "Arjun", "definition_sha256": "cd34..." } ] }
```

The last entries are the definitions of **only** the environment and the characters the scene chose: `id` is the library object, `version` its pinned version, `definition_sha256` the SHA-256 of the definition's JSON with sorted keys. A definition the model was shown and did not choose is not recorded.

**When a definition is current.** The newest row of a scene is out of date when, **on this read**: the story text hashes differently from `inputs.story_sha256`; or the newest StoryBible is newer than the one in `inputs.artifacts`; or `scene_sha256` differs from the scene's now; or one of the recorded characters or the environment is no longer in the newest list, is linked to a different library object, is not linked, or its pinned definition hashes differently. The pinned version's number is **not** compared (images and voices move it without changing the definition), and a new discovery version does not mark a scene unless something it chose is gone.

### `job.input` and `job.output` for a `define_scene` job (PHASE-014)

One job per scene. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="scene_id"`: while a `define_scene` job of **that scene** is queued or running, a second click returns that job; jobs for other scenes run side by side when the pool allows. `services/scene_definitions.start_run` creates the job only when the project has a saved story, a StoryBible and lists of scenes, characters and environments that are up to date, and **every** discovered character and environment is linked and `defined` (otherwise the API answers 422 and names what is not ready), with a copy of everything the job needs as it was when the button was pressed:

```json
{ "story_text": "...", "story_sha256": "9f2c...", "story_bible_id": 7, "story_bible_version": 2,
  "scene_id": "footsteps",
  "scene": { "index": 2, "id": "footsteps", "title": "Footsteps", "description": "...", "text": "the scene's slice of the story" },
  "previous": { "id": "arrival", "title": "...", "description": "..." }, "next": null,
  "characters": [ { "id": "arjun", "name": "Arjun", "description": "...", "definition": { } } ],
  "environments": [ { "id": "bedroom", "name": "Bedroom", "description": "...", "definition": { } } ],
  "shown": [ { "kind": "character_definition", "id": 8, "version": 3, "discovery_id": "arjun", "name": "Arjun", "definition_sha256": "cd34..." } ],
  "inputs": { "project_id": 4, "scene_id": "footsteps", "story_sha256": "9f2c...", "scene_sha256": "51ab...", "artifacts": [ ] } }
```

When the job starts it resolves the story model, loads the StoryBible named by `story_bible_id` (the job fails with "The Story Bible this run was started with could not be found." if it is missing), and adds what it sent: `instructions_sha256`, `server_url`, `endpoint` and the exact chat `request`. The model's answer is checked against the ids in `characters` and `environments`; an unusable answer is retried within the attempt limits (D-7). On success, in **one transaction**, `scene_definitions.save_definition` adds the `scene_definition` row (`source='ai'`, `job_id`, `inputs` with the chosen definitions added to `artifacts`) and the job is marked succeeded; `output` holds the answer record, `scene_id`, `version` and `seconds`.

For Qwen3.8 the limit of 32,000 characters of messages (Section 6) applies to the instructions, the StoryBible, the scene, the two neighbours, **every** character and environment definition and the story together, so a long story or many definitions can be refused with a readable failure on the job (an estimate, not measured).
### The scene events (PHASE-015)

`scene_events.content` is the `Path_ahead.md` Section 17 list. Code sets `scene_id`, every event `id` and `uncovered`; the model chooses the types and the fields; code checks them (`services/event_extraction_writer.check_answer`) before anything is stored:

```json
{ "scene_id": "the_warning",
  "events": [
    { "id": "evt_1", "type": "narration", "text": "When Arjun moved into his new apartment, ..." },
    { "id": "evt_2", "type": "dialogue", "speaker_id": "landlord", "text": "Whatever you hear at night, don't go upstairs.", "delivery": { "emotion": "calm, uneasy" } },
    { "id": "evt_3", "type": "action", "description": "Arjun laughs." },
    { "id": "evt_4", "type": "sound_event", "description": "One heavy thump above the ceiling." },
    { "id": "evt_5", "type": "pause" } ],
  "uncovered": [ { "text": "Arjun laughed.", "after_event_id": "evt_2" } ] }
```

Five types. `narration` has `text`; `dialogue` has `speaker_id`, `text` and optionally `delivery` (`{emotion}` only); `action` and `sound_event` have `description`; `pause` has no field and **no duration** (the Shot Planner decides how long it lasts). Events carry story truth only: no camera, no shots, no timing. Each text is one line with a size limit (the constants in the writer), at most 100 events. Every `speaker_id` must be one of the newest list of **discovered characters**, not only the scene's own, so a voice from another room can be named; how it is filmed is decided later.

**The coverage check.** The words of every `narration` and `dialogue` `text` must be found in the scene's own text (the `text` of the scene in `scene_discovery.content`), each after the one before it. Words are compared as `scene_discovery_writer.normalise` sees them (lower case, letters and digits only), so case, punctuation and quote style do not matter. An event whose words cannot be found, or are found only earlier in the scene, makes the answer unusable (the same two attempts as every stage; then the job fails with the reason and nothing is stored). `uncovered` lists, in text order, the stretches of the scene's text that no speech event covers, each with the id of the speech event it follows (`null` before the first one). It is a warning, not a failure: a sentence such as "Thump." or "Arjun laughed." legitimately becomes a `sound_event` or an `action`. A repeated phrase is matched at its first occurrence after the previous event, so a warning may point at the wrong copy of it.

`scene_events.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning", "story_sha256": "9f2c...", "scene_text_sha256": "77d0...",
  "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                 { "kind": "character_discovery", "id": 3, "version": 1 },
                 { "kind": "scene_discovery", "id": 5, "version": 1 },
                 { "kind": "scene_definition", "id": 21, "version": 1 },
                 { "kind": "character_definition", "id": 8, "version": 3, "discovery_id": "arjun", "name": "Arjun", "definition_sha256": "cd34..." } ] }
```

The `character_definition` entries are the definitions of **only** the characters the scene's definition chose (`id` is the library character, `version` its pinned version, `definition_sha256` the same hash as in a scene definition). The StoryBible and the two lists are named as in the other stages.

**When events are current.** The newest row of a scene is out of date when, **on this read**: the story text hashes differently from `inputs.story_sha256`; or the newest StoryBible is newer than the one recorded; or `scene_text_sha256` differs from the scene's text now; or the scene's definition is out of date, or the scene has a newer `scene_definition` version than the recorded one; or a recorded character is no longer in the newest list, is linked to another library character, is not linked, or its pinned definition hashes differently; or a `speaker_id` is no longer in the newest list of characters.

### `job.input` and `job.output` for an `extract_events` job (PHASE-015)

One job per scene. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="scene_id"`: while an `extract_events` job of **that scene** is queued or running, a second click returns that job; jobs for other scenes run side by side when the pool allows. `services/scene_events.start_run` creates the job only when the project has a saved story, a StoryBible and lists of scenes and characters that are up to date **and the scene is defined and its definition is current** (otherwise the API answers 422 with the reason), with a copy of everything the job needs as it was when the button was pressed. The whole story is **not** sent:

```json
{ "story_bible_id": 7, "story_bible_version": 2, "scene_id": "the_warning",
  "scene": { "index": 1, "id": "the_warning", "title": "The Warning", "description": "...", "text": "the scene's slice of the story" },
  "scene_definition": { "id": "the_warning", "story_context": { }, "characters": ["arjun"] },
  "scene_characters": [ { "id": "arjun", "name": "Arjun", "description": "...", "definition": { } } ],
  "characters": [ { "id": "arjun", "name": "Arjun", "description": "..." }, { "id": "meera", "name": "Meera", "description": "..." } ],
  "inputs": { "project_id": 4, "scene_id": "the_warning", "story_sha256": "9f2c...", "scene_text_sha256": "77d0...", "artifacts": [ ] } }
```

When the job starts it resolves the story model, loads the StoryBible named by `story_bible_id` (the job fails with "The Story Bible this run was started with could not be found." if it is missing), and adds what it sent: `instructions_sha256`, `server_url`, `endpoint` and the exact chat `request`. The answer is checked against the ids in `characters` and against the scene's `text` (shape first, then coverage); an unusable answer is retried within the attempt limits (D-7). On success, in **one transaction**, `scene_events.save_events` adds the `scene_events` row (`source='ai'`, `job_id`, `inputs`, `content`) and the job is marked succeeded; `output` holds the answer record, `scene_id`, `version`, `events` (the number of events), `uncovered` (the number of warnings) and `seconds`.

### The speech units (PHASE-018)

`speech_units.content` holds the units of one scene, in order. **Code writes all of it**; no model is involved:

```json
{ "scene_id": "the_warning",
  "units": [
    { "id": "su_1", "event_id": "evt_1", "kind": "narration", "speaker_id": null, "text": "When Arjun moved into his new apartment, ...", "delivery": null, "order": 1, "part": 1, "parts": 1, "estimated_seconds": 6.0 },
    { "id": "su_2", "event_id": "evt_2", "kind": "dialogue", "speaker_id": "landlord", "text": "Whatever you hear at night, don't go upstairs.", "delivery": { "emotion": "calm, uneasy" }, "order": 2, "part": 1, "parts": 1, "estimated_seconds": 3.2 } ],
  "warnings": [ { "event_id": "evt_9", "message": "One sentence is about 15.2 s, over the limit of 12 s, and cannot be cut any further, so it is kept whole." } ] }
```

Only `narration` and `dialogue` events make units (`action`, `sound_event` and `pause` do not). `kind` is the event's type, `event_id` the event it came from, `speaker_id` the discovered character who speaks (null for narration, so a character named "narrator" cannot be confused with it), `delivery` the event's `{emotion}` (dialogue only). `order` numbers the scene's units from 1; `part` and `parts` say which piece of its event a unit is. `estimated_seconds` is a planning figure to a tenth of a second, not a measurement: the words divided by `speech_words_per_minute`, times a delivery factor (1.15 when the emotion says whisper, sad, hesitant, tired, fearful, solemn or slow; 0.9 for excited, angry, urgent, panicked, hurried or fast; 1 otherwise and for narration), never below 0.5 s. PHASE-019 replaces it with the measured length.

**The cutting.** An event is one unit when its estimate is within its limit. **Narration** above `narration_max_seconds` is cut at sentence ends, and a sentence that is still too long at commas, semicolons and colons; whole pieces are packed into units as full as the limit allows. **Dialogue** above `dialogue_max_seconds` is cut at sentence ends only. A piece that cannot be cut further (one sentence of dialogue, or one clause of narration, above its limit) is kept whole and listed in `warnings`. The units of every event joined together hold exactly its words, and every `narration` and `dialogue` event is covered once, in order; code checks this before anything is stored, and a failure is a mistake in the code, not a refusal.

`speech_units.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning",
  "artifacts": [ { "kind": "scene_events", "id": 21, "version": 1 } ],
  "rules": { "words_per_minute": 150, "narration_max_seconds": 10, "dialogue_max_seconds": 12 } }
```

`rules` holds the **effective** values at the time: `narration_max_seconds` is `narration_unit_max_seconds`, or `shot_target_max_seconds` when that setting is 0, and `dialogue_max_seconds` is `h3_max_shot_seconds` minus `dialogue_shot_margin_seconds`.

**When units are current.** The newest row of a scene is out of date when, **on this read**: the scene has no events, or has a newer `scene_events` version than the recorded one, or its events are themselves out of date; or any of the three recorded rules differs from the rule now. A scene whose rules cannot be worked out (the duration settings out of order, or a margin that leaves less than 1 s for dialogue) cannot be planned and the reason is shown.

**What writes it.** `POST /api/projects/{id}/speech-units/{scene_id}/run` (one scene, always adds the next version) and `POST .../run` (Plan all, which skips a scene that is already planned and current, and one whose events are missing or out of date). Both are refused with 422 when the scene has no current events or the rules cannot be used, and answer in the same request: no job is made. `GET .../speech-units` answers the state.

### The speech unit audio (PHASE-019)

A `synthesize_speech_unit` job makes one unit's speech. Its `job.input` is what `SpeechHandler` reads (`jobs/synthesize_speech.read_plan`) plus what says which unit it is for; the voice is **copied** into it when the job is queued, so a later edit of the voice changes nothing for this speech:

```json
{ "requested": "synthesize_speech_unit",
  "target": "9f2c...e1",
  "project_id": 4, "scene_id": "the_warning", "unit_id": "su_2",
  "mode": "direction",
  "chunks": ["Whatever you hear at night, don't go upstairs."],
  "instruction": "Speak with this emotion: calm, uneasy.",
  "seed": 1734021, "cfg_scale": 4.0,
  "reference": { "voice_id": 12, "path": "lab/ab12...ef.wav", "mime": "audio/wav", "text": "What the saved voice says, word for word." } }
```

`target` is the unit's `audio_key`, the job's dedupe key: two presses on one line in one voice make one job, and two lines with other keys run side by side. `chunks` is the text cut to what one request takes (`services/speech_chunks.split_script`; a unit is normally one chunk). When the job runs, `SpeechHandler` adds `done`, `remote_reference_id`, `server_url`, `endpoint` and `body`, like a Voice lab speech. `job.output` is `{"speech": {"duration_s", "sample_rate", "channels", "size_bytes"}}`.

`speech_unit_audio.inputs`:

```json
{ "project_id": 4,
  "artifacts": [ { "kind": "speech_units", "id": 31, "version": 2 } ],
  "voice": { "kind": "character", "discovery_id": "landlord", "character_id": 9, "pinned_version": 3 } }
```

`voice` is `{"kind": "narrator", "narrator_voice_version": n}` for narration. **The mode** is chosen by code: a unit with a delivery emotion is `direction`, steered by `Speak with this emotion: {emotion}.` (at most 500 characters, guidance 4); a unit with none is `clone` (no instruction, guidance 1). **The key** `audio_key` is the SHA-256 of `{text, voice_id, mode, instruction}` with the keys sorted.

**When audio is current, on this read.** For each unit of the scene's newest plan, its voice is looked up (the speaker's character's voice at the version the project pins, or the newest narrator voice) and its key worked out. The newest row with that key decides: its job queued or running is `in_progress`; a stored speech is `ready` (it plays even while a new one is being made); a failed or cancelled job is `failed`. With no row for the key, a stored speech made earlier for the same scene and unit id makes the unit `out_of_date`, with the reasons found by comparing the two rows (the text, the voice, the mode and instruction); otherwise it is `none`. A unit with no voice is `unavailable`, and the reason names the voice to make first. A unit can be made only while its scene's plan is current.

**A scene's take (FLOW-003).** For a continuous explainer the job is queued per scene, with `"take": true` and no `unit_id`, `mode` `direction`, `instruction` the presenter delivery (the owner's text, else the Story Bible's narration style, else the default) and `cfg_scale` 4. `chunks` is the joined text cut to at most 1000 characters a piece, all made with one voice, seed and guidance, and joined. `target` is the take's key. The row's `inputs` has the same `artifacts` and `voice` as a unit's, and `"delivery"`, the instruction used. On a read, each scene's take gets its status by the rules above (the newest row of the take's key decides; with none, an earlier take of the same scene makes it `out_of_date`, with reasons for the text, the presenter's voice and the delivery). The scene's units are then not spoken one by one: they have no audio and cannot be made. It is made by `POST /api/projects/{id}/speech-audio/{scene_id}/take/run` and by Make all, which starts one take per scene that is not ready or in progress. Until FLOW-004 and FLOW-005 read takes, the steps after speech (word timing, shot planning) wait for unit audio a continuous explainer does not have.

**What writes it.** `POST /api/projects/{id}/speech-audio/{scene_id}/{unit_id}/run` (one unit, also one that is made already) and `POST .../run` (Make all, which skips ready, in-progress and unavailable units). In one transaction each creates the `synthesize_speech_unit` job and the `speech_unit_audio` row (`path` NULL). `store_result` of the job then moves the WAV into `media/{project_id}/` and sets the row's `path`, `size_bytes`, `sha256`, `sample_rate` and the measured `duration_s` while finishing the job.

### The scene staging (PHASE-051)

`scene_staging.content` (`services/scene_staging_writer.check_answer`; code sets nothing the model could get wrong: every id is checked against the scene's characters, its events and the environment's zones):

```json
{ "placements": [ { "character_id": "arjun", "zone": "bed", "posture": "sitting up in bed", "faces": "right", "screen_side": "left", "background_side": "left" } ],
  "axis": { "between": ["arjun", "mira"], "camera_half": "ahead", "note": "Arjun stays on the left of the screen." },
  "group_side": "ahead",
  "moves": [ { "after_event_id": "evt_3", "character_id": "mira", "zone": "by_window", "faces": "ahead", "screen_side": "right", "background_side": "ahead" } ],
  "presence": [ { "character_id": "mira", "arrives_after_event_id": "evt_2", "leaves_after_event_id": null } ] }
```

**`presence` (SCN-006).** The placed characters who are not in the place for the whole scene; every placed character who is not listed is there from the first event to the last. Each entry has `character_id` (a placed character, never one in `off_screen`, listed once), `arrives_after_event_id` and `leaves_after_event_id` (an event of the scene or null; at least one is set, and the arrival comes before the leaving). It is written by the staging model and checked by `scene_staging_writer.check_answer`, which always stores it (an empty list when nobody comes or goes). A row made before SCN-006 has no `presence` key: it is read as before, no shot of it is checked for who is present, and the shot hashes stay as they were until the scene is staged again. `scene_staging_writer.presence_at(content, event_ids, shot_event_ids)` gives `(present, away)` for a shot from its first and last event: a character is `present` when they arrive before the shot's first event (or never) and leave at or after its last event (or never), and `away` when they arrive at or after its last event or leave before its first one; someone who arrives or leaves during the shot is in neither. A shot with none of the scene's events sees everyone with no entry as present.

`faces` is a side (`ahead`, `left`, `right`, `behind`), a zone id or a character id. `screen_side` is `left`, `right` or `center`; `background_side` is a side and never the side the person faces. `axis.between` is the two characters of the main conversation (empty with fewer than two characters) and they keep opposite screen sides. The placements at a shot are the opening placements with every move applied whose event comes before the shot's first event. `scene_staging.inputs` is `{"project_id", "scene_id", "story_sha256", "artifacts": [story_bible, scene_definition, scene_events, environment_definition]}` as in Section 2.1.

### The environment view plan (PHASE-052)

`environment_view_plan.content` (`services/environment_view_planner.check_answer`):

```json
{ "views": [ { "id": "stove_wall", "name": "The stove wall", "side": "left", "framing": "medium", "zone": "by_stove", "description": "...", "reused": false, "view_id": 12 } ],
  "scenes": [ { "scene_id": "the_warning", "by_side": { "left": ["stove_wall"], "right": ["window_wall"] }, "group": ["establishing"] } ] }
```

`views` are the views to add to the environment; `establishing` (the master picture) is implicit and may be used in `by_side` and `group`. `reused` is true for a view the library environment already had (`view_id`). For every scene that uses the place, `by_side` lists, for each background side a character of that scene has (opening placements and moves), the views that may stand behind them, and `group` the views that may stand behind a shot of the whole group. At most `MAX_VIEWS` (12) new views. A `behind` view is edited after the plan's left and right views are ready.

### `job.input` and `job.output` for the PHASE-051 and PHASE-052 jobs

`stage_scene` (one job per scene, `dedupe_key="scene_id"`), `plan_environment_views` (one job per environment, `dedupe_key="discovery_id"`) and `write_environment_view_prompt` (one job per view, `dedupe_key="view_id"`) belong to a project and are `provider='llm'` with the restart rule `never_rerun`. The first two use the **story model** and the third the **image-prompt model** (D-12). Like every paid call (`jobs/llm_call.py`) each makes at most two attempts, never retries a refusal, stores the model's answer on the job as it arrives and is never re-run after a restart. `input` holds what was read (the ids and versions of the artifacts, the story hash) and the exact request (`input.request`); `output` holds the attempts, the token usage and the raw answer. A successful job saves its row (`scene_staging`, `environment_view_plan`) or, for the prompt job, writes `environment_view.prompt`, and then starts the picture (`jobs/generate_lab_image.py` stores it through `_continue_environment_lab`).

`write_music_bible` (MUSIC-006; one at a time per project: a press while one waits or runs is refused) belongs to a project and is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. Like every paid call (`jobs/llm_call.py`) each call makes at most two attempts, never retries a refusal and stores the model's answer on the job as it arrives. When the first answer cannot be used, the second attempt is told why (`correct=True`; the attempt's record in `output.calls` holds it as `correction`). `input` is a copy of everything the job needs, taken when the button was pressed: `mode` (`full` or `expand`), `context` (the story, the Story Bible and the scenes, characters and places as the model is shown them), `scene_ids`, `refs` (the ids a theme may stand for), `max_themes`, and the provenance (`story_sha256`, `artifacts`) that is copied into `music_bible.inputs`. `full` makes **three calls** in order, 0a the four directions, 0b the choice and 0c the Bible, and `expand` (the owner chose another direction of an earlier version; `input.directions`, `input.direction_id`, `input.directions_from`) makes only call 0c. `input.calls_sent` records which calls were sent, and the answers of the calls already paid for are kept in `output.calls` while a later call runs, so a failure in 0c does not lose the paid 0a and 0b answers. `output` is `{"calls": {...}, "usage": {...}, "music_bible_id", "version", "seconds"}`. A successful job saves its `music_bible` row and finishes in one transaction. Running again over a version the owner wrote or chose (`source` `manual` or `choice.by` `owner`) asks the owner to confirm first (`needs_confirmation`; `POST .../music-bible/run` is refused with 422 unless `confirm_replace_manual` is true). Nothing is lost: the new version is added on top. Choosing a direction is the owner's own act and needs no confirmation.

`write_music_plan` (MUSIC-008; one at a time per project: a press while one waits or runs is refused) belongs to a project and is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. `input` is a copy of everything the job needs, taken when it was queued: `bible` (the Music Bible's content), `timeline` (Section 4.63), `theme_ids`, `critic_rounds` (the `music_plan_critic_rounds` setting then) and `saved_inputs` (the provenance the version will carry). The calls, in order, each with the shared at-most-two-attempts rule of `jobs/llm_call.py`: **the plan** (a failure stops the job), then up to `critic_rounds` rounds of **four critics** (one call per lens, one after the other) and, when any asked for a change, **a reviser**. A critic whose answer cannot be used is recorded as `failed` and counts as no objection; a reviser whose answer cannot be used ends the review and the last checked plan is kept, so a plan that was paid for and checked is not thrown away. `output` is `{"calls": {...}, "usage": {...}, "music_plan_id", "version", "seconds"}`, `calls` holding every call's attempts and answer (`plan`, `critic_<round>_<lens>`, `revise_<round>`). A successful job saves its row and finishes in **one transaction**, so a job is never `succeeded` without its result. Nothing paid starts by itself: it starts only from `POST /api/projects/{id}/music-plan/run` or a pipeline run. Running again over a version the owner wrote is refused with 422 unless `confirm_replace_manual` is true.

`write_music_plan` has a second mode (MUSIC-009): when `input.mode` is `pushback`, `input.previous_plan` and `input.notes` (the objections of the cues: `{target, problem, suggestion}`) are given and there is **no new plan and no critics**: one reviser call (`calls.revise_pushback`) reads the objections as the notes of one reviewer (lens `cue_detail`) and writes the next version. That version's `inputs` gain `pushback: {"round", "from": {"id", "version"}, "notes"}` and its `rounds` hold one entry with that lens. A reviser whose answer cannot be used fails the job.

`write_music_cue` (MUSIC-009; one per cue, side by side: a press while one waits or runs for a cue returns that job) belongs to a project and is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. `input` is a copy of everything the job needs: `cue_id`, `plan_id`, `plan_version`, `bible`, `names`, `shot_characters` (who is visible in each shot), `theme` (what is known about the theme of a themed score cue, or null), `wordings`, `handles_s`, `pushback_allowed`, `avoid` (what the Bible says to avoid) and `saved_inputs` (the provenance the row will carry). The calls, in order, each with the shared at-most-two-attempts rule of `jobs/llm_call.py` (the second told what was wrong with the first answer): **the detail** (level 2; a failure stops the job), then, unless an objection was sent back to the plan (`pushback_allowed` and the cue objected), **one wordings call per item** (the cue, then each hit it asked for; a failure fails the job: a cue with a prompt missing is not saved). `output` is `{"calls": {"detail", "wordings_<item id>"}, "usage", "music_cue_id", "version", "objection_sent", "seconds"}`. The row and `finish_job` are saved in **one transaction**. It starts only from `POST /api/projects/{id}/music-cues/run` or a pipeline run.

`audit_music_cues` (MUSIC-009; one at a time per project) is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. `input` is `{"plan_id", "row_ids" (the newest `music_cue` row of each cue with prompts), "bible", "avoid"}`; the job reads the rows itself. One call (`calls.audit`; a failure fails the job). The audit and the new `music_cue` rows for the fixes (`source='audit'`) are saved with `finish_job` in **one transaction**. `output` is `{"calls": {"audit"}, "usage", "music_cue_audit_id", "verdict", "fixes", "seconds"}`.

### 4.67 `music_placement`

*Added in MUSIC-011 (migration `0070`).* One placement run: where every selected take of the music plan sits on the finished video's timeline. Rows follow Section 2.1: never changed, a new run is a new version (`UNIQUE (project_id, version)`). Whether a row is out of date is **worked out on read** by comparing `inputs` with the project's current plan, cues, selected takes, render timeline and settings; nothing is stored as a flag.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | autoincrement | Primary key |
| `project_id` | INTEGER, FK → `project.id` | NOT NULL | — | `ON DELETE CASCADE` |
| `version` | INTEGER | NOT NULL | — | 1, 2, ... per project |
| `plan_id` | INTEGER, FK → `music_plan.id` | NOT NULL | — | The plan version it was made for. `ON DELETE CASCADE` |
| `job_id` | INTEGER, FK → `job.id` | NULL | — | The `place_music` job. `ON DELETE SET NULL` |
| `inputs` | JSON | NOT NULL | — | What it was made from (below) |
| `content` | JSON | NOT NULL | — | The result (below) |
| `created_at` | DATETIME | NOT NULL | now | |

`inputs` is `{"plan": {"id", "version"}, "cues": [{"cue_id", "row_id", "detail_sha256"}], "takes": [{"item_id", "take_id"}], "timeline_sha256", "settings": {"tight_ms", "loose_ms", "widen_pct", "crossfade_ms"}, "analysis_version", "placer_version"}`. `timeline_sha256` is a hash of the render timeline (`story_renders.next_render_sources`), so a change of shot, take, narration or speech length makes the placement out of date.

**A continuous explainer's placement (EXM-003).** For such a project (`services/music_bible.explainer_music`) the placement is made on the voice alone, from `story_renders.timing_sources` (a missing clip stands as a placeholder), final or not. `inputs` has `voice_sha256` instead of `timeline_sha256` (and `provisional: true` for a scene render's placement). It is a hash of `fps`, `total_frames`, every speech unit's span and where each scene's take starts; no shot and no clip is in it, so a new graphic, evidence shot, B-roll or clip makes it out of date only if it moves a second of the voice. Shot cuts are not offered to the placer for such a project (`cuts_s` is empty). The pipeline steps `music_cues` and `music_placement` wait for fewer steps in such a project (`Step.explainer_needs`, `story_pipeline.for_project`): `music_cues` for `music_plan` and `music_themes` (no `shot_definitions`), `music_placement` for `music_generation` and `shot_plans` (no `shot_generation`, `graphics` or `evidence_clips`).

`content` holds every position as an integer **sample at 48 kHz** on the render's own frame-rounded timeline: `sample_rate`, `total_samples`, `constants` (the numbers the placer used), `placements`, `joins`, `h3_sounds`, `mix_requests`, `choices`, `flags`, `facts` and `timeline` (scenes, speech and cuts in seconds, so the screen needs no other source).

- **`placements`** has one entry per placed sound: `item_id`, `cue_id`, `role` (`cue` or `hit`), `kind`, `take_id`, `lab_run_id`, `sha256`, `lane` (`score`, `bed` or `sounds`), `story_start_sample`, `source_in_sample`, `source_out_sample`, `length_samples`, `fade_in` and `fade_out` (`{"samples", "shape"}`), `match_gain_db` (loudness match to -20 LUFS, at most 12 dB either way), `start` and `end` (for a score or a bed: `nominal_s`, `chosen_s`, `chosen_sample`, `kind`, `description`, `ladder_step`, `flagged`, `covered`, `technique`, `chosen_by`, `notes`, `inside_speech`), `moment` (for a hit or a point sound: where it lands and the take's loudest moment, `moment_sample`, `source_peak_sample`) and `join_in` and `join_out` (the partner cue and join type).
- **Fallback ladder** (`ladder_step`): 0 a point inside the window, 1 the window widened, 2 a gentler technique, 3 a cover with a sound that already exists (a selected hit take, or a swell of a bed that is playing, stored as a `mix_requests` entry, never a new recording), 4 the model's choice, 5 flagged for the owner. `chosen_by` is `code` or `model`.
- **`joins`**: `from_cue`, `to_cue`, `type` (as planned), `made_as` (`crossfade`, `under_cover`, `hard_cut` or `through_silence`), `point_s`, `length_s`, `ladder_step`, `notes`.
- **`h3_sounds`**: sounds the video model makes that stand for a cue (`cue_id`, `shot`, `event`, `nominal_s`, `chosen_s`, `kind`, `ladder_step`, `description`), found from the onsets measured in the shots' own audio.
- **`mix_requests`**: what the mixer of MUSIC-012 must do for a cover that is a swell: `kind`, `cue_id`, `second`, `length_s`, `reason`.
- **`choices`**: the model's answers to the one batched question of a run, `{"id", "cue_id", "edge", "picked", "important", "reason"}`; none when nothing needed choosing. A failed or unusable answer picks nothing and the anchor is flagged.
- **`flags`**: `{"cue_id", "item_id", "edge", "second", "message"}`, one for each thing the owner must look at.
- **`facts`**: what was checked: `placed`, `inside_speech` (every start or stop that falls inside a spoken word, expected empty, and whether it is flagged), `model_asked`, `model_failed` (the reason or null) and `unmeasured` (narration or clips that could not be measured: a narration unit is then treated as speech with no gaps, and a clip gives no sound onsets).

```sql
CREATE TABLE music_placement (
    id          INTEGER NOT NULL PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    plan_id     INTEGER NOT NULL REFERENCES music_plan(id) ON DELETE CASCADE,
    job_id      INTEGER REFERENCES job(id) ON DELETE SET NULL,
    inputs      JSON NOT NULL,
    content     JSON NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    CONSTRAINT uq_music_placement_project_id UNIQUE (project_id, version)
);
CREATE INDEX idx_music_placement_project ON music_placement (project_id);
```

`place_music` (MUSIC-011; one at a time per project) belongs to a project and is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. `input` is `{"plan_id", "plan_version"}`. The job measures the selected takes, the narration's silences and the shots' own audio (`audio_measurements.measure`, no paid call), runs the pure placer (`services/music_placer.place`) and, only when anchors remain that no code rule could place, makes **one** model call (the shared at-most-two-attempts rule) listing the real candidates of every such anchor together, so a run with nothing to choose makes no call. The placer is run a second time with the model's choices. The row, and `finish_job`, are saved in **one transaction**. `output` is `{"calls", "usage", "music_placement_id", "version", "placed", "flags", "model_asked", "seconds"}`. Nothing paid starts by itself: the job starts only from `POST /api/projects/{id}/music-placement/run` or a pipeline run.

`preview_music_mix` (MUSIC-012; one at a time, its own pool, deduped by `target` per project) belongs to a project and is `provider='local'` with the restart rule `start_again`: the story's own mix for one window, as a sound-only file, so the owner can hear a take in context. Nothing is paid for and no model is asked. `input` is `{"target": "scene:<id>|take:<n or None>" or "cue:<id>|take:<n or None>" (the dedupe key), "scene_id", "cue_id", "take_id"}`: exactly one of `scene_id` and `cue_id`, and, for a cue, optionally a `take_id` to hear in place of the selected take (the pure placer is run again with that take and the newest placement's stored model choices, matched by the moment's description; a choice that cannot be matched is left to the code; nothing is saved). The window is the scene's shots, or the cue's placed sounds with 2 s on each side. The layers are made with the render's own functions and rules: the narration layer whole, the music lanes from the sounds that touch the window, the sound of the shots that touch the window and silence for the others; the pre-master is cut to the window and brought to the render's target loudness over the window (so close to, not the same as, its level in the full render), and encoded as AAC in an `.m4a` stored under `media/{project_id}/` (no `asset` row, never deleted). `output` is `{"file": {"path", "size_bytes", "sha256", "duration_s"}, "window": {"start_s", "end_s"}, "lanes", "ambience"}`. Phases: preparing the preview, checking the clips, measuring levels, placing the narration (placing the voice in a continuous explainer), placing the music layers, trimming shot *i* of *n*, mixing the sound, measuring the mix, saving the preview. `GET /api/projects/{id}/music-preview` answers the newest such job with the file's address; `POST` starts one (202 `{job_id}`, or 422 with the reason).

`write_sound_effect` (EXM-006; one at a time per sound, deduped by `item_key`, `<project id>/<role>`) belongs to a project and is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. `input` is `{"item_key", "role" (`graphic` or `evidence`), "round", "material" (the Story Bible's tone and, when music is on, the Music Bible's palette), "partition", "seeds" (one for each take, chosen when the job is queued), "feedback" (null, or `{"of_take_id", "note", "claim"}` after a rejection)}`. One call (the shared at-most-two-attempts rule) answers one prompt that the sound model's server accepts; the job then saves the `sound_effect_take` rows, their Music lab runs and their `lab_music` jobs in the same transaction that finishes it. A restart does not queue it again: the owner asks again from the panel.

`rewrite_music_prompt` (MUSIC-010; one at a time per item, deduped by `item_key`, `<plan id>/<item id>`) belongs to a project and is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. `input` is a copy of everything the job needs, taken when the owner rejected the take: `{"item_key", "take_id" (the rejected take), "plan_id", "cue_id", "item_id", "cue_row_id", "detail_sha256", "round" (the rejected take's round + 1), "claim" (whether the rejected take was the selected one), "bible", "cue", "detail", "item", "previous", "following", "joins", "rejected_fields", "facts" (what was measured, as sentences), "note", "avoid", "partition", "seed"}`; when the job starts it adds `server_url`, `endpoint`, `instructions_sha256` and `request`. One call (the shared at-most-two-attempts rule) answers one wording that must be accepted by the music model's server and must not be the rejected text. The new `music_take` row, its Music lab run and its `lab_music` job are saved with `finish_job` in **one transaction**, and the take is only added while the plan and the cue's detail are still the ones the job started from. `output` is `{"call", "usage", "warnings", "saved": {"music_take_id"}, "seconds"}`.

`write_music_theme_prompt` (MUSIC-007; one at a time per theme, deduped by `theme_id`) belongs to a project and is `provider='llm'` with the restart rule `never_rerun`, on the **story model**. It makes **one call** with the shared at-most-two-attempts rule of `jobs/llm_call.py`, and `input.requested` says which: `theme` (the ACE-Step fields of the theme's recording, from the Bible's theme, its sound world and the story) or `versions` (a caption for each emotion that has no version yet, written from the canonical fields). `input` is a copy of everything the job needs, taken when it was queued: `theme_id`, `theme_name`, `context`, `partition` (the generation partition the GPU server takes, read from its API description), and for `theme` `bible` (`id`, `version`), `theme_sha256`, `candidates`, `duration_s` and `seeds`, and for `versions` `theme_row_id`, `candidate_id`, `seed`, `canonical` (the fields) and `emotions`. Code, not the model, sets the instrumental flag, the lyrics, the language and the length, and refuses an answer with no tempo or key, a caption of fewer than 20 or more than 512 characters, or (for `versions`) an emotion missing or named twice. `output` is `{"call": {...}, "usage": {...}, "warnings": [...], "saved": {...}, "seconds"}`. A successful job saves its rows, queues the recordings (`lab_music` jobs, one per candidate or version) and finishes in **one transaction**, so a job is never `succeeded` without its result; a `versions` job whose canonical candidate changed meanwhile fails instead of saving captions written for the old one. When a `lab_music` job stores its audio, `services/music_themes.on_audio_stored` measures it, stores the check, and, for the newest recording of a theme with no canonical candidate yet, makes the first candidate that passed canonical and queues the `versions` job. Nothing paid starts by itself: the prompt job starts only from `POST /api/projects/{id}/music-themes/run` or a pipeline run. Running again over a theme whose canonical recording the owner chose is refused with 422 unless `confirm_replace_owner` is true.

### The shot plan (PHASE-020)

`shot_plan.content` is the list of shot skeletons of one scene, in order. The model chooses the grouping, the types, the durations and the descriptions; **code sets the ids and `scene_id`** and checks the answer (`services/shot_planning_writer.check_answer`) before anything is stored:

```json
{ "scene_id": "the_warning",
  "shots": [
    { "id": "shot_1", "scene_id": "the_warning", "source_event_ids": ["evt_1"], "speech_unit_ids": ["su_1"],
      "type": "establishing", "target_duration": 2.2, "description": "The apartment door, seen from the corridor." },
    { "id": "shot_2", "scene_id": "the_warning", "source_event_ids": ["evt_1"], "speech_unit_ids": ["su_1"],
      "type": "action", "target_duration": 2.1, "description": "Arjun carries a box inside." },
    { "id": "shot_3", "scene_id": "the_warning", "source_event_ids": ["evt_2", "evt_3"], "speech_unit_ids": ["su_2"],
      "type": "dialogue", "target_duration": 3.2, "description": "The landlord speaks; Arjun laughs." } ] }
```

Seven fields. `type` is one of `establishing`, `action`, `reaction`, `dialogue`, `insert`, `transition`. `target_duration` is a finite number above 0 in seconds, rounded to 0.1 s (a **pause** has no length of its own: its length is the `target_duration` of the shot that shows it). `description` is one line with a size limit. At most 60 shots. A shot carries no camera, no prompt and no frame (later phases).

**The checks** (everything below makes the answer unusable, with the same two attempts as every stage; then the job fails with the reason and nothing is stored):

- **Events.** `source_event_ids` are consecutive events of the scene. The first shot starts at the first event and the last shot ends at the last one. A shot never starts or ends before the shot before it (the shots overlap the events they show, they never go back), and never skips an event (Section 39).
- **Continuity (PHASE-032).** Each shot also has `continues_previous` (boolean): the model answers it, and code stores `false` for the first shot of a scene and for anything that is not `true`. An answer with no such key is accepted and means `false`.
- **Rapid exchange (PHASE-043).** Each shot also has `rapid_exchange` (boolean), read the same way (a missing key means `false`). An exchange shot is refused unless it carries 2 or 3 dialogue units from exactly two speakers who alternate (A, B or A, B, A), no narration, and `continues_previous` is `false`.
- **Place (SCN-007).** A shot inside one of the scene definition's `inner_places` has `place`, the inner place's environment id, written after `rapid_exchange`; a shot of the main place has no such key. It is only read when the scene has inner places, and any other id is refused. A shot with `continues_previous` is in the same place as the shot before it.
- **Speech (Q-15).** `speech_unit_ids` lists the units a shot carries, in the order of the plan. Every unit is carried by at least one shot. A unit's own event must be among the shot's events. A **dialogue** unit sits in exactly one shot. A **narration** unit may span consecutive shots (Section 23). A shot that shows a spoken event carries at least one of its units.
- **Duration.** Only that it is a finite number above 0. **The duration range and the hard bounds are not enforced here** (PHASE-021); the range is given to the model as a `DURATION POLICY` block (never as text in the instructions, D-8) and recorded in `inputs.rules`.

`shot_plan.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning", "story_sha256": "9f2c...", "scene_text_sha256": "77d0...",
  "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                 { "kind": "scene_discovery", "id": 5, "version": 1 },
                 { "kind": "scene_definition", "id": 21, "version": 1 },
                 { "kind": "scene_events", "id": 40, "version": 1 },
                 { "kind": "speech_units", "id": 31, "version": 2 },
                 { "kind": "speech_unit_audio", "unit_id": "su_1", "id": 88, "audio_key": "ab12...", "duration_s": 3.4 },
                 { "kind": "character_definition", "id": 8, "version": 3, "discovery_id": "arjun", "name": "Arjun", "definition_sha256": "cd34..." },
                 { "kind": "environment_definition", "id": 2, "version": 1, "discovery_id": "bedroom", "name": "Bedroom", "definition_sha256": "ef56..." } ],
  "rules": { "target_min_s": 2, "target_max_s": 10 } }
```

There is one `speech_unit_audio` entry per unit of the scene, with the **measured** `duration_s` the model was given. The `character_definition` and `environment_definition` entries are only the ones the scene's definition chose.

**When a shot plan is current.** The newest row of a scene is out of date when, **on this read**: the story text hashes differently from `inputs.story_sha256`; the newest StoryBible, the scene's text, the scene's definition, its events or its speech units are newer than the recorded ones (or one of them is itself out of date); the speech of a unit was made again (its audio row differs) or is no longer ready; a chosen character's or environment's definition hashes differently; or a recorded rule differs from the effective target range now. Each reason is shown on the scene.

### The timeline of a shot plan (PHASE-021)

Nothing here is stored. `services/scene_timeline.build_timeline` lays a scene's newest plan out in seconds on every read, and the API returns it with each scene of `GET /api/projects/{id}/shot-plans`.

- **Placement (Q-15).** Shots are laid one after another from 0 s, each as long as its `target_duration`. Speech units are taken in the order of the speech plan. A unit starts at the start of the first shot that lists it, or right after the previous unit when that one is still playing then, and lasts its **measured** length (`inputs.artifacts`, the `speech_unit_audio` entries); its kind comes from the `speech_units` row the plan recorded. A scene's start in the story is the sum of the lengths of the scenes before it, or unknown when one of them has no plan.
- **Problems.** *Flagged* `outside_target` (a shot outside the planning target but inside the H3 bounds). *Blocking*: `outside_hard_bounds` (a shot outside the H3 bounds), `dialogue_too_short` (a line does not end at least 0.5 s before the end of its shot), `narration_overlap` (a narration unit would start while the unit before it is still playing) and `speech_past_scene_end` (a narration unit ends after the last shot).
- **Automatic re-plan.** When the plan a `plan_shots` job saved has problems and the plan's attempt is below `shot_replan_max_tries`, a new job is queued after that job has finished. Its `input.replan` is `{"attempt": 1, "problems": [{"severity", "code", "shot_id", "unit_id", "message"}], "previous_shots": [...]}`; the plan it saves records `inputs.replan = {"attempt", "problems"}`. A plan asked for by the user has no `replan` (attempt 0), so pressing Plan starts the count again. The model receives the previous shots and the problems as the data blocks `PREVIOUS SHOTS` and `TIMELINE PROBLEMS`, never as text in the instructions.
- **Ready for generation.** A scene's shots may be used by generation only when the newest plan is current, no planning job is active, and the timeline has no *blocking* problem. Flagged problems are warnings and never block.
- **`job.output.timeline_problems`** of a `plan_shots` job is the list of problems found in the plan that job saved (empty when there are none).

**Written by the user, and feedback (PHASE-038).** `PUT /api/projects/{id}/shot-plans/{scene_id}` adds the next version with `source = 'manual'`, `job_id` NULL and the `inputs` a `plan_shots` job would have recorded now, so it goes out of date by the same rule. The user edits `type`, `target_duration`, `description`, `source_event_ids`, `speech_unit_ids` and `continues_previous` of the shots that exist: the number of shots stays, ids are set from the order, and the content passes `shot_planning_writer.check_shots` and then `scene_timeline.build_timeline` (a blocking problem refuses the save and writes nothing; a shot outside the target range is saved with its warning, and no automatic re-plan is queued). `POST .../shot-plans/{scene_id}/run` accepts `{confirm_replace_manual, feedback}` (the note is at most 2,000 characters of plain text). With a note, the `plan_shots` job's `input` has `"feedback": {"text": "...", "base_version": 2, "previous": [shots]}`: the text, the number of the plan the user was reading and that plan's shots as the model is shown them. The request gets them as two data blocks, `PREVIOUS SHOTS (JSON)` and `USER FEEDBACK (plain text from the user)`; the fixed instructions (which carry one paragraph on how to treat a note) do not change. The version it writes has `inputs.feedback = {"text": "...", "base_version": 2}`; a note applies once, and the automatic re-plan of such a plan carries the same note. A note is refused (422) when the scene's shots are being planned, or when the scene has no plan yet. Any new plan version marks every shot definition of the scene out of date, even for a shot whose skeleton did not change (PHASE-039 narrows this).

### `job.input` and `job.output` for a `plan_shots` job (PHASE-020)

One job per scene. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="scene_id"`: while a `plan_shots` job of **that scene** is queued or running, a second click returns that job; jobs for other scenes run side by side when the pool allows. `services/shot_plans.start_run` creates the job only when the scene is defined and its definition is current, its events are current, its speech plan is current, **every unit's speech is `ready`**, and the characters and environment its definition chose are linked and defined (otherwise the API answers 422 with the reason, naming the units that are not ready). `start_all` ("Plan all") starts every scene that can be planned and is not planned and current, and returns the others with a reason. The job input is a copy of everything the job needs as it was when the button was pressed:

```json
{ "story_bible_id": 7, "story_bible_version": 2, "scene_id": "the_warning",
  "scene": { "index": 1, "id": "the_warning", "title": "The Warning", "description": "...", "text": "..." },
  "scene_definition": { "id": "the_warning", "story_context": { }, "characters": ["arjun"] },
  "scene_characters": [ { "id": "arjun", "name": "Arjun", "description": "...", "definition": { } } ],
  "environment": { "id": "bedroom", "name": "Bedroom", "description": "...", "definition": { } },
  "events": [ { "id": "evt_1", "type": "narration", "text": "..." } ],
  "units": [ { "id": "su_1", "event_id": "evt_1", "kind": "narration", "speaker_id": null, "text": "...", "measured_seconds": 3.4 } ],
  "target_min_seconds": 2, "target_max_seconds": 10,
  "inputs": { "project_id": 4, "scene_id": "the_warning", "artifacts": [ ], "rules": { } } }
```

When the job starts it resolves the story model, loads the StoryBible named by `story_bible_id`, and adds what it sent (`instructions_sha256`, `server_url`, `endpoint`, the exact chat `request`). On success, in **one transaction**, `shot_plans.save_shot_plan` adds the `shot_plan` row (`source='ai'`, `job_id`, `inputs`, `content`) and the job is marked succeeded; `output` holds the answer record, `scene_id`, `version`, `shots` (the number of shots) and `seconds`.

### The shot definition (PHASE-022)

`shot_definition.content` is the cinematic specification of one shot (`Path_ahead.md` Section 26). The model writes the director's part; **code writes `shot_id`, `scene_id`, `duration` and `audio_intent.dialogue`** and checks the answer (`services/shot_definition_writer.check_answer`) before anything is stored. Only the fields below are kept, in this order, so any other field the model adds (for example a music field) is dropped:

```json
{ "shot_id": "shot_2", "scene_id": "the_warning", "duration": 2.5,
  "visual_story": "Arjun freezes as an impossible footstep echoes above him.",
  "characters": [ { "id": "arjun", "expression": "suddenly alert and frightened", "pose": "partially upright in bed", "gaze": "toward ceiling", "zone": "bed", "screen_side": "left", "background_side": "left" } ],
  "environment_state": { "lighting": "dim warm bedside light", "ceiling_visible": true },
  "composition": { "shot_size": "medium_close_up", "angle": "slightly low", "focus": "arjun", "view": "ceiling_view" },
  "camera": { "movement": "slow push in", "intensity": "subtle" },
  "action": { "start_state": "Arjun lying still", "primary_action": "his eyes snap upward", "end_state": "Arjun remains frozen, staring upward" },
  "continuity_start": { "arjun": "lying still in bed, eyes closed" },
  "continuity_end": { "arjun": "partially upright, frozen, staring at the ceiling" },
  "audio_intent": { "dialogue": null, "ambient": "quiet bedroom at night", "sound_events": ["one heavy footstep above the ceiling"] } }
```

- **Written by code.** `shot_id` and `scene_id` come from the shot plan. `duration` is the shot's length on the scene's timeline (`scene_timeline`, PHASE-021), in seconds to a thousandth. `audio_intent.dialogue` is `null` when the shot carries no line of dialogue, otherwise a list of `{unit_id, speaker_id, text}` in plan order. Narration is never put there (D-10).
- **Staging and view (PHASE-054).** `composition.view` is the id of the view of the place behind the shot (`establishing` is the master picture), and `zone`, `screen_side` and `background_side` of each `characters` entry are where the scene's staging puts that character at the shot's first event. **Code writes `zone`, `screen_side` and `background_side`; the model picks only `composition.view`**, from the views allowed for the shot (`services/shot_staging`): a single of one character (its `focus` is that character's id and the size is not `wide` or `extreme_wide`, and it is not a rapid exchange) takes a view that covers that character's background side, and any other shot takes a view that covers the group. A view that is not allowed makes the answer unusable. A scene that was never staged is defined without them, as before; a definition made without them reads as out of date once its scene is staged, and a staged scene's shots cannot be defined until the views of its place are planned and drawn.
- **Place (SCN-007).** `place` (after `scene_id`) is present only for a shot inside an inner place, copied from the shot plan. Such a shot is not staged: `characters` get no `zone`, `screen_side` or `background_side`, and `composition.view` is one of the inner place's views (`establishing`, and the views its own view plan has, none with `allowed_for`); the main place's views are refused.
- **`composition.shot_size`** is one of `extreme_close_up`, `close_up`, `medium_close_up`, `medium`, `medium_wide`, `wide`, `extreme_wide` (case, spaces and hyphens are read leniently). PHASE-024 is meant to map them to the Character Lab framings: the first three to `close_up`, `medium` and `medium_wide` to `medium`, the last two to `wide` (`shot_definition_writer.FRAMING_OF_SIZE`). **There is no music field** (Section 26).
- **The checks** (anything below makes the answer unusable, with the same two attempts as every stage; then the job fails with the reason and nothing is stored): every character in `characters` and every key of `continuity_start` and `continuity_end` is one of the scene definition's characters, with none repeated; `characters` may be empty (a shot with nobody visible); `environment_state` has at most 12 keys of the form `lower_case_with_underscores`, and each value is short text, a number (kept as text) or true or false; every other text is one line with a size limit; `sound_events` has at most 8 entries.

`shot_definition.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning", "shot_id": "shot_2", "story_sha256": "9f2c...",
  "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                 { "kind": "scene_definition", "id": 21, "version": 1 },
                 { "kind": "shot_plan", "id": 12, "version": 1 },
                 { "kind": "look_state_resolution", "id": 3, "version": 1 },
                 { "kind": "environment_definition", "id": 2, "version": 1, "discovery_id": "bedroom", "name": "Bedroom", "definition_sha256": "ef56..." },
                 { "kind": "character_definition", "id": 8, "version": 3, "discovery_id": "arjun", "name": "Arjun", "definition_sha256": "cd34..." } ],
  "shot": { "id": "shot_2", "duration_seconds": 2.5, "skeleton_sha256": "ab12..." },
  "staging": { "sha256": "77de..." } }
```

(A shot inside an inner place also has `"inner_place": { "sha256": "..." }`, the hash of `{id, name, relation, views}` of that place (SCN-007); no such key is recorded for a shot of the main place.) (The `artifacts` of a definition made since PHASE-054 also hold `{ "kind": "scene_staging", "id", "version" }` and `{ "kind": "environment_view_plan", "id", "version", "discovery_id" }`. `staging.sha256` is the hash of what the shot was staged from: its placements, the axis, the group side and the views allowed behind it. The shot is out of date when it changes, so a plan of views or a staging that changed for other scenes or characters leaves it current.)

**When a shot definition is current.** The newest row of a shot is out of date when, **on this read**: the scene's newest shot plan is a different row from the recorded one (the scene's shots were planned again); that plan is itself out of date (this covers the story, the StoryBible, the scene's text, definition, events and speech, and the character and environment definitions); the newest `look_state_resolution` is a different row from the recorded one; or the newest resolution is out of date or no longer made from the scene's newest definition. Each reason is shown on the shot.

### `job.input` and `job.output` for a `define_shot` job (PHASE-022)

One job per shot. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="shot_key"` (`scene_id/shot_id`): while a `define_shot` job of **that shot** is queued or running, a second click returns that job; other shots run side by side when the pool allows. `services/shot_definitions` creates the job only when the scene's shot plan is current and **ready for generation**, the project's look and state resolution exists, is current and covers the scene, the scene is defined, and the characters and environment it chose are linked and defined (otherwise the API answers 422 with the reason). `start_scene` and `start_all` ("Define all") start every shot that is not defined and current, and return the others (or a scene that cannot be defined) with a reason. The job input is a copy of everything the job needs as it was when the button was pressed:

```json
{ "shot_key": "the_warning/shot_2", "story_bible_id": 7, "story_bible_version": 2,
  "scene_id": "the_warning", "shot_id": "shot_2", "shot_plan_id": 12,
  "scene": { "index": 1, "id": "the_warning", "title": "The Warning", "description": "..." },
  "scene_definition": { "id": "the_warning", "characters": ["arjun"] },
  "scene_character_ids": ["arjun"],
  "shot": { "id": "shot_2", "type": "reaction", "description": "...", "source_event_ids": ["evt_2"], "speech_unit_ids": [], "duration_seconds": 2.5, "position": 2, "shot_count": 5, "starts_at_seconds_in_scene": 2.5 },
  "previous_shot": { "id": "shot_1", "type": "establishing", "description": "...", "source_event_ids": ["evt_1"], "speech_unit_ids": ["su_1"], "duration_seconds": 2.5 },
  "next_shot": null,
  "events": [ { "id": "evt_2", "type": "sound_event", "description": "..." } ],
  "speech": [ { "id": "su_1", "kind": "narration", "speaker_id": null, "text": "...", "measured_seconds": 3.1, "starts_in_shot_seconds": 0, "ends_in_shot_seconds": 0.6, "continues_from_previous_shot": true, "continues_into_next_shot": false } ],
  "dialogue": [ { "unit_id": "su_2", "speaker_id": "landlord", "text": "Exactly." } ],
  "duration": 2.5,
  "characters": [ { "id": "arjun", "name": "Arjun", "description": "...", "definition": { }, "look": { "request": "night clothes", "how": "new", "name": "Night clothes", "description": "..." } } ],
  "environment": { "id": "bedroom", "name": "Bedroom", "description": "...", "definition": { }, "state": { "request": "night", "how": "new", "name": "Night", "description": "..." } },
  "inputs": { "project_id": 4, "scene_id": "the_warning", "shot_id": "shot_2", "artifacts": [ ], "shot": { } } }
```

For a look or state that resolved to `default`, `look` and `state` carry `how: "default"` and null name and description. When the job starts it resolves the story model, loads the StoryBible named by `story_bible_id`, and adds what it sent (`instructions_sha256`, `server_url`, `endpoint`, the exact chat `request`). On success, in **one transaction**, `shot_definitions.save_shot_definition` adds the `shot_definition` row (`source='ai'`, `job_id`, `shot_plan_id`, `inputs`, `content`) and the job is marked succeeded; `output` holds the answer record, `scene_id`, `shot_id`, `version` and `seconds`.

**Repaired for continuity (PHASE-023).** A shot the continuity check had repaired is not defined by this job: the `repair_shot_cut` job writes a new `shot_definition` row for it, and that row's `inputs` has `"continuity": {"check_id": 4, "round": 1, "boundary_id": "b2"}`. A `define_shot` job has no `continuity` key (an old job that still carries one is read without it), and its model is never shown a `CONTINUITY TO MATCH` block. While a `repair_shot_cut` job is queued or running, the shots it works on cannot be defined. When this job succeeds it asks the continuity service whether the scene's check is due (Section 5, "The shot continuity check").

**Written by the user, and feedback (PHASE-038).** `PUT /api/projects/{id}/shot-definitions/{scene_id}/{shot_id}` adds the next version with `source = 'manual'`, `job_id` NULL and the `inputs` a `define_shot` job would have recorded now. The user sends the fields the model writes; code sets `shot_id`, `scene_id`, `duration` and `audio_intent.dialogue` again and the answer passes `shot_definition_writer.check_answer` (a character that is not one of the scene's, an unknown value or a wrong type is a 422 with the sentence, and nothing is written). A manual definition starts what follows it (references, request, prompt, continuity check) from the request itself, through `services/shot_chain.py`, with the same steps as after a job. `POST .../shot-definitions/{scene_id}/{shot_id}/run` accepts `{confirm_replace_manual, feedback}`; the job's `input.feedback` is `{text, base_version, previous}` with the earlier specification **without the fields code writes**, the request has `PREVIOUS SPECIFICATION (JSON)` and `USER FEEDBACK (plain text from the user)` blocks, and the new version has `inputs.feedback = {text, base_version}`. A note is refused when the shot is being defined or repaired, and when it has no specification. **A shot whose newest definition is manual is frozen in a continuity repair**: both its edges are kept, and the other shot of the cut is repaired to match; when every shot of the cut is the user's, the repair is refused (422) unless `confirm_replace_manual` is true.

### The shot continuity check (PHASE-023)

`shot_continuity_check.content` is the verdict on one scene's shots (`Path_ahead.md` Section 26, "Shot continuity"). **Code lists the boundaries and writes their ids**; the model only says whether each matches and what is wrong (`services/shot_continuity_writer.check_answer`). For a scene of n shots there are n + 1 boundaries: `b0` joins the scene's `continuity_start` to shot 1's `continuity_start`, `b1` to `b(n-1)` join shot k's `continuity_end` to shot k+1's `continuity_start`, and `bn` joins the last shot's `continuity_end` to the scene's `continuity_end`.

```json
{ "boundaries": [
    { "id": "b0", "before": "scene_start", "after": "shot_1",
      "before_state": { "arjun": "asleep in bed" }, "after_state": { "arjun": "lying still, eyes closed" },
      "matches": true, "problem": null },
    { "id": "b1", "before": "shot_1", "after": "shot_2",
      "before_state": { "arjun": "sitting up" }, "after_state": { "arjun": "lying down" },
      "matches": false, "problem": "Arjun ends shot_1 sitting up but starts shot_2 lying down." },
    { "id": "b2", "before": "shot_2", "after": "scene_end",
      "before_state": { "arjun": "standing" }, "after_state": { "arjun": "standing at the door" },
      "matches": true, "problem": null } ],
  "mismatch_count": 1 }
```

**A scene that continues straight from the scene before it (SCN-012).** When the scene's definition has `continues_previous` and the two scenes share the place, `b0` is `{ "id": "b0", "before": "previous_scene", "after": "shot_1", "before_state": <the last shot of the scene before: its continuity_end>, "after_state": <shot 1's continuity_start>, "previous_shot": {scene_id, scene_title, id, visual_story, characters, action, continuity_start, continuity_end}, "time": {"before": <that scene's time>, "after": <this scene's time>}, "environment_state": {"before": ..., "after": ...}, "matches", "problem" }`; the scene's own `continuity_start` is then not judged. A repair of `b0` may change only shot 1's start (its end is frozen); the last shot of the scene before is never changed. `inputs.artifacts` of such a check also holds `{ "kind": "previous_shot_definition", "id": 503, "version": 2, "scene_id": "scene_before", "shot_id": "shot_4" }`: when that shot has a newer version, the check reads `not_checked`. A check without this record is out of date for a scene that now follows another, and the other way round.

- **Checks** (anything below makes the answer unusable, with the same two attempts as every stage; then the job fails with the reason and nothing is stored): every boundary is answered exactly once and no other id appears; `matches` is true or false; `problem` is required (one line, within its limit) when `matches` is false and is stored as null when it is true.
- **Which shots a repair may change** (`shot_continuity_writer.editable_and_frozen`): a mismatch belongs to the **cut**, and the repair of a cut sees both shots and decides which side changes. Of a cut between two shots, the earlier shot's start and the later shot's end are **frozen** (the instructions ask the model to keep them; code does not compare the text, and the next check catches a drifted edge). A failing `b0` may change only the first shot (its end is frozen), and a failing last boundary only the last shot (its start is frozen).
- **Which cuts are repaired together** (`shot_continuity_writer.wave`): the cuts that do not match, taken in order, leaving out one that shares a shot with a cut already taken. Cuts that share a shot would both write a new version of it, so they wait for the next wave. With the cuts `b1`, `b2` and `b3` failing, the first wave is `b1` and `b3`, and `b2` follows after the next check.

`shot_continuity_check.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning", "story_sha256": "9f2c...",
  "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                 { "kind": "scene_definition", "id": 21, "version": 1 },
                 { "kind": "shot_plan", "id": 12, "version": 1 },
                 { "kind": "shot_definition", "id": 31, "version": 1, "shot_id": "shot_1" },
                 { "kind": "shot_definition", "id": 32, "version": 2, "shot_id": "shot_2" } ] }
```

**When a check is current.** A scene's newest check covers the scene **on this read** only when its `shot_plan_id` is the scene's newest plan row and its `shot_definition` artifacts are exactly the newest definition of each shot. Otherwise the scene reads `not_checked`. The status of a scene is worked out on every read and never stored: `checking` (a check job is queued or running), `reconciling` (a `repair_shot_cut` job of the scene is queued or running; the cuts found are still listed, each with its repair job), `not_checked`, `consistent` (the newest check covers the shots and has no mismatch) or `mismatches`.

**The rounds.** A check's `round` is 0 when the newest definition of the scene's shots was made by the user (or no check came before), else the `continuity.round` of that definition when it was made for the scene's newest check. After a check with mismatches, if `round < shot_continuity_max_rounds`, `queue_repairs` queues one `repair_shot_cut` job for each cut of the next wave, with `continuity.round = round + 1`; when the whole wave has finished, the scene is checked again, which starts the next wave if cuts still do not line up. At the limit, the remaining mismatches are shown and nothing more is queued. Pressing **Define** or **Check continuity** starts the count again, and so does **Fix this cut** (`POST .../cuts/{boundary_id}/repair`): it repairs that one cut with `continuity.round = 0`, and the automatic waves follow it.

### `job.input` and `job.output` for a `check_shot_continuity` job (PHASE-023)

One job per scene. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="scene_id"`: while a `check_shot_continuity` job of **that scene** is queued or running, a second click (or the automatic check) returns that job. It is created in two ways: **automatically** by `services/shot_continuity.queue_check_if_ready` after a `define_shot` job succeeds, when every shot of the scene is defined and current, nothing is running for the scene and no check covers these definitions yet; and by **Check continuity** (`POST /api/projects/{id}/shot-continuity/{scene_id}/run`, or `.../run` for every scene), at round 0. A scene whose shots are not all defined and current, or that is not in the newest list of scenes, is refused with 422 and the reason. The input is a copy of everything the job needs as it was when it was queued:

```json
{ "scene_id": "the_warning", "story_bible_id": 7, "story_bible_version": 2, "shot_plan_id": 12, "round": 0,
  "scene": { "index": 1, "id": "the_warning", "title": "The Warning", "description": "..." },
  "characters": [ { "id": "arjun", "name": "Arjun" } ],
  "shots": [ { "id": "shot_1", "visual_story": "...", "characters": [ ], "action": { }, "continuity_start": { }, "continuity_end": { } } ],
  "boundaries": [ { "id": "b0", "before": "scene_start", "after": "shot_1", "before_state": { }, "after_state": { } } ],
  "inputs": { "project_id": 4, "scene_id": "the_warning", "artifacts": [ ] } }
```

When the job starts it resolves the story model, loads the StoryBible named by `story_bible_id`, and adds what it sent (`instructions_sha256`, `server_url`, `endpoint`, the exact chat `request`). On success, in **one transaction**, `shot_continuity.save_check` adds the `shot_continuity_check` row (`source='ai'`, `job_id`, `shot_plan_id`, `round`, `inputs`, `content`) and the job is marked succeeded; `output` holds the answer record, `scene_id`, `version`, `round`, `mismatch_count` and `seconds`. After that commit, and as a separate step, `queue_repairs` queues the next wave of cut repairs (it never fails the job).

### `job.input` and `job.output` for a `repair_shot_cut` job (PHASE-023)

One job per **cut**. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="cut_key"` (`scene_id/boundary_id`): while a `repair_shot_cut` job of **that cut** is queued or running, a second press returns it. Cuts that share no shot run side by side. It is created by `services/shot_continuity.queue_repairs` after a check with mismatches (the cuts of the next wave, `continuity.round = check.round + 1`) and by **Fix this cut** (`start_cut_repair`, round 0), which needs the newest check to cover the shots as they are now and the cut to be one that failed.

```json
{ "cut_key": "the_warning/b2", "scene_id": "the_warning", "boundary_id": "b2", "check_id": 4, "round": 1,
  "locked_shot_ids": ["shot_2", "shot_3"],
  "story_bible_id": 7, "story_bible_version": 2, "shot_plan_id": 12,
  "scene": { "index": 1, "id": "the_warning", "title": "The Warning", "description": "..." },
  "scene_definition": { }, "scene_character_ids": ["arjun"],
  "cut": { "id": "b2", "before": "shot_2", "after": "shot_3", "before_state": { }, "after_state": { },
           "problem": "...", "editable_shots": ["shot_2", "shot_3"],
           "frozen": [ { "shot_id": "shot_2", "edge": "start" }, { "shot_id": "shot_3", "edge": "end" } ] },
  "shots": [ { "shot_id": "shot_2", "shot": { }, "events": [ ], "speech": [ ], "dialogue": [ ], "duration": 2.5,
               "specification": { }, "read_definition_id": 31, "read_definition_version": 1,
               "inputs": { "artifacts": [ ], "continuity": { "check_id": 4, "round": 1, "boundary_id": "b2" } } } ],
  "characters": [ ], "environment": { } }
```

`locked_shot_ids` are the shots of the cut: while the job is queued or running, a Define of any of them is refused ("This shot is being repaired for continuity."). `specification` is the newest specification the repair read and `read_definition_id` its row. When the job starts it resolves the story model, loads the StoryBible named by `story_bible_id`, and adds what it sent (`instructions_sha256`, `server_url`, `endpoint`, the exact chat `request`). The model answers `{"shots": [ ... ]}` with one entry for every editable shot, either `{"shot_id", "unchanged": true}` or the shot's `shot_id` and its complete specification (checked by `shot_definition_writer.check_answer`, so code still writes the shot's id, scene, duration and dialogue); at least one shot must change. On success, in **one transaction**, `save_shot_definition` adds a `shot_definition` row for each changed shot (`source='ai'`, `job_id`, the shot's own `inputs` from the job, with `inputs.continuity`) and the job is marked succeeded, **unless a shot of the cut has a newer version than `read_definition_id`**: then nothing is stored and the job fails with the reason. `output` holds the answer record, `scene_id`, `boundary_id`, `changed` (`[{shot_id, version}]`), `unchanged` and `seconds`. After that commit, and as separate steps that never fail the job, the references of each changed shot are chosen again, its generation request is planned again, and the scene's check is queued when no repair of the scene is left running (a job that fails also asks, so the rest of a wave is not left unchecked).

### The look and state resolution (PHASE-016)

`look_state_resolution.content` says, for every scene of the newest list, what its environment state and each character's look resolved to. It is built by code (`look_state_resolution_writer.build_content`) from the checked answer; `how` is `default` (no record, the id is `null`), `reuse` (an existing named look or state) or `new` (created by this run):

```json
{ "scenes": [
    { "scene_id": "the_warning",
      "environment": { "discovery_id": "apartment", "request": "night", "state": "night", "state_id": 3, "how": "new" },
      "looks": [ { "character_id": "arjun", "request": "night clothes", "look": "night_clothes", "look_id": 5, "how": "new" },
                 { "character_id": "meera", "request": "default", "look": null, "look_id": null, "how": "default" } ] } ] }
```

`state` and `look` are the slug of the record (`state_id` and `look_id` its row id in `environment_state` and `character_named_look`). A scene that does not ask for a look for a character keeps `default`. The model answers `{"new_looks": [{"character_id", "id", "name", "description"}], "new_states": [{"environment_id", "id", "name", "description"}], "looks": [{"request_id", "look"}], "states": [{"request_id", "state"}]}`; code checks it (`check_answer`) before anything is stored.

`look_state_resolution.inputs`:

```json
{ "story_sha256": "9f2c...",
  "artifacts": [ { "kind": "story_bible", "id": 7, "version": 2 },
                 { "kind": "scene_discovery", "id": 5, "version": 1 },
                 { "kind": "scene_definition", "id": 21, "version": 1, "scene_id": "the_warning" },
                 { "kind": "character", "id": 8, "discovery_id": "arjun", "name": "Arjun" },
                 { "kind": "environment", "id": 2, "discovery_id": "apartment", "name": "Apartment" } ] }
```

`character` and `environment` entries name the **library** object each used discovered character or environment was linked to (`id`), and only those the scenes use. **When the resolution is current.** It is out of date when, **on this read**: the story hashes differently from `story_sha256`; the newest StoryBible or list of scenes is newer than the recorded one; a scene of the newest list has no entry or a newer `scene_definition` version than recorded; or a recorded character or environment is linked to another library object or is no longer linked.

### `job.input` and `job.output` for a `resolve_looks_states` job (PHASE-016)

One job per project. It belongs to the project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created without a `dedupe_key`: while one is queued or running, a second click returns it. `services/look_state_resolution.start_run` creates the job only when the project has a saved story, a StoryBible and lists of scenes and characters that are up to date **and every scene of the newest list is defined and current** (otherwise the API answers 422 with the reason), and every character and environment the scenes use is linked to a library object:

```json
{ "story_bible_id": 7, "story_bible_version": 2,
  "plan": [ { "scene_id": "the_warning", "title": "The Warning",
              "environment": { "subject_id": "apartment", "text": "night", "request_id": "state_1" },
              "looks": [ { "subject_id": "arjun", "text": "night clothes", "request_id": "look_1" } ] } ],
  "requests": [ { "id": "look_1", "kind": "look", "subject_id": "arjun", "text": "night clothes", "scenes": [ { "id": "the_warning", "title": "The Warning" } ] } ],
  "catalog": { "looks":  [ { "subject_id": "arjun", "library_id": 8, "name": "Arjun", "default": "...", "named": [ { "id": "night_clothes", "record_id": 5, "name": "...", "description": "..." } ] } ],
               "states": [ ] },
  "inputs": { "story_sha256": "9f2c...", "artifacts": [ ] } }
```

Only requests that are **not** the default are listed (`plan` keeps `request_id: null` for the rest). `library_id` and `record_id` are kept for code and are **not sent** to the model. When the job starts it resolves the story model, loads the StoryBible named by `story_bible_id` (the job fails with "The Story Bible this run was started with could not be found." if it is missing), and adds what it sent: `instructions_sha256`, `server_url`, `endpoint` and the exact chat `request`. When `requests` is empty **the model is not called**. The answer is checked once for the whole project; an unusable answer is retried within the attempt limits (D-7). On success, in **one transaction**, `look_state_resolution.save_resolution` inserts the new `character_named_look` and `environment_state` rows (checking again that no slug was taken while the job ran), adds the `look_state_resolution` row (`source='ai'`, `job_id`, `inputs`, `content`) and marks the job succeeded; `output` holds the answer record, `content: null`, `version`, `requests`, `new_looks`, `new_states` and `seconds`.

### The pictures of named looks and states (PHASE-017)

`library_character_version.named_looks`:

```json
[{"slug": "night_clothes", "named_look_id": 3, "look_id": 12,
  "references": [{"angle": "front", "lab_image_id": 41, "cutout_path": null}]}]
```

`library_environment_version.states`:

```json
[{"slug": "night", "state_id": 2, "reference_image_id": 57}]
```

`character_look.inputs` (a look for a named look) and `environment_state.inputs`: `{"project_id", "discovery_id", "slug", "source_version", "source_image_id", "resolution_version"}` plus `named_look_id` for a look and `environment_version` for a state. `source_version` is the version of the library character or environment the project pinned, and `source_image_id` the canonical `lab_image` the edit started from. The edit prompts are not stored in these columns: they are in `lab_run.prompt`.

### The shot reference manifest (PHASE-024)

`shot_reference_manifest.content` is the minimum set of pictures one shot is generated from (`Path_ahead.md` Section 28). **Code narrows the options and checks the choice; the language model or the fixed rule chooses** (PHASE-033: `method` says which). The fixed rule is `services/reference_selection.select`, a pure function:

```json
{ "shot_id": "shot_1", "scene_id": "the_warning", "method": "llm", "fallback_reason": null,
  "shot_size": "close_up", "framing": "close_up", "focus_character_id": "arjun",
  "references": [
    { "order": 1, "lab_image_id": 41, "kind": "character", "subject_id": "arjun", "subject_name": "Arjun",
      "view": "face", "variant": "default", "is_resolved": true, "fallback": false, "description": "...",
      "reason": "A close shot of his face needs the face view." },
    { "order": 2, "lab_image_id": 42, "kind": "character", "subject_id": "arjun", "subject_name": "Arjun",
      "view": "three_quarter", "variant": "default", "is_resolved": true, "fallback": false, "description": "..." },
    { "order": 3, "lab_image_id": 77, "kind": "environment", "subject_id": "apartment", "subject_name": "Apartment",
      "view": "environment", "variant": "default", "is_resolved": true, "fallback": false, "description": "..." } ],
  "catalog": [ { "lab_image_id": 41, "kind": "character", "subject_id": "arjun", "subject_name": "Arjun",
                 "view": "face", "variant": "default", "is_resolved": true, "description": "..." } ],
  "notes": [] }
```

- **The rule.** The shot definition's `composition.shot_size` gives a Character Lab framing (`shot_definition_writer.FRAMING_OF_SIZE`) and the framing gives the angles (`character_library.references_for`: `close_up` is `face` and `three_quarter`, `medium` is `front` and `three_quarter`, `wide` is `front`). For each character **visible in the shot** (`shot_definition.content.characters`; an unseen speaker is not included, and narration never appears), the focus character first (`composition.focus` when it is one of them) and the others in the shot's order, each angle is taken from the look the scene resolved to; when that look has no picture of the angle, the default look's is used and `fallback` is true. The environment's picture (the resolved state's, else the canonical one) comes last. At most `H3_MAX_REFERENCE_IMAGES` (9) are kept: the environment stays and the last characters' pictures are left out, with a note. `variant` is `default` or the slug of the named look or state.
- **The catalog** holds every candidate picture of the shot's characters and environment, with `description`, the prompt the picture was made from (`lab_run.prompt`; a text made from the look or state when the picture has none). It is stored with the manifest, and it is what the model chooses from (as text: it never sees the images; each description is cut to 600 characters in the request).
- **`method`, `reason` and `fallback_reason` (PHASE-033).** `method` is `llm` when the model chose, else `deterministic`. `reason` (on a picture of `references`) is the model's sentence for that picture, up to 300 characters; it is absent when the fixed rule chose, and in a manifest made before PHASE-033. `fallback_reason` is null, or, when the model was meant to choose and the fixed rule did (its answer was unusable twice, or the call failed), the reason in a sentence. `fallback_reason` is absent in a manifest made before PHASE-033.
- **What code accepts from the model.** Every id is in the catalog and none repeats; no picture of a character who is not in the shot's `characters`; each visible character has 1 to 3 pictures with at most one of each view; the environment has exactly 1; at most 9 in all; for a view the look or state the scene uses has a picture of, that one (a default picture only stands in for a view the scene's look lacks, and has `fallback` true). **The order is code's:** the focus character first, the others in the shot's order, the environment last; within a character the model's order is kept. Otherwise the answer is asked for once more, then the fixed rule chooses.
- **Where the pictures come from.** The **pinned** versions of the shot's characters and environment: the default look is `library_character_version.look_references`, a named look is `named_looks[slug].references`, the default environment picture is `library_environment_version.reference_image_id` and a state's is `states[slug].reference_image_id`. The slug of the look and the state comes from the newest `look_state_resolution` for the scene. A look or state the pin does not hold yet is not in the catalog, so its angles fall back to the default look.
- **Refused, not stored.** A picture missing from both the resolved and the default look, a character that is not linked and defined, or an environment with no picture refuses the shot with a readable sentence naming what is missing. A shot can only be chosen while its newest definition exists, is current and is not being defined again.

`shot_reference_manifest.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning", "shot_id": "shot_1",
  "artifacts": [ { "kind": "shot_definition", "id": 31, "version": 1 },
                 { "kind": "look_state_resolution", "id": 6, "version": 1 },
                 { "kind": "character_definition", "id": 3, "version": 2, "discovery_id": "arjun", "name": "Arjun" },
                 { "kind": "environment_definition", "id": 5, "version": 1, "discovery_id": "apartment", "name": "Apartment" } ] }
```

**When a manifest is current.** Worked out on every read, never stored. A shot's newest manifest reads `out_of_date` when: the newest `shot_definition` of the shot is not the recorded one, or that definition is itself out of date; the newest `look_state_resolution` is not the recorded one; or a recorded character or environment is no longer linked and defined, or its pinned version (or library id) is not the recorded one (which is how new pictures of a look or a state, pinned by PHASE-017, are noticed). A shot without a manifest reads `not_selected`.

**When it is made.** Automatically, by `shot_references.select_if_ready`, right after a `define_shot` job has committed (a failure is logged and never fails the job); or by hand: `POST /api/projects/{id}/shot-references/{scene_id}/{shot_id}/run` (one shot; 422 with the reason when it cannot be done), `.../{scene_id}/run` (a scene) and `.../run` (all; shots that cannot be done are skipped with the reason). A shot whose manifest is current is not made again.

### The generation request (PHASE-025)

`generation_request.content` is the exact request the video model will be asked for (`Path_ahead.md` Section 29). **Code plans; there is no model call** (`services/generation_planner.plan`, a pure function):

```json
{ "shot_id": "shot_3", "scene_id": "the_warning", "model": "minimax-h3",
  "route": "reference", "endpoint": "/v1/h3/videos/audio-to-video",
  "orientation": "landscape", "width": 1344, "height": 768, "fps": 24,
  "target_seconds": 2.0, "num_frames": 56, "clip_seconds": 2.333, "match_audio_duration": false,
  "pictures": [
    { "label": "Picture 1", "order": 1, "lab_image_id": 41, "kind": "character", "subject_id": "landlord",
      "subject_name": "Landlord", "view": "front", "variant": "default" },
    { "label": "Picture 2", "order": 2, "lab_image_id": 77, "kind": "environment", "subject_id": "apartment",
      "subject_name": "Apartment", "view": "environment", "variant": "default" } ],
  "audios": [
    { "label": "Audio 1", "order": 1, "unit_id": "su_2", "speaker_id": "landlord", "text": "...",
      "speaker_visible": true, "speech_unit_audio_id": 12, "audio_key": "...", "duration_s": 0.71,
      "starts_in_shot_seconds": 0.0, "marker": "partially_copy" } ],
  "notes": [] }
```

- **Route.** Pictures go to the reference endpoint (`/v1/h3/videos/audio-to-video`), with the audios when the shot has dialogue. A shot with neither pictures nor dialogue goes to `/v1/h3/videos/generate` (`route` `text`). A shot with dialogue and no pictures is refused: the generate endpoint takes no audio. Narration is never sent (D-10).
- **Continuity (PHASE-032).** A shot flagged `continues_previous` in its shot plan gets `anchor: {from_shot_id, use, picture_order}`. With no dialogue the route is `first_frame` (the generate endpoint, `pictures` and `audios` empty, `use: "first_frame"`); with dialogue the route stays `reference` and `pictures` ends with one `kind: "anchor"` entry (`lab_image_id` null, no stored image yet) whose `order` is `picture_order` (`use: "reference"`); more than nine pictures refuses the plan. The picture is cut from the previous shot's selected take when a take is queued, never when the request is planned.
- **Rapid exchange (PHASE-043).** A shot flagged `rapid_exchange` in its shot plan gets `exchange: {cuts: [{shot, audio, speaker_id, at_s}]}`, one cut for each audio in order (`shot` 1, 2, ...; `audio` the `order` of the line's audio; the first `at_s` is 0, a later one is that line's `starts_in_shot_seconds`, strictly increasing). The plan is refused unless the route is `reference`, there are 2 or 3 audios from exactly two speakers who take turns, each is `speaker_visible` with a character picture, and the shot has no `anchor`. Other requests have `exchange: null`.
- **Pictures** are the manifest's `references`, in its order: `<Picture n>` in a prompt is `order` n.
- **Audios** are the audio of each dialogue line the shot carries (`shot_definition.content.audio_intent.dialogue`), in plan order, up to three (the video model's limit): `<Audio n>` is `order` n. `marker` is `partially_copy`. `starts_in_shot_seconds` is where the line starts inside the shot on the scene's timeline. `speaker_visible` is false when the speaker is not among the shot's `characters` (an unseen speaker, Q-4): the audio is still sent and PHASE-026 words the prompt accordingly. A short line is used as is (Q-5).
- **Frames.** `num_frames` is the smallest `17n + 5` at or above `target_seconds`, the shot's length on the timeline (`duration_policy.shot_num_frames`, D-9): 2.0 s is 56 frames. `clip_seconds` is `num_frames / fps`; the clip is trimmed to the target when the video is rendered. `match_audio_duration` is always false.
- **Size** is MiniMax H3's own for the project's orientation (`video_generator.H3_SIZES`: 1344 x 768 or 768 x 1344). The seed and the partition are chosen when the request is sent, not here.
- **Refused, not stored.** A shot outside the hard duration bounds, more than three dialogue lines, an audio with no length or longer than 15 s, a line that would end after its shot, more than nine pictures, or dialogue with no pictures refuses the shot with a readable sentence. A shot can only be planned while its newest manifest exists and is current, its scene's shot plan is ready for generation (PHASE-021) and the audio of every dialogue line is ready.

`generation_request.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning", "shot_id": "shot_3",
  "artifacts": [ { "kind": "shot_reference_manifest", "id": 9, "version": 1 },
                 { "kind": "shot_definition", "id": 31, "version": 1 },
                 { "kind": "shot_plan", "id": 7, "version": 1 },
                 { "kind": "speech_unit_audio", "id": 12, "unit_id": "su_2", "audio_key": "...", "duration_s": 0.71 } ],
  "rules": { "hard_min_s": 1, "hard_max_s": 14 }, "orientation": "landscape" }
```

**When a request is current.** Worked out on every read, never stored. A shot's newest request reads `out_of_date` when: the newest manifest of the shot is not the recorded one, or is itself out of date; a recorded dialogue line's newest ready audio is not the recorded row, or is no longer ready; the shot's length on the timeline is not the recorded `target_seconds`; the hard bounds are not the recorded ones; or the project's orientation is not the recorded one. A shot without a request reads `not_planned`.

**When it is made.** Automatically, by `generation_requests.plan_if_ready`, right after a manifest is chosen (in the `define_shot` job after its commit, and after the manifest buttons; a failure is logged and never fails either); or by hand: `POST /api/projects/{id}/generation-requests/{scene_id}/{shot_id}/run` (one shot; 422 with the reason when it cannot be done), `.../{scene_id}/run` (a scene) and `.../run` (all; shots that cannot be done are skipped with the reason). A shot whose request is current is not planned again.

**By hand (PHASE-038).** A manual manifest has the same `content` shape with `"method": "manual"`, `"fallback_reason": null` and the pictures in the order the user gave, each from the shot's catalog; unlike the fixed rule it does not insist on every angle or on the environment. Its `inputs` are those of a selection made at that moment, `source` is `manual` and `job_id` is NULL. Saving it starts the rest of the chain (request, prompt) as a selection would, and **Select all** skips a shot whose newest manifest is manual.

### The shot prompt (PHASE-026)

`shot_prompt.content` is the final prompt the video model is given for one shot (`Path_ahead.md` Section 30). **A model writes the creative pieces; code writes everything else** (`services/shot_prompt_writer`, pure code, and the `compile_shot_prompt` job):

```json
{ "format": "reference", "endpoint": "/v1/h3/videos/audio-to-video",
  "prompt": "subject_definitions:\n<Subject 1> is a man in his thirties ... shown in <Picture 1> and <Picture 2>.\n...\nnon_diegetic_music:\nN/A",
  "pieces": { "style": "...", "subject_1": "...", "subject_2": "...", "summary": "...", "shot": "...", "soundscape": "..." },
  "subjects": [ { "label": "Subject 1", "subject_id": "arjun", "subject_name": "Arjun", "kind": "character",
                  "pictures": ["Picture 1", "Picture 2"], "views": ["face", "three_quarter"] },
                { "label": "Subject 2", "subject_id": "apartment", "subject_name": "Apartment", "kind": "environment",
                  "pictures": ["Picture 3"], "views": ["environment"] } ],
  "speakers": [ { "speaker": "S1", "audio_label": "Audio 1", "speaker_id": "meera", "unit_id": "su_2",
                  "visible": false, "subject_label": null, "cue": "00:00.500", "text": "Arjun?" } ],
  "warnings": [ ], "word_count": 412, "char_count": 3120 }
```

- **Two formats, chosen by the request's route.** `reference` (the request's route is `reference`, endpoint `/v1/h3/videos/audio-to-video`) is the six-part format: `subject_definitions`, `summary`, `retention_analysis`, `detailed_description`, `overall_soundscape`, `non_diegetic_music`. `generate` (route `text`: no pictures and no dialogue, endpoint `/v1/h3/videos/generate`) is the three-field format `integrated_multimodal_description`, `overall_soundscape`, `non_diegetic_music`, assembled by `lab_prompt_writer.assemble_h3_prompt`. `pieces` are the model's own words: `style`, `subject_1` ... `subject_n`, `summary`, `shot` and `soundscape` for `reference`; `integrated_multimodal_description` and `overall_soundscape` for `generate`.
- **Labels come from the request.** `<Picture n>` and `<Audio n>` are the request's own labels. `<Subject k>` is numbered for each distinct subject (a character, or the place, which is also a subject) in the order its pictures first appear. `S1`, `S2` ... number the distinct speakers. `subjects[].pictures` lists the pictures that show a subject. A speaker whose `visible` is false is an unseen speaker (Q-4): the prompt says the voice comes from an unseen speaker and nobody visible speaks it, and the audio is still sent. `cue` is the line's start inside the shot (`At 00:SS.mmm`).
- **What code writes.** The headings, the label definitions, the retention lines, one audio line for each `<Audio n>` with its start-time cue, `Nobody speaks, and every mouth stays closed.` for a shot with no dialogue, the unseen-speaker sentence, and `non_diegetic_music: N/A` (D-10). The model's answer does not carry them.
- **What is checked (strict).** A prompt is **refused** (the model is asked once more, then the job fails and nothing is stored) when: a piece is missing; a label is used that the request does not have; the shot piece carries a `[Shot n]` other than 1; a `<d>...</d>` is outside the shot piece, or in a shot with no dialogue, or there are not exactly as many as lines; the exact words of a line are missing from its `<d>`; an `<Audio n>` or the `At <cue>` of a line is missing; the prompt is over `H3_PROMPT_MAX_CHARS` (8000); or the music is not `N/A`. Only a **warning** (kept in `warnings`): the description is outside 350 to 500 words (`reference`) or 80 to 400 words (`generate`), the soundscape talks about music, or a character's name is used in the prompt.
- **Rapid exchange (PHASE-043).** When the request has `exchange`, the prompt is the same six-part format with one piece for each cut instead of `shot`: `shot_1`, `shot_2`, ... (and `content.cuts` lists them). Code writes `[Shot 1]` and `[Shot n] At MM:SS.mmm,` in front of every later piece from the cut's time, and each subject reads `(appears in [Shot 1], [Shot 2])`, since both speakers and the place stay on screen throughout. The check is per shot: a shot holds exactly its own line (the exact words in `<d>`, its `<Audio n>` and its start time) and no other line's words or audio label, a `[Shot n]` tag written by the model is refused, and a `<d>` outside the shot pieces is refused.

`shot_prompt.inputs`:

```json
{ "project_id": 4, "scene_id": "the_warning", "shot_id": "shot_3", "story_sha256": "...",
  "artifacts": [ { "kind": "generation_request", "id": 18, "version": 1 },
                 { "kind": "shot_reference_manifest", "id": 9, "version": 1 },
                 { "kind": "shot_definition", "id": 31, "version": 1 },
                 { "kind": "story_bible", "id": 7, "version": 2 },
                 { "kind": "character_definition", "id": 12, "version": 1 },
                 { "kind": "environment_definition", "id": 5, "version": 1 } ] }
```

**When a prompt is current.** Worked out on every read, never stored. A shot's newest prompt reads `out_of_date` when the newest generation request of the shot is not the recorded one (it was planned again, which happens after any new definition, manifest, continuity repair or look and state resolution), or when that request is itself `out_of_date`. A shot with no prompt reads `not_compiled`.

**When it is made.** Automatically, by `shot_prompts.queue_after_planning`, right after a shot's request is planned (in the `define_shot` and `repair_shot_cut` jobs after their commit, and in the buttons that plan requests; a failure is logged and never fails any of them); or by hand: `POST /api/projects/{id}/shot-prompts/{scene_id}/{shot_id}/run` (one shot; 202 `{job_id}`, 422 with the reason when it cannot be done), `.../{scene_id}/run` (a scene) and `.../run` (all; 202 `{job_ids, skipped}`, shots that cannot be done are skipped with the reason). A shot can be compiled only when its newest request exists and is current. Pressing **Compile** on a shot that already has a current prompt is allowed and adds the next version.

### `job.input` and `job.output` for a `compile_shot_prompt` job (PHASE-026)

One job per **shot**. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, uses the **story model** (D-12) and is created with `dedupe_key="shot_key"` (`scene_id/shot_id`): while a job of **that shot** is queued or running, a second press returns it. Shots run side by side. It is created by `services/shot_prompts` (`start_shot`, `start_scene`, `start_all`, `queue_if_ready`).

```json
{ "shot_key": "the_warning/shot_3", "scene_id": "the_warning", "shot_id": "shot_3",
  "story_bible_id": 7, "story_bible_version": 2,
  "generation_request_id": 18, "generation_request": { },
  "scene": { }, "shot_definition": { }, "characters": [ ], "environment": { },
  "inputs": { },
  "instructions_sha256": "sha256:...", "server_url": "...", "endpoint": "...", "request": { } }
```

`generation_request` is the request's `content` as it was when the job was made, so the labels the model is told about are the labels the check enforces. `inputs` is what is written onto the version. The last four keys are added by the job (the request body is stored once). A paid call: at most two attempts, a refusal is never retried and a restart never re-runs it. `output` holds `attempts`, `answer` (the model's answer), `answer_usable`, `content` (the raw text of an answer that could not be used), `usage`, and, on success, `scene_id`, `shot_id`, `version`, `format`, `warnings` (how many) and `seconds`. Phases: `preparing the prompt`, `asking the model (attempt n of 2)`, `saving the shot prompt`.

**Written by the user, and feedback (PHASE-038).** `PUT /api/projects/{id}/shot-prompts/{scene_id}/{shot_id}` takes `{pieces}` (only the pieces the model writes) and code rebuilds the whole prompt with the unchanged `shot_prompt_writer.check_answer`: the labels, the spoken lines in `<d>...</d>`, the cues and the music line are checked or written by code as for a model's answer, and a refusal (a lost line, changed spoken words, an empty or missing piece, a piece over the length limit, a prompt over `H3_PROMPT_MAX_CHARS`) is a 422 that writes nothing. The row has `source = 'manual'`, `job_id` NULL and the `inputs` a compile would have recorded now. A prompt made before the pieces were kept has no pieces to edit. `POST .../shot-prompts/{scene_id}/{shot_id}/run` accepts `{confirm_replace_manual, feedback}`; the `compile_shot_prompt` job's `input.feedback` is `{text, base_version, previous}` with the earlier prompt's `pieces`, the request has `PREVIOUS PIECES (JSON)` and `USER FEEDBACK (plain text from the user)` blocks, and the new version has `inputs.feedback = {text, base_version}`. A note is refused when the shot's prompt is being compiled, and when it has no prompt. A prompt never goes to the GPU by itself: the user reads it and presses **Generate**.

### The shot take (PHASE-027)

`shot_take.inputs` (D-3):

```json
{ "project_id": 1, "scene_id": "the_warning", "shot_id": "shot_3",
  "artifacts": [
    { "kind": "shot_prompt", "id": 31, "version": 2 },
    { "kind": "generation_request", "id": 18, "version": 1 } ],
  "endpoint": "/v1/h3/videos/audio-to-video", "num_frames": 56, "target_seconds": 2.0 }
```

(PHASE-038) The `shot_prompt` entry of `artifacts` says which prompt version the clip was made from; the API exposes it as `ShotTakeOut.prompt_version`, which the story workspace uses to show a newer prompt for review before the next generation. A take stores no feedback.

**Which take is selected.** A shot's selected take is its **ready** take (`path` is set) that **passed its technical check** (`validation.passed` is true), with the newest `selected_at`, and then the highest `id`. A finished job sets `selected_at` to the time it finishes (or one microsecond after the shot's newest selection, so it is always the newest) only when the take passed, and `POST .../takes/{take_id}/select` does the same for a take the user picks (422 for a take that failed or was never checked). A take's state is read, never stored: `ready` (it has a `path`), `generating` (its job is queued or running) or `failed` (anything else). A shot reads `failed` when it has no selected take, nothing is generating, and no ready take is unchecked; it reads `unchecked` when a ready take has no check. **A take whose shot carries dialogue (PHASE-031) must also have `dialogue_check.passed` true**: it is never selected, never selectable and never rendered before that. The `check_take_dialogue` job stamps `selected_at` when the check passes, unless the take already has one.

**The technical check (PHASE-029).** `shot_take.validation` (version 1), written when the clip is stored and by `check_shot_takes`:

```json
{ "version": 1, "passed": false, "kind": "clip", "checked_at": "2026-10-22T10:00:00+00:00",
  "problems": [ { "code": "wrong_frame_count", "message": "The clip has 55 frames; 56 were requested." } ],
  "measured": { "frame_count": 55, "width": 1344, "height": 768, "duration_s": 2.29, "has_audio": true },
  "expected": { "num_frames": 56, "width": 1344, "height": 768, "fps": 24, "target_seconds": 2.0 } }
```

Problem codes of `kind: "clip"` (another seed may fix it, so it is retried): `unreadable` (ffprobe cannot read it), `decode_error` (a full decode with `ffmpeg -xerror` fails), `no_audio`, `wrong_size`, `wrong_frame_count` (H3 renders exactly the frames asked for) and `too_short`. Code of `kind: "plan"` (another seed cannot fix it; the scene's shots must be planned again, and nothing is retried): `outside_hard_bounds` (the shot's target is outside the H3 bounds now, or its request has more frames than the server makes), and `request_missing` (what the take was asked for is no longer known). `passed` is true with `kind` null and no problems. What was asked for comes from the body stored on the job (`input.request`), else from the take's generation request.

**Automatic retry.** After a clip is stored and its job is finished, a `kind: "clip"` failure calls `shot_takes.queue_retry`, which adds one more take (and `generate_shot` job) with a new random seed and `inputs.retry = {"attempt": n, "of_take_id": id, "problems": [codes]}`. It does so only while `n` is at most `shot_take_max_retries`, the failed take is the shot's newest take, and the shot can still be generated (its prompt is still the one the take was made from, nothing is generating). An unreadable clip fails its job as before and is retried the same way. A server error (anything but a clip that downloaded) is not retried by this rule: pre-emption is still resubmitted by the job itself. A press on Generate starts the count again.

**The dialogue check (PHASE-031).** `shot_take.dialogue_check` (version 1), written by the `check_take_dialogue` job. Only a take whose clip passed its technical check and whose shot has dialogue lines (`shot_take.inputs.dialogue`, else the `audios` of its generation request) is sent to Parakeet; the stored `.mp4` is uploaded as it is.

```json
{ "version": 1, "passed": false, "kind": "clip", "similarity": 42.9, "threshold": 80,
  "checked_at": "2026-10-22T10:00:00+00:00",
  "problems": [ { "code": "dialogue_mismatch", "message": "The speech in the clip matches the dialogue by 42.9%; 80% is needed. Heard: ... Expected: ..." } ],
  "lines": [ { "unit_id": "u1", "label": "Audio 1", "text": "Do not go upstairs.", "starts_in_shot_seconds": 0.0 } ],
  "expected_text": "do not go upstairs", "heard_text": "do not go up the stairs",
  "heard_words": [ { "word": "Do", "start": 0.0, "end": 0.2 } ] }
```

`similarity` is the ratio of `difflib.SequenceMatcher` over the normalized words of all the lines (in order) and all the heard words, in percent; the take passes when it is at least `threshold` (the `dialogue_match_threshold` setting when the check was made). **Version 2 (SCN-001)** adds `outcome` (`matched`, `close_match`, `not_verifiable`, `mismatch`, `no_speech`), `rule` (the step at which it passed: `exact`, `numbers`, `spelling`, `homophones`, `short_line` or `not_verifiable`; null when it failed), `matched_expected` and `matched_heard` (both sides after every step, which is what "same answer twice" compares), and, on a check judged again, `rescored_at`. The similarity is worked out again after each step and the take passes at the first that reaches the threshold; `similarity` is the one of the step that passed, or of the last step when none did. `close_match` is a pass under the short-line rule (a line of 1 to 4 words that differs in one place only, one word for one word close in letters or a weak form such as "the" and "a", or the same letters split differently). Problem codes: `no_speech` (nothing was heard; fails at any threshold, except as below), `dialogue_mismatch` and `speech_not_verifiable` (on a passing check: nothing was heard on a line of one word or only interjections). A failure has `kind: "clip"`, so `shot_takes.queue_retry` generates the shot again with another seed under the same `shot_take_max_retries` limit (`inputs.retry.problems` then holds the dialogue codes). A transcript with no words is a valid answer, not a job failure. A `check_take_dialogue` job that fails (server error, unusable transcript) leaves `dialogue_check` NULL: the take reads as not checked, and **Check takes** queues it again. Only the words are judged: when a line starts and which voice says it are not (PHASE-045).

**Version 3 (SCN-009)** adds `mode`: `dialogue` (the words of the lines were compared) or `silent` (the shot has no dialogue, and the take passes only when no words were heard apart from filler sounds); `extra_text` (the words heard outside every line's time, not fillers and not words of the lines; empty for a silent check); `windows` (`[{unit_id, from_s, to_s}]`, the time window used for each line, empty when the take had none); and, on a check made as a report on an older silent take, `report_only: true` with `kind` null. New `outcome` values: `extra_speech` (the lines matched but two or more extra words were heard), `silent` (a silent shot with no words heard) and `speech_heard` (a silent shot with words heard); new problem codes `extra_speech` and `speech_in_silent_shot`. For a silent check `expected_text` is empty, `matched_heard` holds the words heard without fillers (which is what the same-answer stop compares) and `similarity` is 100 or 0. A take of a shot with no dialogue has `inputs.silent_check: true` when it was made after SCN-009.

**Out of date, computed on read (D-3).** The shot's newest prompt is not the row the take was made from (`shot_prompt_id`), or that prompt is itself out of date (which already covers the request, the references, the definition and the looks and states). A shot reads `out_of_date` when its **selected** take is.

**When it is made.** Only by hand, and never by itself: `POST /api/projects/{id}/shot-takes/{scene_id}/{shot_id}/run` (one more take of one shot; 202 `{job_id}`, 422 with the reason when it cannot be done), `.../{scene_id}/run` (every shot of a scene without a current take) and `.../run` (Generate all; 202 `{job_ids, skipped}`). A shot can be generated only when its newest prompt exists and is current (and was compiled for the newest planned request), every picture and speech file of the request still exists, the GPU API has the request's endpoint, and no job of that shot is waiting or running. Pressing Generate on a shot that already has a current take is allowed and adds the next take.

### `job.input` and `job.output` for a `generate_shot` job (PHASE-027)

One job per **take**. It belongs to a project, is `provider='gpu'` with the restart rule `resume`, and is created with `dedupe_key="shot_key"` (`scene_id/shot_id`): while a job of **that shot** is queued or running, a second press returns it and adds no take. Shots run side by side, within the GPU pool. The input has **the same shape as a `lab_video` job's** (so `jobs/generate_lab_video._plan` reads it), made by `services/shot_takes._queue`:

```json
{ "requested": "generate_shot", "shot_key": "the_warning/shot_3",
  "scene_id": "the_warning", "shot_id": "shot_3",
  "video_model": "minimax-h3", "endpoint": "/v1/h3/videos/audio-to-video",
  "request": { "prompt": "...", "width": 1344, "height": 768, "num_frames": 56,
               "seed": 123456789, "partition": "..." },
  "first_frame": null, "last_frame": null,
  "references": [ { "source": "lab", "id": 52 }, { "source": "lab", "id": 57 } ],
  "audios": [ { "source": "speech_unit", "id": 14, "path": "1/....wav", "mime": "audio/wav" } ] }
```

`request` is the body without the uploaded files (the H3 body has no `frame_rate`); it is built when the job is queued from the shot's generation request and compiled prompt, and it is sent again unchanged after a pre-emption. `references` are in the order of `<Picture n>` and `audios` in the order of `<Audio n>`. The audio is sent as stored, not padded (Q-5). The job adds `server_url`, `uploads`, `body` and `submit_answer` when it submits, as a lab clip does. The text route (no pictures, no dialogue) uses `/v1/h3/videos/generate` and has empty `references` and `audios`.

`job.output` has `clip` (`frame_count`, `num_frames` asked for, `width`, `height`, `fps`, `duration_s`, `size_bytes`, `audio`), `remote` (the server's last answer), `take_id`, `take_number`, `check` (`{passed, problems}`, the codes of the take's check), `purge` (only after a manual purge on the server, Section 4.5) and, when the download needed retrying, `download_retries`.

### `job.input` and `job.output` for a `check_shot_takes` job (PHASE-029)

One job per press of **Check takes**. It belongs to a project, is `provider='local'` with the restart rule `start_again`, and is deduped per project (a second press while one is waiting or running returns it). The input is `{"requested": "check_shot_takes"}`: the job finds the takes itself, the ready ones with `validation` NULL, and reads each stored file with ffprobe and a full decode. `output` is `{"checked": n, "passed": n, "failed_take_ids": [...]}`. It writes only `shot_take.validation`; it never changes `selected_at` and starts no GPU job.

### `job.input` and `job.output` for a `check_take_dialogue` job (PHASE-031)

One job per take with dialogue. It belongs to a project, is `provider='gpu'` with the restart rule `resume`, and is deduped by `take_id` (two presses on one take make one job, two takes run side by side). The input is `{"requested": "check_take_dialogue", "take_id": 41}` until the transcription is submitted; then `server_url`, `upload` (`filename`, `remote_asset_id`), `endpoint` (`/v1/parakeet/transcribe`) and `body` are added next to those keys. The transcription URL setting decides the server (blank means the GPU server URL). `output` is `{"take_id": 41, "take_number": 2, "processing_time": 0.4, "check": {"passed": true, "similarity": 100.0, "threshold": 80, "problems": []}}` (`problems` is the list of problem codes; the messages are on the take). The job writes `shot_take.dialogue_check` (and `selected_at` for a take that passed and has none) in the transaction that finishes it. A job that ends normally is `succeeded` even when the check failed: the result is on the take. It is not in the types that are cancelled on the server (it runs for seconds). **SCN-009:** the same job checks a take of a shot with no dialogue (it passes when no words were heard), and `input.report_only: true` (from `POST .../shot-takes/check-silent-speech`) makes its result a report that never changes the selection and never starts a retry.

### `job.input` and `job.output` for a `time_speech_words` job (EXPLAINER-007)

One job per stored speech of an explainer (CAP-001: whatever its caption mode and callouts say, because every explainer render freezes a caption track), and one per stored take of a continuous explainer (FLOW-004). It belongs to a project, is `provider='gpu'` with the restart rule `resume`, and is deduped by `speech_unit_audio_id` (two presses on one speech make one job, two speeches run side by side). It is queued in the transaction that stores the speech (`jobs/synthesize_speech_unit.py`), or by the pipeline step `word_timings` for a speech that has no timing. The input is `{"requested": "time_speech_words", "speech_unit_audio_id": 41}` until the transcription is submitted; then `server_url`, `upload` (`filename`, `remote_asset_id`), `endpoint` (`/v1/parakeet/transcribe`) and `body` are added next to those keys. The transcription URL setting decides the server (blank means the GPU server URL). `output` is `{"speech_unit_audio_id": 41, "processing_time": 0.3, "timing": {"source": "parakeet", "match_percent": 92.3, "threshold": 70, "words": 14}}`, or `"timing": {"kept": 7}` when the speech was timed by an earlier job in the meantime (that result stands). The job writes one `speech_word_timing` row (Section 4.68) in the transaction that finishes it. An empty transcript is a valid answer: it gives `estimated` timing, not a failed job. A job that fails leaves the speech not timed, and the pipeline step queues it again. It is not in the types that are cancelled on the server (it runs for seconds).

### `job.input` and `job.output` for a `time_lab_speech_words` job (AVLAB)

One job per test, queued in the code that runs once the test's speech has been stored (`jobs/lab_voice.py`, `av_lab.on_voice_finished`). It belongs to no project (`project_id` is NULL), is `provider='gpu'` with the restart rule `resume`, and is deduped by `test_id`. It is `time_speech_words` for a test's speech: the same upload, polling, download and matching (`word_timings.align`, the `word_timing_match_threshold` setting), with `input` `{"requested": "time_lab_speech_words", "test_id": 3}` until the transcription is submitted (then `server_url`, `upload`, `endpoint` and `body` are added). `output` is `{"test_id": 3, "processing_time": 0.4, "timing": {"source": "parakeet", "match_percent": 96.0, "threshold": 70, "words": 24}}`, or `"timing": {"kept": true}` when the test had a timing already (that one stands). The job writes `av_lab_test.word_timing` in the transaction that finishes it. After that, best effort, the parts are cut and their clips started (`av_lab.on_timing_finished`): a failure there is kept on `av_lab_test.last_error` and never fails the job.

### `job.input` and `job.output` for a `render_av_test` job (AVLAB)

One job per press of **Render**. It belongs to no project, is `provider='local'` with the restart rule `start_again`, and is deduped by `test_id`. `input` is `{"requested": "render_av_test", "test_id": 3}`. Phases: checking the test's clips, making the picture, adding the speech and the clips' sound, adding the speech alone, saving. FFmpeg makes the picture once (the still of the first frame in the gaps, each clip inside its part, in whole frames at 24 fps, exactly the speech's length) and both videos reuse it unchanged: the **mixed** video plays the speech in the gaps and each clip's own sound inside its part (a clip with no sound track is silent there), the **speech-only** video plays the speech from 0 to the end. Each file is checked (the frame count of the layout, a sound track) before it is stored. `output` is `{"test_id", "mixed": {"path", "size_bytes"}, "tts_only": {"path", "size_bytes"}, "fps", "frames", "duration_s", "width", "height", "pieces", "clips_without_sound"}`; the files and `av_lab_test.render_info` are saved in the transaction that finishes the job. Nothing is paid for.

### `job.input` and `job.output` for a `write_callout_plan` job (EXPLAINER-009)

One job per press of **Run** on the callout plan (or per pipeline run). It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and is deduped per project (a press while one waits or runs returns that job). `input` is a copy of everything the job needs, taken when it was queued: `bible` (the Story Bible's content), `presenter_name`, `scenes` (`[{"id", "title", "units": [{"id", "text", "estimated_seconds"}]}]` in story order), `rules` (`{"min_gap_ms", "per_minute_max"}`, the settings then) and `saved_inputs` (the provenance the version will carry). When the job starts, `server_url`, `endpoint` and `calls_sent.callouts` (`instructions_sha256` and the exact `request`) are added. There is **one call**, with the shared at-most-two-attempts rule of `jobs/llm_call.py`: an answer that breaks a display rule (a text over its length, two callouts too close, two on the same stretch of speech, too many in a minute, the presenter's name, an unknown unit or type) is sent back once with the reason. A bad accent colour never fails the job: the default is stored with a note. `output` is `{"calls": {"callouts": {...attempts...}}, "usage": {...}, "callout_plan_id", "version", "seconds"}`. A successful job saves its row and finishes in **one transaction**. Nothing paid starts by itself: it starts only from `POST /api/projects/{id}/callout-plan/run` or a pipeline run. Running again over a version the owner wrote is refused with 422 unless `confirm_replace_manual` is true.

### `job.input` and `job.output` for a `write_graphic_theme` job (EXG-002)

One job per press of **Run**, **Write again** or **Write again with a note** on the graphics look (or per pipeline run). It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and is deduped per project (a press while one waits or runs returns that job; a note is then refused with 422, because it must not be dropped silently). `input` is a copy of everything the job needs, taken when it was queued: `bible` (the Story Bible's content), `orientation`, `saved_inputs` (the provenance the version will carry) and, for a note, `feedback` (`{"text", "base_version", "previous"}`, where `previous` is the earlier version's `{theme, reason}`). When the job starts, `server_url`, `endpoint` and `calls_sent.theme` (`instructions_sha256` and the exact `request`) are added. There is **one call**, with the shared at-most-two-attempts rule of `jobs/llm_call.py`: an answer with an unknown palette, background or motion, a mood over 40 characters, or a reason over 200 is sent back once with the reason. An accent that cannot be read never fails the job: the palette's default is stored with a note. `output` is `{"calls": {"theme": {...attempts...}}, "usage": {...}, "graphic_theme_id", "version", "seconds"}`. A successful job saves its row and finishes in **one transaction**. Nothing paid starts by itself: it starts only from `POST /api/projects/{id}/graphic-theme/run` or a pipeline run, and only for a continuous explainer with graphics on (422 otherwise).

### `job.input` and `job.output` for a `write_callout_look` job (CMO-002)

One job per press of **Write the look**, **Write again** or **Write again with a note** on the callout look. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and is deduped per project (a press while one waits or runs is refused with 422, "The callout look is already being written."). `input` is a copy of everything the job needs, taken when it was queued: `bible` (the Story Bible's content), `graphic_theme` (the graphics look's content), `colours` (its resolved colours), `orientation`, `saved_inputs` (the provenance the version will carry: `artifacts` with `graphic_theme` and `story_bible`) and, for a note, `feedback` (`{"text", "base_version", "previous"}`, where `previous` is the earlier version's `{look, reason}`). When the job starts, `server_url`, `endpoint` and `calls_sent.look` (`instructions_sha256` and the exact `request`) are added. There is **one call**, with the shared at-most-two-attempts rule of `jobs/llm_call.py`: an answer with an unknown panel, corners, entrance or density, an empty or over-long emphasis (160), notes (300) or reason (200), or one that was cut off, is sent back once with the reason. A bad answer stores nothing. `output` is `{"calls": {"look": {...attempts...}}, "usage": {...}, "callout_look_id", "version", "seconds"}`. A successful job saves its row and finishes in **one transaction**. Nothing paid starts by itself: it starts only from `POST /api/projects/{id}/callout-look/run`, and only for a continuous explainer with graphics and callouts on and `callout_style='motion'`, once the Story Bible and an up-to-date graphics look exist (422 otherwise).

### `job.input` and `job.output` for the callout graphic jobs (CMO-003)

`write_callout_component` (one per attempt) belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and is deduped by `callout_graphic_key` (`<match_key>/generated_component`), so two presses on one callout make one job. `input` is a copy of everything the job needs: `callout_graphic_id` (the attempt it writes), `callout_id`, `line` (the script line the callout sits in), `mood`, `orientation`, `resolved` (the resolved callout, Section 4.83) and, in repair mode, `repair` (`{of, code, errors, stage, repairs_before}`). When it starts, `server_url`, `endpoint`, `instructions_sha256` and the exact `request` are added. It makes the component call, checks the code (static checks with a 16,000 character limit, then the motion service at every zone of the callout, then the callout rules) and repairs a failure with at most `graphics_component_repairs` further asks for the whole chain. `output` is `{calls, checks, usage, callout_graphic_id, preview_job_id, seconds}`; a component that fails after its repairs fails the job and leaves the attempt `failed_outright` with its last code and errors.

`render_callout_preview` (one per attempt) belongs to a project, is `provider='local'` with the restart rule `start_again`, and is deduped by `callout_graphic_id`. `input` is `{callout_graphic_id}`. It draws the component at the first zone of `resolved.zones` with the engine `callout_component` and a `#808080` backdrop as an H.264 `yuv420p` file, checks it with ffprobe (frames, size, fps, codec, pixel format) and stores it under `media/<project_id>/`. An attempt made for new words or colours (`inputs.rerender_of`) is checked again first. A failed drawing is repaired by a new attempt (`repair_of`) while the chain has repairs left. `output` is `{path, size_bytes, metrics, warnings, callout_graphic_id}`.

### `job.input` and `job.output` for the `write_callout_scene` job (CMO-004)

`write_callout_scene` (one per attempt) belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and is deduped by `callout_graphic_key` (`<match_key>/remotion_blocks`). `input` is the same copy as `write_callout_component`'s (`callout_graphic_id`, `callout_id`, `line`, `mood`, `orientation`, `resolved`), and when it starts `server_url`, `endpoint`, `instructions_sha256` and the exact `request` are added. It asks for the scene (with the corrected retry of `jobs/llm_call.py` for an answer that breaks a rule of `graphics_blocks.check_callout_scene`), has the motion service measure the texts at every zone of the callout (`POST /layout` with `mode: "callout"`), and asks once more with the problems when there are any, keeping the second scene unless it has more problems. A scene is never lost to the layout check. `output` is `{calls, layout, usage, callout_graphic_id, preview_job_id, seconds}`; an answer that cannot be used fails the job and leaves the attempt `failed_outright`.

### `job.input` and `job.output` for a `write_shot_graphic_brief` job (EXG-004)

One job per press of **Write the brief** or **Write again** on a graphic shot (or per pipeline run, for each shot that needs one). It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and is deduped per shot by `shot_key` (`scene_id/shot_id`; a press while one waits or runs returns that job, and a note is then refused with 422). `input` is a copy of everything the job needs, taken when it was queued: `shot_key`, `scene_id`, `shot_id`, `shot_plan_id`, `shot_words`, `before` and `after` (the sentences around the shot, each possibly empty), `description` (the planner's), `shot_seconds`, `orientation`, `bible` (the Story Bible's `title` and `tone`), `saved_inputs` (the provenance the version will carry; Section 4.76) and, for a note, `feedback` (`{"text", "base_version", "previous"}`). When the job starts, `server_url`, `endpoint` and `calls_sent.brief` (`instructions_sha256` and the exact `request`) are added. There is **one call**, with the shared at-most-two-attempts rule of `jobs/llm_call.py`: an answer whose fact is not said in the shot's words or the sentences around them, or whose beat is not on the shot's own words, is sent back once with the reason. `output` is `{"calls": {"brief": {...attempts...}}, "usage": {...}, "shot_graphic_brief_id", "scene_id", "shot_id", "version", "seconds"}`. A successful job saves its row and finishes in **one transaction**. Nothing paid starts by itself: it starts only from the endpoint or a pipeline run.


### `job.input` and `job.output` for the graphic jobs of a shot (EXG-005)

`write_shot_graphic_component` and `write_shot_graphic_scene` (one per attempt; the first two calls of a version) belong to a project, are `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and are deduped per shot and version by `graphic_key` (`scene_id/shot_id`). `input` is a copy of everything the job needs, taken when it was queued: `shot_graphic_id` (the attempt's row), `graphic_key`, `line` (the shot's words), `context` (the shot's words with the sentences around them, for the number rule), `mood`, `orientation`, `brief` (the stored brief) and `resolved` (Section 4.77). When the job starts, `server_url`, `endpoint`, `instructions_sha256` and `request` are added. A component makes the code call (with the shared at-most-two-attempts rule of `jobs/llm_call.py`), has the motion service check it in the browser, and, on an error, asks again with the code and the errors (one attempt each) until the check passes or the chain's repairs are used up (EXG-006). A job in **repair mode** (after a failed render) has a `repair` block in its `input`, `{"of": <failed shot_graphic.id>, "code": "...", "errors": [...], "stage": "render", "repairs_before": 1}`, skips the code call and starts from that code and error. A scene makes one to two calls: the scene, the layout check, and, on problems, one more ask. `output` is `{"calls": {"component" | "scene": {...attempts...}, "repair_1"?: {...}, "repair_2"?: {...}, "layout"?: {...}}, "checks" | "layout": {...}, "usage": {...}, "shot_graphic_id", "render_job_id", "seconds"}`. A successful job saves the attempt's `input`, queues its render and finishes in **one transaction**. A component that cannot be written or does not work fails the job, marks the attempt `failed_outright` and queues no render.

`render_shot_graphic` (one per attempt) belongs to a project, is `provider='local'` with the restart rule `start_again`, and is deduped by `shot_graphic_id`. `input` is `{"shot_graphic_id": 12}`; the job reads the rest from the attempt. For an attempt with `inputs.rerender_of`, a component is checked in the browser again before it is drawn (the new theme could break it). A component that the service could not draw (it answered `failed`, or ran past its time limit), or that fails that check, is repaired while the chain has repairs left: in the transaction that fails the job, a new attempt (`repair_of`) and its write job are queued; with none left the attempt is marked `failed_outright`. A block scene is never repaired. `output` is `{"path", "size_bytes", "metrics", "warnings", "shot_graphic_id"}`; the same values are saved on the attempt in the transaction that finishes the job. A video is never deleted by the job.

### The Graphics lab run (GFX-003)

`lab_graphic_run.timing` (Section 4.73) is `{"source": "estimated", "words_per_minute": 160, "duration_s": 10.125, "words": [{"text": "Acme's", "start": 0.0, "end": 0.38}, ...]}`: one entry for each word of the line split on whitespace, in seconds from the start of the speech. Without a voice (GFX-003) the speech lasts `words x 60 / words_per_minute` and is shared out by character count; It is written the first time the brief is asked for.

**With a voice (GFX-004)** the timing is written by the `time_lab_graphic_words` job instead, before the brief can be asked for: `{"source": "parakeet", "duration_s": 13.84, "match_percent": 96.3, "threshold": 70, "heard_text": "...", "words": [{"text": "Acme's", "start": 0.42, "end": 0.81}, ...]}`. The `words` have the same shape as above (one for each word of the line), `duration_s` is the measured length of the speech file, and `heard_text` is what Parakeet heard. When `match_percent` is below `threshold` (the `word_timing_match_threshold` setting), `source` is `estimated`, the times are shared out over the real speech by character count, and `note` says so. A speech longer than 15 s is stored but the brief is refused (422). The timing is never changed once stored.

`lab_graphic_run.brief` is what the director decided, checked by `graphics_brief_writer.check_brief`: `{"kind": "comparison", "intent": "...", "visual_brief": "...", "facts": [{"id": "f1", "label": "2023 revenue", "value": 12, "unit": "usd", "scale": "billion", "said_as": "12 billion dollars in 2023"}], "derived": [{"id": "d1", "label": "Growth", "op": "pct_change", "of": ["f1", "f3"]}], "beats": [{"id": "b1", "phrase": "Acme's revenue has exploded", "shows": "The title appears.", "refs": []}], "theme": {"palette": "dark", "accent": "#2ED573", "background": "grid", "motion": "snappy", "mood": "confident"}}`. `kind` is `kpi`, `comparison`, `trend`, `process`, `list`, `statement` or `concept`; `unit` is `usd`, `inr`, `percent`, `points`, `multiple`, `count` or `none`; `scale` is `none`, `thousand`, `lakh`, `million`, `crore`, `billion` or `trillion` (a scale only goes with `usd`, `inr` and `count`); `op` is `pct_change` (of two facts, from the first to the second), `difference` (second minus first), `ratio` (first over second) or `sum` (two or more); the facts of one derived value all have one unit. A fact's number must be one that `number_words.numbers_in` reads in the original words behind `said_as` (found with `locate_phrase`), as written or with its scale applied; a fall is a negative value. A beat's `phrase` is searched from the start of the beat before it, so the beats follow the line. `theme.accent` is `#RRGGBB` upper case, or the raw text when it was not a colour (the resolver then replaces it).

`lab_graphic_run.resolved` is what `graphics_resolve.resolve` worked out: `{"width": 1920, "height": 1080, "fps": 24, "frames": 255, "timing_source": "estimated", "facts": {"f1": {"label": "2023 revenue", "value": 12000000000, "unit": "usd", "display": "$12B"}}, "derived": {"d1": {"label": "Growth", "value": 158.33, "unit": "percent", "display": "+158%"}}, "beats": {"b1": {"frame": 0, "shows": "The title appears."}}, "theme": {"background": "#0B0F17", "surface": "#161C28", "text": "#FFFFFF", "muted": "#9AA4B2", "accent": "#2ED573", "positive": "#2ED573", "negative": "#FF4D4D", "number": "#FFB000", "background_style": "grid", "motion": "snappy"}, "fonts": {"display": "Montserrat ExtraBold", "text": "Inter Medium"}, "safe_area": {"left": 96, "top": 54, "right": 1824, "bottom": 1026}, "caption_zone": {"top": 878, "bottom": 1018}, "notes": []}`. `value` is the full number (the scale applied) and each entry has its `unit`. `frames` is the end of the last word plus 0.5 s, from 72 (3 s) to 360 (15 s); a beat's `frame` is `round(start_s x 24)` of its first word, at most `frames - 1`. `display` is written by code: `$` before dollars, `%`, `x` and ` pts` after percents, multiples and points, `K`, `M`, `B` and `T` for the units `usd` and `count` from 1,000 up (other units show the plain number), a fact shows up to 2 decimals and a derived value none at 10 or more and one below 10, trailing zeros dropped, `+` on a non-zero percent change or difference. The two palettes are `dark` and `light` (`graphics_resolve.COLOURS`); an accent with a contrast under 3.0 on the background is replaced by the palette's default and `notes` says so. The safe area is 5 percent from each edge; the caption zone is the one-line band of `caption_plan.style_for` for the same size.

### `job.input` and `job.output` for a `write_lab_graphic_brief` job (GFX-003)

One job per press of **Write the brief**, **Make all** or **Ask again** on a run (and per **Try again** after a failure). It belongs to no project, is `provider='llm'` with the restart rule `never_rerun` (the story model), and is deduped by `run_id`. `input` starts as `{"requested": "lab_graphic_brief", "run_id": 7, "line_text": "...", "orientation": "landscape", "timing": {...}, "then_start_engines": false}`, a copy of what the run held when the button was pressed; before the call `server_url`, `endpoint`, `instructions_sha256` and `request` (the exact request body) are added. `output` is `{"calls": {"brief": {"attempts": [...], "answer": {...}, "answer_usable": true, "content": null, "usage": {...}}}, "usage": {...}, "run_id": 7, "seconds": 41.2}`; each attempt records its `correction` (why the attempt before it was refused). The checked brief and the resolved brief are written to the run in the transaction that marks the job succeeded. When `then_start_engines` is true (Make all), the engines that are built are started after that, in other transactions.

### `job.input` and `job.output` for the `time_voice_recording` and `split_voice_recording` jobs (REC-004)

Both belong to a project and are deduped by `voice_recording_id`. `time_voice_recording` (`provider='gpu'`, Parakeet, restart rule `resume`) is queued when a full recording is received (and again by "Try again" after a failure); `input` is `{"requested": "time_voice_recording", "voice_recording_id": 5}`. When it starts, the recording is cut at silences into pieces of at most `recording_transcription_piece_s` (one piece when it is shorter) and `pieces` (`[[start_s, end_s], ...]`) is added; each piece is uploaded and transcribed in turn, as for `time_speech_words`, and after each one `heard` (the piece's words with the piece's offset added, as `[word, start, end]`) and `done` (the transcription server's job ids) grow and the job is queued again. After the last piece the words are matched to the whole script (`word_timings.align`, the `word_timing_match_threshold` setting) and one `voice_recording_timing` row is stored in the transaction that finishes the job. `output` is `{"voice_recording_id": 5, "processing_time": 3.1, "pieces": 2, "timing": {"source": "parakeet", "match_percent": 97.4, "threshold": 70, "words": 410}}`, plus `split_job_id` when the timing is heard and no boundary is tight (the split is queued in the same transaction), or `"timing": {"kept": 12}` when the recording was already timed.

`split_voice_recording` (`provider='local'`, FFmpeg, restart rule `start_again`) has `input` `{"requested": "split_voice_recording", "voice_recording_id": 5}`. It refuses (the job fails with the reason) when the recording has no heard timing or any boundary is tight. Otherwise it cuts each scene at the middle of the pause before it, to the sample, checks every cut's length, stores the files and adds one recorded take for each scene and its word timing job in one transaction with the finished job. `output` is `{"voice_recording_id": 5, "scenes": 6, "samples": 2304000, "take_audio_ids": [31, 32, 33]}`, or `"kept": true` when the takes already existed. Stored files are never deleted.

### `job.input` and `job.output` for the `splice_voice_recording` job (REC-006)

Belongs to a project and is deduped by `voice_recording_id`. `provider='local'` (FFmpeg only; nothing is paid for), restart rule `start_again`. It is queued by "Splice in N patches" for the newest full recording, and `input` is `{"requested": "splice_voice_recording", "voice_recording_id": 5}`. When it runs it reads the recording's regions and patches again and uses every patch that is `accepted` then. It fails with the reason when the recording is no longer the newest, is being split, or has no accepted patch. Each patch is trimmed to its words plus as much silence on each side as the recording had there; its loudness is matched to the 10 seconds of the recording either side of the region (`ffmpeg.measure_loudness`, a gain within 12 dB, 0 dB when either cannot be measured); the pieces are joined by one FFmpeg run with a 15 ms equal-power crossfade at every join (`acrossfade`, an exact number of samples). The length of the file is checked to the sample against the plan. In one transaction the file is stored, the new `voice_recording` row (Section 4.85) is added, the `time_voice_recording` job for it is queued and this job is finished. `output` is `{"voice_recording_id": 5, "new_recording_id": 9, "version": 2, "patches": [7, 8], "samples": 711360, "timing_job_id": 12}`. The `time_voice_recording` job's `output` gains `patch_of` (the base version's id) for a patch, and `carried_decisions` and `undecided_boundaries` for a spliced version.

### `job.input` and `job.output` for the `write_chat_reply` job (Text lab)

One job per message sent in a Text lab chat (and per **Try again** on a failed reply). It belongs to no project, is `provider='llm'` with the restart rule `never_rerun`, and is not deduped (every send is its own paid call). It has no model role (`handler.model_key` is None): the chat model is named in the job, and so is the server, which is how the pools count a Qwen3.8 reply in the GPU pool and any other in the paid pool.

`input` is first `{"requested": "lab_chat_reply", "chat_id": 3, "message_id": 12, "model": "zai-org/GLM-5.3", "endpoint": "/chat/completions"}`. `message_id` is the empty assistant message the job fills; `endpoint` is the path used on the model's server (`/v1/qwen38/generate` for the GPU model). When the job starts it adds `server_url`, `request` (the request body without its `messages`: `model`, `max_tokens`, `stream`, `stream_options` and, for models that take it, `reasoning_effort`), `message_count` and `history_chars` (what was sent) and `history_dropped` (how many of the oldest messages were left out to fit the model). The messages themselves are the rows of `lab_chat_message`, so they are not copied here.

While a Bitdeer answer streams, the job writes the answer so far to `lab_chat_message.content` and `.reasoning` about once a second; the Qwen3.8 model on the GPU server answers in one piece. `output` is written when the job succeeds: `{"model", "chat_id", "message_id", "finish_reason", "response_id", "usage": {"prompt_tokens", "completion_tokens", "reasoning_tokens"}, "history_dropped", "seconds"}`. A failed job keeps the text written before the failure in the message and the reason in `job.error`. A reply that is waiting in the queue can be cancelled; a running one cannot (a call to the model cannot be taken back).

### `job.input` and `job.output` for a `time_lab_graphic_words` job (GFX-004)

One job per speech stored for a Graphics lab run with a voice (queued by `graphics_lab.on_voice_finished`). It belongs to no project, is `provider='gpu'` (Parakeet) with the restart rule `resume`, and is deduped by `run_id`. `input` is `{"requested": "time_lab_graphic_words", "run_id": 7}`; when it starts, the upload (`filename`, `remote_asset_id`), `server_url`, `endpoint` and `body` are added, as for `time_speech_words`. `output` is `{"run_id": 7, "processing_time": 1.2, "timing": {"source": "parakeet", "match_percent": 96.3, "threshold": 70, "words": 27}}`, or `"timing": {"kept": true}` when the run already had one. The timing is written to the run in the transaction that finishes the job. Nothing starts after it: the brief is the owner's click.

### `lab_graphic_render.input` of the template engines, and the `write_lab_graphic_template_spec` job (GFX-006)

`lab_graphic_render.input` of `remotion_templates` and `python_templates` is the same JSON on both rows of a run (one call serves both), checked by `graphics_templates.check_spec`. It is null until the job succeeds. It is one of two shapes:

- **A template spec:** `{"template": "bar_comparison", "variant": "vertical", "fields": {"title": "Acme revenue", "bars": [{"label": "2023", "value": "f1"}, {"label": "2025", "value": "f3", "emphasis": true}], "highlight": {"value": "d1", "beat": "b5"}}, "beats": {"title": "b1", "bars": ["b2", "b4"]}, "text": {"title": {"font": "display", "size": 65, "lines": ["Acme revenue"]}, "bars.0.label": {"font": "text", "size": 35, "lines": ["2023"]}}, "catalogue_version": 1}`. `template` is `kpi_card`, `bar_comparison`, `line_trend`, `flow_diagram` or `bullet_build` (each with two variants; the fields are in `Graphics_lab_implementation_phases.md` §4.5.1). Numbers are ids (`f1`, `d1`) of the run's `resolved` brief, never values; beats are ids of its `resolved.beats`. `text` is written by code: for each text field (keyed by its path) the font role (`display` or `text`), the size in pixels and the lines it is drawn on, so both renderers lay out the text identically.
- **No template fits:** `{"template": null, "reason": "An idea with no numbers, steps or points.", "catalogue_version": 1}`. A valid answer, not a failure: the card shows the reason and no render job is made.

One job per **Make all** that starts the template engines (a second click makes none). It belongs to no project, is `provider='llm'` with the restart rule `never_rerun` (the story model), and is deduped by `run_id`. `input` starts as `{"requested": "lab_graphic_template_spec", "run_id": 7}`; before the call `server_url`, `endpoint`, `instructions_sha256` and `request` are added. `output` is `{"calls": {"template_spec": {"attempts": [...], "answer": {...}, "answer_usable": true, "content": null, "usage": {...}}}, "usage": {...}, "template": "bar_comparison", "renders": [1, 2], "queued": [], "seconds": 38.4}`; `queued` lists the engines whose render job was queued (none until their renderer is built). The spec is written to every render row of the job in the transaction that marks the job succeeded. A failure puts its message in `last_error` of those rows.

### `job.input` and `job.output` for a `render_lab_graphic` job (GFX-005)

One job per render of a run, and one per press of the test-card button. It belongs to no project, is `provider='local'` with the restart rule `start_again` (a restart draws the video again), and its pool holds `graphics_max_parallel_renders` jobs. Nothing is paid for.

- **A render of a run:** `input` is `{"requested": "lab_graphic_render", "render_id": 12}`, deduped by `render_id`. The job reads the render row, its run's `resolved` brief and the run's speech (`graphics_lab.voice_audio_of`). The result is written to the render row in the transaction that finishes the job: `media_path` (under `media/lab/`), `metrics` and `warnings`. A failure sets `lab_graphic_render.last_error` too.
- **The test card:** `input` is `{"requested": "lab_graphic_test_card", "orientation": "landscape", "frames": 101}`, deduped by `requested` (one at a time; a second press is refused with 409). `output` is `{"path": "lab/<32 hex>.mp4", "size_bytes": 128937, "metrics": {...}, "warnings": [], "kind": "test_card", "orientation": "landscape", "width": 1920, "height": 1080, "frames": 101}`. `path` is removed from `output` when a newer test card is stored.
- **`metrics`** (a render row's and the test card's): `{"engine", "composition", "render_s" (the motion service's own time), "job_s", "size_bytes", "frames", "width", "height", "fps", "codec", "pix_fmt", "checks": {"frames", "size", "fps", "codec", "pix_fmt"}, "timing_source", "voice", "encoding": {"codec": "h264", "crf": 18, "preset": "medium", "pixel_format": "yuv420p", "color_space": "bt709"}, "versions": {"remotion", "chrome"}}`, and, for a render made by **Render again** (GFX-011), `"repeat": {"of": <render id>, "of_attempt": 2, "frames": 255, "differing": 0}` (`differing` 0 means the frames are identical; or `{"of", "of_attempt", "compared": false, "reason"}` when the comparison could not be made, which also adds a warning). The measured values come from `ffprobe` on the video that was stored. Each of `checks` is true when the video came out as asked. A check that is false is not a failure: it adds a sentence to `warnings` (a list of strings), so a trial can count it. A file `ffprobe` cannot read fails the job.
- **With a voice**, the speech is added with FFmpeg: the video stream is copied and the speech is padded or cut to exactly `frames / 24` seconds, so every engine gets the same audio. Without a voice there is no audio track.
- **Failures** name the cause: the motion service not answering ("The motion service (URL) did not answer: ... Check that it is running"), the service's own error (including "The render ran past its time limit of 300 s and was stopped."), or the Python renderer not being built.

### The callout plan (EXPLAINER-009)

`callout_plan.content` (Section 4.69) is `{"accent": {"colour": "#2EC4B6", "reason": "...", "note": null}, "callouts": [...]}`. `accent.colour` is `#RRGGBB`, upper case; `note` says why the default `#FFD60A` was stored instead of the model's colour (not a hex value, or a WCAG contrast ratio below 4.5 against the caption outline `#000000`), or is null. Each callout is:

```json
{ "id": "co_1", "type": "number", "role": "number", "enabled": true,
  "scene_id": "intro", "unit_id": "su_1", "phrase": "ten lakh rupees",
  "text": "10 lakh", "items": null, "sides": null,
  "estimated_start_s": 1.1, "warnings": [] }
```

- `type` is `emphasis`, `number`, `question`, `comparison`, `list` or `section_title`. `text` holds the text of every type but `list` and `comparison` (at most 32, 20, 48 and 32 characters for `emphasis`, `number`, `question` and `section_title`). A `list` has `items: [{"text", "phrase"}]` (2 or 3, at most 24 characters each) and `text` null. A `comparison` has `sides: [{"text", "phrase", "role"}]` (exactly 2, at most 24 characters each) and `role` null.
- `role` is `accent`, `number`, `negative` or `positive` (E-18). `accent` is the plan's colour; the others are amber, red and green.
- `scene_id` and `unit_id` name the speech unit (the unit ids are those of the scene's newest `speech_units` row). `phrase` is a rough phrase from that unit (E-15); it is never checked word for word. Where it does not match the unit's words well, the callout sits at the start of the unit and `warnings` says so.
- `enabled` is false for a callout the owner turned off. Only callouts that are on go to the render (E-17).
- `estimated_start_s` is the callout's place on the story's **estimated** timeline (each unit's `estimated_seconds` laid end to end, pauses not counted). It is only used for the display checks: EXPLAINER-010 places each callout exactly at Render.
- `warnings` never stop a plan. A `number` callout whose number is not said in its unit (digits or English number words, including "lakh" and "crore") has one.
- Ids are `co_1`, `co_2` ... in time order on a model version; a manual version keeps them. A manual version has the same callouts, units and phrases as the newest version before it, with the owner's text, type, role and `enabled`.

### `job.input` and `job.output` for a `select_shot_references` job (PHASE-033)

One job per shot. It belongs to a project, is `provider='llm'` with the restart rule `never_rerun` (a restart never repeats a paid call: the user presses **Select references** again), and is deduped by `shot_key` (`scene_id/shot_id`: two presses on one shot make one job, two shots run side by side). The input holds `shot_key`, `scene_id`, `shot_id`, `shot_definition_id`, `shot_definition` (the stored specification), `catalog` (every candidate picture as `services/reference_selection.CatalogPicture.as_dict` gives it) and `inputs` (what is written onto the manifest, D-3); the job adds `instructions_sha256`, `server_url`, `endpoint` and the exact `request`. The output is the shared record of `llm_call.Outcome` (`attempts`, `answer` as the checked selection, `answer_usable`, `content` null, `usage`) plus `scene_id`, `shot_id`, `version` (the manifest), `method` (`llm` or `deterministic`), `fallback_reason`, `pictures` and `seconds`. A job that ends with the fixed rule's choice is `succeeded`: the manifest says how it was chosen. It fails only when the fixed rule refuses too, with both reasons. Cancelling it stores nothing.

### `job.input` and `job.output` for a `story_pipeline` job (PHASE-030)

One job per press of **Run whole pipeline**. It belongs to a project, is `provider='local'` with the restart rule `resume` (the run keeps a marker, `provider_job_id = "pipeline"`, so the dispatcher calls its `poll` every tick and a restart carries on from the stored `output`), runs at most 5 at once across the app, and is created with the default dedupe (no key): while a run of the project is queued or running, a second press returns it. A run starts only when no other job of the project is queued or running. It writes **no story table of its own**: each tick it reads every stage's own state, in the order of the steps, and queues the jobs (or runs the inline step) that the stage's own per-target start function makes, so each row that appears is the one a press on that stage's button would have made.

Input:

```json
{ "requested": "story_pipeline",
  "pause_after": ["character_definitions", "shot_plans"],
  "confirm_overwrite": false,
  "scope": "all",
  "review_points": ["shot_plans"],
  "scenes": [],
  "remake_from": null }
```

`scenes` and `remake_from` (SCN-004): the ids of the scenes the run is limited to (in story order; empty is the whole story, and a run made before this phase has neither key), and the step whose targets in those scenes are made again once (only with scenes). A run of some scenes makes the music steps and `render` `skipped` and ends with the `scene_render` step, one scene render for each chosen scene.

`scope` (PHASE-040) is `all` (everything that is not up to date, including what was never made) or `out_of_date` (only what exists and is out of date, what those regenerations make necessary, and the render; the rest is left alone and counted in `left_alone`). `pause_after` is the keys of the steps to pause after, in the order of the steps (none by default). `review_points` (PHASE-041) is the project's review points as they were when the run started (a run made before this phase has none): `story_structure` (the three discoveries), `images` (`character_images`, `environment_definitions`), `scenes` (`scene_definitions`, `events`), `shot_plans` and `shots` (`shot_generation`). `confirm_overwrite` says the user allowed the run to replace what the AI would otherwise not touch: a character or environment mapped to an existing library item, hand-written relations that are out of date, and a hand-chosen narrator voice; the API refuses a start with 409 while there is such a target and this is false, and a run that meets one without consent stops there with a problem. The steps are `story_bible`, `character_discovery`, `environment_discovery`, `scene_discovery`, `links`, `relations`, `character_definitions`, `environment_definitions`, `character_images`, `voices`, `scene_definitions`, `events`, `music_bible`, `music_themes`, `resolution`, `scene_staging`, `environment_views`, `look_state_images`, `speech_units`, `speech_synthesis`, `shot_plans`, `shot_definitions`, `shot_continuity`, `references`, `generation_requests`, `prompts`, `shot_generation`, `scene_render` (SCN-004) and `render` (MUSIC-006 added `music_bible`; it waits for the events of every scene, and is done at once when `project.music_enabled` is off; MUSIC-007 added `music_themes`, which waits for `music_bible`, has one target for each theme of the Bible, and is done at once when music is off); `links`, `speech_units`, `references` and `generation_requests` run inline, with no job.

Output (a new object is stored on each save, so a read never sees half of it; the pipeline panel reads it through `GET /api/projects/{id}/story-pipeline`):

```json
{ "steps": { "story_bible": { "status": "done", "done": 1, "total": 1, "left_alone": 0 },
             "shot_plans": { "status": "running", "done": 2, "total": 4, "left_alone": 1 } },
  "tries": { "shot_plans": { "the_warning": 1 } },
  "errors": { "shot_plans": { "the_warning": "why the newest try failed" } },
  "job_ids": [41, 42],
  "problems": [ { "step": "shot_plans", "target": "the_warning", "label": "...",
                  "tries": 3, "message": "..." } ],
  "warnings": [ "..." ],
  "paused_at": null,
  "continued": ["character_definitions"],
  "review_at": null,
  "reviewed": ["shot_plans"],
  "rejected": { "shot_plans": ["scene:scene_2"] },
  "recheck": false,
  "made_in": { "shot_plans": ["scene_2"] },
  "scene_reviewed": { "shot_plans": ["scene_1"] },
  "scene_review_at": { "scene_2": "shot_plans" },
  "lanes": [ { "scene": "scene_1", "status": "going", "step": "shot_definitions",
               "review": null, "done": 9, "total": 17 } ],
  "answers_applied": 1 }
```

Scene lanes (SCN-010): the steps of the scene kind (`scene_definitions` to `scene_render`, except the story-wide ones) move scene by scene: a scene's targets of a step start as soon as the scenes it needs are done, without waiting for the other scenes. `made_in` is, by step, the ids of the scenes the run started work for (a scene that passes a review point without the run having made anything in it needs no review). `scene_reviewed` is, by review point held scene by scene (`scenes`, `staging`, `shot_plans`, `shots`), the scenes that passed it, and `scene_review_at` the scenes that wait at one now (each scene waits for its own review, and the others go on). `lanes` is the board's summary of each scene of the run, in story order: `status` is `waiting`, `going` (work in progress for it), `review`, `problem` (nothing is going on and a target it needs was reported) or `done`; `step` is the first lane step still open for it; `done` and `total` count the lane steps. `answers_applied` counts the entries of `job.input.scene_answers` (`[{ "scene": "scene_2", "rejected": { "shot_plans": ["scene:scene_2"] } }]`, appended by `POST .../story-pipeline/scene-review/{scene_id}`) the run has applied. A step that is not complete for every scene reads `running` (or `pending` when the run has made nothing in it yet). A run made before this phase has none of these keys and reads as having none.

`steps[key].status` is `pending`, `running`, `done`, `skipped` (the step was already complete when the run got to it and the run made nothing in it) or `failed`; `done` and `total` count targets (one for a step on the whole project) and leave out the `left_alone` targets of a run of scope `out_of_date` (a step whose targets are all left alone is complete). `tries` counts the jobs the run has given each target of a step, at most 3 (`MAX_TRIES`); the count lives only in the run, so a new run starts it again. `job_ids` is every job the run made, which **Stop** cancels while queued, together with the queued jobs of the project made after the run began. `paused_at` is the step the run is paused after (it makes no new job while this is set), and `continued` the steps the user has already pressed **Continue** after. Review points (PHASE-041): `review_at` is the review point the run waits at (it makes no new job while this is set, and a step that needs a step of a review point the user has not passed yet is held until then); `reviewed` the review points already passed (approved, or passed without a pause because the run made nothing in them); `rejected` the targets the user rejected, by step, to be made again (their `tries` and `errors` are cleared when they are rejected, so each gets its 3 tries again; the entry goes when the step is complete); `recheck` is true after any **Continue** and makes the next look read the steps that were complete again, so what was edited during the pause is seen. A run made before this phase has none of these four keys, and reads as having none. A run ends `succeeded` when the render is complete, and `failed` with the reason in `error` when nothing is in progress and a step is not complete.


### The story render (PHASE-028)

`story_render.inputs` is the **timeline**, frozen when Render was pressed (`TIMELINE_VERSION = 5` since FLOW-008, shown below with the additions of versions 2 to 5; the job reads it and nothing else, so what is stored is what was made):

```json
{ "version": 5, "fps": 24, "width": 1280, "height": 720, "total_frames": 228,
  "scenes": [ { "scene_id": "the_warning", "index": 1, "title": "The warning",
                "story_start_s": 0.0, "plan_id": 12, "plan_version": 2 } ],
  "shots": [ { "scene_id": "the_warning", "shot_id": "shot_1", "scene_index": 1,
               "start_ms": 0, "end_ms": 3000, "start_frame": 0, "frames": 72,
               "take_id": 101, "take_number": 1, "path": "1/....mp4",
               "source_frames": 72, "has_audio": true,
               "duck": [ [0.0, 2.0] ], "bed_duck": [] } ],
  "narration": [ { "scene_id": "the_warning", "unit_id": "n1", "audio_id": 7,
                   "path": "1/....wav", "start_ms": 0, "seconds": 2.0 } ],
  "music": { "placement_id": 7, "placement_version": 3, "ambience": true,
             "total_samples": 109440,
             "sounds": [ { "item_id": "cue_1", "cue_id": "cue_1", "lane": "score",
                           "kind": "score", "path": "1/....wav",
                           "start_sample": 0, "in_sample": 0, "length_samples": 109440,
                           "gain_db": 0.0,
                           "fade_in": { "samples": 48000, "shape": "equal_power" },
                           "fade_out": { "samples": 48000, "shape": "equal_power" },
                           "duck": [ [0.1, 2.6] ], "duck_db": -18.0,
                           "dips": [], "bumps": [] } ],
             "left_out": [ { "item_id": "cue_4", "reason": "ambience is off" } ] },
  "captions": { "burned": true,
                "style": { "layout": "landscape", "play_res_x": 1280, "play_res_y": 720,
                           "font_name": "Montserrat ExtraBold", "font_size": 47, "outline": 4.3,
                           "margin_v": 65, "margin_h": 128, "max_chars": 28,
                           "text_colour": "#FFFFFF", "outline_colour": "#000000",
                           "highlight_colour": "#FFD60A" },
                "groups": [ { "scene_id": "the_warning", "unit_id": "n1", "audio_id": 7,
                              "start_ms": 0, "end_ms": 900,
                              "words": [ { "text": "INTEREST", "start_ms": 0, "end_ms": 300,
                                           "raw": "Interest" },
                                         { "text": "RATES", "start_ms": 300, "end_ms": 900,
                                           "raw": "rates," } ] } ],
                "estimated_units": [ "n2 of scene 1" ] },
  "callouts": { "plan_id": 3, "plan_version": 2,
                "style": { "layout": "landscape", "play_res_x": 1280, "play_res_y": 720,
                           "font_name": "Montserrat ExtraBold", "box_colour": "#000000",
                           "box_transparency": 89, "fade_ms": 200, "slide_ms": 250,
                           "slide_px": 14 },
                "entries": [ { "id": "co_1", "type": "number", "start_ms": 1200,
                               "end_ms": 3200, "on_presenter": false, "at_unit_start": false,
                               "parts": [ { "text": "10 lakh", "start_ms": 1200, "x": 640,
                                            "y": 66, "font_size": 65, "border": 14,
                                            "colour": "#FFB000" } ] } ] },
  "master": { "target_lufs": -14.0, "true_peak_db": -1.0, "lra": 20.0 },
  "constants": { "shot_target_lufs": -16, "narration_target_lufs": -16, "max_boost_db": 6,
                 "duck_db": -12, "duck_ramp_s": 0.25, "duck_merge_gap_s": 1.0,
                 "music_duck_low_db": -18, "music_duck_medium_db": -10,
                 "music_duck_ramp_s": 0.4, "music_gap_release_s": 1.0,
                 "music_gap_hold_s": 4.0, "dip_db": -6, "dip_before_s": 0.15,
                 "dip_after_s": 0.5, "dip_ramp_s": 0.08, "swell_db": 4, "swell_ramp_s": 0.5,
                 "bed_shot_duck_db": 0, "bed_shot_ramp_s": 1.0, "master_lufs": -14,
                 "master_true_peak_db": -1, "master_lra": 20 },
  "warnings": [ { "code": "take_out_of_date", "scene_id": "...", "shot_id": "...",
                  "message": "..." } ] }
```

Frames follow one rule: a boundary in milliseconds becomes the frame `(ms * fps + 500) // 1000`, and a shot's `frames` is the difference of its two boundaries, so the shots add up to `total_frames` with no drift. A clip needs `ceil(frames * 24 / fps)` frames of its own (H3 clips are 24 fps). `duck` is the clip-local spans (seconds) under narration, merged when closer than `duck_merge_gap_s` unless a dialogue line lies in the gap. Only narration units are on the narration layer; dialogue stays in its clip. Warning codes: `take_out_of_date` (a selected take whose prompt is out of date, allowed), `take_without_sound` (its clip has no audio stream; it is rendered as silence). The `constants` are recorded so a later change to them does not change how an old render is read.

**What version 2 adds (MUSIC-012).** `music` is `null` for a render without music (music off, or a plan with nothing to place); otherwise it names the placement it came from (`placement_id`, `placement_version`), whether ambience is in (`ambience`), `total_samples` (the story's length at 48 kHz) and the `sounds` that are heard, each in samples with its file, the part of the file used (`in_sample`, `length_samples`), `gain_db` (the loudness match), both fades and, in seconds **inside the sound itself**, `duck` (with `duck_db`: the depth under narration and dialogue, from the cue's `mix.under_voice`), `dips` (-6 dB around a placed hit or point sound and a sound H3 makes) and `bumps` (a bed's +4 dB swell where the placement asked for one). `lane` is `score`, `bed` or `sounds`; the `sounds` lane is never ducked or dipped. `left_out` lists a placed sound that is not in the render, with the reason (ambience is off, or it lies outside the video). With ambience off, the lane `bed` and every `point` sound are left out. `shots[].bed_duck` is, in the shot's own seconds, where the clip's own sound is lowered under a bed (the bed's span minus dialogue; empty while `music_bed_shot_duck_db` is 0). `master` is the loudness the finished sound is brought to (the two settings, and the loudness range 20 LU).

**What version 3 adds (EXPLAINER-008).** `captions` is `null` for a story. For an explainer it is always there (CAP-001), whatever the caption mode, and holds a `burned` flag (`true`: the render draws the groups on the picture; `false`, mode `ytt`: they are only kept for the caption files; a track with no `burned` key is from before CAP-001 and reads as `true`) and the `style` (one per orientation, in pixels of the output: a taller output is `portrait`, with its captions above the area Shorts and Reels cover; the ASS play resolution is the output size) and the caption `groups` on the story's timeline, in milliseconds. A group is 2 to 4 words (fewer at a punctuation mark, a pause of 0.30 s or more, or the end of a speech, and never more than `max_chars` characters) of **one** speech, in upper case with the sentence punctuation removed; each word carries its own `start_ms` and `end_ms`, which are its time in the speech's file added to the speech's place on the timeline. A group stays up at least 0.4 s unless the next group starts sooner; a gap under 0.25 s inside one speech is closed; nothing is shown between speeches. Narration and dialogue speeches both have captions. `estimated_units` names the speeches that had no stored word timing, whose times were estimated for this render (one warning, `caption_timing_estimated`; a speech whose stored timing is itself `estimated` gives none). The job writes the groups as one ASS file with an event for every word (the group shown with that word coloured) and burns it into the picture in the final encode, with the font bundled in `app/assets/fonts` (Montserrat ExtraBold, SIL Open Font License, `app/assets/licenses`). The captions are part of the picture, so changing the project's `captions` setting makes an earlier render out of date.

**What version 4 adds (EXPLAINER-010).** `callouts` is `null` for a story and for an explainer with `callouts` off. Otherwise it names the callout plan it was made from (`plan_id`, `plan_version`; the render is refused without the current plan, and a newer plan makes it out of date), holds the `style` (the output size, the box colour and its ASS transparency, and the fade and slide timings) and the `entries`: every callout that is turned on, except one left out with a warning. Each entry has its `start_ms` and `end_ms` on the story's timeline (from where its phrase is spoken, found among the unit's timed words; it stays up at least 2 s or until its unit ends, a `section_title` for 2.5 s, and is cut 150 ms before the next callout; `at_unit_start` is true when a phrase was not found and the callout starts with its unit). `on_presenter` is true when the shot under its start has a line of dialogue (landscape callouts go to the side of the picture then). `parts` are the lines of text, each in a box of its own, laid out in pixels (`x` the middle, `y` the top of the text) and measured with the bundled font so that nothing is wider than its zone or overlaps another part; each has the `start_ms` it appears at (the items of a `list` and the sides of a `comparison` have their own) and the `colour` of its role (`number` amber `#FFB000`, `negative` `#FF4D4D`, `positive` `#2ED573`, `accent` the plan's accent). While a `section_title` shows the captions are hidden, and the caption `highlight_colour` is the plan's accent. The job writes the captions and the callouts as one ASS file (callouts on layer 1). Warning codes added: `callout_at_unit_start` and `callout_dropped` (a callout that would overlap another, or has no place in the video, is left out).

**What version 5 adds (FLOW-008).** `voice` is `null` for a story and for a `lines` explainer, whose timeline is otherwise unchanged (every shot also has `voice: null` and `voice_window: null`, and `constants.voice_fade_s` is 0.05). For a continuous explainer it is `{ "takes": [ { scene_id, audio_id, path, seconds, start_ms, pieces } ] }`: one entry per scene, with the take placed at the scene's start plus the lead-in. `pieces` are the parts of the take that are heard, in 48 kHz samples: `in_sample` (where in the take), `start_sample` (where on the story's timeline), `length_samples`, `fade_in_samples` and `fade_out_samples`. A take with no shot on `clip` is one piece with no fades; a shot on `clip` cuts the take around its span, and the pieces on both sides reach 50 ms into it, fading, while the clip's own sound fades the other way. With a `voice` layer the narration layer is empty (the two never exist together). A presenter shot has `voice` `"take"` (its clip's sound is dropped) or `"clip"` (with `voice_window` = `{start_s, end_s}`, the span inside the take, used to match the clip's loudness to the take's). Captions, callouts, the ducking of B-roll sound and the music's speech spans are all made from the units' spans in the take; callouts treat a presenter shot as having dialogue.

**The music of a continuous explainer (EXM-005).** No new version: the timeline stays 6, and a story's and a `lines` explainer's timeline is byte for byte as before. For a continuous explainer with music, `music.sounds[].duck_db` is `constants.explainer_music_duck_db` (-22 by default) for every score sound, whatever the cue's `mix.under_voice`, and `duck` holds the lowered stretches: speech spans merged when closer than `constants.explainer_music_hold_gap_s` (4.0), so the music never rises between ordinary sentences. A sound whose cue has `posts` (the music plan's `cues[].posts`, EXM-004) has one optional key: `rises`, a list of `{ "windows": [[start_s, end_s]], "db", "ramp_s" }` in the sound's own seconds, one for the pause of each post. The pause is the post's span with the render's own speech spans taken out, kept only where the music is still lowered (a gap of 4 s or more is already released, so no rise there), and drawn in by `ramp_s` (`constants.explainer_music_post_ramp_s`, 0.15, or half the pause when it is shorter). The sound is raised by `db` (`constants.explainer_music_post_rise_db`, 8) inside the window with the same linear ramps as a bed's swell. A sound with no rise has no `rises` key, and a render that reads a timeline without it renders as before. `constants` of such a render also holds the four `explainer_music_*` values, and changing either setting makes it out of date and nothing else.

`story_render.levels`:

```json
{ "shots": [ { "scene_id": "the_warning", "shot_id": "shot_1", "take_id": 101,
               "sound": "clip", "loudness_lufs": -28.8, "gain_db": 6.0 } ],
  "narration": { "units": 2, "loudness_lufs": -23.6, "gain_db": 6.0 },
  "voice": null,
  "music": { "placement_id": 7, "placement_version": 3, "ambience": true, "sounds": 7,
             "left_out": 0, "lanes": { "bed": 2, "score": 4, "sounds": 1 } },
  "master": { "target_lufs": -14.0, "true_peak_db": -1.0, "premaster_lufs": -26.5,
              "premaster_true_peak_dbtp": -18.6, "normalized": true, "final_lufs": -13.8,
              "final_true_peak_dbtp": -6.2, "notes": [] } }
```

`sound` is `"clip"`, `"none in the clip"`, and in a continuous explainer `"dropped (the take is the voice)"` or `"clip voice"` (no audio stream: `loudness_lufs` and `gain_db` are then `null` and the shot is silent in the render); levels are rounded to 0.1. The gain brings the measured integrated loudness toward the target, a boost is never more than `max_boost_db`. `voice` (FLOW-008) is `null` unless the timeline has a voice layer, then one entry per scene: `scene_id`, `audio_id`, the take's `loudness_lufs` and `gain_db` and its number of `pieces`. `music` (MUSIC-012) is `null` for a render without music; `lanes` counts the sounds of each layer that was made. `master` records the finished sound: the pre-master's loudness and true peak, whether it was brought to the target (`normalized` is false when the sound was too quiet or too short to measure, and it was then left as it was), and the loudness and true peak of the finished file as measured afterwards. A miss (more than 1 LU from the target, or a true peak more than 0.1 dB above the ceiling) is a sentence in `notes`, not a failure of the render. A version 1 render has neither `music` nor `master`.

**Scene edges and changed scenes (SCN-013).** A shot entry of the timeline may carry `sound_fade_in_s` (the first shot of a scene) and `sound_fade_out_s` (its last shot), in seconds; stage 1 uses them in place of the usual 20 ms fade at that end of the clip's sound (each at most half of the sound). `GET .../story-renders` returns `changed_scenes`: for the newest render, one entry per scene whose newest scene render differs (`scene_id`, `scene_index`, `title`, `has_scene_render`, `reasons`), and one with `has_scene_render` false and no reasons for a scene with no scene render. It compares the plan (`plan_id`), each shot's take, graphic, placeholder, voice and length, and the narration's `audio_id`s, between the two frozen timelines. Music, captions, callouts and the mix are not compared. It is empty when there is no render.

### `job.input` and `job.output` for a `render_story` job (PHASE-028)

One job per render. It belongs to a project, is `provider='local'` with the restart rule `start_again` (a render interrupted by a restart is started again from the frozen timeline), runs one at a time (its own pool, the job type), and is created with the default dedupe (no key): while a `render_story` job of the project is queued or running, a second press returns it. Input: `{ "requested": "render_story", "timeline": { ... } }` (the shape above). Phases: checking the clips, measuring levels, placing the narration, placing the music layers (only with music), placing the sound effects (only for a project with them, EXM-007), trimming shot *i* of *n*, drawing the transitions (only for a timeline with them, TRN-002), mixing the sound, measuring the mix, writing the captions and callouts (only with burned captions or callouts), joining the shots and encoding the video, checking the video, measuring the finished sound, saving. The sound is made in three steps: the shots' sound, the narration and the music layers are mixed into a 32-bit float **pre-master** (with no music this is exactly the mix the render made before MUSIC-012); the first pass of `loudnorm` measures it; the second pass, linear when the sound allows it, brings it to `render_loudness_lufs` with a true-peak ceiling of `render_true_peak_db`, and the video is encoded with it. This normalization applies to **every** render, with or without music. A queued job whose timeline is not the current version fails with "Render again". Output: `final` (`frame_count`, `fps`, `width`, `height`, `duration_s`, `size_bytes`, `audio`), `levels` (as above), `captions` (`null`, or `{layout, burned, groups, words}`), `ffmpeg_version`, `video` and `audio` (the encoder settings), `seconds` (`trim`, `join`) and `render_number`. The check before saving fails the job when the frame count, size or fps differs from the timeline, there is no audio, or the video or sound is more than one frame longer or shorter than the timeline.

### The scene render (SCN-003)

`scene_render.inputs` is the story render's timeline (`TIMELINE_VERSION` stays 5), built by `story_render_plan.build_scene_plan` for one scene and then shifted so that **the scene starts at frame 0**: `scenes` has the one scene, every shot's `start_frame`, every narration entry's `start_ms` and `start_sample`, and every music placement are relative to the scene's start. The scene's start in the full story is the frame the full render would give it (`story_start_s` of the scene), so a shot has the same length in both and a scene render equals the slice of a full render. Two optional keys are new; a story render never has them and every reader uses `.get`:

- `shots[].placeholder`: `{ "reason", "position", "shot_count", "description", "seconds" }` on a shot that has no selected clip, a missing clip or graphic file, or no graphic. `reason` is one of "No clip yet", "Clip file missing", "No graphic yet", "Graphic file missing". Such a shot has `take_id: null`, `take_number: null` and `has_audio: false`, like a graphic shot, and no `graphic` key.
- `narration.entries[].stand_in: true` on a line of dialogue whose shots are **all** placeholders: it is played from its own speech file, so the scene can be heard. A line shared with at least one real clip is not played (the clip carries it) and is a `dialogue_not_heard` warning.

`music` is the music placement clipped to the scene's window, with 0.5 s linear fades at the cut edges (constant `SCENE_MUSIC_FADE_S`). It is the current final placement when there is one (`render_music.gate`). Without one it is a **provisional placement** (SCN-011, `render_music.scene_gate`), worked out when the render is started and never stored as a row: `music_placement.place_provisional` places the music on the story's timing (`story_render_plan.build_timing_plan`, a shot with no clip or a clip too short stands as a placeholder of its planned length, so every second is the one the full render will have), reuses the choices of the newest final placement and asks no model. When neither can be used, the render has no music and `job.input.no_music_reason` says why.

A provisional placement has one more optional key in the timeline: `music.provisional`, the `inputs` it was made from, in the shape of `music_placement.inputs` with two differences: `timing_sha256` (the shots' frames, the narration and every speech unit's span, **without** the selected takes) replaces `timeline_sha256`, and `"provisional": true` is added. Its `placement_id` and `placement_version` are 0. A reader of `scene_render.inputs` uses `.get`; a final placement and every story render have no such key. The render is out of date when a final placement is current now, when music cannot be placed now (with the reason), when any of these inputs differ from what a provisional placement would be made from now, or when the ambience switch or a mix setting changed; a clip arriving later does not make it out of date. Warnings are those of the story render plus `shot_placeholder`, `dialogue_not_heard` and `scene_start_unknown` (a scene before this one has no shot plan, so this scene's place in the story is unknown: the render starts it at 0 and has no music).

`job.input` of a `render_scene` job: `{ "requested": "...", "scene_id": "the_warning", "timeline": { ... }, "no_music_reason": null }`. `job.output`: the story render's output plus `scene_id` and `placeholders` (their count). The handler is `RenderSceneHandler`, a subclass of `RenderStoryHandler` (`allows_placeholders=True`), so the clip trimming, the narration, the music mix and the loudness step are the same code as the full render.

### YouTube publishing columns (`YouTubeChannel`, `YouTubeDraft`, `YouTubeUpload`)

`youtube_channel.scopes` is a list of the scope addresses Google granted, for example `["https://www.googleapis.com/auth/youtube.force-ssl"]`. The app asks for that one scope only: it covers `channels.list`, `videos.insert`, `videos.list`, `thumbnails.set` and `captions.insert`.

`youtube_draft.inputs` (written by YT-003): `{"story_bible": {"id": 7, "version": 3}, "script_sha256": "<sha256>", "scenes": {"id": 5, "version": 2} | null, "evidence_review": {"id": 3, "version": 2} | null (EVD-017; absent in older versions), "render_id": 14 | "render_job_id": 31, "started_at_render"?: true, "feedback"?: {...}, "edited_from"?: {"id": 21, "version": 2}}`. Exactly one of `render_id` (a finished render; also the `youtube_draft.render_id` column) and `render_job_id` (YTF-004: the `render_story` job still being made when the draft was started; the column is NULL) is present; a draft is for render R when it recorded R's id or R's `job_id`, and one whose job has no render (it failed or was cancelled) is shown as written for a render that was not made. `started_at_render` is true only for a draft started by pressing Render. `feedback` is the owner's note and the draft it was about (an AI version written with a note). `edited_from` is on a manual version only: the version the owner edited. A manual version copies the other keys of the version it was made from (not `started_at_render`) and takes the `render_id`, or the `render_job_id` when the render being made is the one shown, of the render being published. A draft is out of date when the Story Bible (a newer version than `story_bible`), the script (`script_sha256`) or the scene discovery changed since, or when its `render_id` is not the render being published; this is worked out on read and never stored.

`youtube_draft.content` (YT-003, changed by YTF-002): `{"title": "...", "description": "...", "hashtags": ["one", "two", "three"], "tags": ["search phrase", "another"]}`. `hashtags` are lowercase words without `#` (letters, digits and underscores), 3 to 5 from the model and 0 to 5 from the owner's edit; the code lowercases them when it checks them and appends them to the end of the description when it is sent. `tags` are search tags: each is trimmed with its spaces collapsed, not empty, without `<`, `>` or a comma, at most 100 characters (an assumption: Google gives no limit per tag), and not a repeat of another ignoring case; there are 5 to 15 from the model with at most 400 characters in all, and any number (0 included) from the owner's edit with at most 500 in all, by YouTube's count (every character, one comma between each two tags, and two more for a tag that contains a space). The title is at most 100 characters without `<` or `>`, and the description with its hashtags is at most 5,000 bytes of UTF-8. A version made before YTF-002 may also hold `made_for_kids` and `synthetic_media` (`{"value": bool, "reason": "..."}`, the model's old suggestions) and no `tags`: they are ignored, the API shows its hashtags lowercase and `tags` as `[]`, and the next manual version is stored without them. The declarations are answered in the panel (defaults No and Yes) and recorded only in `youtube_upload.sent`.

`write_youtube_draft` (YT-003). `job.input`: `{"render_id": 14 (or "render_job_id": 31 for a draft started with its render, YTF-004: then `context.duration_s`, the shape and `is_short` come from that job's frozen timeline), "context": {"video": {title, subject_and_format, tone, visual_style, how_the_presenter_speaks}, "kind": "story", "orientation": "landscape", "duration_s": 90, "is_short": false, "people": ["Asha"], "scenes": ["..."], "script": "the whole script"}, "sources" (EVD-017, optional, read as [] when missing): [{"claim": "the words of the script", "pieces": [{"publisher", "title", "published", "page", "pdf", "relation", "url", "archive_url"}]}], "saved_inputs": {the `youtube_draft.inputs` the version will carry}, "feedback"?: {...}}`, plus `server_url`, `endpoint` and `calls_sent.draft` (`{instructions_sha256, request}`) written by the handler. `job.output`: `{"calls": {"draft": {...the attempts...}}, "usage": {...}, "youtube_draft_id": 21, "version": 2, "seconds": 41.0}`. The model is the Story role; one call, at most 2 attempts.

`write_thumbnail_concepts` (YTF-006). `job.input`: `{"context": {"video": {title, subject_and_format, tone, visual_style, how_the_presenter_speaks}, "orientation": "portrait", "youtube_title": "the newest draft's title" | null (absent before the click hooks), "scenes": ["..."], "people": [{id, name, looks: [{slug, description}]}], "places": [{id, name}], "script": "the whole script"}, "looks_of": {"presenter": ["default", "navy-blazer"]}, "place_ids": ["kitchen"], "saved_inputs": {the `thumbnail_concepts.inputs` the version will carry}, "feedback"?: {...}, "then_picture"?: {"chosen_before": 4 | null}}`, plus `server_url`, `endpoint` and `calls_sent.hooks` and `calls_sent.concepts` (each `{instructions_sha256, request}`; the requests hold text only, the second is written once the first has answered) written by the handler. `job.output`: `{"calls": {"hooks": {...the attempts...}, "concepts": {...the attempts...}}, "usage": {...the sum of both calls...}, "thumbnail_concepts_id": 7, "version": 3, "seconds": 90.0}`. The model is the Story role; two calls, each with at most 2 attempts. A job made before the click hooks has only `calls.concepts`. A job made before YTF-006 has `render_id` and no `place_ids`; it is read as having no places.

The thumbnail follow-up markers (YT-003). `write_thumbnail_concepts.input.then_picture`: `{"chosen_before": 4 | null}`, present when the Publish panel asked for the concepts; once the concepts are stored the job starts the pictures of every idea that has none (YTF-003; only the first idea before that). `lab_image.input.choose_when_ready`: `{"chosen_before": 4 | null}`, present on each of those pictures' jobs (up to four, with the same value); the first picture to finish becomes the chosen thumbnail, and the others do not, since a thumbnail is chosen then; a picture becomes the chosen thumbnail only if the chosen thumbnail is still `chosen_before` (a choice the owner made meanwhile is kept). `chosen_before` is the id of the chosen `thumbnails` row when Publish was pressed.

`youtube_upload.sent` (YT-004): `{"channel": {"row_id": 1, "channel_id": "UC...", "title": "..."}, "title": "...", "description": "... with the hashtags", "hashtags": ["one", "two"], "tags": ["search phrase"], "privacy": "private", "made_for_kids": false, "synthetic_media": true, "default_language": "en", "default_audio_language": "en", "notify_subscribers": true, "captions": false, "thumbnail": {"id": 5, "path": "...", "sha256": "..."}, "render": {"id": 14, "number": 2, "path": "...", "size_bytes": 123456, "sha256": "..."}}`. `description` is exactly the text sent to YouTube (the description, an empty line, then the hashtags on one line). `thumbnail.sha256` is taken when Upload is pressed (a thumbnail row has no hash of its own). `captions` is what the owner asked for; the captions are sent from YT-005 on. `hashtags` are lowercase and `tags` is the list sent as `snippet.tags` (YTF-002); a snapshot made before it has no `tags` key and sent none, and `tags` is left out of the `videos.insert` body when it is empty.

`youtube_upload.thumbnail_result` and `captions_result` (YT-005): `{"status": "done" | "skipped" | "failed", "message": null | "a sentence", "at": "2026-11-12T10:00:00+00:00"}`; the thumbnail's also has `"thumbnail_id": 5`, `"sha256": "..."` and `"from_snapshot": true` (the thumbnail file recorded in `sent` when it still exists with its recorded hash; `false` when it had changed and the project's chosen thumbnail was sent instead, in which case `thumbnail_id` and `sha256` are the chosen one's). `message` is the sentence for a failed step (it holds YouTube's HTTP status and reason code, never its text) and the reason for a skipped one (captions not ticked). A step with no result has not run. A failed step never fails the upload, and a `done` or `skipped` step is never done again.

YTF-001: a result written by Send captions now / Set the thumbnail again also has `"later": true` (whether the step worked or failed; absent otherwise). A later thumbnail is always the project's chosen thumbnail at that moment (`from_snapshot` is `false`, `thumbnail_id` and `sha256` are the chosen one's). A later captions result is written even when `sent.captions` is `false`, and `sent` is never changed. A 409 `captionExists` (a track with the same language and name is already on the video) is stored as `{"status": "done", "message": "The video already has an English caption track named English."}`, for the normal captions step as well. A 429 `uploadRateLimitExceeded` (or any 429) on the thumbnail is stored as `failed` with "YouTube says this channel changed thumbnails too often. Try again later."

The two job types: `write_youtube_draft` (YT-003) is a paid language-model call with the rules of `jobs/llm_call.py`, `provider='llm'`, restart rule `never_rerun`; `publish_youtube` (YT-004) is `provider='local'`, restart rule `start_again`, one running at a time, and continues from the first step not done (a stored `video_id` means the video is never sent twice). The `write_youtube_draft` shapes are above; those of `publish_youtube` follow.

`publish_youtube` (YT-004). `job.input`: `{"upload_id": 7, "target": "<render id>:<channel row id>", "waiting_since"?: 1794500000.0, "next_check_at"?: 1794500030.0, "steps"?: ["thumbnail"], "later"?: true}`. `steps` (YT-005) is set by a Try again on one failed step (`thumbnail` or `captions`) and limits the job to those steps; without it the job does every step that has no result. `later` (YTF-001) is set together with `steps` by Send captions now / Set the thumbnail again, and by a Try again on a step whose failed result has `later`: the step is done whatever its last result was and its result is stored with `later: true`. `target` is the dedupe key. `waiting_since` and `next_check_at` are clock times (seconds since 1970, so they survive a restart) that the job writes while it waits for YouTube to process the video: it is queued again between two checks, 30 seconds apart, and a start before `next_check_at` queues it again without asking Google; after 30 minutes it records `gave_up`. The job counts the video as processed only when `uploadStatus` is `processed` and `processingStatus` is `succeeded` (YTF-001); `processingStatus` `failed` or `terminated` fails the upload with "YouTube could not process the video (reason)." `job.output` (when it succeeds): `{"video_id": "...", "processing": "processed" | "gave_up"}`. The upload's bytes sent are kept in memory only (`live_status`), never in the database. A job that fails writes the same sentence to `job.error` and `youtube_upload.error`.


### The evidence layer (EVD-001)

Migration `0098`. Only `evidence_claim_list` is written so far (EVD-002; `words_changed` is not stored, see the Update entry); the phase that writes each of the others may add keys and says so in its notes. The contracts of the files in the round folder (`claims.json`, `result.json`) are in `Evidence_layer_implementation_phases.md` §4.4 and §4.5.

`evidence_claim_list.inputs`: `{"script_sha256": "<hash of project.script_text>", "based_on_version": 3 | null}`. `content`: `{"next_id": 4, "claims": [{"id": "c1", "origin": "owner" | "glm", "start": 120, "end": 151, "text": "the exact words", "hint": "" , "kind_hint": "number" | "quote" | "statement" | "event" | "other", "want": "evidence" | "soundbite", "speaker": null | "Jensen Huang", "reason": "" , "kept": true | false | null}]}`. `start` and `end` are code-point positions in `script_text` (end not included), as for the graphic suggestions. `id` is `c<n>` from `next_id`, never reused, and a claim keeps its id while its words are unchanged. `origin` `owner` has `reason` empty and `kept` true; `origin` `glm` has the model's reason, and `kept` is null until the owner keeps (true) or drops (false) it. `want` and `speaker` (SB-001): `want` is `evidence` unless the owner chose a sound bite, and `speaker` is null unless `want` is `soundbite`, when it is the owner's name for who says the quote (one line, at most 100 characters). A claim stored before migration `0100` has neither key and reads as `evidence` with `speaker` null.

`evidence_round.brief`: the `claims.json` of §4.4, with `round_id` `r<round_no>`. **Version 2 (SB-001)** is written when any claim that counts is a sound bite: every entry then also has `"want"` and `"speaker"` after `kind_hint`. Otherwise the brief is version 1, with no such keys, exactly as before. The round is out of date when the claims that count now differ from the brief's in `id`, `origin`, `text`, `sentence`, `hint`, `kind_hint`, `want` or `speaker` (a version 1 entry reads `want` and `speaker` as null, so turning the last sound bite back to evidence also makes the round out of date).

`evidence_import.results`: `{"c1": {"status": "found" | "partial" | "not_found" | "contradicted" | "blocked" | null, "summary": "", "attempts": [{"what": "", "outcome": ""}], "problems": ["a sentence"], "warnings": ["a sentence"]}}`, one entry for each claim of the round's brief, in the brief's order. `status` is null for a claim with no usable `result.json`: with `problems` empty there is no `result.json` at all, otherwise it exists and cannot be used (a link, not JSON, the wrong schema, round or claim, no status or summary set). `problems` are the claim-level problems (a status that does not fit its evidence, a link in the claim folder, too many pieces); `warnings` are for example "The status is found but no evidence supports the claim." and "No piece of evidence for this claim passed the checks." `summary` and `attempts` are the agent's words, kept as text. `report`: `{"claims": 6, "by_status": {"found": 4, "not_found": 1, "no_result": 1, "invalid": 0}, "items": 7, "usable_items": 6}`: `no_result` counts claims with no `result.json`, `invalid` those whose `result.json` cannot be used; only counts above zero are written.

`evidence_item.source`: the `source` object of §4.5 tidied (keys `url`, `final_url`, `publisher`, `title`, `author`, `published`, `retrieved_at`, `archive_url`; NULL when it did not pass check 1). `capture`: `{"tool", "tool_version", "image_px": [w, h], "context_box": [x, y, w, h] | null, "page": 1 | null, "viewport": {...} | null, "render_scale": 8.0 | null, "rects": [[x, y, w, h], ...]}`, set only for a usable item; the agent's file names and the `sha256` map are not kept: the paths of the stored files and their hashes are in the columns (EV-7). `checks`: `{"shape": {"ok": true}, "files": {"ok": false, "reason": "a sentence"}, "quote": {...}, "rects": {...}}`, plus `"duplicate"` when a piece is the same evidence as an earlier one of its claim (then it is not usable). `warnings`: `[{"code": "number_not_in_quote", "message": "a sentence"}]`; `evidence_id` is the agent's id, or `?<position>` when it was not valid or was used twice. **A `video` piece (migration `0100`; written by SB-006)**: `heard_words` is `{"text": "the words as Parakeet wrote them", "words": [{"text", "start", "end"}], "match": {"first", "last", "percent", "missing", "extra", "diff": [{"op": "replace"|"delete"|"insert", "script", "heard"}]} | null}` with times in seconds from the start of the downloaded window (`first` and `last` are positions in `words` of the stretch that best matches the claim's words; `match` is null when nothing was heard); `fidelity` is `exact`, `near`, `paraphrase` or `mismatch` (all four are stored and the piece stays usable; SB-007 will refuse to accept the last two); `proposed_trim` is `{"in_s": 1.12, "out_s": 7.4, "in_clean": true, "out_clean": true}` in the same seconds (`*_clean` false when no quiet gap was found at that edge), or null when nothing was heard; `flags` is `[{"code": "turn_after", "message": "a sentence"}]` with the codes `no_speech`, `turn_after`, `reported_speech`, `hypothetical`, `laughter`, `date_missing`, `date_after_upload`, `channel_not_publisher`, `length`, `sensitive_context` and `admission_words`, each of which the owner must acknowledge before accepting; the captions' plain text is in `text_path`.

`evidence_review.content`: `{"claims": [{"claim_id": "c1", "items": [{"item_key": "<key>", "verdict": "accepted" | "rejected"}], "shown": ["<item_key>"], "no_proof_on_screen": false}]}`. `shown` lists the accepted items to show, in the owner's order. One entry for each claim of the round's brief, in the brief's order. `items` lists only the **usable** pieces that have a verdict, in the import's order; a piece that is not usable never has one. `evidence_review.inputs`: `{"import_id": 4}`. **Sound bites (SB-001 documents the shape; SB-007 writes it):** an entry of `items` for an **accepted** `video` piece of a sound bite claim also carries `"soundbite": {"first_word", "last_word", "in_s", "out_s", "in_clean", "out_clean", "speaker", "role", "venue", "recorded" (YYYY-MM-DD), "acknowledged_flags": ["<code>"], "rights_note", "music_drop"}` (always all thirteen fields, in this order): `first_word` and `last_word` are the positions in `evidence_item.heard_words.words` of the first and last word of the clip (the owner moves them word by word); `in_s` and `out_s` are the cut in seconds from the start of the downloaded window, **found by the app in the clip's audio from those two words** (the browser never sends times), with `in_clean` and `out_clean` saying whether each edge is in a quiet gap; `speaker`, `role` and `venue` are the lower third's lines; `recorded` is the recording date the owner confirmed; `acknowledged_flags` are the flag codes ticked (only the asked-for ones, see `evidence_review.check_clip`); `rights_note` is the one-line note on why the clip was used, written by the app (`evidence_review.clip_note`, SB-017: channel, length of the excerpt, licence and match of the words; empty in decisions stored before SB-017 and not required); `music_drop` is `false` unless the owner switches the music off under the bite (SB-009). A rejected clip, a clip of a claim that is not a sound bite (context only) and every web or pdf piece have no `soundbite` object, and entries without one are byte for byte as before. At most one clip is in `shown` per claim and then nothing else; a context video is never in `shown`. An accepted clip whose object is missing, malformed or no longer fits its heard words reads as undecided again. No column is needed.

`evidence_clip.inputs` (EVD-008, for a preview): `{"items": ["<item_key>"], "item_ids": [12], "orientation": "landscape", "length_s": 6.0, "width": 1920, "height": 1080, "fps": 24, "frames": 144, "accent": "#FFD60A", "accent_source": "graphic_theme" | "callout_plan" | "default", "clip_version": 1}`; EVD-009 adds the keys of a shot clip (its `length_s` is the shot's). `width`, `height`, `fps`, `frames`, `accent` and `clip_version` are the keys a preview is compared by to tell whether it is out of date. `metrics`: `{"engine": "evidence_clip", "composition": "Evidence", "text_height_px": 54.0, "min_text_height_px": 37.8, "zoom": 1.07, "picture_bytes": 2415870, "context_sent": false, "render_s": 11.2, "job_s": 14.0, "size_bytes": 410233, "frames": 144, "width": 1920, "height": 1080, "fps": 24, "codec": "h264", "pix_fmt": "yuv420p", "checks": {...}, "encoding": {...}, "versions": {...}}`; `warnings`: `[{"code": "small_text", "message": "a sentence"}]` (only `small_text`, when `text_height_px` is below `min_text_height_px`). CNT-003: a follow-on shot clip's `inputs` also has `follows` (`{lead_shot_id, partner_item_key, source}`, compared like `layout`), its `items` and `item_ids` name the partner second, and its `metrics` has `"follow": true` (see the CNT-003 update at the top).

The four job types: `suggest_evidence_claims` (EVD-002) is a paid language-model call with the rules of `jobs/llm_call.py`, `provider='llm'`, restart rule `never_rerun`. `write_evidence_brief` (EVD-003), `import_evidence` (EVD-006) and `render_evidence_clip` (EVD-008, EVD-009) are `provider='local'` with restart rule `start_again`. `suggest_evidence_claims` (EVD-002), `write_evidence_brief` (EVD-003) and `import_evidence` (EVD-006) have their handlers (below); `render_evidence_clip` has its handler too (EVD-008, below; EVD-009 uses it for shot clips). **A fifth, `transcribe_evidence_clip` (SB-001, migration `0100`)**, transcribes the audio of one `video` piece with Parakeet (`provider='gpu'`, like `time_speech_words`); it is registered in the CHECK and the API's job types and has its handler since SB-006 (`jobs/transcribe_evidence_clip.py`): `provider='gpu'`, restart rule `resume`, input `{requested, evidence_item_id}`, output `{evidence_item_id, processing_time, reused, fidelity, words, flags}`; the result is written on the item in the transaction that finishes the job (see the SB-006 update at the top).

The five footage job types (FTG-001, migration `0106`) are registered in the `job.type` CHECK and in the API's job types, and have **no handler yet** (each phase adds its own): `suggest_footage_marks` (FTG-002) is a paid language-model call with the rules of `jobs/llm_call.py`, `provider='llm'`, restart rule `never_rerun`, on the story model. `write_footage_brief` (FTG-007), `import_footage` (FTG-011), `prepare_footage_file` (FTG-003; makes the stored H.264 copy without sound, its strip and its cut times from an owner's video) and `render_footage_clip` (FTG-005; the motion service for an image, a page or a PDF, FFmpeg for a video) are `provider='local'` with restart rule `start_again`.

### `job.input` and `job.output` for a `suggest_evidence_claims` job (EVD-002)

One job per press of **Ask GLM for more claims** (or per pipeline run that finds GLM never answered). It belongs to a project, is `provider='llm'` with the restart rule `never_rerun`, on the **story model**, and is deduped per project (a press while one waits or runs returns that job). While it waits or runs, the owner's changes to the claims are refused with 409. `input` is a copy of everything the job needs, taken when it was queued: `script` (the saved story), `script_sha256`, `claims` (the claims as they stood in the story, each with `words_changed`) and `based_on_version` (the claim list version they are, or null). When the job starts, `server_url`, `endpoint` and `calls_sent.claims` (`instructions_sha256` and the exact `request`) are added. There is **one call**, with the shared at-most-two-attempts rule of `jobs/llm_call.py`: an answer without a `claims` list, a claim without a `phrase` or a `reason`, or one cut off at the token limit, is sent back once with the reason. The model answers `{"claims": [{"phrase", "kind_hint", "reason"}]}`; it never gives positions. Code then finds each phrase in the story (spaces and line breaks count alike, the range is moved out to whole words) and leaves out a phrase that is not in the story, is over 300 characters, repeats words that are already marked, were dropped by the owner or are proposed twice, or can only be placed over a claim that counts. There is no limit on how many proposals are kept. The new version keeps every claim the owner decided on and replaces only the proposals the owner had not decided on (a proposal with the same words and place keeps its id). `output` is `{"calls": {"claims": {...attempts...}}, "usage": {...}, "claim_list_id", "version", "proposed", "dropped": [{"phrase", "why"}], "seconds"}`. A successful job saves its row and finishes in **one transaction**. When the story, or the claim list, is no longer what the job started from, nothing is saved and the job fails ("Ask again"). Nothing paid starts by itself except the pipeline step's single first call: otherwise it starts only from `POST /api/projects/{id}/evidence-claims/suggest`, and only for a continuous explainer with `evidence` on (422 otherwise).

### `job.input` and `job.output` for a `render_evidence_clip` job (EVD-008)

One job per press of **Preview video** on an accepted piece of evidence. It belongs to a project, is `provider='local'` with the restart rule `start_again`, calls no model and costs nothing, and is deduped per piece (a press while one waits or runs returns that job). `input` is `{"evidence_clip_id": 5, "preview_item_id": 12}`: the clip row made with the job (everything the render needs is read from it and from the `evidence_item` when the job runs) and the piece's id, the dedupe key. The number of renders at the same time is the Graphics lab's "maximum parallel renders" setting. The job plans the layout from the stored capture, asks the motion service (`/evidence-renders`, the stored PNG and, only when the camera ever looks outside the screenshot, the part of the context image that is on screen, both as base64 in the request), downloads the video and checks it with `ffprobe` against the planned size, frame rate, frame count, codec (H.264) and pixel format (`yuv420p`); a difference fails the job and the file is not kept. It then stores the video under `media/<project_id>/` and, in **one transaction**, saves the clip's columns and finishes the job. A job cancelled meanwhile leaves the clip alone. `output` is `{"path": "1/9c2e....mp4", "size_bytes": 410233, "metrics": {...as stored on the clip...}, "warnings": [...], "evidence_clip_id": 5}`. Failures say what happened in one sentence (the motion service did not answer, the render failed, the video is not what was asked for, the pictures are over 30 MB). After a restart the job runs again from the start. Logs hold the job id, the clip and the sizes, never the quote. For a shot clip (EVD-009) `input` is `{"evidence_clip_id": 5, "shot_clip_ref": "scene_2/shot_4"}` and the render draws the stored `inputs.frames` exactly.

### `job.input` and `job.output` for a `write_evidence_brief` job (EVD-003)

One job per press of **Write the brief** on the `evidence` step. It belongs to a project, is `provider='local'` with the restart rule `start_again`, calls no model and costs nothing, and is deduped per project (a press while one waits or runs returns that job). `input` is `{"claim_list_version": <the claim list version that was newest when it was queued, or null>}`, a note only: **the job reads the claims and the story as they are when it runs.** It then makes the round: the claims that count are written to `evidence/<project_id>/r<n>/brief/claims.json` (the format of `Evidence_layer_implementation_phases.md` §4.4: `schema` `vision.evidence.brief`, `version` 1, `round_id` `r<n>`, the project's id, title, topic (the Story Bible's topic, or the title), orientation and today's date, the rules, and every claim with its `id`, `origin`, `text`, the whole `sentence`, the `context` (the sentence before and the sentence after), `hint` and `kind_hint`), `brief/README.md` (the round's folder on the Mac when `FILES_HOST_DIR` is known, the skill's name and a ready-to-paste prompt; the prompt is provisional until EVD-005) and an empty `results/` folder. Files are written first (each by a temporary name, then moved into place), then the `evidence_round` row is saved and the job marked succeeded in **one transaction**. If the claims can no longer be sent to research (an undecided proposal of GLM, a claim whose words changed, no claim, nothing changed since the newest round, the files folder missing or not marked), nothing is written and the job fails with the reason. If the job was cancelled meanwhile, the folder just written is removed. `output` is `{"round_id": "r1", "round_no": 1, "folder": "evidence/12/r1", "claims": 6, "brief_sha256": "..."}`. After a restart the job runs again from the start; a folder written for a row that was never saved is left unused and the next round takes the next number.

### `job.input` and `job.output` for an `import_evidence` job (EVD-006)

One job per press of **Import evidence** (or **Import again**) on the `evidence` step. It belongs to a project, is `provider='local'` with the restart rule `start_again`, calls no model and costs nothing, and is deduped per project. `input` is `{"round_no": 2, "round_id": "r2"}`, the round that was newest when it was queued. When it runs, the round must still be the newest and must have the claims that count now, or the job fails with the reason and saves nothing. It is refused when queued (422) when the project has no evidence, there is no round, the claims changed since the round's brief, a brief is being written, the files folder has a problem, or no claim of the round has a `result.json` yet. `output` is `{"import_id": 3, "version": 1, "round_id": "r2", "report": {...}}` (`report` as stored on `evidence_import`). The import row, its items and finishing the job are one transaction; if it fails or the job was cancelled, the files **this** job copied are deleted again (a file an earlier import stored is never deleted). A run cut off by a restart starts again, and files it had already copied stay in the media folder unused. Limits (the capture tool's): `result.json` 1 MB; an image 20 MB and 40 million pixels; a text copy 5 MB; a PDF 50 MB; at most 12 rectangles per piece; at most `rules.max_evidence_per_claim` pieces per claim (the rest are left out and the claim says so); the files of the whole round read at most 1 GB. The import is stricter than the tool's `validate` in four ways: an image must be a PNG; `url`, `final_url` and `archive_url` must be http or https; the text values have length limits; and a link anywhere in a claim folder makes every piece of that claim unusable. Logs hold the job id, the round and the report counts, never the claims or the agent's words.

### `job.output` of a `story_pipeline` run, `waiting_for` (EVD-003)

The run's `output` gains `waiting_for`: the key of the step the run waits on the **owner's own work** for (`evidence`), or null (a run made before this has none, and reads as null). It is set when nothing is going on and every step still to do is blocked only on such a wait (nothing failed): the run's phase then reads "Waiting for you (gather the evidence): ..." and the run stays `running`. It is worked out again on every poll, so the run goes on by itself once the step is done, and `Continue` is accepted too (it only makes the run look again at once; it waits again if nothing changed). A run that waits is not a failure.

---

## 6. Global settings stored in `setting`

(Source: Section 3.7.) Only the **globally** scoped rows from that section's table belong here. The **project**-scoped ones are columns on `project` (Section 4.1), not rows here.

| `key` | Example `value` | Default |
|---|---|---|
| `gpu_api_base_url` | `"http://host.docker.internal:8012"` | first-run default from `GPU_API_BASE_URL` env var |
| `transcription_url` | `""` | blank = same as `gpu_api_base_url` |
| `gpu_partition` | `""` | blank = cluster default |
| `llm_base_url` | `"https://api-inference.bitdeer.ai/v1"` | from `BITDEEP_BASE_URL` env var |
| `llm_provider` | `"bitdeer"` | where the **story role** ("Story provider") is answered: `bitdeer` (GLM, the model below) or `qwen38` (Qwen3.8-27B on the GPU server, `POST /v1/qwen38/generate`, reasoning on, at `gpu_api_base_url`). A fixed list of choices. Every story stage uses this one role (D-12): since PHASE-004 the Story Bible, and since PHASE-005 character and environment discovery. Qwen3.8 ignores `max_tokens` and accepts at most 32,000 characters of messages, so with the Story Bible's instructions (about 1,800 characters; discovery adds the bible, about 1,000 more, so its limit is about 29,000) a story of more than about 30,000 characters (roughly 5,000 words: about 33 minutes at the default pace, well above the 10-minute limit of D-13) is refused on Qwen3.8 and needs Bitdeer |
| `llm_model` | `"zai-org/GLM-5.3"` | the Bitdeer model for the story role (the full GLM-5.3, not Flash; the default was `zai-org/GLM-5.3-Flash` until PHASE-004, and a value already saved is kept); not used when `llm_provider` is `qwen38` |
| `description_llm_provider` | `"bitdeer"` | the same choice for the description role (the Video lab's prompt writer and the character take prompts) |
| `description_llm_model` | `"zai-org/GLM-5.3"` | the Bitdeer model that writes the Video lab and character take prompts; uses `llm_base_url`; not used when `description_llm_provider` is `qwen38` |
| `image_prompt_llm_provider` | `"bitdeer"` | the same choice for the image prompt role (the character look prompts) |
| `image_prompt_llm_model` | `"zai-org/GLM-5.3-Flash"` | the Bitdeer model that writes the image prompt of a character look; uses `llm_base_url`; not used when `image_prompt_llm_provider` is `qwen38` |
| `image_mode` | `"quality"` | how Qwen-Image-2.1 makes the Character lab's pictures (Phase 22; it replaces `image_model`, which named a Bitdeer model): `quality` (the base model, 40 steps) or `fast` (the Turbo model, 8 steps). A fixed list of choices. The two are different models, so one seed gives a different picture in each. The Image lab chooses its own mode |
| `h3_min_shot_seconds` | `1` | whole seconds, from 1 to 14. The shortest shot MiniMax H3 may be asked for (PHASE-002; 1 s = 39 frames, safe per PHASE-001 V1). A shot below it never reaches generation. Must be at or below `shot_target_min_seconds` |
| `shot_target_min_seconds` | `2` | whole seconds, from 1 to 14. The shortest shot the planning stages are asked for. Passed to prompts as a parameter, never written into prompt text. Must be between `h3_min_shot_seconds` and `shot_target_max_seconds` |
| `shot_target_max_seconds` | `10` | whole seconds, from 1 to 14. The longest shot the planning stages are asked for. Must be between `shot_target_min_seconds` and `h3_max_shot_seconds` |
| `h3_max_shot_seconds` | `14` | whole seconds, from 1 to 14. The longest shot H3 may be asked for. The upper limit is `H3_MAX_FRAMES // H3_FPS` (345 frames at 24 fps is 14.375 s); 15 s would need 362 frames. Must be at or above `shot_target_max_seconds` |
| `shot_replan_max_tries` | `2` | whole number, from 0 to 5 (PHASE-021, group `Shot duration`). How many times a scene's shots are planned again by themselves when the timeline of the plan has a problem. Each is a paid model call. 0 turns it off. It is a count, not a length, so it is not part of the order above. A plan the user asks for starts the count again |
| `shot_take_max_retries` | `2` | whole number, from 0 to 5 (PHASE-029, group `Shot duration`). How many times a shot whose clip failed its technical check (`kind: "clip"`) is generated again by itself with another seed. Each retry is a new GPU run of 10 to 20 minutes. 0 turns it off. A count, not a length, so it is not part of the order above. A press on Generate starts the count again |
| `dialogue_match_threshold` | `80` | whole number, from 0 to 100 (PHASE-031, group `Shot duration`). The percent of words that must match when the speech in a clip with dialogue is compared with the shot's lines (case and punctuation ignored). Below it the take fails its dialogue check and is generated again like any failed clip (a new GPU run of 10 to 20 minutes). 100 needs every word; a clip where nothing was heard fails at any value. A percent, not a length, so it is not part of the order above |
| `shot_continuity_max_rounds` | `2` | whole number, from 0 to 5 (PHASE-023, group `Shot duration`). How many rounds of defining shots again a scene gets when its shots do not line up at a cut. Each round is one paid model call per shot defined again, plus one for the next check. 0 still checks the scene but defines nothing again. It is a count, not a length, so it is not part of the order above. Defining a shot, or pressing Check continuity, starts the count again |
| `speech_words_per_minute` | `150` | from 60 to 300 (PHASE-018, group `Speech`). The pace used to estimate how long a speech unit takes to say: its words divided by this. A starting value and not a measurement, separate from `story_words_per_minute`. A plan made with another pace is out of date (`services/speech_unit_planner.py`) |
| `word_timing_match_threshold` | `70` | whole number, from 0 to 100 (EXPLAINER-007, group `Speech`). The percent of an explainer speech's script words that must match what Parakeet hears in it for the heard times to be used. Below it, each word gets its share of the speech's length by character count, and the row is marked `estimated`. A percent, not a length |
| `recording_max_upload_mb` | `500` | whole number, from 1 to 500 (REC-003, group `Speech`). The largest file received when the voice of a recorded explainer is recorded in the browser or uploaded. Only a safety guard: a recording is never refused for its length. The web server refuses anything above 512 MB whatever this is. In megabytes, not a length |
| `recording_min_boundary_pause_ms` | `200` | whole number, from 0 to 2000 (REC-004, group `Speech`). The shortest pause, in milliseconds, between two scenes of a full recording for the boundary to be clean. A shorter pause, or a word at the boundary that was not heard, makes it tight. In milliseconds |
| `recording_transcription_piece_s` | `300` | whole number, from 30 to 1800 (REC-004, group `Speech`). The longest piece, in seconds, of a full recording sent to the transcription server in one request; a longer recording is cut at silences into pieces and the word times are joined. A recording is never refused for its length. In seconds |
| `recording_patch_pause_ms` | `300` | whole number, from 50 to 2000 (REC-006, group `Speech`). The shortest gap, in milliseconds, between two heard words that counts as a pause where a patch of a full recording starts and ends. A part to record again begins and ends in pauses at least this long, found at least 4 and at most 15 words (then at most 40) either side of the tight boundary. In milliseconds |
| `callout_min_gap_ms` | `4000` | whole milliseconds, from 500 to 30000 (EXPLAINER-009, group `Story`). The least time between the start of two turned-on callouts of an explainer. The times are estimated from each speech unit's length before anything is rendered, and pauses are not counted, so real gaps are a little longer. The plan records the value it was checked with, and a changed value makes it out of date |
| `callouts_per_minute_max` | `6` | whole number, from 1 to 30 (EXPLAINER-009, group `Story`). The most turned-on callouts of an explainer in any one minute. Recorded and compared like `callout_min_gap_ms` |
| `graphics_words_per_minute` | `160` | whole number, from 60 to 300 (GFX-003, group `Graphics lab`). The pace that gives the words of a Graphics lab line without a voice their estimated times: the speech lasts the number of words divided by this pace, shared out by character count. It sets the length of the graphic (3 to 15 s) and where each beat falls. A run keeps the timing it was first given; the setting applies to the next run's brief. A pace, not a length |
| `motion_service_url` | `http://motion:8090` | text, a URL (GFX-005, group `Graphics lab`). The address of the motion service, the container that draws the Remotion videos. The default is the container Docker Compose starts next to the backend; change it only to point at a motion service run some other way. `localhost` and `127.0.0.1` are replaced by `host.docker.internal`, as for the other URLs |
| `graphics_max_parallel_renders` | `1` | whole number, from 1 to 4 (GFX-005, group `Graphics lab`). How many Graphics lab videos are rendered at the same time, all engines together. Several at once do not finish sooner, so 1 is the default. It applies the next time the app looks for work; running renders are not stopped |
| `graphics_component_repairs` | `2` | whole number, from 0 to 3 (EXG-006, group `Graphics lab`). How many times the model is asked to repair one generated component of an explainer's graphic shot when its browser check or its render fails, counted over a chain of attempts started by one press of Make or Ask again. Each repair is a paid call. 0 means no repair. An unreachable motion service spends none. It applies to the next job that starts |
| `narration_unit_max_seconds` | `0` | whole seconds, from 0 to 60 (PHASE-018, group `Speech`). A narration event estimated above this is cut at sentences, then clauses. **0 means use `shot_target_max_seconds`** |
| `dialogue_shot_margin_seconds` | `2` | whole seconds, from 0 to 13 (PHASE-018, group `Speech`). Dialogue plays inside one shot, so a line estimated above `h3_max_shot_seconds` minus this margin is cut at sentence ends. A margin that leaves under 1 s refuses planning with a readable reason |
| `story_words_per_minute` | `150` | from 60 to 300 (PHASE-003, group `Story`). The speaking pace used to estimate a story's finished length: its word count divided by this. A common narration pace, a starting value and not a measurement. Affects only the estimate (`services/story_length.py`) |
| `story_max_minutes` | `10` | from 1 to 120 (PHASE-003, group `Story`; D-13). A story estimated above this many minutes shows a warning on the project page. It is never refused: the story still saves |
| `music_max_themes` | `3` | whole number, from 1 to 5 (MUSIC-006, group `Music`). The most musical themes a Music Bible may have. The model decides how many the story needs (fewer for a short story); the code refuses an answer with more, and a hand edit with more. Exactly one theme is always the main one |
| `music_theme_candidates` | `3` | whole number, from 1 to 4 (MUSIC-007, group `Music`). How many candidate recordings are made of each theme. More is more choice and more GPU time |
| `music_theme_duration_s` | `30` | whole number of seconds, from 10 to 60 (MUSIC-007, group `Music`). The length of a theme recording and of each emotional version. ACE-Step makes nothing under 10 s |
| `music_plan_critic_rounds` | `2` | whole number, from 0 to 3 (MUSIC-008, group `Music`). The most review rounds of the music plan. In a round four critics read the plan and, if any asks for a change, a reviser writes a new plan. 0 keeps the plan as first written. Each round costs up to five more model calls |
| `music_cue_wordings` | `3` | whole number, from 1 to 6 (MUSIC-009, group `Music`). How many different wordings of the prompt are written for each item of a cue (the cue itself and each hit it asked for). Each wording is one take MUSIC-010 can make. Read when a cue job is queued |
| `music_cue_handles_s` | `4` | whole number of seconds, from 0 to 15 (MUSIC-009, group `Music`). The spare length asked of the music model on each side of a cue's span, so the clip can be trimmed and crossfaded. The model's own shortest and longest piece still apply |
| `music_cue_pushback_rounds` | `1` | whole number, from 0 to 3 (MUSIC-009, group `Music`). How many times the cues' objections may send the music plan back for a revision. 0 never does; a plan the owner wrote is never revised by the model |
| `music_take_max_retries` | `2` | whole number, from 0 to 5 (MUSIC-010, group `Music`). How many times a take that fails its check is made again (same prompt, new seed) in one round of an item, only while the item has no selected take. 0 never retries. |
| `music_place_tight_ms` | `250` | whole number, from 50 to 1000 (MUSIC-011, group `Music`). How far from the story moment a hit or hard stop may land when the plan says it must be exact. |
| `music_place_loose_ms` | `1500` | whole number, from 250 to 5000 (MUSIC-011, group `Music`). How far from the story moment a music entry or a fade may land when the plan allows a second or two. |
| `music_place_widen_pct` | `100` | whole number, from 0 to 300 (MUSIC-011, group `Music`). How much a window that finds nothing is widened once (100 doubles it; 0 never widens). |
| `music_crossfade_ms` | `3000` | whole number, from 500 to 8000 (MUSIC-011, group `Music`). How long two cues overlap in a crossfade join; shortened when the cues have less spare length. |
| `music_duck_low_db` | `-18` | whole number, from -40 to -1 (MUSIC-012, group `Music`). How far a score or bed cue marked `mix.under_voice: low` is lowered while narration or dialogue is heard. A starting value, to be tuned by ear on S2. |
| `music_duck_medium_db` | `-10` | whole number, from -40 to -1 (MUSIC-012, group `Music`). The same for a cue marked `medium`. A starting value, to be tuned by ear. |
| `music_bed_shot_duck_db` | `0` | whole number, from -12 to 0 (MUSIC-012, group `Music`). How far the video model's own sound of a shot is lowered while an ambience bed plays, never in a line of dialogue. 0 leaves it alone. |
| `explainer_music_duck_db` | `-22` | whole number, from -40 to -1 (EXM-005, group `Music`). How far the music of a **continuous explainer** is lowered while the presenter speaks. It replaces `music_duck_low_db` and `music_duck_medium_db` for such a project (every explainer cue is `low`) and is held through every gap shorter than 4 s. A starting value, to be tuned by ear. |
| `explainer_music_post_rise_db` | `8` | whole number, from 1 to 18 (EXM-005, group `Music`). How much louder the music of a continuous explainer gets inside the pause of a planned post (`cue.posts`), on top of its lowered level. A starting value, to be tuned by ear. |
| `sound_effect_takes` | `3` | whole number, from 1 to 6 (EXM-006, group `Music`). How many takes, each with its own seed, the prompt of a project's sound effect (the graphic sound or the evidence sound) gets. Each is a paid remote server job. It applies the next time the sound is made. |
| `sound_effect_level_db` | `-14` | whole number, from -30 to -3 (EXM-007, group `Music`). How far under the voice the graphic and evidence sound effects of a continuous explainer play in the render: the sound is brought to the narration's target loudness plus this. A starting value, to be tuned by ear. It applies the next time the video is rendered. |
| `render_loudness_lufs` | `-14` | whole number, from -24 to -10 (MUSIC-012, group `Story`). The integrated loudness every story render's sound is brought to (two-pass `loudnorm`). It applies to every render, with or without music. |
| `render_true_peak_db` | `-1` | whole number, from -3 to 0 (MUSIC-012, group `Story`). The true-peak ceiling of the finished sound. |
| `max_parallel_gpu_jobs` | `4` | from 1 to 1000. How many slots may be in use on the GPU server at once, **all kinds together**: the labs' images, clips and speeches, and the language-model calls (the story stages included) set to the GPU server's Qwen3.8. A job takes one slot, a MiniMax H3 clip always 4 (`pools.H3_GPUS`), and all Qwen3.8 calls together one. The server queues the jobs it cannot start and sets how many run at once on its own capacity page, so this number is how many jobs the app keeps waiting at the server. How many files are sent to and fetched from the server at once is set by `max_parallel_uploads` and `max_parallel_downloads`, whatever this number is. Replaces `max_parallel_generations` and `max_parallel_image_generations` |
| `max_parallel_uploads` | `2` | from 1 to 10 (group `Limits`). How many files are sent to the GPU server at once, all jobs together (`gpu_server.set_transfer_limits`, read by the dispatcher on every tick). Through one SSH tunnel every transfer shares one connection, so a higher number moves no more data. Lowering it stops no running upload. A free place goes to the job that began uploading first (`gpu_server.begin_uploads`, called by `gpu_job.note_uploading`), so each job sends all its files and submits before later jobs take their turn. |
| `max_parallel_downloads` | `2` | from 1 to 10 (group `Limits`). How many results are fetched from the GPU server at once, all jobs together, as `max_parallel_uploads` does for uploads. |
| `reference_selection_method` | `llm` | `llm` or `deterministic` (PHASE-033, group `Story`; a choice list on the Settings page). Who chooses a shot's reference pictures: the language model (the story provider; one paid call per shot, with the fixed rule as the fallback when its answer cannot be used or the call fails), or the fixed rule alone, which uses no model. It applies to the next choice; manifests already made are kept and are not marked out of date. |
| `youtube_default_privacy` | `private` | `private`, `unlisted` or `public` (YT-002, group `YouTube`; a choice list on the Settings page). The visibility the Publish panel starts from for an upload; the owner can change it for each upload. The `YOUTUBE_*` values are read from `.env` only (secrets, never stored here). |
| `youtube_auto_draft` | `on` | `on` or `off` (YTF-004, group `YouTube`; a choice list, since settings are text or whole numbers). When `on`, a new story render job also starts the YouTube draft and, when the project has no current chosen thumbnail, the thumbnails. Nothing is uploaded either way. |
| `max_parallel_paid_api_calls` | `8` | from 1 to 100. How many calls run on the paid inference API (Bitdeer) at once, **all kinds together**: the story stages and the Video lab and Character lab prompts, for the roles whose provider is Bitdeer |
| `poll_interval_seconds` | `15` | |
| `api_contract_sources` | `[{"name": "guide", "base": "gpu", "path": "/v1/guide?format=json"}, {"name": "openapi", "base": "gpu", "path": "/openapi.json"}]` | the two sources shown, no environment variable (Phase 4) |

`api_contract_sources` is a list, not a text or number, so it has its own endpoints (`PUT` and `DELETE /api/gpu/contract/sources`) and the generic settings API answers 404 for it. Each entry has a `name` (`[a-z0-9][a-z0-9_-]{0,39}`, unique, and it is what `api_snapshot.source` holds), a `base` (`gpu` means the GPU server URL, `transcription` means the transcription URL, which falls back to the GPU server URL when blank) and a `path` (starts with one `/`, at most 500 characters, no whitespace and no `#`; a query string is allowed). One to five entries, and no two with the same `base` and `path`. This replaces the earlier example `["guide", "openapi"]`, which could not say which server a source lives on.

Precedence, per Section 3.7: a value saved here wins; if no row exists for a key, the backend falls back to the matching environment variable (first-run default); if neither exists, a built-in default. Secrets (`BITDEEP_API_KEY`) are **never** stored in this table — they stay in `.env` only, per Section 3.7's rule that secrets stay out of the UI entirely.

**Internal rows (added in Phase 2).** The table also holds rows the app writes for itself. They are not settings: the settings API never lists, saves or resets them, and they are not in the table above. They live in the same table so that remembered state needs no new table or migration. The code lists them in `INTERNAL_KEYS` (`backend/app/core/settings.py`), and a new one must be added there.

| `key` | `value` | Written by |
|---|---|---|
| `gpu_connection_last_test` | `{reachable, busy, called_url, elapsed_ms, http_status, default_partition, error, checked_at}` — the last GPU server connection test. `busy` is true when the health check timed out but the server answered another call within the last 120 s (`outbound.seconds_since_answer`, `gpu_server.BUSY_WINDOW_S`): slow, not down; `reachable` is false then, and the banner and the dispatcher treat the server as alive. A result stored before `busy` existed reads as false. `called_url` is the address after Docker mapping. The result counts only while it matches the address that would be called now, so a test of an old URL never stands in for the current one. | The Test connection button (Phase 2), through `app/services/gpu_status.py`. Phase 4's banner reads it, and later phases (the contract guard, the dispatcher) may write it through the same module (ANALYSIS.md Section 3.3, "Keeps the DB current"). |
| `gpu_contract_last_check` | `{status, checked_at, sources: [{name, called_url, status, message, approved_fingerprint, current_fingerprint}]}` — the last check of the recorded GPU API. `status` is `ok`, `changed`, `not_approved` or `unreachable` (per source also `unreadable`). It counts only while its sources and `called_url`s equal the ones that would be used now. "Not approved" is never read from here: it is computed from `api_snapshot` on every read. | `contract_guard.check()` and `approve()` (Phase 4), read through `gpu_status.system_status()` for the banner on every page. |

---

## 7. How the pipeline writes to these tables

Mapping the flow onto table writes, so the structure's fit with the actual workflow is traceable step by step. Since migration `0022` the rows below are the project's own and the labs'; the table writes of the narration steps (transcription, scene planning, descriptions, prompts, frames, clips, the render, the cast, the automatic run and the voiceover) are at the tag `narration-final`.

| Step (Section 1 flow) | Tables touched |
|---|---|
| Create project, pick orientation | `INSERT project` (orientation + size/fps defaults filled in per orientation) |
| Paste the story | `UPDATE project.script_text` (PHASE-003). The estimated length is not written: `GET /api/projects/{id}` works it out from the text and the two `Story` settings on every read |
| Test an image model by hand (Image lab) | **Run on Seedream** (Phase 13): one synchronous call, not a `job` (a call of 25 to 40 s that the page waits for; the Video lab below, whose runs take minutes, does use jobs). The endpoint validates the form, reads each reference (a `lab_image` or a `kind='frame'` `asset`, as an upright RGB JPEG at quality 90, scaled down above 36 megapixels), and ends its read transaction before the call. The call runs in a task of its own, so a browser that goes away does not lose it. **After the call**, in one transaction: `INSERT lab_run` (the form, the request and the answer with every image replaced by its size, `http_status`, `seconds`, `usage`, `error`) and one `INSERT lab_image` (`origin='result'`) for each returned image, whose file was first checked with Pillow and moved to `media/lab/`. A call that failed, was refused or was ignored is a `lab_run` too (`status='failed'`, with `error`). **Upload**: `INSERT lab_image` (`origin='upload'`) after the image is checked. Nothing is retried, cached or deleted, and no `asset` row is written: a project's frame is only read, by its `asset` id. **Run on Qwen-Image-2.1** (Phase 22): not a synchronous call, because it takes minutes. `POST /api/lab/images/qwen-runs` validates the form and checks that the approved GPU API has the image endpoint (422 otherwise), then, in one transaction: `INSERT lab_run` (`status='running'`, `endpoint='/v1/qwen-image21/images/generate'`, `params`, the request), `INSERT job` (`type='lab_image'`, `provider='gpu'`, `project_id` NULL, `dedupe=False`, `input.run_id`) and `UPDATE lab_run.job_id`. It answers 202 at once, and the page polls the run. The job submits, is polled, and its `finish` step, in one transaction, does `INSERT lab_image` (`origin='result'`, the file moved to `media/lab/`), `UPDATE lab_run` (`status='succeeded'`, `seconds`, `response`) and `UPDATE job` (`succeeded`). A job that fails or is cancelled leaves `lab_run.status='running'`; the API reports such a run as `failed` from the job's status and error. |
| Try prompts on both models, with cuts (Video lab) | **Run** (Phase 19): `INSERT lab_video_run` and `INSERT job` (`type='lab_video'`, `provider='gpu'`, `project_id` NULL) for each chosen model, in **one transaction**, only from a click. Every request is built and checked first, against the limits of the approved GPU API (a model the approved API has no endpoint for refuses the whole click), with the same seed, size, length, recipe, prompt and first frame for both, and `lab_video_run.job_id` is set. The dispatcher starts the jobs while the GPU pool (`max_parallel_gpu_jobs`) has free slots. **Start**: the first frame (if any) is fitted to the run's size and uploaded, and the job is submitted to the stored endpoint, `UPDATE job` setting `provider_job_id` and the exact body. **On success**, in one transaction: the file moves to `media/lab/`, `UPDATE lab_video_run` (the file and what ffprobe read) and `UPDATE job` (`status='succeeded'`, `output`); the server's job is left to the server's own retention. Nothing is retried beyond pre-emption and an expired result, cached, merged or deleted, and no `asset` row is written. **Write a multi-shot prompt**: `INSERT job` (`type='write_lab_video_prompt'`, `provider='llm'`, `project_id` NULL) with the idea in `input.inputs`; its answer is `job.output.prompt`, and nothing else is written. The Activity page lists both under "Video lab". |
| Write the Story Bible (PHASE-004) | `POST /api/projects/{id}/story-bible/run`: `INSERT job` (`type='write_story_bible'`, `provider='llm'`, `project_id` set, `dedupe=True`, `input` = a copy of `script_text` and its SHA-256). Nothing is written to `story_bible` yet. **Start**: `UPDATE job.input` with the exact request, then the paid call (`jobs/llm_call.ask_model`, at most two attempts, `output` updated after every attempt). **On success**, in one transaction: `INSERT story_bible` (the next version, `source='ai'`, `inputs.story_sha256`, `content`) and `UPDATE job` (`succeeded`, `output.story_bible_id`, `output.version`). A job that fails writes no row. Re-running adds a version and changes no earlier row. **Out of date** is computed by `GET .../story-bible` on every read: nothing is written when the story is edited |
| Find the characters and the environments (PHASE-005) | `POST /api/projects/{id}/discovery/{kind}/run` (`kind` is `characters` or `environments`): refused with 422 when there is no saved story, no `story_bible` row, or the newest `story_bible` is out of date with the story. Otherwise `INSERT job` (`type='discover_characters'` or `'discover_environments'`, `provider='llm'`, `project_id` set, `dedupe=True` per type, `input` = a copy of `script_text`, its SHA-256 and the StoryBible's id and version). Nothing is written to the discovery tables yet. The two jobs may run at the same time. **Start**: load the `story_bible` row, `UPDATE job.input` with the exact request, then the paid call (`jobs/llm_call.ask_model`, at most two attempts). **On success**, in one transaction: `INSERT character_discovery` (or `environment_discovery`: the next version, `source='ai'`, `inputs`, `content`) and `UPDATE job` (`succeeded`, `output.discovery_id`, `output.version`). A job that fails writes no row. Re-running adds a version and changes no earlier row. **Out of date** is computed by `GET .../discovery/{kind}` on every read: nothing is written when the story is edited or the StoryBible is re-run |
| Divide the story into scenes (PHASE-006) | `POST /api/projects/{id}/scenes/run`: refused with 422 on the same conditions as the discovery runs above (no saved story, no `story_bible` row, or the newest one out of date). Otherwise `INSERT job` (`type='discover_scenes'`, `provider='llm'`, `project_id` set, `dedupe=True`, `input` = a copy of `script_text`, its SHA-256 and the StoryBible's id and version). It may run at the same time as the two discovery jobs. **Start**: load the `story_bible` row, `UPDATE job.input` with the exact request, then the paid call (`jobs/llm_call.ask_model`, at most two attempts). Each answer is checked and **placed in the story by code** (`scene_discovery_writer.check_scenes`: the opening words are located, and every scene's `start`, `end` and `text` are cut from the saved story). **On success**, in one transaction: `INSERT scene_discovery` (the next version, `source='ai'`, `inputs`, `content`) and `UPDATE job` (`succeeded`, `output.discovery_id`, `output.version`). A job that fails writes no row. Re-running adds a version and changes no earlier row. **Out of date** is computed by `GET .../scenes` on every read: nothing is written when the story is edited or the StoryBible is re-run |
| Make speech in the Voice lab, and save voices | **Run** (Phase 21): `INSERT lab_voice_run` and `INSERT job` (`type='lab_voice'`, `provider='gpu'`, `project_id` NULL) in **one transaction**, only from a click, after the form is checked (mode and its fields, 1,000 characters of text, a saved voice for clone and direction); `lab_voice_run.job_id` is set. **Start**: the saved voice's recording is uploaded once, the job is submitted and `UPDATE job` sets `provider_job_id` and the exact body. **On success**: see Section 5. **Save a voice**: `INSERT voice` from an upload (the file goes to `media/lab/` after ffprobe accepts it) or from a finished run (the voice points at the run's file; the transcript starts as the run's text). Editing a voice is `UPDATE voice` of `name` and `transcript` only. Nothing is retried beyond pre-emption, cached, merged or deleted. The Activity page lists the jobs under "Voice lab". |
| Make and change a library character (Character lab; versions: PHASE-007) | `POST /api/lab/characters`: `INSERT library_character` and, in the same transaction, `INSERT library_character_version` (version 1). Every later change calls `character_versions.record_version_if_changed` **before its own commit**: it builds a snapshot of the character (the twelve profile fields, `voice_id`, `voice_description`, and the current look with the `lab_image_id` and `cutout_path` of each angle), compares it with the newest version, and does `INSERT library_character_version` (the next number, `source='manual'`) only if something differs. The changes that call it: `PATCH /api/lab/characters/{id}` with profile fields (`UPDATE library_character`), `PUT .../voice` and `PUT .../voice/description` (`UPDATE library_character.voice_id` or `voice_description`), a look turning `ready` (`character_looks._maybe_mark_ready`: `UPDATE character_look.status`, `UPDATE library_character.current_look_id`), and `PUT .../current-look` (`UPDATE library_character.current_look_id` to an earlier `ready` look). **Archiving** (`PATCH` with `archived`) writes no version. **Redo an angle**: `UPDATE character_reference` in place (the old picture stays until the new one is stored), and never a version row; when the look is `ready` again, a new version records the new pictures, and every older version still names the pictures it had. **Take**: `POST .../takes` does `INSERT character_take` with `look_id` = the current look and `character_version` = the newest version number (NULL if none). A version is read, never edited: `GET .../versions` lists them newest first, and what each changed is computed on read. |
| Link the story's characters to the Character Lab (PHASE-008) | Every action is a database write that is done before the answer (no job, no model call) and commits once. All of them read the newest `character_discovery` row and refuse (422) when there is none or the id is not in it. **Create** (`POST /api/projects/{id}/character-links/{discovery_id}/create`) and **Link all** (`POST .../link-all`, every unlinked entry, in one transaction): `INSERT library_character` (`name` from the discovery, `notes` from its description, empty `species` and `appearance`, `origin_project_id`, `origin_discovery_id`), `INSERT library_character_version` (version 1, `source='ai'`) and `INSERT project_character_link` (`how='created'`, `pinned_version=1`, `discovery_version`). **Map** (`PUT .../{discovery_id}` with `character_id`): refused for a missing or archived character, or one the project already uses for another entry. If the character has no version, `INSERT library_character_version` (version 1) first. Then `INSERT project_character_link` (`how='mapped'`, `pinned_version` = the character's newest version) or, when the entry was already linked to another character, `UPDATE` that row (`character_id`, `pinned_version`, `how`, `updated_at`). Mapping to the character the entry already has changes nothing. **Unlink** (`DELETE .../{discovery_id}`): `DELETE project_character_link`; the library character stays. A unique key broken by a concurrent request rolls the change back with a readable message. **A lab edit never writes to `project_character_link`**: the pin stays, and `GET .../character-links` and `GET /api/lab/characters/{id}/projects` work out "a newer version is available" on every read. **Re-running discovery** writes nothing here: links are found by the slug id, so a kept id keeps its link. |
| Define the characters (PHASE-009) | `POST /api/projects/{id}/character-definitions/{discovery_id}/run` (one character) or `POST .../run` (Define all): refused with 422 when there is no saved story, no `story_bible` row, a `story_bible` that is out of date with the story, no list of characters, an entry that is not linked to a library character, or a linked character that is archived. A character the user **chose from the library** (`project_character_link.how='mapped'`) is also refused unless the body has `confirm_overwrite: true`, and Define all skips it (it is listed in `skipped` with the reason). Otherwise `INSERT job` (`type='define_character'`, `provider='llm'`, `project_id` set, `dedupe_key='discovery_id'`, `input` = a copy of the story, the StoryBible and list versions, the character's `entry`, the `others` and the `inputs` to record). Nothing is written to `library_character` yet. **Start**: `UPDATE job.input` with the exact request, then the paid call (`jobs/llm_call.ask_model`, at most two attempts, `output` updated after every attempt). On an answer that checks: one transaction does `UPDATE library_character` (the profile fields the definition fills, and `definition`), `INSERT library_character_version` (`source='ai'`, `definition`, `job_id`, `inputs`), `UPDATE project_character_link.pinned_version` to the new number, and finishes the job. The link is read again inside that transaction, so a link removed or moved meanwhile fails the job and writes nothing. `GET .../character-definitions` writes nothing: it reads the newest list with each link, the pinned version, and the newest job of each character, and works out each status (`unlinked`, `not_defined`, `defined`, `out_of_date`) and the reasons on every read |
| Make the characters' canonical images (PHASE-010) | `POST /api/projects/{id}/character-images/{discovery_id}/run` (one character) or `POST .../run` (Make images for all): refused with 422 when there is no list of characters, an entry that is not linked, a linked character that is archived, an entry with no definition or one that is out of date, or a definition being written. A character the user **chose from the library** (`how='mapped'`) is also refused unless the body has `confirm_overwrite: true`, and Make images for all skips it, as it skips a character whose images are `ready` or already being made. A press for a character whose look is being made returns that look and starts nothing. Otherwise one transaction does `INSERT character_look` (`status='writing_prompt'`, `project_id`, `discovery_id`, `inputs`) and `INSERT job` (`type='write_character_look_prompt'`, `requested='master'`, `project_id` NULL as in the lab, `dedupe=False`), then `UPDATE character_look.prompt_job_id`. The prompt is written from the character's card, which the definition filled. **When the prompt job finishes** (`on_look_prompt_written`): `UPDATE character_look` (`prompt`, `status='choosing'`) and one candidate, `INSERT lab_run` + `INSERT job` (`lab_image`) + `INSERT character_look_candidate` (a lab look makes four). **When the candidate's picture is stored** (`on_candidate_image_stored`, called by the `lab_image` job): the look's status is claimed (`choosing` → `making_angles` in one conditional `UPDATE`), `INSERT character_reference` (`front`) and four angle edit runs (`lab_run` + `lab_image` job + `character_reference`), exactly as a manual choice does. **When the fifth angle's picture is stored** (`_maybe_mark_ready`): `UPDATE character_look.status='ready'`, `UPDATE library_character.current_look_id`, `INSERT library_character_version` (`source='ai'`, `job_id` = the prompt job, `inputs` = the pinned version's `inputs`), `UPDATE project_character_link.pinned_version`, in one transaction. If the link was removed or moved to another character meanwhile, the look is only a lab look: a `manual` version and no pin move. A failed prompt job marks the look `failed` (`error`); a failed candidate or angle job writes nothing here: `GET .../character-images` finds it through the run's job and reports `failed`. **Retry** is a fresh look; **Redo angle** is the lab's own `POST /api/lab/characters/looks/{look_id}/angles/{angle}`. `GET .../character-images` writes nothing: it reads the newest look the pipeline made for each linked character, its candidate and angle jobs, and works out each status (`unavailable`, `none`, `in_progress`, `failed`, `ready`, `out_of_date`), the stage and the reasons on every read |
| Find and edit the characters' relations (PHASE-047) | `POST /api/projects/{id}/character-relations/run` queues one `discover_relations` job (a second click returns it; refused with 422 when there is no saved story, up-to-date Story Bible or list of characters, and, when the newest version is a manual one, unless the body says `confirm_replace_manual: true`). The job asks the story model once, checks the answer (`check_relations`) and, in the same transaction that marks the job succeeded, adds the next `character_relations` version (`ai`). `PUT .../character-relations` checks the user's whole list the same way and adds a `manual` version. `GET` writes nothing: it reads the newest version and works out `dropped`, `reasons`, `can_run` and `needs_confirmation` on every read. The definition stage then passes each other character's `relation_to_this` to the model. **Make images for all** starts bases first; a same-face variant whose base is being made gets a `waiting` `character_look` and no job. When the base's look turns `ready` and its pin has moved, `character_images.release_waiting` (called from the `lab_image` job's hook) claims the waiting look with one conditional update (`waiting` → `writing_prompt`), sets `reference_image_id` to the base's front picture and queues the prompt job. A variant whose base has no picture and none in progress is refused with 422 |
| Make the characters' and the narrator's voices (PHASE-011) | `POST /api/projects/{id}/character-voices/{discovery_id}/run` (one character), `POST .../character-voices/run` (Make voices for all, which also makes the narrator's) or `POST .../narrator-voice/run`: refused with 422 when there is no list of characters (or no saved story and up-to-date StoryBible for the narrator), an entry that is not linked, a linked character that is archived, an entry with no definition or one that is out of date. A character chosen from the library (not made by the pipeline) or a narrator voice chosen by hand is replaced only when the body says `confirm_overwrite: true` or `confirm_replace_manual: true`; Make voices for all skips both. Each start does `INSERT job` (`type='design_voice'`, `provider='llm'`, `dedupe_key='target'`) and commits, so a second click returns the same job. **Start** (`jobs/design_voice.py`): one paid call to the story model writes the voice description (Section 5); then, in the **same transaction that marks the job succeeded**, `story_voices.queue_sample` does `INSERT lab_voice_run` (`mode='design'`, the description as `instruction`, `project_id`, `subject`, `discovery_id`, `design_job_id`, `inputs`) and `INSERT job` (`type='lab_voice'`, `provider='gpu'`), so a job never succeeds without its sample. **When the speech is stored** (`lab_voice` after `UPDATE lab_voice_run`), `story_voices.on_voice_finished(run_id)` runs best effort and in **one transaction**: `INSERT voice` from the run (`voices.create_from_run(commit=False)`), then for a character `UPDATE library_character.voice_id`, `INSERT library_character_version` (`source='ai'`, `job_id` of the design job, `definition` and `inputs` carried over from the pinned version so the definition still reads "Defined") and `UPDATE project_character_link.pinned_version` (`character_looks.pin_new_version`), and for the narrator `INSERT narrator_voice` (`source='ai'`). It does nothing for a run made by hand, a run already saved, or a character whose link moved to another library character meanwhile. `GET .../character-voices` and `GET .../narrator-voice` work the status out on every read: `in_progress` while a design job runs or a sample is queued or running, `failed` when the job or the sample failed (or the speech succeeded more than 30 seconds ago and no voice was saved), `ready`, or `out_of_date` when the facts hash differs. `PUT .../narrator-voice` with `{"voice_id"}` adds a `manual` `narrator_voice` version (no job; the same voice twice adds none) |
| Make and change a library environment, and make its picture (PHASE-012) | `POST /api/lab/environments`: `INSERT library_environment` and, in the same transaction, `INSERT library_environment_version` (version 1, `source='manual'`). `PATCH /api/lab/environments/{id}` merges the fields sent over the current profile, checks the whole result, does `UPDATE library_environment` and calls `environment_versions.record_version_if_changed` **before its own commit**: the next `library_environment_version` is added (with no `reference_image_id`) only if a profile field differs from the newest version's. **Archiving** (`archived`) writes no version. **Make the picture** (`POST .../environments/{id}/references`, 202): refused with 422 when the environment is archived or a prompt is already being written for its newest version; otherwise one transaction does `INSERT environment_reference` (`status='writing_prompt'`, `version_id` = the newest version) and `INSERT job` (`type='write_environment_prompt'`, `project_id` NULL, `dedupe=False`), then `UPDATE environment_reference.prompt_job_id`. **When the job succeeds** (`environment_references.on_prompt_written`, after the job's own commit): `UPDATE environment_reference` (`prompt`, `status='ready'`) and four candidates, each `INSERT lab_run` + `INSERT job` (`lab_image`, text-to-image at 16:9, its own random seed) + `INSERT environment_reference_candidate`, in one transaction; if they cannot be started the attempt is marked `failed`. A failed prompt job marks the attempt `failed` (`on_prompt_failed`). **Choose** (`POST .../environments/references/{reference_id}/choose` with `{candidate_id}`): refused with 422 when the attempt's version is frozen (it is not the environment's newest, **or** a project pins it and it already has its picture, PHASE-013), or the candidate is not of this attempt or its picture is not stored yet; otherwise `UPDATE library_environment_version.reference_image_id` (replacing an earlier choice). Nothing else is written, and no version is added. `GET` calls write nothing: the candidates' state, the list of versions with what each changed and which projects pin it, and whether an attempt is frozen are all worked out on read. **Make the picture** also refuses a frozen newest version (the same rule) |
| Link the story's environments to the Character Lab (PHASE-013) | The same as the characters' links, with the environment tables: every action is a database write done before the answer (no job, no model call), commits once, reads the newest `environment_discovery` row and refuses (422) when there is none or the id is not in it. **Create** (`POST /api/projects/{id}/environment-links/{discovery_id}/create`) and **Link all** (`POST .../link-all`, every unlinked entry, in one transaction): `INSERT library_environment` (`name` from the discovery, `description` from its one-line description, the era `present`, `origin_project_id`, `origin_discovery_id`), `INSERT library_environment_version` (version 1, `source='ai'`) and `INSERT project_environment_link` (`how='created'`, `pinned_version=1`, `discovery_version`). **Map** (`PUT .../{discovery_id}` with `environment_id`): refused for a missing or archived environment, or one the project already uses for another entry; the link pins the environment's newest version (writing version 1 first if it has none), and a link that is already there is moved to the new environment. **Unlink** (`DELETE .../{discovery_id}`): `DELETE project_environment_link`; the library environment and its versions are never deleted. A link whose id is no longer in the newest list is kept and reported as orphaned. `GET` writes nothing: "a newer version is available" is worked out on read |
| Define the environments and make their pictures (PHASE-013) | `POST /api/projects/{id}/environment-definitions/{discovery_id}/run` (one environment) or `POST .../run` (Define all): refused with 422 when there is no saved story, no `story_bible` row, a `story_bible` that is out of date with the story, no list of scenes or one that is out of date, no list of environments, an entry that is not linked, or a linked environment that is archived. An environment the user **chose from the library** (`project_environment_link.how='mapped'`) is also refused unless the body has `confirm_overwrite: true`; Define all skips it, skips one that is already defined and current, and skips one that is already being defined (each is listed in `skipped` with the reason). Otherwise `INSERT job` (`type='define_environment'`, `provider='llm'`, `project_id` set, `dedupe_key='discovery_id'`, `input` as in Section 5). Nothing is written to `library_environment` yet. **Start**: `UPDATE job.input` with the exact request, then the paid call. **When the answer is usable**, one transaction does `UPDATE library_environment` (`definition` and the profile fields written from it, never `name` or `notes`), `INSERT library_environment_version` (`source='ai'`, `job_id`, `inputs`, `definition`), `UPDATE project_environment_link.pinned_version` to it, then `INSERT environment_reference` (`project_id`, `discovery_id`, `version_id`) and `INSERT job` (`write_environment_prompt`) for the picture, and finishes the job. **Then the lab's own machinery runs**: the prompt job writes the prompt from the new version's frozen profile, `on_prompt_written` starts **one** candidate (`INSERT lab_run` + `INSERT job` `lab_image` + `INSERT environment_reference_candidate`), and when its picture is stored `UPDATE library_environment_version.reference_image_id` makes it the canonical picture. `POST .../{discovery_id}/picture` starts another attempt for the pinned version when it has no picture (a failed or never-started one), and is refused otherwise. `GET` writes nothing: each entry's status (`unlinked`, `not_defined`, `defined`, `out_of_date` and why), its definition and its picture state (`unavailable`, `none`, `in_progress` with the stage, `failed` with the reason, `ready`) are worked out on read from the pinned version, its `inputs`, the newest definition job and the newest attempts |
| Define the scenes (PHASE-014) | `POST /api/projects/{id}/scene-definitions/{scene_id}/run` (one scene) or `POST .../run` (Define all): refused with 422 when there is no saved story, no `story_bible` row or one out of date, no list of scenes, characters or environments or one out of date, or a character or environment that is not linked and `defined`, and for a scene id not in the newest list. Otherwise `INSERT job` (`type='define_scene'`, `dedupe_key=scene_id`) with the story, the scene, its neighbours and every definition. Define all skips a scene that is defined and current and one being defined. The job writes one row: `INSERT scene_definition` (the next `version` of that scene) in the transaction that finishes the job. Nothing else is written: no library object changes and no pin moves. |
| Extract the events of the scenes (PHASE-015) | `POST /api/projects/{id}/scene-events/{scene_id}/run` (one scene) or `POST .../run` (Extract all): refused with 422 when there is no saved story, no `story_bible` row or one out of date, no list of scenes or characters or one out of date, and for a scene id not in the newest list or a scene whose definition is missing or out of date. Otherwise `INSERT job` (`type='extract_events'`, `dedupe_key=scene_id`) with the scene, its definition and the characters. Extract all skips a scene that is extracted and current, one without a current definition, and one being extracted. The job writes one row: `INSERT scene_events` (the next `version` of that scene) in the transaction that finishes the job. Nothing else is written: no library object changes and no pin moves. |
| Resolve the looks and environment states (PHASE-016) | `POST /api/projects/{id}/looks-and-states/run`: refused with 422 when there is no saved story, no `story_bible` row or one out of date, no list of scenes or characters or one out of date, a scene that is not defined or whose definition is out of date, or a character or environment a scene uses that is not linked. Otherwise `INSERT job` (`type='resolve_looks_states'`, one active job per project). The job writes, in the transaction that finishes it: `INSERT character_named_look` and `INSERT environment_state` for each **new** look or state (belonging to the library character or environment, `look_id` and `reference_image_id` NULL) and `INSERT look_state_resolution` (the next `version` of the project). Nothing else is written: no library version is added, no pin moves and no `character_look` or `lab_image` row changes. |
| Make the pictures of the new looks and states (PHASE-017) | `POST /api/projects/{id}/look-state-images/run` (all), `.../looks/{record_id}/run` or `.../states/{record_id}/run`: refused with 422 when there is no resolution or it is out of date, or, for the item, when its character or environment is not linked, its canonical images (or definition and picture) are not ready, the environment has a newer version than the pin, or its pictures exist or are being made. A look: `INSERT character_look` (`named_look_id`, `prompt` from the template, `status='choosing'`) with one candidate (`INSERT character_look_candidate`, one `lab_run` edit run and its `lab_image` job). A state: `INSERT lab_run` (16:9 edit of the pinned canonical picture) and its `lab_image` job, and `UPDATE environment_state SET lab_run_id, inputs`. When the pictures are stored: the master is taken, four angle runs follow, and when all five exist `UPDATE character_named_look SET look_id`, `INSERT library_character_version` (`source='ai'`, `named_looks`) and `UPDATE project_character_link SET pinned_version`; for a state `UPDATE environment_state SET reference_image_id`, `INSERT library_environment_version` (`source='ai'`, `states`, the canonical `reference_image_id` carried forward) and `UPDATE project_environment_link SET pinned_version`. Nothing else is written: `library_character.current_look_id` never changes. |
| Plan the speech units (PHASE-018) | `POST /api/projects/{id}/speech-units/{scene_id}/run` (one scene) or `POST .../run` (Plan all): refused with 422 when the scene has no events or its events are out of date, when the duration settings are out of order or the dialogue margin leaves under 1 s, and for a scene id not in the newest list. Otherwise one `INSERT speech_units` (the next `version` of that scene, `source='ai'`, `job_id` NULL) per planned scene, in the request itself: no job is made. Plan all skips a scene that is planned and current and one without current events. Nothing else is written. |
| Edit the story structure and the scenes (PHASE-037) | Each save is one request that checks the content and, only if it passes, inserts one row and commits (no job, no model call): `PUT /api/projects/{id}/story-bible`, `PUT .../discovery/{kind}` (the whole list), `PUT .../scenes` (the whole list), `PUT .../scene-definitions/{scene_id}`, `PUT .../scene-events/{scene_id}` and `PUT .../speech-units/{scene_id}` (a re-split: `{event_id, text}` in order). Each needs what a run needs (a saved story and the stages before it) and is refused with 422 while a job for the same target is queued or running. `INSERT story_bible`, `character_discovery`, `environment_discovery`, `scene_discovery`, `scene_definition`, `scene_events` or `speech_units` with `source='manual'`, `job_id` NULL, the next version and the `inputs` a run would have recorded now. A list save that removes a character or environment used by a scene's newest definition or events is refused, naming the scenes; a scene can be removed freely (a scene's own definition and events stay in their tables, as when the model drops one). The run endpoints take an optional `{confirm_replace_manual}`: with a newest `manual` row and no confirmation they refuse with 422 and write nothing, and Define all, Extract all and Plan all skip such scenes ("Written by you: use this scene's own button to replace it."). The pipeline adapters set the same consent (`Target.consent`), so the pipeline's "Allow overwrite" covers them. |
| Edit the shot plan, definition, references and prompt of a shot (PHASE-038) | Each save is one request that checks the content and, only if it passes, inserts one row and commits (no job, no model call): `PUT /api/projects/{id}/shot-plans/{scene_id}` (`{shots}`, the number of shots kept), `PUT .../shot-definitions/{scene_id}/{shot_id}`, `PUT .../shot-references/{scene_id}/{shot_id}` (`{lab_image_ids}`) and `PUT .../shot-prompts/{scene_id}/{shot_id}` (`{pieces}`). `INSERT shot_plan`, `shot_definition`, `shot_reference_manifest` or `shot_prompt` with `source='manual'`, `job_id` NULL, the next version and the `inputs` a run would have recorded now; a saved definition or manifest then starts what follows it (`services/shot_chain.py`). A save is refused with 422 while a job for the same target is queued or running. The run endpoints take `{confirm_replace_manual}` as in PHASE-037 (the four states have `needs_confirmation`); Plan all, Define all, Select all and Compile all skip a shot whose newest version is manual, and the pipeline's "Allow overwrite" covers them. A shot whose definition is manual is frozen in a continuity repair. |
| Give feedback to a model-written artifact (PHASE-038) | `POST .../shot-plans/{scene_id}/run`, `.../shot-definitions/{scene_id}/{shot_id}/run` and `.../shot-prompts/{scene_id}/{shot_id}/run` take `{confirm_replace_manual, feedback}`. With a note, the job (the same type as without one) is created with `input.feedback = {text, base_version, previous}`, refused with 422 while the target has a job or has no earlier version, and its request has the earlier result and the note as data blocks; the version it writes has `inputs.feedback = {text, base_version}`. The new prompt of a shot is never sent to the GPU by this: the user reads it and generates (`POST .../shot-takes/{scene_id}/{shot_id}/run`). |
| Read the prompt behind an artifact (PHASE-038) | `GET /api/jobs/{job_id}/prompt` (the messages, the answer and the settings of a model job, or the body of a media job, with `feedback`; paths, the server address and secrets are left out; 404 for an unknown job) and `GET /api/lab/images/{image_id}/prompt` (the prompt and the seed of a picture the Image Lab made). Nothing is written. |
| Make the speech of the speech units (PHASE-019) | `POST /api/projects/{id}/speech-audio/{scene_id}/{unit_id}/run` (one unit) or `POST .../run` (Make all): refused with 422 when the scene or unit is not in the newest plan, the scene's plan is out of date or missing, the unit's voice does not exist (a speaker not linked, a linked character with no saved voice at the pinned version, or no narrator voice), or that very speech is already being made. Otherwise, in one transaction, one `INSERT job` (`type='synthesize_speech_unit'`, `provider='gpu'`, deduped by `audio_key`) and one `INSERT speech_unit_audio` (`path` NULL) per unit. Make all skips a unit that is ready, in progress or cannot be made, and an identical line already being made. When the job succeeds, `store_result` fills in the row's file and measured length and finishes the job in one transaction; nothing else is written. |
| Plan the shots of a scene (PHASE-020) | `POST /api/projects/{id}/shot-plans/{scene_id}/run` (one scene) or `POST .../run` (Plan all): refused with 422 when the scene is not in the newest list, is not defined or its definition is out of date, its events or speech plan are missing or out of date, **any unit's speech is not ready** (the answer names them), or the characters and environment it chose are not linked and defined; it returns the running job when that scene is already being planned. Otherwise one `INSERT job` (`type='plan_shots'`, `provider='llm'`, `restart_rule='never_rerun'`, deduped by `scene_id`). Plan all skips a scene that is planned and current, one being planned, and one that cannot be planned, with a reason each. When the job succeeds, `save_shot_plan` inserts the next `shot_plan` version of the scene and finishes the job in one transaction; when the answer is unusable twice, the job fails with the reason and nothing is stored. |
| Define the shots of a scene (PHASE-022) | `POST /api/projects/{id}/shot-definitions/{scene_id}/{shot_id}/run` (one shot), `POST .../{scene_id}/run` (every shot of one scene) or `POST .../run` (Define all): refused with 422 when the scene is not in the newest list, the shot is not in its newest shot plan, the plan is not current and **ready for generation**, or the looks and states are not resolved, current and covering the scene (the answer says which); it returns the running job when that shot is already being defined. Otherwise one `INSERT job` per shot (`type='define_shot'`, `provider='llm'`, `restart_rule='never_rerun'`, deduped by `shot_key`). Define all skips a shot that is defined and current, one being defined, and a scene that cannot be defined, with a reason each. When the job succeeds, `save_shot_definition` inserts the next `shot_definition` version of the shot and finishes the job in one transaction; when the answer is unusable twice, the job fails with the reason and nothing is stored. |
| Check the continuity of a scene's shots (PHASE-023) | **Automatically** after a `define_shot` job succeeds (`shot_continuity.queue_check_if_ready`, in the job after its commit), when every shot of the scene is defined and current, nothing is running for the scene and no check covers these definitions; or by hand: `POST /api/projects/{id}/shot-continuity/{scene_id}/run` (one scene, round 0, refused with 422 when a shot is not defined and current, with the reason; it returns the running job when the scene is already being checked) or `POST .../run` (Check all, which skips a consistent scene, a scene being checked and one that cannot be checked, with a reason each). One `INSERT job` (`type='check_shot_continuity'`, `provider='llm'`, `restart_rule='never_rerun'`, deduped by `scene_id`). When the job succeeds, `save_check` inserts the next `shot_continuity_check` version of the scene and finishes the job in one transaction; when the answer is unusable twice, the job fails with the reason and nothing is stored. After that commit, if there are mismatches and the check's `round` is below `shot_continuity_max_rounds`, `queue_repairs` queues one `repair_shot_cut` job for each cut of the next wave (cuts that share no shot); the last repair of the wave to finish queues the next check. A mismatch can also be repaired by hand with `POST /api/projects/{id}/shot-continuity/{scene_id}/cuts/{boundary_id}/repair` (**Fix this cut**, round 0, refused with 422 and the reason when the scene is busy, the check does not cover the shots or the cut lines up). Nothing else reads the check: generation does not wait for it. |
| Choose a shot's reference pictures (PHASE-024) | **Automatically** after a `define_shot` job succeeds (`shot_references.select_if_ready`, in the job after its commit), or by hand: `POST /api/projects/{id}/shot-references/{scene_id}/{shot_id}/run`, `.../{scene_id}/run` or `.../run` (Select all); each answers 200 with the shots chosen and those skipped with a reason. No job: one `INSERT shot_reference_manifest` (`source='ai'`, `job_id` NULL, the next `version` of the shot, `inputs`, `content`) per shot chosen, committed once per request; a shot with a missing picture stores nothing. Nothing is written to the Character Lab and no pin moves. **With the language model (PHASE-033, the default setting):** the same triggers insert one `select_shot_references` job per shot instead (`provider='llm'`, `input` holds the shot definition, the catalog and the `inputs`, deduped by `shot_key`; the answer is 200 with `queued`), and the job, in one transaction, `INSERT`s the `shot_reference_manifest` row (`job_id` set, `content.method` `llm`, or `deterministic` with a `fallback_reason` when the model could not be used) and finishes; a shot with a missing picture is refused before the job is made. After it commits, the job plans the shot's generation request and queues its prompt, as the fixed rule's path does |
| Plan a shot's generation request (PHASE-025) | **Automatically** after a shot's manifest is chosen (`generation_requests.plan_if_ready`, in the `define_shot` job after its commit and in the manifest endpoints after theirs), or by hand: `POST /api/projects/{id}/generation-requests/{scene_id}/{shot_id}/run`, `.../{scene_id}/run` or `.../run` (Plan all); each answers 200 with the shots planned and those skipped with a reason (a single shot that cannot be planned is 422 with the reason). No job and no GPU call: one `INSERT generation_request` (`source='ai'`, `job_id` NULL, the next `version` of the shot, `inputs`, `content`) per shot planned, committed once per request; a shot outside the duration bounds, with speech not ready or with more than three dialogue lines stores nothing. No file is uploaded and no seed is chosen: that is PHASE-027 |
| Compile a shot's H3 prompt (PHASE-026) | **Automatically** after a shot's generation request is planned (`shot_prompts.queue_after_planning`, after the commit in the `define_shot` and `repair_shot_cut` jobs and in the endpoints that plan requests), or by hand: `POST /api/projects/{id}/shot-prompts/{scene_id}/{shot_id}/run`, `.../{scene_id}/run` or `.../run` (Compile all); each answers 202 with the job or jobs started (a single shot that cannot be compiled is 422 with the reason; a shot that already has a current prompt is skipped by the scene and project presses, not by the shot's own). One `INSERT job` (`type='compile_shot_prompt'`, `provider='llm'`, `restart_rule='never_rerun'`, deduped by `scene_id/shot_id`). When the job succeeds, `save_shot_prompt` inserts the next `shot_prompt` version of the shot (`source='ai'`, the job's id, `inputs`, `content`) and finishes the job in one transaction; when the answer is unusable twice (it fails a check), the job fails with the reason and nothing is stored. Nothing is written to the Character Lab, no file is made and no pin moves. Nothing is sent to the video model: that is PHASE-027 |
| Generate a shot's clip (PHASE-027) | **Only by hand:** `POST /api/projects/{id}/shot-takes/{scene_id}/{shot_id}/run`, `.../{scene_id}/run` or `.../run` (Generate all); a single shot that cannot be generated is 422 with the reason, the scene and project presses skip it with the reason and skip a shot that already has a current take. In one transaction: one `INSERT job` (`type='generate_shot'`, `provider='gpu'`, `restart_rule='resume'`, deduped by `scene_id/shot_id`, `input` as in Section 5) and one `INSERT shot_take` (the next `take_number`, a new random `seed`, `shot_prompt_id`, `generation_request_id`, `job_id`, `inputs`). The job uploads the pictures and audio, submits, polls and downloads like a lab clip; when the clip passes ffprobe, one transaction stores the file under `media/{project_id}/`, fills in the take's `path`, `size_bytes`, `sha256`, `width`, `height`, `frame_count`, `duration_s` and `audio`, writes `validation` (PHASE-029), sets `selected_at` only if the clip passed its check, and marks the job succeeded. A clip that cannot be read fails the job and the take stays without a `path`. |
| Select a take (PHASE-027) | `POST /api/projects/{id}/shot-takes/{scene_id}/{shot_id}/takes/{take_id}/select`: one `UPDATE shot_take SET selected_at` on a ready take of that shot that passed its check (a time after every other take's of the shot); 422 for a take that is not ready, has not been checked, failed its check, is not that shot's or does not exist. No other row changes. |
| Check a clip, retry a failed one (PHASE-029) | **Automatically** when a clip is stored: `jobs/generate_shot.py` measures it (ffprobe and a full decode), and in the transaction that finishes the job writes `shot_take.validation` and, only when it passed, `selected_at`. After that commit, a `kind: "clip"` failure calls `shot_takes.queue_retry` (one `INSERT job` and one `INSERT shot_take` with `inputs.retry`, at most `shot_take_max_retries` per chain). An unreadable clip writes the failed check on its take, fails the job and is retried the same way. **By hand for earlier takes:** `POST /api/projects/{id}/shot-takes/check` (202 `{job_id}`; 422 when nothing is unchecked) inserts one `check_shot_takes` job, which `UPDATE`s `validation` of each unchecked ready take. |
| Check a take's dialogue (PHASE-031) | **Automatically** when a clip with dialogue passes its technical check: `jobs/generate_shot.py` inserts one `check_take_dialogue` job (`provider='gpu'`, deduped by `take_id`) in the same transaction that stores the clip, and sets no `selected_at`. The job uploads the clip to Parakeet, polls, downloads the transcript and, in one transaction, `UPDATE`s `shot_take.dialogue_check` (and `selected_at` when it passed and the take has none) and finishes. A failed check calls `shot_takes.queue_retry` (one `INSERT job` and one `INSERT shot_take` with `inputs.retry`, within `shot_take_max_retries`). **By hand for earlier takes:** `POST /api/projects/{id}/shot-takes/check` also inserts the missing `check_take_dialogue` jobs, after the `check_shot_takes` job has judged the clips with no technical check. |
| Render the story (PHASE-028) | **Only by hand:** `POST /api/projects/{id}/story-renders/run` (202 `{job_id}`; 422 with the reason when it cannot be done: no scenes, a scene or shot not ready, a shot with no clip, a missing or too short clip file, a missing narration audio; 404 for an unknown project). One `INSERT job` (`type='render_story'`, `provider='local'`, `restart_rule='start_again'`, `input.timeline` frozen). The job trims every clip to its frames, builds the narration layer, joins and mixes, and checks the result; **only then** one transaction stores the file under `media/{project_id}/`, inserts the `story_render` row (next `render_number`, `inputs`, `levels`, `path`, measured `size_bytes`, `sha256`, `width`, `height`, `frame_count`, `duration_s`, `audio`) and marks the job succeeded. A failure fails the job, adds no row and removes the temporary files. Reads (`GET .../story-renders`) change nothing; out of date is computed there. |
| Download a render's caption file (CAP-002) | **Only by hand:** `GET /api/projects/{id}/story-renders/{render_number}/captions.ytt` (200 with the YTT file as an attachment; 404 for an unknown project or render, or a render with no caption track; 422 when the stored track cannot be read). A read: the file is written from `story_render.inputs["captions"]` on every request, nothing is stored and nothing changes. |
| Render one scene (SCN-003) | **Only by hand:** `POST /api/projects/{id}/scene-renders/{scene_id}/run` (202 `{job_id}`; 404 for an unknown project; 422 with the reason when it cannot be done: an unknown scene, a scene with no shot plan, or a shot that is not ready; if a render of the scene is already waiting or running, that job's id is returned and no second job is made). One `INSERT job` (`type='render_scene'`, `provider='local'`, `restart_rule='start_again'`, `dedupe_key=scene_id`, `input` as in Section 5, "The scene render"). On success the job writes one `scene_render` row and its video file in the transaction that finishes it. A shot without a clip is **not** a reason to refuse: it gets a placeholder. `GET /api/projects/{id}/scene-renders` writes nothing; it lists every scene with its renders, their out-of-date reasons and what the next render would be. |
| Run the whole story pipeline (PHASE-030) | **Only by hand:** `POST /api/projects/{id}/story-pipeline/run` with `{pause_after, confirm_overwrite, scope, scenes, remake_from}` (SCN-004: `scenes` and `remake_from` limit the run to some scenes and make a step again in them; 202 `{job_id}`; 409 while a target needs overwrite consent and `confirm_overwrite` is false (for scope `out_of_date` only the out-of-date targets count); 422 for an unknown step or scope, a scope `out_of_date` while nothing is out of date, no saved story, or another job of the project waiting or running; 404 for an unknown project; a run already going is returned as it is). One `INSERT job` (`type='story_pipeline'`, `provider='local'`, `restart_rule='resume'`, `input` as in Section 5). The job then writes, on each tick, only `job.output`, `job.phase` and `job.provider_job_id` of its own row (through `store.save_progress`, which does nothing once the run is cancelled), and **makes the rows each stage's own start function makes**: `INSERT job` for a stage's jobs (their input, dedupe and restart rules are the stage's), and for the four inline steps the stage's own writes, as its "make all" button does (a run of scope `out_of_date` uses the per-scene or per-shot call of `speech_units`, `references` and `generation_requests` instead, so it writes only for the targets it chose; `links`: a library character or environment and its project link for each unlinked entry, which is `character_links.link_all` and `environment_links.link_all`; `speech_units`: `speech_unit` rows; `references`: `shot_reference_manifest` rows; `generation_requests`: `generation_request` rows). The run adds no write of its own to any of these tables. `POST .../story-pipeline/scene-review/{scene_id}` (SCN-010, body `{rejected: [{step, target}]}`; 200 `{job_id}`; 422 when the scene is not waiting at a review, or a step or target is not one the review lists) is one `UPDATE job SET input` that appends `{scene, rejected}` to `scene_answers` (the run applies it on its next look; only while the run is going). `POST .../story-pipeline/continue` (200 `{job_id}`; 422 when the run is not paused) is one `UPDATE job SET output` (`paused_at` cleared, the step added to `continued`). **Stop** is `POST /api/jobs/{id}/cancel` on the run: the run is cancelled and its queued jobs, and the queued jobs of the project made after it, are cancelled too; a job already running finishes. Reads (`GET .../story-pipeline`) change nothing. |
| Continue a paused run, and review it (PHASE-030, PHASE-041) | **Only by hand:** `POST /api/projects/{id}/story-pipeline/continue`, with an optional body `{rejected: [{step, target}]}` (200 `{job_id}`; 422 when the run is not paused, when a rejection is sent to a run that is not at a review point, or when a step or target is not one the review point lists; 404 for an unknown project). It writes only the run's own `job.output` (`paused_at` or `review_at` cleared, `continued` or `reviewed` extended, `rejected` filled and the tries of the rejected targets cleared, `recheck` set), through `store.save_progress`. The rows of a remade target are the ones its stage's own start function makes (a new artifact version, one more take, a new environment picture); nothing is deleted. The saved review points are written by `PATCH /api/projects/{id}` (`UPDATE project SET review_points`). |

Throughout, the **GPU API contract guard** (Section 6.5) reads/writes `api_snapshot` independently of any one project, and the **Settings page** (Section 3.7) reads/writes `setting` independently of any one project.

---

## 8. Assumptions and additions beyond ANALYSIS.md

`ANALYSIS.md` Section 4.3 gives field names and a one-line purpose for each; it does not specify SQL-level detail. Everything below is my addition to make the model concrete, listed here instead of buried silently in the tables above, so you can tell what's sourced versus what's a convention I picked:

1. **Primary keys:** plain `INTEGER PRIMARY KEY` (SQLite rowid) on every table except `setting` (keyed by `key`). This is the simplest option for a single-file SQLite database. `ANALYSIS.md` only mentions UUIDs for on-disk **file names** (Section 3.5), not database primary keys.
2. **Table names:** lowercase `snake_case`, singular (`project`, `asset`, `job`, `setting`, `api_snapshot`), mapped from the PascalCase model names in `ANALYSIS.md`.
3. **Cascade rules:** `ON DELETE CASCADE` from `project` to its owned rows (`asset`, `job`), and `ON DELETE SET NULL` for the optional asset reference on `job` (so deleting one asset doesn't delete a whole job). `ANALYSIS.md` doesn't state delete behaviour anywhere; this is a reasonable default, not a documented rule.
4. **Indexes** beyond the primary/foreign keys (Section 4, "Recommended indexes") are my suggestions based on the dispatcher's described access patterns (Section 3.3), not a list given in `ANALYSIS.md`.
5. **`job.input` / `job.output` JSON shapes.** Those of the labs' jobs were built in Phases 19 to 22 (the `lab_video` and `write_lab_video_prompt` shapes of Phase 19 were checked against mock servers that answer like the real ones, not yet against the real GPU server; the `lab_voice` shape of Phase 21 was run on a scratch database against a mocked GPU server, including a pre-emption of the second of three pieces, not yet against the real Breeze TTS endpoint); the rest are my reasonable fill-ins consistent with the prose description and should be treated as a starting point, not a spec.
6. **Timestamp population** (`DEFAULT CURRENT_TIMESTAMP`) is a SQLite/SQLAlchemy convention I chose; `ANALYSIS.md` doesn't describe how timestamp columns get their values.
7. **`CHECK` constraints** for the enum-like fields (`kind`, `source`, `status`, `type`, `provider`, `state`) enforce exactly the allowed values listed in `ANALYSIS.md` Section 4.3 — these values are sourced, the `CHECK` mechanism itself is my addition for data integrity at the database level (SQLite has no native enum type).

None of the above requires a different design — they're implementation choices within the model `ANALYSIS.md` already settled on. If you'd prefer different choices (e.g., UUID primary keys, plural table names, no `CHECK` constraints), they're easy to change before any migration is written, since no code exists yet.
