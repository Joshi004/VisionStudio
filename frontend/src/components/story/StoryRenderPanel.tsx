import { useState } from "react";
import { Button, Group, Menu, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  captionFileUrl,
  useRenderStory,
  useStoryRenders,
  type StoryRender,
  type StoryRenders,
} from "../../api/storyRenders";
import { formatSeconds } from "../../format";
import { StatusBadge, toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { useProjectPanels } from "./projectPanels";
import { SceneRenderStrip } from "./SceneRenderStrip";
import { RenderHistory } from "./RenderHistory";
import { VideoPlayer, ratioOf } from "../../ui/media";
import { EmptyState } from "../../ui/EmptyState";
import { Disclosure } from "../../ui/Disclosure";
import { SkeletonMedia } from "../../ui/Skeletons";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { OutOfDateNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { stepPath } from "../board/boardSteps";
import { renderFacts, sceneMarkers } from "./renderModel";
import classes from "./finish.module.css";

type StoryRenderPanelProps = {
  projectId: number;
  /** Only an explainer has captions, so only it is told to render again for caption files. */
  isExplainer: boolean;
  /**
   * The board's step: `scenes` (Render the scenes) shows the scene renders, `video` (Render the
   * video) the final video and its renders. Without it both are shown.
   */
  part?: "scenes" | "video";
};

/** A render made before the building blocks were removed may name them. */
const GRAPHIC_ENGINE: Record<string, string> = {
  generated_component: "generated component",
  remotion_blocks: "building blocks",
};

/** The tallest the stage gets, so the controls stay on the first screen of a wide window. */
const STAGE_MAX_HEIGHT = 560;

/** "-28.8 LUFS, gain +6.0 dB". The level the source had and the change the render made. */
function levelText(loudness: number | null, gain: number | null): string {
  if (loudness === null || gain === null) {
    return "no sound";
  }
  const sign = gain > 0 ? "+" : "";
  return `${loudness.toFixed(1)} LUFS, gain ${sign}${gain.toFixed(1)} dB`;
}

/** "Music: placement version 2, 7 sounds (bed, score), ambience on." */
function musicText(music: NonNullable<StoryRender["music"]>): string {
  const parts = [
    `placement version ${music.placement_version}`,
    `${music.sounds} ${music.sounds === 1 ? "sound" : "sounds"} (${music.lanes.join(", ")})`,
  ];
  if (music.left_out > 0) {
    parts.push(`${music.left_out} left out`);
  }
  parts.push(music.ambience ? "ambience on" : "ambience off");
  return parts.join(", ");
}

/** "Finished sound: -14.1 LUFS, true peak -1.2 dBTP (target -14 LUFS, ceiling -1 dBTP)." */
function masterText(master: NonNullable<StoryRender["master"]>): string {
  const reached =
    master.final_lufs === null || master.final_true_peak_dbtp === null
      ? "not measured"
      : `${master.final_lufs.toFixed(1)} LUFS, true peak ${master.final_true_peak_dbtp.toFixed(1)} dBTP`;
  return `${reached} (target ${master.target_lufs} LUFS, ceiling ${master.true_peak_db} dBTP)`;
}

/** What one render was made from: every shot's take, the narration, the music, the finished sound. */
function MadeFrom({ render }: { render: StoryRender }) {
  return (
    <Stack gap={2}>
      {render.takes.map((take) => (
        <Text key={`${take.scene_id}/${take.shot_id}`} size="xs" c="dimmed">
          Scene {take.scene_index}, {take.shot_id}:{" "}
          {take.graphic !== null
            ? `graphic (${GRAPHIC_ENGINE[take.graphic.engine] ?? take.graphic.engine}, attempt ${take.graphic.attempt})`
            : take.evidence != null
              ? `evidence clip ${take.evidence.clip_id}`
              : `take ${take.take_number}`}
          , {take.frames} frames, {levelText(take.loudness_lufs, take.gain_db)}
        </Text>
      ))}
      {render.narration !== null && (
        <Text size="xs" c="dimmed">
          Narration: {render.narration.units} {render.narration.units === 1 ? "line" : "lines"},{" "}
          {levelText(render.narration.loudness_lufs, render.narration.gain_db)}
        </Text>
      )}
      {render.music !== null && (
        <Text size="xs" c="dimmed">
          Music: {musicText(render.music)}
        </Text>
      )}
      {render.master !== null && (
        <Text size="xs" c="dimmed">
          Finished sound: {masterText(render.master)}
        </Text>
      )}
    </Stack>
  );
}

/** The downloads of one render: the video and, when it has a caption track, the two caption files. */
function DownloadMenu({ render, projectId }: { render: StoryRender; projectId: number }) {
  return (
    <Menu position="bottom-end" shadow="md" withinPortal>
      <Menu.Target>
        <Button
          variant="default"
          size="xs"
          leftSection={<Icons.download size={ICON_SIZE.button} />}
          rightSection={<Icons.menu size={ICON_SIZE.inline} />}
        >
          Download
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item component="a" href={render.url} download>
          The video (MP4)
        </Menu.Item>
        {render.caption_file_available && (
          <>
            <Menu.Item component="a" href={captionFileUrl(projectId, render.render_number, "ytt")} download>
              YouTube captions (YTT)
            </Menu.Item>
            <Menu.Item component="a" href={captionFileUrl(projectId, render.render_number, "srt")} download>
              Subtitles (SRT)
            </Menu.Item>
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}

/**
 * The final render stage: the selected clip of every shot is trimmed to its shot, put on one
 * timeline with the narration, and joined into one video. Nothing starts by itself: the owner
 * presses Render.
 *
 * Two steps of the board share it: Render the scenes (`part="scenes"`: the scene strip) and
 * Render the video (`part="video"`: the video on the stage, its notes and the earlier renders).
 * Without a part (the classic view) both are shown.
 */
export function StoryRenderPanel({ projectId, isExplainer, part }: StoryRenderPanelProps) {
  const { openPanel } = useProjectPanels();

  if (part === "scenes") {
    return (
      <Stack gap="sm">
        <PanelHeader
          title="Scene renders"
          help={stepHelp("scene_render")}
          secondary={
            <Button variant="default" onClick={() => openPanel("shot_generation")}>
              Open Generate the clips
            </Button>
          }
        />
        <SceneRenderStrip projectId={projectId} />
      </Stack>
    );
  }
  return (
    <Stack gap="lg">
      <FinalRender projectId={projectId} isExplainer={isExplainer} />
      {part === undefined && <SceneRenderStrip projectId={projectId} withTitle />}
    </Stack>
  );
}

/** The notes of the render step: the plan for the next render and everything worth a look. */
function renderNotes(
  projectId: number,
  data: StoryRenders | undefined,
  shown: StoryRender | null,
  isExplainer: boolean,
): StepNote[] {
  const notes: StepNote[] = [];
  if (data === undefined) {
    return notes;
  }
  const job = data.job;
  if (job?.status === "failed" && !isJobActive(job)) {
    notes.push({
      tone: "warning",
      key: "job",
      text: `The last render failed: ${job.error ?? "the job failed."}`,
    });
  }
  data.warnings.forEach((warning, index) => {
    notes.push({ tone: "warning", key: `plan-${index}:${warning.shot_id}/${warning.code}`, text: warning.message });
  });
  if (shown !== null) {
    // The render's own warnings, unless the plan for the next render already says the same.
    const planned = new Set(data.warnings.map((warning) => warning.message));
    shown.warnings.forEach((warning, index) => {
      if (!planned.has(warning.message)) {
        notes.push({ tone: "warning", key: `render-${index}:${warning.shot_id}/${warning.code}`, text: warning.message });
      }
    });
    (shown.master?.notes ?? []).forEach((note, index) => {
      notes.push({ tone: "note", key: `master-${index}`, text: note });
    });
    if (shown.captions_burned && shown.caption_file_available) {
      notes.push({
        tone: "note",
        key: "captions-burned",
        text: "This video already has captions in the picture. If you upload the caption file too, viewers who turn captions on see them twice.",
      });
    }
    if (!shown.caption_file_available && isExplainer) {
      notes.push({ tone: "note", key: "captions", text: "This render has no caption files. Render again to get them." });
    }
  }
  const scenesTo = stepPath(projectId, "scene_render");
  const different = data.changed_scenes.filter((scene) => scene.has_scene_render);
  const missing = data.changed_scenes.filter((scene) => !scene.has_scene_render);
  for (const scene of different) {
    notes.push({
      tone: "note",
      key: `scene-${scene.scene_id}`,
      text: `Scene ${scene.scene_index}, ${scene.title}, differs from its scene render. ${scene.reasons.join(" ")}`,
      action: { label: "Open Render the scenes", to: scenesTo },
    });
  }
  if (missing.length > 0) {
    notes.push({
      tone: "note",
      key: "scenes-missing",
      text: `No scene render: scene ${missing.map((scene) => scene.scene_index).join(", ")}.`,
    });
  }
  if (data.can_render && data.planned_seconds !== null) {
    notes.push({
      tone: "note",
      key: "next",
      text: `The next render will be ${formatSeconds(data.planned_seconds, 2)} (${data.planned_frames} frames at ${data.fps} fps), ${
        data.music_placement_version === null
          ? "without music."
          : `with the music of placement version ${data.music_placement_version}${data.ambience_enabled ? "." : ", without ambience."}`
      }`,
    });
  }
  return notes;
}

function FinalRender({ projectId, isExplainer }: { projectId: number; isExplainer: boolean }) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useStoryRenders(projectId);
  const render = useRenderStory(projectId);
  const { openPanel } = useProjectPanels();
  // The render on the stage; the newest one unless the owner picked an earlier one.
  const [shownId, setShownId] = useState<number | null>(null);

  // On the board this goes to the "Publish to YouTube" step; on the classic page it opens the
  // panel and scrolls to it.
  const openPublishPanel = () => {
    openPanel("youtube");
    requestAnimationFrame(() =>
      document.getElementById("pipeline-step-youtube")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const renders = data?.renders ?? [];
  const newest = renders[0] ?? null;
  const shown = renders.find((item) => item.id === shownId) ?? newest;
  const showingOlder = shown !== null && newest !== null && shown.id !== newest.id;
  const job = data?.job ?? null;
  const active = isJobActive(job);
  const notes = renderNotes(projectId, data, shown, isExplainer);

  return (
    <Stack gap="md">
      <PanelHeader
        title="Final render"
        help={stepHelp("render")}
        updatedAt={dataUpdatedAt}
        primary={
          <Button
            onClick={() => render.mutate()}
            loading={render.isPending}
            disabled={isLoading || isError || !data?.can_render || active}
            leftSection={<Icons.render size={ICON_SIZE.button} />}
          >
            Render
          </Button>
        }
        secondary={
          newest !== null ? (
            <Button variant="default" onClick={openPublishPanel} leftSection={<Icons.publish size={ICON_SIZE.button} />}>
              Publish to YouTube
            </Button>
          ) : undefined
        }
        notes={notes}
        blocked={data && !data.can_render ? data.blocked_reason : null}
      />

      {isLoading && <SkeletonMedia />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the story video"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}

      {job !== null && active && (
        <Group gap="xs">
          <JobStatusBadge job={job} />
          {newest !== null && (
            <Text size="sm" c="dimmed">
              A new render is being made. The video below is the one before it.
            </Text>
          )}
        </Group>
      )}

      {data && newest === null && !isLoading && (
        <EmptyState
          icon={Icons.render}
          title="No video yet"
          description="Render joins every shot, the narration and the music into one video."
          framed
        />
      )}

      {shown !== null && (
        <Stack gap="sm">
          {!showingOlder && shown.reasons.length > 0 && (
            <OutOfDateNotice
              message="Something this video was made from has changed."
              hint="Render again to bring it up to date."
              reasons={shown.reasons}
            />
          )}
          <VideoPlayer
            key={shown.id}
            src={shown.url}
            poster={shown.poster_url}
            ratio={ratioOf(shown.width, shown.height)}
            duration={shown.duration_s}
            maxHeight={STAGE_MAX_HEIGHT}
            fps={data?.fps}
            markers={sceneMarkers(shown)}
            label={`Render ${shown.render_number}`}
          />
          <div className={classes.facts}>
            <span className={classes.factsTitle}>Render {shown.render_number}</span>
            <StatusBadge
              status={toStatus(shown.status)}
              detail={showingOlder && shown.reasons.length > 0 ? `${shown.reasons.length} things changed since it was made.` : undefined}
            />
            <span className={classes.factsText}>
              {renderFacts(shown)} · {shown.has_audio ? "with sound" : "no sound"} ·{" "}
              <TimeAgo time={shown.created_at} size="sm" c="inherit" prefix="made" />
            </span>
            <Group gap="xs" ml="auto">
              {showingOlder && (
                <Button variant="subtle" size="xs" onClick={() => setShownId(null)}>
                  Show the newest
                </Button>
              )}
              <DownloadMenu render={shown} projectId={projectId} />
            </Group>
          </div>
          <Disclosure label="What it was made from">
            <MadeFrom render={shown} />
          </Disclosure>
        </Stack>
      )}

      {renders.length > 1 && (
        <RenderHistory
          renders={renders.slice(1)}
          shownId={showingOlder ? shown.id : null}
          onShow={(id) => setShownId(id)}
        />
      )}
    </Stack>
  );
}
