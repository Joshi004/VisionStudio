import { lazy, type ComponentType, type ReactNode } from "react";
import { Button, Stack } from "@mantine/core";

import type { ProjectDetail } from "../../api/projects";
import { EmptyState } from "../../ui/EmptyState";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { StepSection } from "../../ui/step";

/** A named export of a module, loaded only when it is first rendered. */
function lazyNamed<K extends string, P extends object>(
  load: () => Promise<Record<K, ComponentType<P>>>,
  name: K,
) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const StoryEditor = lazyNamed(() => import("../story/StoryEditor"), "StoryEditor");
const CastPanel = lazyNamed(() => import("../story/CastPanel"), "CastPanel");
const ExplainerCastPanel = lazyNamed(
  () => import("../story/ExplainerCastPanel"),
  "ExplainerCastPanel",
);
const StoryPipelinePanel = lazyNamed(
  () => import("../story/StoryPipelinePanel"),
  "StoryPipelinePanel",
);
const StalenessPanel = lazyNamed(() => import("../story/StalenessPanel"), "StalenessPanel");
const StoryBiblePanel = lazyNamed(() => import("../story/StoryBiblePanel"), "StoryBiblePanel");
const DiscoveryPanel = lazyNamed(() => import("../story/DiscoveryPanel"), "DiscoveryPanel");
const ScenesPanel = lazyNamed(() => import("../story/ScenesPanel"), "ScenesPanel");
const LinksPanel = lazyNamed(() => import("../story/LinksPanel"), "LinksPanel");
const CharactersWorkspace = lazyNamed(
  () => import("../entities/CharactersWorkspace"),
  "CharactersWorkspace",
);
const EnvironmentsWorkspace = lazyNamed(
  () => import("../entities/EnvironmentsWorkspace"),
  "EnvironmentsWorkspace",
);
const CharacterRelationsPanel = lazyNamed(
  () => import("../story/CharacterRelationsPanel"),
  "CharacterRelationsPanel",
);
const CharacterDefinitionsPanel = lazyNamed(
  () => import("../story/CharacterDefinitionsPanel"),
  "CharacterDefinitionsPanel",
);
const CharacterImagesPanel = lazyNamed(
  () => import("../story/CharacterImagesPanel"),
  "CharacterImagesPanel",
);
const CharacterVoicesPanel = lazyNamed(
  () => import("../story/CharacterVoicesPanel"),
  "CharacterVoicesPanel",
);
const NarratorVoicePanel = lazyNamed(
  () => import("../story/NarratorVoicePanel"),
  "NarratorVoicePanel",
);
const EnvironmentDefinitionsPanel = lazyNamed(
  () => import("../story/EnvironmentDefinitionsPanel"),
  "EnvironmentDefinitionsPanel",
);
const EnvironmentViewsPanel = lazyNamed(
  () => import("../story/EnvironmentViewsPanel"),
  "EnvironmentViewsPanel",
);
const SceneDefinitionsPanel = lazyNamed(
  () => import("../story/SceneDefinitionsPanel"),
  "SceneDefinitionsPanel",
);
const SceneEventsPanel = lazyNamed(() => import("../story/SceneEventsPanel"), "SceneEventsPanel");
const LooksAndStatesPanel = lazyNamed(
  () => import("../story/LooksAndStatesPanel"),
  "LooksAndStatesPanel",
);
const SceneStagingPanel = lazyNamed(
  () => import("../story/SceneStagingPanel"),
  "SceneStagingPanel",
);
const LookStateImagesPanel = lazyNamed(
  () => import("../story/LookStateImagesPanel"),
  "LookStateImagesPanel",
);
const SpeechUnitsPanel = lazyNamed(() => import("../story/SpeechUnitsPanel"), "SpeechUnitsPanel");
const ShotPlansPanel = lazyNamed(() => import("../story/ShotPlansPanel"), "ShotPlansPanel");
const ShotDefinitionsPanel = lazyNamed(
  () => import("../story/ShotDefinitionsPanel"),
  "ShotDefinitionsPanel",
);
const ShotReferencesPanel = lazyNamed(
  () => import("../story/ShotReferencesPanel"),
  "ShotReferencesPanel",
);
const GenerationRequestsPanel = lazyNamed(
  () => import("../story/GenerationRequestsPanel"),
  "GenerationRequestsPanel",
);
const ShotPromptsPanel = lazyNamed(() => import("../story/ShotPromptsPanel"), "ShotPromptsPanel");
const ShotTakesPanel = lazyNamed(() => import("../story/ShotTakesPanel"), "ShotTakesPanel");
const StoryRenderPanel = lazyNamed(() => import("../story/StoryRenderPanel"), "StoryRenderPanel");
const MusicBiblePanel = lazyNamed(() => import("../music/MusicBiblePanel"), "MusicBiblePanel");
const MusicThemesPanel = lazyNamed(() => import("../music/MusicThemesPanel"), "MusicThemesPanel");
const MusicPlanPanel = lazyNamed(() => import("../music/MusicPlanPanel"), "MusicPlanPanel");
const ThumbnailsPanel = lazyNamed(() => import("../story/ThumbnailsPanel"), "ThumbnailsPanel");
const YouTubePublishPanel = lazyNamed(
  () => import("../story/YouTubePublishPanel"),
  "YouTubePublishPanel",
);
const CalloutPlanPanel = lazyNamed(() => import("../story/CalloutPlanPanel"), "CalloutPlanPanel");
const GraphicThemePanel = lazyNamed(
  () => import("../story/GraphicThemePanel"),
  "GraphicThemePanel",
);
const StoryMarkup = lazyNamed(() => import("../story/StoryMarkup"), "StoryMarkup");
const EvidencePanel = lazyNamed(() => import("../story/EvidencePanel"), "EvidencePanel");
const FootagePanel = lazyNamed(() => import("../story/FootagePanel"), "FootagePanel");
const GraphicBriefsPanel = lazyNamed(
  () => import("../story/GraphicBriefsPanel"),
  "GraphicBriefsPanel",
);
const CalloutLookCard = lazyNamed(() => import("../story/CalloutLookCard"), "CalloutLookCard");
const CalloutGraphicsCard = lazyNamed(
  () => import("../story/CalloutGraphicsCard"),
  "CalloutGraphicsCard",
);
const GraphicsPanel = lazyNamed(() => import("../story/GraphicsPanel"), "GraphicsPanel");
const MusicCuesPanel = lazyNamed(() => import("../music/MusicCuesPanel"), "MusicCuesPanel");
const MusicTakesPanel = lazyNamed(() => import("../music/MusicTakesPanel"), "MusicTakesPanel");
const SoundEffectsPanel = lazyNamed(
  () => import("../music/SoundEffectsPanel"),
  "SoundEffectsPanel",
);
const MusicPlacementPanel = lazyNamed(
  () => import("../music/MusicPlacementPanel"),
  "MusicPlacementPanel",
);

