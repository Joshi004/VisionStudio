import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { describeError } from "../../api/errors";
import { useRunGraphicBrief, useRunOverlayBrief } from "../../api/graphicBriefs";
import {
  useAskGraphicAgain,
  useAskOverlayGraphicAgain,
  useMakeOverlayGraphics,
  useMakeShotGraphics,
  useSetGraphicChoice,
  useSetOverlayGraphicChoice,
  useShotGraphics,
  type ShotGraphic,
  type ShotGraphicAttempt,
  type ShotGraphicEngine,
  type ShotGraphicScene,
} from "../../api/shotGraphics";
import { Highlighted, SearchHit, SpokenSearch } from "../common/SpokenSearch";
import { matchesQuery, queryWords, searchText } from "../common/spokenMatch";
import { GraphicsBlockScene } from "../graphicsLab/GraphicsBlockScene";
import { GraphicsComponentCode } from "../graphicsLab/GraphicsComponentCode";
import { GraphicsPlaybackBar } from "../graphicsLab/GraphicsPlaybackBar";
import { GraphicsRenderMetrics } from "../graphicsLab/GraphicsRenderMetrics";
import { GraphicsVideoFrame } from "../graphicsLab/GraphicsVideoFrame";
import { useSyncedVideos, type SyncedVideos } from "../graphicsLab/useSyncedVideos";

type GraphicsPanelProps = {
  projectId: number;
};

const SHOT_BADGE: Record<ShotGraphic["status"], { label: string; color: string }> = {
  none: { label: "Nothing made yet", color: "gray" },
  working: { label: "Being made", color: "blue" },
  ready: { label: "Ready", color: "green" },
  failed: { label: "Failed", color: "red" },
  out_of_date: { label: "Out of date", color: "yellow" },
};

const ENGINE_BADGE: Record<ShotGraphicEngine["status"], { label: string; color: string }> = {
  none: { label: "Nothing yet", color: "gray" },
  writing: { label: "Writing", color: "blue" },
  rendering: { label: "Drawing", color: "blue" },
  ready: { label: "Ready", color: "green" },
  out_of_date: { label: "Out of date", color: "yellow" },
  failed: { label: "Failed", color: "red" },
};

// Used when the shot cannot be worked out now (no player is shown then).
const FALLBACK_FPS = 30;

/** What the search looks in for one card: its words, its id (a graphic shot's) and its scene. */
function graphicSearchText(scene: ShotGraphicScene, shot: ShotGraphic, overlay: boolean): string {
  return searchText(shot.spoken_text, overlay ? null : shot.id, scene.title);
}

/**
 * The graphics stage of a continuous explainer: for each graphic shot, both versions side by
 * side (the generated component and the building blocks), each drawn to an exact silent clip
 * from the shot's brief, the project's theme and the voice take. One playback bar plays both
 * together with the voice take, so the versions are judged against what is said.
 */
