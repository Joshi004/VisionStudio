import { useState } from "react";
import { Badge, Group, Loader, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useGraphicsRun,
  type GraphicEngine,
  type GraphicEngineKey,
  type GraphicRender,
} from "../../api/graphicsLab";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { GraphicsBriefPanel } from "./GraphicsBriefPanel";
import { GraphicsEngineCard } from "./GraphicsEngineCard";
import { GraphicsPlaybackBar } from "./GraphicsPlaybackBar";
import { GraphicsVoicePanel } from "./GraphicsVoicePanel";
import { ORIENTATION_LABELS } from "./graphicsLabView";
import { useSyncedVideos } from "../../ui/media";
import { BackLink } from "../../ui/BackLink";

type GraphicsRunPageProps = {
  runId: number;
  onBack: () => void;
  /** The back link's words: "All runs", or "Back to trial set 3" for a run opened from a trial. */
  backLabel?: string;
  /** Opens another run (Regenerate makes one). */
  onOpenRun: (id: number) => void;
};

/**
 * One run, as the comparison of §4.9 (GFX-011): its line and its brief (GFX-003), one playback
 * bar that plays, pauses, steps and seeks every video together, and the engine cards: two for a
 * new run, and also the two retired template cards (EXG-008) for an older run that has them. A
 * landscape run shows the cards two by two, a portrait run in four columns.
 */
export function GraphicsRunPage({ runId, onBack, backLabel = "All runs", onOpenRun }: GraphicsRunPageProps) {
  const run = useGraphicsRun(runId);
  const data = run.data;

  // The attempt each card shows. An engine not in the map shows its newest.
  const [chosen, setChosen] = useState<Partial<Record<GraphicEngineKey, number>>>({});
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [showCaptionArea, setShowCaptionArea] = useState(false);

  const shownOf = (engine: GraphicEngine): GraphicRender | undefined =>
    engine.renders.find((render) => render.id === chosen[engine.key]) ?? engine.renders[0];
  // A retired engine (the templates, EXG-008) has a card only on a run that has attempts of it.
  const engines = (data?.engines ?? []).filter(
    (engine) => !engine.retired || engine.renders.length > 0,
  );
  const withVideo = engines.filter((engine) => shownOf(engine)?.url != null);
  const frames = data?.resolved?.frames ?? 1;

  // The card switched to its sound preview (SND-006): one at a time, and it is the one heard.
  const [soundsFor, setSoundsFor] = useState<GraphicEngineKey | null>(null);
  const soundsEngine = engines.find((engine) => engine.key === soundsFor);
  const soundKey =
    soundsEngine !== undefined && shownOf(soundsEngine)?.sounds_url != null ? soundsFor : null;
  const sync = useSyncedVideos({
    fps: data?.fps ?? 24,
    frames,
    keys: withVideo.map((engine) => engine.key),
    soundKey,
  });

  function choose(key: GraphicEngineKey, renderId: number | null) {
    setChosen((current) => {
      const next = { ...current };
      if (renderId === null) {
        delete next[key];
      } else {
        next[key] = renderId;
      }
      return next;
    });
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <BackLink onClick={onBack}>{backLabel}</BackLink>
        {data && <DeleteLabSampleButton kind="graphic_run" sampleId={data.id} onDeleted={onBack} />}
      </Group>

      {run.isLoading && <Loader size="sm" />}
      {run.isError && (
        <ErrorState
          size="sm"
          title="Could not load the run"
          error={run.error}
          onRetry={run.refetch}
          retrying={run.isRefetching}
        />
      )}

      {data && (
        <>
          <Group gap="xs">
            <Title order={4}>Run {data.id}</Title>
            <Badge variant="outline">{ORIENTATION_LABELS[data.orientation]}</Badge>
            <Text size="xs" c="dimmed">
              {data.width} x {data.height}, {data.fps} frames a second
            </Text>
          </Group>

          <Paper withBorder p="md">
            <Stack gap={4}>
              <Text size="xs" fw={600} c="dimmed">
                The line
              </Text>
              <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {data.line_text}
              </Text>
            </Stack>
          </Paper>

          {data.voice !== null && <GraphicsVoicePanel voice={data.voice} />}

          <GraphicsBriefPanel run={data} onOpenRun={onOpenRun} />

          <GraphicsPlaybackBar
            sync={sync}
            resolved={data.resolved}
            frames={frames}
            fps={data.fps}
            hasVideos={withVideo.length > 0}
            showSafeArea={showSafeArea}
            onShowSafeArea={setShowSafeArea}
            showCaptionArea={showCaptionArea}
            onShowCaptionArea={setShowCaptionArea}
          />

          <SimpleGrid cols={data.orientation === "portrait" ? { base: 2, md: 4 } : { base: 1, sm: 2 }}>
            {engines.map((engine) => (
              <GraphicsEngineCard
                key={engine.key}
                runId={data.id}
                engine={engine}
                shown={shownOf(engine)}
                width={data.width}
                height={data.height}
                resolved={data.resolved}
                showSafeArea={showSafeArea}
                showCaptionArea={showCaptionArea}
                videoRef={sync.register(engine.key)}
                onLoaded={() => sync.onLoaded(engine.key)}
                onShow={(renderId) => choose(engine.key, renderId)}
                onSeekFrame={sync.seekFrame}
                withSounds={soundKey === engine.key}
                onWithSounds={(on) => setSoundsFor(on ? engine.key : null)}
              />
            ))}
          </SimpleGrid>
        </>
      )}
    </Stack>
  );
}