type StepPanelProps = {
  /** A pipeline step key, or one of the workspace keys (`WORKSPACE_ITEMS`). */
  stepKey: string;
  project: ProjectDetail;
};

/**
 * The panel of a step or project item. Each panel is its own chunk and makes its requests only
 * once it is rendered here. It must be inside a `Suspense`.
 */
export function StepPanel({ stepKey, project }: StepPanelProps) {
  const projectId = project.id;
  const hasStory = project.script_text !== null;

  function panelFor(): ReactNode {
    switch (stepKey) {
      case "story_text":
        return <StoryEditor project={project} />;
      case "cast":
        return project.kind === "explainer" ? (
          <ExplainerCastPanel projectId={projectId} />
        ) : (
          <CastPanel projectId={projectId} />
        );
      case "characters":
        return <CharactersWorkspace project={project} />;
      case "environments":
        return <EnvironmentsWorkspace project={project} />;
      case "run":
        return <StoryPipelinePanel projectId={projectId} />;
      case "thumbnail":
        return <ThumbnailsPanel projectId={projectId} />;
      case "youtube":
        return <YouTubePublishPanel projectId={projectId} />;
      case "out_of_date":
        return <StalenessPanel projectId={projectId} />;
      case "story_bible":
        return <StoryBiblePanel projectId={projectId} hasStory={hasStory} />;
      case "character_discovery":
        return <DiscoveryPanel projectId={projectId} kind="characters" hasStory={hasStory} />;
      case "environment_discovery":
        return <DiscoveryPanel projectId={projectId} kind="environments" hasStory={hasStory} />;
      case "scene_discovery":
        return <ScenesPanel projectId={projectId} hasStory={hasStory} />;
      case "links":
        return (
          <Stack gap="xl">
            <StepSection>
              <LinksPanel kind="characters" projectId={projectId} />
            </StepSection>
            <StepSection>
              <LinksPanel kind="environments" projectId={projectId} />
            </StepSection>
          </Stack>
        );
      case "relations":
        return <CharacterRelationsPanel projectId={projectId} />;
      case "character_definitions":
        return <CharacterDefinitionsPanel projectId={projectId} />;
      case "character_images":
        return <CharacterImagesPanel projectId={projectId} />;
      case "voices": {
        const dialogue = project.speech_mode !== "no_dialogue";
        const narrator = project.speech_mode !== "no_narration" && project.kind === "story";
        if (!dialogue && !narrator) {
          return (
            <EmptyState
              icon={Icons.off}
              title="No voices to choose"
              description="This project has neither spoken lines for its characters nor a narrator, so this step has nothing to do."
            />
          );
        }
        if (dialogue !== narrator) {
          // One kind of voice: its panel is the step's.
          return dialogue ? (
            <CharacterVoicesPanel projectId={projectId} />
          ) : (
            <NarratorVoicePanel projectId={projectId} />
          );
        }
        return (
          <Stack gap="xl">
            <StepSection>
              <CharacterVoicesPanel projectId={projectId} />
            </StepSection>
            <StepSection>
              <NarratorVoicePanel projectId={projectId} />
            </StepSection>
          </Stack>
        );
      }
      case "environment_definitions":
        return <EnvironmentDefinitionsPanel projectId={projectId} />;
      case "environment_views":
        return <EnvironmentViewsPanel projectId={projectId} />;
      case "scene_definitions":
        return <SceneDefinitionsPanel projectId={projectId} />;
      case "events":
        return <SceneEventsPanel projectId={projectId} speechMode={project.speech_mode} />;
      case "resolution":
        return <LooksAndStatesPanel projectId={projectId} />;
      case "scene_staging":
        return <SceneStagingPanel projectId={projectId} />;
      case "look_state_images":
        return <LookStateImagesPanel projectId={projectId} />;
      case "speech_units":
        return <SpeechUnitsPanel projectId={projectId} part="units" />;
      case "speech_synthesis":
        return <SpeechUnitsPanel projectId={projectId} part="synthesis" />;
      case "word_timings":
        return <SpeechUnitsPanel projectId={projectId} part="timings" />;
      case "callout_plan":
        return <CalloutPlanPanel projectId={projectId} />;
      case "graphic_theme":
        return <GraphicThemePanel projectId={projectId} />;
      // The mark-up opens on the step's own layer. The story box is on the Story text page, so no
      // unsaved change is held here.
      case "evidence_claims":
        return <StoryMarkup project={project} hasUnsavedStory={false} layer="evidence" />;
      case "graphic_suggestions":
        return <StoryMarkup project={project} hasUnsavedStory={false} layer="graphic" />;
      case "footage_marks":
        return <StoryMarkup project={project} hasUnsavedStory={false} layer="footage" />;
      case "evidence":
        return <EvidencePanel project={project} />;
      case "footage":
        return <FootagePanel project={project} />;
      case "callout_graphics":
        return (
          <Stack gap="xl">
            <StepSection>
              <CalloutLookCard projectId={projectId} />
            </StepSection>
            <StepSection>
              <CalloutGraphicsCard projectId={projectId} whenOff="notice" />
            </StepSection>
          </Stack>
        );
      case "graphic_briefs":
        return <GraphicBriefsPanel projectId={projectId} />;
      case "graphics":
        return <GraphicsPanel projectId={projectId} />;
      case "music_bible":
        return <MusicBiblePanel projectId={projectId} hasStory={hasStory} />;
      case "music_themes":
        return <MusicThemesPanel projectId={projectId} />;
      case "music_plan":
        return <MusicPlanPanel projectId={projectId} />;
      case "music_cues":
        return <MusicCuesPanel projectId={projectId} />;
      case "music_generation":
        return <MusicTakesPanel projectId={projectId} />;
      case "sound_effects":
        return <SoundEffectsPanel projectId={projectId} />;
      case "music_placement":
        return <MusicPlacementPanel projectId={projectId} />;
      // The evidence shots and the footage pieces are placed in the shot plan, which also lists
      // what it left out: those steps open the plan on the scenes that hold them.
      case "shot_plans":
        return <ShotPlansPanel projectId={projectId} part="plans" />;
      case "evidence_clips":
        return <ShotPlansPanel projectId={projectId} part="evidence" />;
      case "footage_clips":
        return <ShotPlansPanel projectId={projectId} part="footage" />;
      case "shot_definitions":
        return <ShotDefinitionsPanel projectId={projectId} part="definitions" />;
      case "shot_continuity":
        return <ShotDefinitionsPanel projectId={projectId} part="continuity" />;
      case "references":
        return <ShotReferencesPanel projectId={projectId} />;
      case "generation_requests":
        return <GenerationRequestsPanel projectId={projectId} />;
      case "prompts":
        return <ShotPromptsPanel projectId={projectId} />;
      case "shot_generation":
        return <ShotTakesPanel projectId={projectId} />;
      case "scene_render":
      case "render":
        return (
          <StoryRenderPanel
            projectId={projectId}
            isExplainer={project.kind === "explainer"}
            part={stepKey === "render" ? "video" : "scenes"}
          />
        );
      // Every step the board lists has a case above. A step the backend added after this page
      // was loaded lands here until the page is reloaded.
      default:
        return (
          <EmptyState
            icon={Icons.notFound}
            title="This page does not know this step yet"
            description="The app was probably updated since this page was opened. Reload the page to see the step."
            action={
              <Button variant="default" leftSection={<Icons.reload size={ICON_SIZE.button} />} onClick={() => window.location.reload()}>
                Reload
              </Button>
            }
          />
        );
    }
  }

  return <>{panelFor()}</>;
}
