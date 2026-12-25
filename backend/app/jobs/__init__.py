"""Background jobs (ANALYSIS.md Section 3.3).

- `store.py`: every change to a `job` row.
- `handlers.py`: the interface a job type implements, and the registry.
- `dispatcher.py`: the one loop that moves jobs forward.
- `phases.py`: the phase labels the UI shows.
- one module per job type: the labs (`generate_lab_video.py`, `write_lab_video_prompt.py`,
  `lab_voice.py`, `generate_lab_image.py`, `generate_lab_music.py`, `write_lab_music_prompt.py`,
  `write_chat_reply.py`) and the Character lab
  (`write_character_look_prompt.py`, `write_character_take_prompt.py`) and the story stages
  (`write_story_bible.py`, `discover_characters.py`, `discover_environments.py`,
  `discover_scenes.py`, `define_character.py`, `discover_relations.py`, `design_voice.py`,
  `define_environment.py`, `define_scene.py`, `extract_events.py`,
  `resolve_looks_states.py`, `synthesize_speech_unit.py`, `plan_shots.py`, `define_shot.py`,
  `check_shot_continuity.py`, `repair_shot_cut.py`, `compile_shot_prompt.py`, `generate_shot.py`,
  `render_story.py`, `render_scene.py`, `check_shot_takes.py`, `check_take_dialogue.py`,
  `select_shot_references.py`), the run of the whole story pipeline (`story_pipeline.py`)
  and the environment library
  (`write_environment_prompt.py`), the Music Bible (`write_music_bible.py`) and the music themes
  (`write_music_theme_prompt.py`), the music plan (`write_music_plan.py`) and the music cues
  (`write_music_cue.py`, `audit_music_cues.py`) and the rewrite of a rejected music take's prompt
  (`rewrite_music_prompt.py`), the prompt of a continuous explainer's sound effects
  (`write_sound_effect.py`), the placement of the music on the timeline (`place_music.py`)
  and the preview of the music in context (`preview_music_mix.py`), and the timing of the words
  of an explainer's speech (`time_speech_words.py`) and the callout plan of an explainer
  (`write_callout_plan.py`), the research brief of the evidence layer
  (`write_evidence_brief.py`), the import of a round's results (`import_evidence.py`), the video
  of a piece of evidence (`render_evidence_clip.py`), an owner's video made ready as footage
  (`prepare_footage_file.py`), the video of a footage piece (`render_footage_clip.py`), the
  generated component and the preview of a motion callout
  (`write_callout_component.py`, `render_callout_preview.py`), and the
  Audio video lab of a character (`time_lab_speech_words.py`, `render_av_test.py`), and the
  brief and the word timing of a Graphics lab run
  (`write_lab_graphic_brief.py`, `time_lab_graphic_words.py`), the template spec of a Graphics lab
  run (`write_lab_graphic_template_spec.py`), the generated component of a Graphics lab run
  (`write_lab_graphic_component.py`) and the video of a Graphics lab render
  (`render_lab_graphic.py`), and the transcription and the split of a full recording of a
  recorded explainer (`time_voice_recording.py`, `split_voice_recording.py`), and the splice of
  the patches recorded for one (`splice_voice_recording.py`), and the layout of a scene's text
  for reading it aloud (`format_reading_text.py`), and the thumbnail ideas and the image prompt
  of one idea (`write_thumbnail_ideas.py`, `write_thumbnail_prompt.py`), and the motion trace
  of a drawn graphic, of a shot and of the Graphics lab (`trace_shot_graphic.py`,
  `trace_lab_graphic.py`, SND-002), and the slicing of a sound kit source into takes
  (`slice_sound_kit.py`, SND-004), and the sound preview of a traced graphic
  (`preview_graphic_sounds.py`, SND-006).
- the steps the three discovery jobs share: `discovery_job.py`.
- the shared steps of the remote (GPU server) jobs: `gpu_job.py` (the constants and the
  retry rules), `remote_video.py` (the video jobs), `remote_image.py` (the Qwen image jobs)
  and `synthesize_speech.py` (the speech jobs).
- `llm_call.py`: the paid call the language model jobs share.

A new job type is a new handler module plus one line in `register_handlers` below. The
dispatcher loop is not touched.
"""