export function GraphicsPanel({ projectId }: GraphicsPanelProps) {
  const { data, isLoading, isError, error } = useShotGraphics(projectId);
  const make = useMakeShotGraphics(projectId);
  const askAgain = useAskGraphicAgain(projectId);
  const writeBrief = useRunGraphicBrief(projectId);
  const setChoice = useSetGraphicChoice(projectId);
  const makeOverlay = useMakeOverlayGraphics(projectId);
  const askOverlayAgain = useAskOverlayGraphicAgain(projectId);
  const writeOverlayBrief = useRunOverlayBrief(projectId);
  const setOverlayChoice = useSetOverlayGraphicChoice(projectId);
  const [query, setQuery] = useState("");
  const words = useMemo(() => queryWords(query), [query]);
  const cardTexts = (data?.scenes ?? []).flatMap((scene) => [
    ...scene.shots.map((shot) => graphicSearchText(scene, shot, false)),
    ...scene.overlays.map((overlay) => graphicSearchText(scene, overlay, true)),
  ]);
  const total = cardTexts.length;
  const matched = cardTexts.filter((text) => matchesQuery(words, text)).length;
  // The mutations of graphic shots and of overlays share their alerts.
  const makeError = make.isError ? make.error : makeOverlay.isError ? makeOverlay.error : null;
  const askError = askAgain.isError
    ? askAgain.error
    : askOverlayAgain.isError
      ? askOverlayAgain.error
      : null;
  const briefError = writeBrief.isError
    ? writeBrief.error
    : writeOverlayBrief.isError
      ? writeOverlayBrief.error
      : null;
  const choiceError = setChoice.isError
    ? setChoice.error
    : setOverlayChoice.isError
      ? setOverlayChoice.error
      : null;
  const busy =
    make.isPending ||
    askAgain.isPending ||
    writeBrief.isPending ||
    setChoice.isPending ||
    makeOverlay.isPending ||
    askOverlayAgain.isPending ||
    writeOverlayBrief.isPending ||
    setOverlayChoice.isPending;

  return (
    <Stack gap="sm">
      <Paper withBorder p="md" radius="md">
        <Stack gap="xs">
          <Title order={4}>Graphics</Title>
          <Text size="sm" c="dimmed">
            Each graphic shot, and each graphic you suggested over some words, is made in two
            versions: a component the model writes as code, and a scene the model builds from
            ready-made blocks. Both are drawn from the brief and the project's theme, with the words
            on the beats they were spoken at. The clips have no sound; the voice take plays with
            them.
          </Text>
          {isLoading && <Loader size="sm" />}
          {isError && (
            <Alert color="red" title="Could not load the graphics">
              {describeError(error)}
            </Alert>
          )}
          {makeError !== null && (
            <Alert color="red" title="Could not make the graphics">
              {describeError(makeError)}
            </Alert>
          )}
          {askError !== null && (
            <Alert color="red" title="Could not ask again">
              {describeError(askError)}
            </Alert>
          )}
          {briefError !== null && (
            <Alert color="red" title="Could not start the graphic brief">
              {describeError(briefError)}
            </Alert>
          )}
          {choiceError !== null && (
            <Alert color="red" title="Could not choose the version">
              {describeError(choiceError)}
            </Alert>
          )}
          {data?.blocked_reason && (
            <Text size="sm" c="dimmed">
              {data.blocked_reason}
            </Text>
          )}
          {data?.wanted && data.scenes.length === 0 && (
            <Text size="sm" c="dimmed">
              No scene has a graphic shot or a graphic suggestion yet. Graphic shots appear when the
              shots of a scene are planned.
            </Text>
          )}
          {total > 0 && (
            <SpokenSearch value={query} onChange={setQuery} matched={matched} total={total} />
          )}
        </Stack>
      </Paper>

      {data?.scenes.map((scene) => (
        <SceneGraphics
          key={scene.id}
          scene={scene}
          words={words}
          busy={busy}
          shotHandlers={{
            onMake: (shot) => make.mutate({ sceneId: scene.id, shotId: shot.id }),
            onAskAgain: (shot, engine) =>
              askAgain.mutate({ sceneId: scene.id, shotId: shot.id, engine }),
            onWriteBrief: (shot) => writeBrief.mutate({ sceneId: scene.id, shotId: shot.id }),
            onChoose: (shot, engine) =>
              setChoice.mutate({ sceneId: scene.id, shotId: shot.id, engine }),
          }}
          overlayHandlers={{
            onMake: (shot) => makeOverlay.mutate({ sceneId: scene.id, overlayId: shot.id }),
            onAskAgain: (shot, engine) =>
              askOverlayAgain.mutate({
                sceneId: scene.id,
                overlayId: shot.id,
                engine,
              }),
            onWriteBrief: (shot) =>
              writeOverlayBrief.mutate({
                sceneId: scene.id,
                overlayId: shot.id,
              }),
            onChoose: (shot, engine) =>
              setOverlayChoice.mutate({
                sceneId: scene.id,
                overlayId: shot.id,
                engine,
              }),
          }}
        />
      ))}
    </Stack>
  );
}

/** What the buttons of one graphic do. A graphic shot and an overlay each have their own. */
type GraphicHandlers = {
  onMake: (shot: ShotGraphic) => void;
  onAskAgain: (shot: ShotGraphic, engine: ShotGraphicEngine["key"]) => void;
  onWriteBrief: (shot: ShotGraphic) => void;
  onChoose: (shot: ShotGraphic, engine: ShotGraphicEngine["key"] | null) => void;
};

type SceneGraphicsProps = {
  scene: ShotGraphicScene;
  /** The search's words: cards that do not match are hidden, and the matches marked. */
  words: string[];
  busy: boolean;
  shotHandlers: GraphicHandlers;
  overlayHandlers: GraphicHandlers;
};

