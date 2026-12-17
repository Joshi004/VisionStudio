"""All routes live under `/api` (ITERATION_1_PHASES.md Section 4.3)."""

from __future__ import annotations

from fastapi import APIRouter

from app.api import (
    av_lab,
    callout_graphics,
    callout_look,
    callout_plan,
    character_definitions,
    character_images,
    character_lab,
    character_links,
    character_relations,
    chat_lab,
    db_snapshots,
    deletion,
    discovery,
    environment_definitions,
    environment_lab,
    environment_links,
    environment_views,
    evidence,
    evidence_claims,
    footage,
    footage_files,
    footage_marks,
    footage_review,
    generation_requests,
    gpu,
    graphic_briefs,
    graphic_proposals,
    graphic_theme,
    graphics_lab,
    health,
    image_lab,
    jobs,
    look_state_images,
    look_state_resolution,
    media,
    mix_meter,
    music_bible,
    music_cues,
    music_lab,
    music_placement,
    music_plan,
    music_preview,
    music_takes,
    music_themes,
    pipeline_board,
    project_cast,
    project_overview,
    projects,
    scene_definitions,
    scene_events,
    scene_renders,
    scene_staging,
    scenes,
    settings,
    shot_continuity,
    shot_definitions,
    shot_graphics,
    shot_plans,
    shot_prompts,
    shot_references,
    shot_takes,
    sound_effects,
    sound_kit,
    speech_audio,
    speech_units,
    staleness,
    story_bible,
    story_pipeline,
    story_renders,
    story_voices,
    thumbnails,
    video_lab,
    visuals_preview,
    voice_lab,
    voice_recordings,
    youtube,
)

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router, tags=["health"])
api_router.include_router(db_snapshots.router, tags=["db-snapshots"])
api_router.include_router(projects.router, tags=["projects"])
api_router.include_router(story_bible.router, tags=["story-bible"])
api_router.include_router(music_bible.router, tags=["music-bible"])
api_router.include_router(music_themes.router, tags=["music-themes"])
api_router.include_router(music_plan.router, tags=["music-plan"])
api_router.include_router(callout_plan.router, tags=["callout-plan"])
api_router.include_router(callout_look.router, tags=["callout-look"])
api_router.include_router(callout_graphics.router, tags=["callout-graphics"])
api_router.include_router(evidence_claims.router, tags=["evidence-claims"])
api_router.include_router(evidence.router, tags=["evidence"])
api_router.include_router(footage.router, tags=["footage"])
api_router.include_router(footage_marks.router, tags=["footage-marks"])
api_router.include_router(graphic_proposals.router, tags=["graphic-proposals"])
api_router.include_router(visuals_preview.router, tags=["visuals-preview"])
api_router.include_router(footage_files.router, tags=["footage-files"])
api_router.include_router(footage_review.router, tags=["footage-review"])
api_router.include_router(graphic_theme.router, tags=["graphic-theme"])
api_router.include_router(graphic_briefs.router, tags=["graphic-briefs"])
api_router.include_router(thumbnails.router, tags=["thumbnails"])
api_router.include_router(music_cues.router, tags=["music-cues"])
api_router.include_router(music_takes.router, tags=["music-takes"])
api_router.include_router(sound_effects.router, tags=["sound-effects"])
api_router.include_router(sound_kit.router, tags=["sound-kit"])
api_router.include_router(music_placement.router, tags=["music-placement"])
api_router.include_router(music_preview.router, tags=["music-preview"])
api_router.include_router(discovery.router, tags=["discovery"])
api_router.include_router(scenes.router, tags=["scenes"])
api_router.include_router(character_links.router, tags=["character-links"])
api_router.include_router(character_relations.router, tags=["character-relations"])
api_router.include_router(character_definitions.router, tags=["character-definitions"])
api_router.include_router(character_images.router, tags=["character-images"])
api_router.include_router(story_voices.router, tags=["story-voices"])
api_router.include_router(settings.router, tags=["settings"])
api_router.include_router(gpu.router, tags=["gpu"])
api_router.include_router(jobs.router, tags=["jobs"])
api_router.include_router(image_lab.router, tags=["image-lab"])
api_router.include_router(video_lab.router, tags=["video-lab"])
api_router.include_router(voice_lab.router, tags=["voice-lab"])
api_router.include_router(music_lab.router, tags=["music-lab"])
api_router.include_router(chat_lab.router, tags=["chat-lab"])
api_router.include_router(graphics_lab.router, tags=["graphics-lab"])
api_router.include_router(character_lab.router, tags=["character-lab"])
api_router.include_router(av_lab.router, tags=["av-lab"])
api_router.include_router(environment_lab.router, tags=["environment-lab"])
api_router.include_router(environment_links.router, tags=["environment-links"])
api_router.include_router(environment_definitions.router, tags=["environment-definitions"])
api_router.include_router(environment_views.router, tags=["environment-views"])
api_router.include_router(scene_definitions.router, tags=["scene-definitions"])
api_router.include_router(scene_events.router, tags=["scene-events"])
api_router.include_router(scene_staging.router, tags=["scene-staging"])
api_router.include_router(look_state_resolution.router, tags=["look-state-resolution"])
api_router.include_router(look_state_images.router, tags=["look-state-images"])
api_router.include_router(speech_units.router, tags=["speech-units"])
api_router.include_router(speech_audio.router, tags=["speech-audio"])
api_router.include_router(voice_recordings.router, tags=["voice-recordings"])
api_router.include_router(shot_graphics.router, tags=["shot-graphics"])
api_router.include_router(shot_plans.router, tags=["shot-plans"])
api_router.include_router(shot_definitions.router, tags=["shot-definitions"])
api_router.include_router(shot_continuity.router, tags=["shot-continuity"])
api_router.include_router(shot_references.router, tags=["shot-references"])
api_router.include_router(generation_requests.router, tags=["generation-requests"])
api_router.include_router(shot_prompts.router, tags=["shot-prompts"])
api_router.include_router(shot_takes.router, tags=["shot-takes"])
api_router.include_router(story_renders.router, tags=["story-renders"])
api_router.include_router(scene_renders.router, tags=["scene-renders"])
api_router.include_router(story_pipeline.router, tags=["story-pipeline"])
api_router.include_router(pipeline_board.router, tags=["pipeline-board"])
api_router.include_router(project_overview.router, tags=["project-overview"])
api_router.include_router(project_cast.router, tags=["project-cast"])
api_router.include_router(staleness.router, tags=["staleness"])
api_router.include_router(mix_meter.router, tags=["mix-meter"])
api_router.include_router(media.router, tags=["media"])
api_router.include_router(deletion.router, tags=["deletion"])
api_router.include_router(youtube.router, tags=["youtube"])