from __future__ import annotations


def register_handlers() -> None:
    """Registers every job type's handler. Called once, by `dispatcher.start()`.

    Imports are inside the function so that importing `app.jobs` stays cheap and the
    handler modules can import the rest of the package without a cycle.
    """
    from app.jobs import handlers
    from app.jobs.audit_music_cues import AuditMusicCuesHandler
    from app.jobs.check_shot_continuity import CheckShotContinuityHandler
    from app.jobs.check_shot_takes import CheckShotTakesHandler
    from app.jobs.check_take_dialogue import CheckTakeDialogueHandler
    from app.jobs.compile_shot_prompt import CompileShotPromptHandler
    from app.jobs.define_character import DefineCharacterHandler
    from app.jobs.define_environment import DefineEnvironmentHandler
    from app.jobs.define_scene import DefineSceneHandler
    from app.jobs.define_shot import DefineShotHandler
    from app.jobs.describe_photo import DescribePhotoHandler
    from app.jobs.design_voice import DesignVoiceHandler
    from app.jobs.discover_characters import DiscoverCharactersHandler
    from app.jobs.discover_environments import DiscoverEnvironmentsHandler
    from app.jobs.discover_relations import DiscoverRelationsHandler
    from app.jobs.discover_scenes import DiscoverScenesHandler
    from app.jobs.extract_events import ExtractEventsHandler
    from app.jobs.format_reading_text import FormatReadingTextHandler
    from app.jobs.generate_lab_image import GenerateLabImageHandler
    from app.jobs.generate_lab_music import GenerateLabMusicHandler
    from app.jobs.generate_lab_video import GenerateLabVideoHandler
    from app.jobs.generate_shot import GenerateShotHandler
    from app.jobs.import_evidence import ImportEvidenceHandler
    from app.jobs.import_footage import ImportFootageHandler
    from app.jobs.lab_voice import LabVoiceHandler
    from app.jobs.place_music import PlaceMusicHandler
    from app.jobs.plan_environment_views import PlanEnvironmentViewsHandler
    from app.jobs.plan_shots import PlanShotsHandler
    from app.jobs.prepare_footage_file import PrepareFootageFileHandler
    from app.jobs.preview_graphic_sounds import PreviewGraphicSoundsHandler
    from app.jobs.preview_music_mix import PreviewMusicMixHandler
    from app.jobs.publish_youtube import PublishYouTubeHandler
    from app.jobs.render_av_test import RenderAvTestHandler
    from app.jobs.render_callout_preview import RenderCalloutPreviewHandler
    from app.jobs.render_evidence_clip import RenderEvidenceClipHandler
    from app.jobs.render_footage_clip import RenderFootageClipHandler
    from app.jobs.render_lab_graphic import RenderLabGraphicHandler
    from app.jobs.render_scene import RenderSceneHandler
    from app.jobs.render_shot_graphic import RenderShotGraphicHandler
    from app.jobs.render_story import RenderStoryHandler
    from app.jobs.repair_shot_cut import RepairShotCutHandler
    from app.jobs.resolve_looks_states import ResolveLooksStatesHandler
    from app.jobs.rewrite_music_prompt import RewriteMusicPromptHandler
    from app.jobs.select_shot_references import SelectShotReferencesHandler
    from app.jobs.slice_sound_kit import SliceSoundKitHandler
    from app.jobs.splice_voice_recording import SpliceVoiceRecordingHandler
    from app.jobs.split_voice_recording import SplitVoiceRecordingHandler
    from app.jobs.stage_scene import StageSceneHandler
    from app.jobs.story_pipeline import StoryPipelineHandler
    from app.jobs.suggest_evidence_claims import SuggestEvidenceClaimsHandler
    from app.jobs.suggest_footage_marks import SuggestFootageMarksHandler
    from app.jobs.suggest_graphic_suggestions import SuggestGraphicSuggestionsHandler
    from app.jobs.synthesize_speech_unit import SynthesizeSpeechUnitHandler
    from app.jobs.time_lab_graphic_words import TimeLabGraphicWordsHandler
    from app.jobs.time_lab_speech_words import TimeLabSpeechWordsHandler
    from app.jobs.time_speech_words import TimeSpeechWordsHandler
    from app.jobs.time_voice_recording import TimeVoiceRecordingHandler
    from app.jobs.trace_lab_graphic import TraceLabGraphicHandler
    from app.jobs.trace_shot_graphic import TraceShotGraphicHandler
    from app.jobs.write_callout_component import WriteCalloutComponentHandler
    from app.jobs.write_callout_look import WriteCalloutLookHandler
    from app.jobs.write_callout_plan import WriteCalloutPlanHandler
    from app.jobs.write_character_look_prompt import WriteCharacterLookPromptHandler
    from app.jobs.write_character_take_prompt import WriteCharacterTakePromptHandler
    from app.jobs.write_chat_reply import WriteChatReplyHandler
    from app.jobs.write_environment_prompt import WriteEnvironmentPromptHandler
    from app.jobs.write_environment_view_prompt import WriteEnvironmentViewPromptHandler
    from app.jobs.write_evidence_brief import WriteEvidenceBriefHandler
    from app.jobs.write_footage_brief import WriteFootageBriefHandler
    from app.jobs.write_graphic_theme import WriteGraphicThemeHandler
    from app.jobs.write_lab_graphic_brief import WriteLabGraphicBriefHandler
    from app.jobs.write_lab_graphic_component import WriteLabGraphicComponentHandler
    from app.jobs.write_lab_graphic_template_spec import WriteLabGraphicTemplateSpecHandler
    from app.jobs.write_lab_music_prompt import WriteLabMusicPromptHandler
    from app.jobs.write_lab_video_prompt import WriteLabVideoPromptHandler
    from app.jobs.write_music_bible import WriteMusicBibleHandler
    from app.jobs.write_music_cue import WriteMusicCueHandler
    from app.jobs.write_music_plan import WriteMusicPlanHandler
    from app.jobs.write_music_theme_prompt import WriteMusicThemePromptHandler
    from app.jobs.write_shot_graphic_brief import WriteShotGraphicBriefHandler
    from app.jobs.write_shot_graphic_component import WriteShotGraphicComponentHandler
    from app.jobs.write_sound_effect import WriteSoundEffectHandler
    from app.jobs.write_story_bible import WriteStoryBibleHandler
    from app.jobs.write_thumbnail_ideas import WriteThumbnailIdeasHandler
    from app.jobs.write_thumbnail_prompt import WriteThumbnailPromptHandler
    from app.jobs.write_youtube_draft import WriteYouTubeDraftHandler

    handlers.register(GenerateLabVideoHandler())
    handlers.register(WriteLabVideoPromptHandler())
    handlers.register(LabVoiceHandler())
    handlers.register(GenerateLabMusicHandler())
    handlers.register(WriteLabMusicPromptHandler())
    handlers.register(WriteChatReplyHandler())
    handlers.register(GenerateLabImageHandler())
    handlers.register(WriteCharacterLookPromptHandler())
    handlers.register(WriteCharacterTakePromptHandler())
    handlers.register(DescribePhotoHandler())
    handlers.register(WriteStoryBibleHandler())
    handlers.register(DiscoverCharactersHandler())
    handlers.register(DiscoverEnvironmentsHandler())
    handlers.register(DiscoverScenesHandler())
    handlers.register(DefineCharacterHandler())
    handlers.register(DiscoverRelationsHandler())
    handlers.register(DesignVoiceHandler())
    handlers.register(WriteEnvironmentPromptHandler())
    handlers.register(DefineEnvironmentHandler())
    handlers.register(DefineSceneHandler())
    handlers.register(ExtractEventsHandler())
    handlers.register(ResolveLooksStatesHandler())
    handlers.register(SynthesizeSpeechUnitHandler())
    handlers.register(PlanShotsHandler())
    handlers.register(DefineShotHandler())
    handlers.register(CheckShotContinuityHandler())
    handlers.register(RepairShotCutHandler())
    handlers.register(CompileShotPromptHandler())
    handlers.register(GenerateShotHandler())
    handlers.register(RenderStoryHandler())
    handlers.register(RenderSceneHandler())
    handlers.register(CheckShotTakesHandler())
    handlers.register(StoryPipelineHandler())
    handlers.register(CheckTakeDialogueHandler())
    handlers.register(SelectShotReferencesHandler())
    handlers.register(StageSceneHandler())
    handlers.register(PlanEnvironmentViewsHandler())
    handlers.register(WriteEnvironmentViewPromptHandler())
    handlers.register(WriteMusicBibleHandler())
    handlers.register(WriteMusicThemePromptHandler())
    handlers.register(WriteMusicPlanHandler())
    handlers.register(WriteMusicCueHandler())
    handlers.register(AuditMusicCuesHandler())
    handlers.register(RewriteMusicPromptHandler())
    handlers.register(WriteSoundEffectHandler())
    handlers.register(PlaceMusicHandler())
    handlers.register(PreviewMusicMixHandler())
    handlers.register(TimeSpeechWordsHandler())
    handlers.register(WriteCalloutPlanHandler())
    handlers.register(WriteCalloutLookHandler())
    handlers.register(WriteCalloutComponentHandler())
    handlers.register(RenderCalloutPreviewHandler())
    handlers.register(TimeLabSpeechWordsHandler())
    handlers.register(RenderAvTestHandler())
    handlers.register(WriteLabGraphicBriefHandler())
    handlers.register(TimeLabGraphicWordsHandler())
    handlers.register(WriteLabGraphicTemplateSpecHandler())
    handlers.register(WriteLabGraphicComponentHandler())
    handlers.register(RenderLabGraphicHandler())
    handlers.register(TraceLabGraphicHandler())
    handlers.register(WriteGraphicThemeHandler())
    handlers.register(WriteShotGraphicBriefHandler())
    handlers.register(WriteShotGraphicComponentHandler())
    handlers.register(RenderShotGraphicHandler())
    handlers.register(TraceShotGraphicHandler())
    handlers.register(SliceSoundKitHandler())
    handlers.register(PreviewGraphicSoundsHandler())
    handlers.register(SuggestEvidenceClaimsHandler())
    handlers.register(SuggestFootageMarksHandler())
    handlers.register(SuggestGraphicSuggestionsHandler())
    handlers.register(PrepareFootageFileHandler())
    handlers.register(WriteEvidenceBriefHandler())
    handlers.register(WriteFootageBriefHandler())
    handlers.register(ImportEvidenceHandler())
    handlers.register(ImportFootageHandler())
    handlers.register(RenderEvidenceClipHandler())
    handlers.register(RenderFootageClipHandler())
    handlers.register(WriteThumbnailIdeasHandler())
    handlers.register(WriteThumbnailPromptHandler())
    handlers.register(WriteYouTubeDraftHandler())
    handlers.register(PublishYouTubeHandler())
    handlers.register(TimeVoiceRecordingHandler())
    handlers.register(SplitVoiceRecordingHandler())
    handlers.register(SpliceVoiceRecordingHandler())
    handlers.register(FormatReadingTextHandler())