function SceneGraphics({
  scene,
  words,
  busy,
  shotHandlers,
  overlayHandlers,
}: SceneGraphicsProps) {
  const shotShown = scene.shots.map((shot) =>
    matchesQuery(words, graphicSearchText(scene, shot, false)),
  );
  const overlayShown = scene.overlays.map((overlay) =>
    matchesQuery(words, graphicSearchText(scene, overlay, true)),
  );
  const anyShown = [...shotShown, ...overlayShown].some(Boolean);
  return (
    <SearchHit visible={anyShown}>
      <Stack gap="xs">
        <Text fw={600}>
          {scene.index !== null ? `Scene ${scene.index}: ${scene.title}` : scene.title}
        </Text>
        {scene.shots.map((shot, index) => (
          <SearchHit key={shot.id} visible={shotShown[index]}>
            <ShotGraphics
              shot={shot}
              words={words}
              hidden={!shotShown[index]}
              busy={busy}
              {...shotHandlers}
            />
          </SearchHit>
        ))}
        {scene.overlays.map((overlay, index) => (
          <SearchHit key={`overlay-${overlay.id}`} visible={overlayShown[index]}>
            <ShotGraphics
              shot={overlay}
              isOverlay
              split={overlay.split}
              fullScreenNote={overlay.full_screen_note}
              words={words}
              hidden={!overlayShown[index]}
              busy={busy}
              {...overlayHandlers}
            />
          </SearchHit>
        ))}
      </Stack>
    </SearchHit>
  );
}

const AUTOMATIC = "automatic";

/** Which version the video uses for a shot, and why, in one sentence. */
function usedText(shot: ShotGraphic): string {
  const used = shot.used;
  if (used === null) {
    return "No version is used yet: the video needs a current generated component, or the blocks once the component has failed.";
  }
  const name = shot.engines.find((engine) => engine.key === used.engine)?.label ?? used.engine;
  if (used.because === "chosen") return `Used in the video: ${name} (your choice)`;
  if (used.because === "component_failed") {
    return `Used in the video: ${name} (the generated component failed)`;
  }
  return `Used in the video: ${name}`;
}

/** The attempt a version shows: the one chosen, else the newest that has a video, else the newest. */
function shownAttempt(
  engine: ShotGraphicEngine,
  chosenId: number | undefined,
): ShotGraphicAttempt | undefined {
  return (
    engine.attempts.find((attempt) => attempt.id === chosenId) ??
    engine.attempts.find((attempt) => attempt.url !== null) ??
    engine.attempts[0]
  );
}

type ShotGraphicsProps = {
  shot: ShotGraphic;
  /** The graphic is an overlay: it has its own heading and no planner's description. */
  isOverlay?: boolean;
  /**
   * The overlay is drawn in a split stretch, at the size of half the frame (OVL-007, TRN-003), and
   * full screen too while it is alone (TRN-005).
   */
  split?: boolean;
  /** Why the overlay is shown at its panel's size while it is alone (TRN-005), or null. */
  fullScreenNote?: string | null;
  /** The search's words, marked in the spoken text. */
  words: string[];
  /** The search hides the card: its player is paused. */
  hidden: boolean;
  busy: boolean;
  onMake: (shot: ShotGraphic) => void;
  onAskAgain: (shot: ShotGraphic, engine: ShotGraphicEngine["key"]) => void;
  onWriteBrief: (shot: ShotGraphic) => void;
  onChoose: (shot: ShotGraphic, engine: ShotGraphicEngine["key"] | null) => void;
};

