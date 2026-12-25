import { Button, Group, Paper, Stack, Text } from "@mantine/core";

import {
  useAskEngineAgain,
  useRenderGraphicAgain,
  useUpdateGraphicsRender,
  type GraphicEngine,
  type GraphicRender,
  type GraphicResolved,
} from "../../api/graphicsLab";
import { GraphicsAttemptList } from "./GraphicsAttemptList";
import { GraphicsComponentCode } from "./GraphicsComponentCode";
import { GraphicsMotionEvents } from "./GraphicsMotionEvents";
import { GraphicsRenderMetrics } from "./GraphicsRenderMetrics";
import { GraphicsSoundsSwitch } from "./GraphicsSoundsSwitch";
import { GraphicsTemplateSpec } from "./GraphicsTemplateSpec";
import { GraphicsVideoFrame } from "./GraphicsVideoFrame";
import { renderState } from "./graphicsLabView";
import { PaidButton } from "../../ui/PaidButton";
import { VerdictControl } from "../lab/playground";
import { StatusBadge } from "../../ui/status";

/** The engines that draw from a template spec (GFX-006). They share one model call. */
const TEMPLATE_ENGINES: ReadonlyArray<GraphicEngine["key"]> = [
  "remotion_templates",
  "python_templates",
];

type GraphicsEngineCardProps = {
  runId: number;
  engine: GraphicEngine;
  /** The attempt the card shows: the newest unless one of the older ones was chosen. */
  shown: GraphicRender | undefined;
  /** The size of every video of the run, so the empty frame has the video's shape. */
  width: number;
  height: number;
  resolved: GraphicResolved | null;
  showSafeArea: boolean;
  showCaptionArea: boolean;
  /** The ref callback and the loaded event of this card's video in the synced player. */
  videoRef: (element: HTMLVideoElement | null) => void;
  onLoaded: () => void;
  /** Chooses the attempt to show (null: the newest). */
  onShow: (renderId: number | null) => void;
  /** Shows a frame in every video of the run (a motion event's row, SND-003). */
  onSeekFrame: (frame: number) => void;
  /** The card plays its sound preview (SND-006), and is the one heard. */
  withSounds: boolean;
  onWithSounds: (withSounds: boolean) => void;
};

/**
 * One engine of a run (GFX-011). From the top: where the attempt stands, its video
 * (played with the others by the playback bar of the run page, with the overlays), what the
 * engine drew from, what was measured, the verdict and the note, **Ask again** and **Render
 * again**, and the earlier attempts. An engine that is not built says so. A retired engine (the
 * templates, EXG-008) shows its older attempts only: no Ask again and no Render again.
 */
