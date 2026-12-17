import { useState } from "react";
import { Anchor, Badge, Button, Collapse, Group, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import {
  captionFileUrl,
  useRenderStory,
  useStoryRenders,
  type StoryRender,
  type StoryRenders,
} from "../../api/storyRenders";
import { formatBytes, formatSeconds } from "../../format";
import { StatusBadge, toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { useProjectPanels } from "./projectPanels";
import { SceneRenderList } from "./SceneRenderList";
import { VideoPlayer, ratioOf } from "../../ui/media";
import { EmptyState } from "../../ui/EmptyState";
import { SkeletonMedia } from "../../ui/Skeletons";
import { OutOfDateNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";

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

/** "9.50 s, 228 frames, 1280x720, 2.1 MB, with sound". */
function renderText(render: StoryRender): string {
  const parts: string[] = [];
  if (render.duration_s !== null) {
    parts.push(formatSeconds(render.duration_s, 2));
  }
  if (render.frame_count !== null) {
    parts.push(`${render.frame_count} frames`);
  }
  if (render.width !== null && render.height !== null) {
    parts.push(`${render.width}x${render.height}`);
  }
  parts.push(formatBytes(render.size_bytes));
  parts.push(render.has_audio ? "with sound" : "no sound");
  return parts.join(", ");
}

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

/**
 * The scenes of the newest render that differ from their newest scene render (SCN-013), and the
 * scenes that have no scene render at all (on one line). Music is not compared: a scene
 * render's music is cut to its window and may be provisional.
 */
function ChangedScenes({ scenes }: { scenes: StoryRenders["changed_scenes"] }) {
  const different = scenes.filter((scene) => scene.has_scene_render);
  const missing = scenes.filter((scene) => !scene.has_scene_render);
  if (scenes.length === 0) {
    return null;
  }
  return (
    <Stack gap={2}>
      {different.length > 0 && (
        <Text size="xs" fw={500}>
          Scenes that differ from their scene renders
        </Text>
      )}
      {different.map((scene) => (
        <Text key={scene.scene_id} size="xs" c="yellow">
          Scene {scene.scene_index}: {scene.title}. {scene.reasons.join(" ")}
        </Text>
      ))}
      {missing.length > 0 && (
        <Text size="xs" c="dimmed">
          No scene render: scene {missing.map((scene) => scene.scene_index).join(", ")}.
        </Text>
      )}
    </Stack>
  );
}

/**
 * The caption files of one render (CAP-002, CAP-003). A render with a caption track offers the
 * YouTube file and a plain SRT file, with a warning when the captions are also in the picture. An explainer's render with no
 * track (made before captions were always kept) is told to render again. A story has none.
 */
function CaptionFiles({
  render,
  projectId,
  isExplainer,
}: {
  render: StoryRender;
  projectId: number;
  isExplainer: boolean;
}) {
  if (!render.caption_file_available) {
    return isExplainer ? (
      <Text size="xs" c="dimmed">
        Render to get caption files.
      </Text>
    ) : null;
  }
  return (
    <Stack gap={2}>
      <Group gap="xs">
        <Anchor
          href={captionFileUrl(projectId, render.render_number, "ytt")}
          download
          size="xs"
        >
          Download YouTube captions (YTT)
        </Anchor>
        <Anchor
          href={captionFileUrl(projectId, render.render_number, "srt")}
          download
          size="xs"
        >
          Download subtitles (SRT)
        </Anchor>
      </Group>
      {render.captions_burned && (
        <Text size="xs" c="yellow">
          This video already has captions in the picture. If you upload this
          file too, viewers who turn captions on will see them twice.
        </Text>
      )}
    </Stack>
  );
}

/** One render in the list: its status, why it is out of date, and what it was made from. */
function RenderRow({
  render,
  projectId,
  isExplainer,
}: {
  render: StoryRender;
  projectId: number;
  isExplainer: boolean;
}) {
  return (
    <Stack gap={4}>
      <Group gap="xs">
        <Badge variant="outline" color="gray">
          Render {render.render_number}
        </Badge>
        <StatusBadge status={toStatus(render.status)} />
        <TimeAgo time={render.created_at} size="xs" />
        <Text size="xs" c="dimmed">
          {renderText(render)}
        </Text>
        <Anchor href={render.url} download size="xs">
          Download
        </Anchor>
      </Group>
      {render.reasons.map((text, index) => (
        <Text key={`${index}:${text}`} size="xs" c="yellow">
          {text}
        </Text>
      ))}
      <CaptionFiles
        render={render}
        projectId={projectId}
        isExplainer={isExplainer}
      />
      {render.warnings.map((warning, index) => (
        <Text key={`${index}:${warning.shot_id}/${warning.code}`} size="xs" c="yellow">
          {warning.message}
        </Text>
      ))}
      <Stack gap={0} ml="md">
        {render.takes.map((take) => (
          <Text key={`${take.scene_id}/${take.shot_id}`} size="xs" c="dimmed">
            Scene {take.scene_index}, {take.shot_id}:{" "}
            {take.graphic !== null
              ? `graphic (${GRAPHIC_ENGINE[take.graphic.engine] ?? take.graphic.engine}, attempt ${take.graphic.attempt})`
              : take.evidence != null
                ? `evidence clip ${take.evidence.clip_id}`
                : `take ${take.take_number}`}
            ,{" "}
            {take.frames} frames, {levelText(take.loudness_lufs, take.gain_db)}
          </Text>
        ))}
        {render.narration !== null && (
          <Text size="xs" c="dimmed">
            Narration: {render.narration.units}{" "}
            {render.narration.units === 1 ? "line" : "lines"},{" "}
            {levelText(
              render.narration.loudness_lufs,
              render.narration.gain_db,
            )}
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
      {render.master?.notes.map((note, index) => (
        <Text key={`${index}:${note}`} size="xs" c="yellow">
          {note}
        </Text>
      ))}
    </Stack>
  );
}

/**
 * The final render stage: the selected clip of every shot is trimmed to its shot, put on one
 * timeline with the narration, and joined into one video. Nothing starts by itself: the owner
 * presses Render. The newest render is played here; the older ones are kept in the list.
 *
 * Two steps of the board share it: Render the scenes (`part="scenes"`: the scene renders only)
 * and Render the video (`part="video"`: the video, its renders and what changed). Without a part
 * (the classic view) both are shown.
 */
export function StoryRenderPanel({
  projectId,
  isExplainer,
  part,
}: StoryRenderPanelProps) {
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
        <SceneRenderList
          projectId={projectId}
          withTitle={false}
          empty={
            <EmptyState
              title="No scene renders yet"
              description="A scene is rendered from its row in Generate the clips, to watch it before the whole video."
            />
          }
        />
      </Stack>
    );
  }
  return <FinalRender projectId={projectId} isExplainer={isExplainer} withScenes={part === undefined} />;
}

function FinalRender({
  projectId,
  isExplainer,
  withScenes,
}: {
  projectId: number;
  isExplainer: boolean;
  /** The classic view shows the scene renders under the video. */
  withScenes: boolean;
}) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useStoryRenders(projectId);
  const render = useRenderStory(projectId);
  const [showAll, setShowAll] = useState(false);
  const { openPanel } = useProjectPanels();

  // On the board this goes to the "Publish to YouTube" step; on the classic page it opens the
  // panel and scrolls to it.
  const openPublishPanel = () => {
    openPanel("youtube");
    requestAnimationFrame(() =>
      document
        .getElementById("pipeline-step-youtube")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const renders = data?.renders ?? [];
  const newest = renders[0] ?? null;
  const job = data?.job ?? null;
  const active = isJobActive(job);

  const notes: StepNote[] = (data?.warnings ?? []).map((warning, index) => ({
    tone: "warning",
    key: `${index}:${warning.shot_id}/${warning.code}`,
    text: warning.message,
  }));
  if (job?.status === "failed" && !active) {
    notes.unshift({
      tone: "warning",
      key: "job",
      text: `The last render failed: ${job.error ?? "the job failed."}`,
    });
  }
  for (const [index, note] of (newest?.master?.notes ?? []).entries()) {
    notes.push({ tone: "note", key: `master-${index}`, text: note });
  }

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Final render"
        help={stepHelp("render")}
        updatedAt={dataUpdatedAt}
        primary={
          <Button
            onClick={() => render.mutate()}
            loading={render.isPending}
            disabled={isLoading || isError || !data?.can_render}
          >
            Render
          </Button>
        }
        secondary={
          newest !== null ? (
            <Button variant="default" onClick={openPublishPanel}>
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
      {data && data.can_render && data.planned_seconds !== null && (
        <Text size="sm" c="dimmed">
          The video will be {formatSeconds(data.planned_seconds, 2)} (
          {data.planned_frames} frames at {data.fps} fps),{" "}
          {data.music_placement_version === null
            ? "without music."
            : `with the music of placement version ${data.music_placement_version}${
                data.ambience_enabled ? "." : ", without ambience."
              }`}
        </Text>
      )}

      {job !== null && job.status !== "succeeded" && job.status !== "failed" && (
        <Group gap="xs">
          <JobStatusBadge job={job} />
        </Group>
      )}

      {data && newest === null && !isLoading && (
        <EmptyState
          title="No video yet"
          description="Render joins every shot, the narration and the music into one video."
        />
      )}

      {newest !== null && (
        <Stack gap={4}>
          <VideoPlayer
            key={newest.id}
            src={newest.url}
            poster={newest.poster_url}
            ratio={ratioOf(newest.width, newest.height)}
            duration={newest.duration_s}
            maxWidth={640}
            label={`Render ${newest.render_number}`}
          />
          <Group gap="xs">
            <Badge variant="outline" color="gray">
              Render {newest.render_number}
            </Badge>
            <StatusBadge status={toStatus(newest.status)} />
            <Text size="xs" c="dimmed">
              {renderText(newest)}
            </Text>
            <Anchor href={newest.url} download size="xs">
              Download
            </Anchor>
          </Group>
          {newest.reasons.length > 0 && (
            <OutOfDateNotice
              size="item"
              message="Something this video was made from has changed."
              hint="Render again to bring it up to date."
              reasons={newest.reasons}
            />
          )}
          <CaptionFiles render={newest} projectId={projectId} isExplainer={isExplainer} />
          <ChangedScenes scenes={data?.changed_scenes ?? []} />
        </Stack>
      )}

      {renders.length > 0 && (
        <Stack gap="xs">
          <Group>
            <Button size="compact-xs" variant="default" onClick={() => setShowAll((value) => !value)}>
              {showAll ? "Hide the renders" : "Show the renders"}
            </Button>
            <Text size="xs" c="dimmed">
              {renders.length} {renders.length === 1 ? "render" : "renders"}
            </Text>
          </Group>
          <Collapse expanded={showAll}>
            <Stack gap="sm" pt={4}>
              {renders.map((item) => (
                <RenderRow key={item.id} render={item} projectId={projectId} isExplainer={isExplainer} />
              ))}
            </Stack>
          </Collapse>
        </Stack>
      )}

      {withScenes && <SceneRenderList projectId={projectId} />}
    </Stack>
  );
}