function ShotGraphics({
  shot,
  isOverlay = false,
  split = false,
  fullScreenNote = null,
  words,
  hidden,
  busy,
  onMake,
  onAskAgain,
  onWriteBrief,
  onChoose,
}: ShotGraphicsProps) {
  const [chosen, setChosen] = useState<Partial<Record<ShotGraphicEngine["key"], number>>>({});
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [showCaptionArea, setShowCaptionArea] = useState(false);

  const { resolved } = shot;
  const fps = resolved?.fps ?? FALLBACK_FPS;
  const frames = resolved?.frames ?? 1;
  const working = shot.status === "working";
  const badge = SHOT_BADGE[shot.status];

  const shown = shot.engines.map((engine) => ({
    engine,
    attempt: shownAttempt(engine, chosen[engine.key]),
  }));
  // Only the versions that have a video are played; the first is the leader of the player.
  const withVideo = shown.filter(({ attempt }) => attempt?.url != null);
  const sync = useSyncedVideos({
    fps,
    frames,
    keys: withVideo.map(({ engine }) => engine.key),
    audioOffsetS: shot.voice?.offset_s ?? null,
  });
  const { playing, pause } = sync;
  useEffect(() => {
    if (hidden && playing) {
      pause();
    }
  }, [hidden, playing, pause]);

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={4}>
            <Group gap="xs">
              <Text size="sm" fw={600}>
                {isOverlay ? "Graphic over:" : shot.id.replace("shot_", "Shot ")}
              </Text>
              <Badge color={badge.color} variant="light">
                {badge.label}
              </Badge>
              {working && <Loader size="xs" />}
              <Text size="xs" c="dimmed">
                {shot.start_s.toFixed(1)} to {shot.end_s.toFixed(1)} s
              </Text>
              {shot.brief_version !== null && (
                <Text size="xs" c="dimmed">
                  Brief version {shot.brief_version}
                </Text>
              )}
            </Group>
            <Text size="sm" fw={600} style={{ wordBreak: "break-word" }}>
              <Highlighted text={shot.spoken_text} words={words} />
            </Text>
            {split && (
              <Text size="xs" c="dimmed">
                Shown beside the evidence while both are on screen, and full screen on its own
                before or after: it is drawn in both shapes from one source, and shrinks into its
                panel or grows out of it. The videos below are the panel drawing. The times above
                are the span it is drawn for.
              </Text>
            )}
            {!isOverlay && (
              <Text size="xs" c="dimmed">
                Planner's description: {shot.description}
              </Text>
            )}
          </Stack>
          <Group gap="xs">
            <Button
              size="compact-sm"
              variant="default"
              disabled={busy || shot.brief_status === "writing"}
              onClick={() => onWriteBrief(shot)}
              title="Writes the brief of this shot again (one model call). The graphics are not made again until you press Make the graphics."
            >
              Write the brief again
            </Button>
            <Button
              size="compact-sm"
              loading={working || busy}
              disabled={!shot.can_run}
              onClick={() => onMake(shot)}
            >
              Make the graphics
            </Button>
          </Group>
        </Group>

        {!shot.can_run && !working && shot.blocked_reason !== null && (
          <Text size="xs" c="dimmed">
            {shot.blocked_reason}
          </Text>
        )}
        {shot.last_error && (
          <Text size="sm" c="red" style={{ wordBreak: "break-word" }}>
            {shot.last_error}
          </Text>
        )}
        {fullScreenNote && (
          <Text size="sm" c="yellow.8" style={{ wordBreak: "break-word" }}>
            {fullScreenNote}
          </Text>
        )}
        {shot.status === "out_of_date" && (
          <Alert color="yellow" title="Out of date">
            <Stack gap={4}>
              <Text size="sm">
                Something these graphics were made from has changed. Press Make the graphics to draw
                them again.
              </Text>
              {shot.reasons.length > 0 && (
                <List size="sm">
                  {shot.reasons.map((reason) => (
                    <List.Item key={reason}>{reason}</List.Item>
                  ))}
                </List>
              )}
            </Stack>
          </Alert>
        )}

        {resolved !== null && (
          <GraphicsPlaybackBar
            sync={sync}
            resolved={resolved}
            frames={frames}
            fps={fps}
            hasVideos={withVideo.length > 0}
            showSafeArea={showSafeArea}
            onShowSafeArea={setShowSafeArea}
            showCaptionArea={showCaptionArea}
            onShowCaptionArea={setShowCaptionArea}
          />
        )}
        {shot.voice !== null && <VoiceAudio url={shot.voice.url} register={sync.registerAudio} />}

        <Group gap="sm" align="center">
          <Text size="sm" fw={600}>
            {usedText(shot)}
          </Text>
          <SegmentedControl
            size="xs"
            value={shot.choice ?? AUTOMATIC}
            disabled={busy}
            onChange={(value) =>
              onChoose(shot, value === AUTOMATIC ? null : (value as ShotGraphicEngine["key"]))
            }
            data={[
              { value: AUTOMATIC, label: "Automatic" },
              ...shot.engines.map((engine) => ({
                value: engine.key,
                label: engine.label,
                disabled: engine.status !== "ready" && shot.choice !== engine.key,
              })),
            ]}
          />
        </Group>

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
          {shown.map(({ engine, attempt }) => (
            <VersionCard
              key={engine.key}
              engine={engine}
              attempt={attempt}
              shot={shot}
              onShow={(attemptId) => setChosen((now) => ({ ...now, [engine.key]: attemptId }))}
              showSafeArea={showSafeArea}
              showCaptionArea={showCaptionArea}
              sync={sync}
              askingDisabled={
                busy ||
                !shot.can_run ||
                engine.status === "writing" ||
                engine.status === "rendering"
              }
              onAskAgain={() => onAskAgain(shot, engine.key)}
            />
          ))}
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}