export function GraphicsEngineCard({
  runId,
  engine,
  shown,
  width,
  height,
  resolved,
  showSafeArea,
  showCaptionArea,
  videoRef,
  onLoaded,
  onShow,
  onSeekFrame,
  withSounds,
  onWithSounds,
}: GraphicsEngineCardProps) {
  const askAgain = useAskEngineAgain();
  const renderAgain = useRenderGraphicAgain();
  const state = shown !== undefined ? renderState(shown) : null;
  const isTemplate = TEMPLATE_ENGINES.includes(engine.key);
  // Any attempt of the engine still being written or drawn stops a new click (the server agrees).
  const working = engine.renders.some((render) => renderState(render).busy);
  const soundsUrl = shown?.sounds_url ?? null;
  const playsSounds = withSounds && soundsUrl !== null;

  function ask() {
    askAgain.mutate({ runId, engine: engine.key }, { onSuccess: () => onShow(null) });
  }

  function repeat() {
    if (shown !== undefined) {
      renderAgain.mutate(shown.id, { onSuccess: () => onShow(null) });
    }
  }

  return (
    <Paper withBorder p="sm" data-engine={engine.key}>
      <Stack gap="xs">
        <Group justify="space-between" gap="xs">
          <Text size="sm" fw={600}>
            {engine.label}
          </Text>
          {!engine.built && <StatusBadge status="not_started" detail="This engine is not built yet." />}
          {engine.retired && <StatusBadge status="off" label="Retired" />}
          {engine.built && !engine.retired && !engine.renderer_built && (
            <StatusBadge status="waiting" label="Renderer not built" detail="The engine is built; its renderer is not yet." />
          )}
        </Group>

        {engine.retired && (
          <Text size="xs" c="dimmed">
            Templates are no longer made. Older attempts are shown.
          </Text>
        )}

        {state !== null && (
          <Group gap={6} wrap="nowrap">
            <StatusBadge status={state.status} label={state.label} />
            {state.busy && state.detail !== undefined && (
              <Text size="xs" c="dimmed">
                {state.detail}
              </Text>
            )}
          </Group>
        )}

        <GraphicsVideoFrame
          url={playsSounds ? soundsUrl : (shown?.url ?? null)}
          poster={shown?.poster_url ?? null}
          width={width}
          height={height}
          resolved={resolved}
          showSafeArea={showSafeArea}
          showCaptionArea={showCaptionArea}
          emptyText={engine.built ? "No video yet" : "Not built yet"}
          videoRef={videoRef}
          onLoaded={onLoaded}
        />
        {engine.key === "generated_component" && shown?.url != null && (
          <GraphicsSoundsSwitch
            soundsUrl={soundsUrl}
            withSounds={playsSounds}
            onChange={onWithSounds}
          />
        )}

        {shown !== undefined && (
          <>
            <Text size="xs" c="dimmed">
              Attempt {shown.attempt}
              {engine.renders.length > 1 ? ` of ${engine.renders.length}` : ""}
            </Text>
            {isTemplate && <GraphicsTemplateSpec render={shown} />}
            {engine.key === "generated_component" && <GraphicsComponentCode render={shown} />}
            <GraphicsRenderMetrics render={shown} />
            {engine.key === "generated_component" && shown.url !== null && (
              <GraphicsMotionEvents
                key={shown.id}
                source={{ kind: "lab", renderId: shown.id }}
                traced={shown.traced}
                traceError={shown.trace_error}
                eventsCount={shown.events_count}
                eventsError={shown.events_error}
                onSeekFrame={onSeekFrame}
              />
            )}
            {shown.last_error !== null && (
              <Text size="xs" c="red" style={{ wordBreak: "break-word" }}>
                {shown.last_error}
              </Text>
            )}
            <RenderVerdict key={shown.id} render={shown} />
          </>
        )}

        {engine.built && !engine.retired && (
          <Stack gap={4}>
            <Group gap="xs">
              <PaidButton
                size="compact-xs"
                variant="default"
                cost={{ paidCalls: 1 }}
                confirm={{
                  title: isTemplate
                    ? "Regenerate both template cards?"
                    : `Regenerate ${engine.label}?`,
                  body: isTemplate
                    ? "The model writes the input of both template engines again, and each renders it as a new attempt. Earlier attempts stay."
                    : "The model writes this engine's input again and renders it as a new attempt. Earlier attempts stay.",
                  confirmLabel: "Regenerate",
                }}
                onConfirm={ask}
                tooltip="Writes this engine's input again and renders it as a new attempt."
                loading={askAgain.isPending}
                disabled={working || resolved === null}
              >
                {isTemplate ? "Regenerate (both template cards)" : "Regenerate"}
              </PaidButton>
              <Button
                size="compact-xs"
                variant="default"
                onClick={repeat}
                loading={renderAgain.isPending}
                disabled={
                  working || shown?.url == null || shown.input === null || !engine.renderer_built
                }
                title="Free: renders the same input again and compares the frames with this attempt."
              >
                Repeat render
              </Button>
            </Group>
          </Stack>
        )}

        {shown !== undefined && (
          <GraphicsAttemptList renders={engine.renders} shownId={shown.id} onShow={onShow} />
        )}
      </Stack>
    </Paper>
  );
}

/** The verdict of the render shown: the lab's one verdict control (§4.16). */
function RenderVerdict({ render }: { render: GraphicRender }) {
  const update = useUpdateGraphicsRender();
  return (
    <VerdictControl
      verdict={render.verdict}
      note={render.note}
      notePlaceholder="A note: what you saw"
      onSave={(body) => update.mutateAsync({ renderId: render.id, body })}
    />
  );
}
