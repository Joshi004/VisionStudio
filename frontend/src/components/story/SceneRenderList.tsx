import { Alert, Anchor, Badge, Group, Stack, Text } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import type { SceneRender, SceneRenderState } from "../../api/sceneRenders";
import { formatBytes, formatClockTenths } from "../../format";
import { StatusBadge, statusLabel, toStatus } from "../../ui/status";
import { VideoPlayer, ratioOf } from "../../ui/media";

/** "0:04.3, 102 frames, 1280x720, 1.2 MB, with sound, 1 placeholder". */
function renderText(render: SceneRender): string {
  const parts: string[] = [];
  if (render.duration_s !== null) {
    parts.push(formatClockTenths(render.duration_s));
  }
  if (render.frame_count !== null) {
    parts.push(`${render.frame_count} frames`);
  }
  if (render.width !== null && render.height !== null) {
    parts.push(`${render.width}x${render.height}`);
  }
  parts.push(formatBytes(render.size_bytes));
  parts.push(render.has_audio ? "with sound" : "no sound");
  if (render.placeholders > 0) {
    parts.push(
      `${render.placeholders} ${render.placeholders === 1 ? "placeholder" : "placeholders"}`,
    );
  }
  parts.push(
    render.music === null
      ? "no music"
      : render.music.provisional
        ? "with provisional music"
        : "with music",
  );
  return parts.join(", ");
}

/** What the next render of a scene would be, as one sentence, or null when it cannot be made. */
function nextRenderText(scene: SceneRenderState): string | null {
  if (!scene.can_render || scene.planned_seconds === null) {
    return null;
  }
  const parts = [
    `The next render will be ${formatClockTenths(scene.planned_seconds)} long`,
  ];
  if (scene.placeholders > 0) {
    parts.push(
      `with ${scene.placeholders} ${scene.placeholders === 1 ? "placeholder" : "placeholders"} for shots without a clip`,
    );
  }
  parts.push(
    scene.music_provisional
      ? "with the story's music, placed for now on the planned times of missing clips"
      : scene.music_placement_version === null
        ? "without music"
        : `with the music of placement version ${scene.music_placement_version}`,
  );
  return `${parts.join(", ")}.`;
}

/** A badge for a scene's row: a render is being made, or how its newest render stands. */
export function SceneRenderStatus({ scene }: { scene: SceneRenderState }) {
  if (isJobActive(scene.job)) {
    return <StatusBadge status="running" label="Rendering the scene" />;
  }
  const newest = scene.renders[0];
  if (newest === undefined) {
    return null;
  }
  const status = toStatus(newest.status);
  return <StatusBadge status={status} label={`Scene video ${statusLabel(status).toLowerCase()}`} />;
}

type SceneVideoProps = {
  scene: SceneRenderState;
};

/**
 * The newest render of one scene, played, with why it is out of date, what it warned about and
 * whether the next render would have music. Shown inside the scene's own row in Generate the
 * clips (the storyboard); Render the scenes shows the scenes as a strip of posters that links
 * there (`SceneRenderStrip`, UX-023).
 */
export function SceneVideo({ scene }: SceneVideoProps) {
  const newest = scene.renders[0] ?? null;
  const next = nextRenderText(scene);
  return (
    <Stack gap={4}>
      {newest !== null && (
        <>
          <VideoPlayer
            key={newest.id}
            src={newest.url}
            poster={newest.poster_url}
            ratio={ratioOf(newest.width, newest.height)}
            duration={newest.duration_s}
            maxWidth={480}
            label={`Scene render ${newest.render_number}`}
          />
          <Group gap="xs">
            <Badge variant="outline" color="gray">
              Scene render {newest.render_number}
            </Badge>
            <StatusBadge status={toStatus(newest.status)} />
            <Text size="xs" c="dimmed">
              {renderText(newest)}
            </Text>
            <Anchor href={newest.url} download size="xs">
              Download
            </Anchor>
          </Group>
          {newest.reasons.map((text, index) => (
            <Text key={`${index}:${text}`} size="xs" c="yellow">
              {text}
            </Text>
          ))}
          {newest.warnings.map((warning, index) => (
            <Text key={`${index}:${warning.shot_id}/${warning.code}`} size="xs" c="yellow">
              {warning.message}
            </Text>
          ))}
        </>
      )}
      {next !== null && (
        <Text size="xs" c="dimmed">
          {next}
        </Text>
      )}
      {scene.can_render && scene.no_music_reason !== null && (
        <Text size="xs" c="dimmed">
          No music in the next render: {scene.no_music_reason}
        </Text>
      )}
      {scene.job?.status === "failed" && (
        <Alert color="red" title="The last scene render failed">
          {scene.job.error ?? "The job failed."}
        </Alert>
      )}
    </Stack>
  );
}