/** The scene's voice take, which the playback bar plays with the silent clips. It has no controls. */
function VoiceAudio({
  url,
  register,
}: {
  url: string;
  register: (element: HTMLAudioElement | null) => void;
}) {
  return <audio ref={register} src={url} preload="auto" />;
}

type VersionCardProps = {
  engine: ShotGraphicEngine;
  attempt: ShotGraphicAttempt | undefined;
  shot: ShotGraphic;
  onShow: (attemptId: number) => void;
  showSafeArea: boolean;
  showCaptionArea: boolean;
  /** The shared player; the card joins it with its video. */
  sync: SyncedVideos;
  askingDisabled: boolean;
  onAskAgain: () => void;
};

function VersionCard({
  engine,
  attempt,
  shot,
  onShow,
  showSafeArea,
  showCaptionArea,
  sync,
  askingDisabled,
  onAskAgain,
}: VersionCardProps) {
  const badge = ENGINE_BADGE[engine.status];
  const busy = engine.status === "writing" || engine.status === "rendering";
  const { resolved } = shot;
  // The attempt a repair was made from (a component whose render failed), when it is shown.
  const repairedAttempt =
    attempt?.repair_of != null
      ? engine.attempts.find((item) => item.id === attempt.repair_of)
      : undefined;

  return (
    <Paper withBorder p="sm" radius="md" data-engine={engine.key}>
      <Stack gap="xs">
        <Group justify="space-between" gap="xs">
          <Text size="sm" fw={600}>
            {engine.label}
          </Text>
          <Group gap={6} wrap="nowrap">
            {busy && <Loader size="xs" />}
            <Badge color={badge.color} variant="light">
              {badge.label}
            </Badge>
          </Group>
        </Group>

        {engine.failed_outright && (
          <Alert color="red" p="xs" title="The generated component failed">
            Its repairs are used up and nothing more will be tried for it. Ask again to try a new
            one.
          </Alert>
        )}

        {resolved !== null ? (
          <GraphicsVideoFrame
            url={attempt?.url ?? null}
            width={resolved.width}
            height={resolved.height}
            resolved={resolved}
            showSafeArea={showSafeArea}
            showCaptionArea={showCaptionArea}
            emptyText={busy ? "Being made" : "No video yet"}
            videoRef={sync.register(engine.key)}
            onLoaded={() => sync.onLoaded(engine.key)}
          />
        ) : (
          <Text size="xs" c="dimmed">
            The video cannot be shown until the theme, the brief and the voice take are ready.
          </Text>
        )}

        {attempt !== undefined && (
          <>
            <Text size="xs" c="dimmed">
              Attempt {attempt.attempt}
              {engine.attempts.length > 1 ? ` of ${engine.attempts.length}` : ""}
              {attempt.url !== null && !attempt.current ? ", drawn for an earlier look" : ""}
              {repairedAttempt !== undefined
                ? `, a repair of attempt ${repairedAttempt.attempt}`
                : ""}
            </Text>
            {engine.key === "remotion_blocks" && <GraphicsBlockScene render={attempt} />}
            {engine.key === "generated_component" && <GraphicsComponentCode render={attempt} />}
            <GraphicsRenderMetrics
              render={{
                metrics: attempt.metrics,
                warnings: attempt.warnings,
                input_call: attempt.input_call,
                repeat_of: attempt.rerender_of,
              }}
            />
            {attempt.last_error !== null && (
              <Text size="xs" c="red" style={{ wordBreak: "break-word" }}>
                {attempt.last_error}
              </Text>
            )}
          </>
        )}
        {attempt === undefined && engine.last_error !== null && (
          <Text size="xs" c="red" style={{ wordBreak: "break-word" }}>
            {engine.last_error}
          </Text>
        )}

        <Button
          size="compact-xs"
          variant="default"
          onClick={onAskAgain}
          disabled={askingDisabled}
          title="A paid model call: makes this version again as a new attempt, from the same brief."
          style={{ alignSelf: "flex-start" }}
        >
          Ask again
        </Button>

        {engine.attempts.length > 1 && (
          <Group gap={4}>
            {engine.attempts.map((item) => (
              <Button
                key={item.id}
                size="compact-xs"
                variant={item.id === attempt?.id ? "filled" : "default"}
                color={item.url === null ? "gray" : undefined}
                onClick={() => onShow(item.id)}
              >
                {item.attempt}
              </Button>
            ))}
          </Group>
        )}
      </Stack>
    </Paper>
  );
}
