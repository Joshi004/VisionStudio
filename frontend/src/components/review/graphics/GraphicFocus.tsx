import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Group, Kbd, Loader, SegmentedControl, Stack, Switch, Text, Tooltip } from "@mantine/core";

import { formatClockRange } from "../../../format";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { CompareTransport, SyncedVoice, useSyncedVideos } from "../../../ui/media";
import type { ReviewItemContext } from "../../../ui/review";
import { StatusBadge, toStatus } from "../../../ui/status";
import { OutOfDateNotice } from "../../../ui/step";
import { GraphicsVideoFrame } from "../../graphicsLab/GraphicsVideoFrame";
import { beatFrames } from "../../graphicsLab/graphicsLabView";
import classes from "./graphicsReview.module.css";
import { defaultTry, graphicName, sceneLabel, type GraphicItem, type GraphicTry } from "./graphicItems";

// Used when the graphic's size cannot be worked out yet (no video is shown then).
const FALLBACK_FPS = 24;

/** The beats of the graphic's newest brief: the words each waits for, and the frame it lands on. */
function beatsOf(item: GraphicItem): { id: string; phrase: string; frame: number }[] {
  const resolved = item.graphic.resolved;
  const brief = item.graphic.briefs.find((one) => one.id === item.graphic.brief_id);
  if (resolved === null || brief === undefined) return [];
  return brief.content.beats
    .map((beat) => ({ id: beat.id, phrase: beat.phrase, frame: resolved.beats[beat.id]?.frame ?? -1 }))
    .filter((beat) => beat.frame >= 0)
    .sort((a, b) => a.frame - b.frame);
}

type Segment = { text: string; beat: { id: string; frame: number } | null };

/** The spoken words cut at the beats' phrases, found in order (case does not matter). */
function beatSegments(text: string, beats: { id: string; phrase: string; frame: number }[]): Segment[] {
  const lower = text.toLowerCase();
  const found: { start: number; end: number; beat: { id: string; frame: number } }[] = [];
  let cursor = 0;
  for (const beat of beats) {
    const phrase = beat.phrase.trim().toLowerCase();
    if (phrase === "") continue;
    let at = lower.indexOf(phrase, cursor);
    if (at < 0) at = lower.indexOf(phrase);
    if (at < 0 || found.some((one) => at < one.end && at + phrase.length > one.start)) continue;
    found.push({ start: at, end: at + phrase.length, beat: { id: beat.id, frame: beat.frame } });
    cursor = at + phrase.length;
  }
  found.sort((a, b) => a.start - b.start);
  const segments: Segment[] = [];
  let at = 0;
  for (const one of found) {
    if (one.start > at) segments.push({ text: text.slice(at, one.start), beat: null });
    segments.push({ text: text.slice(one.start, one.end), beat: one.beat });
    at = one.end;
  }
  if (at < text.length) segments.push({ text: text.slice(at), beat: null });
  return segments;
}

/**
 * The graphics review's focus (§4.14): the graphic with the voice, the docked playback bar the
 * keys drive (Space, ← →, Shift+← → by beat), the beats lit in the words as they arrive, and the
 * tries. **C** puts every try that has a video side by side on the one transport.
 */
export function GraphicFocus({ item, context }: { item: GraphicItem; context: ReviewItemContext<GraphicItem> }) {
  const graphic = item.graphic;
  const resolved = graphic.resolved;
  const fps = resolved?.fps ?? FALLBACK_FPS;
  const frames = resolved?.frames ?? 1;
  const [shownId, setShownId] = useState<number | null>(defaultTry(item)?.attempt.id ?? null);
  const shown = item.tries.find((one) => one.attempt.id === shownId) ?? defaultTry(item);
  const [safeArea, setSafeArea] = context.setting<boolean>("safeArea", false);
  const [captionArea, setCaptionArea] = context.setting<boolean>("captionArea", false);
  const [withSounds, setWithSounds] = context.setting<boolean>("withSounds", false);

  const withVideo = item.tries.filter((one) => one.attempt.url !== null);
  const comparing = context.compare && withVideo.length >= 2;
  // Compare shows the four newest tries that have a video.
  const members: GraphicTry[] = comparing ? withVideo.slice(-4) : shown?.attempt.url ? [shown] : [];
  const soundsOf = (one: GraphicTry) => (withSounds && !comparing ? one.attempt.sounds_url : null);
  const heard = !comparing && shown !== undefined && soundsOf(shown) ? String(shown.attempt.id) : null;
  const sync = useSyncedVideos({
    fps,
    frames,
    keys: members.map((one) => String(one.attempt.id)),
    audioOffsetS: graphic.voice?.offset_s ?? null,
    soundKey: heard,
  });
  const beatMarks = useMemo(() => beatFrames(resolved), [resolved]);
  const beats = useMemo(() => beatsOf(item), [item]);
  const segments = useMemo(() => beatSegments(graphic.spoken_text, beats), [graphic.spoken_text, beats]);
  const currentBeat = [...beats].reverse().find((beat) => beat.frame <= sync.frame)?.id ?? null;

  // The review keys drive this player.
  const { setPlayer } = context;
  useEffect(() => {
    setPlayer({
      toggle: () => (sync.playing ? sync.pause() : sync.play()),
      step: (direction) => sync.step(direction),
      seekFrame: (frame) => sync.seekFrame(frame),
      jump: (direction) => {
        if (beatMarks.length > 0) {
          const target =
            direction > 0
              ? beatMarks.find((frame) => frame > sync.frame)
              : [...beatMarks].reverse().find((frame) => frame < sync.frame);
          sync.seekFrame(target ?? (direction > 0 ? frames - 1 : 0));
        } else {
          sync.seekFrame(sync.frame + direction * Math.round(fps));
        }
      },
    });
  });
  useEffect(() => () => setPlayer(null), [setPlayer]);

  const ratioValue = resolved !== null ? resolved.width / resolved.height : 16 / 9;
  const tryIndex = (one: GraphicTry) => item.tries.indexOf(one);
  const canUse = (one: GraphicTry) => context.available("useTry", tryIndex(one));
  const engine = shown?.engine;

  return (
    <Stack gap="sm">
      <div className={classes.focusHead}>
        <div className={classes.focusTitle}>
          <Text size="xs" c="dimmed" truncate>
            {sceneLabel(item.scene)} · {formatClockRange(graphic.start_s, graphic.end_s, true)}
          </Text>
          <Group gap="xs" wrap="nowrap">
            <h2 className={classes.name}>{graphicName(item)}</h2>
            {/* The review state; the graphic's own status only when it is not simply made. */}
            {graphic.status !== "ready" && <StatusBadge status={toStatus(graphic.status)} />}
            {graphic.reviewed ? (
              <StatusBadge status="reviewed" />
            ) : graphic.review_lapsed ? (
              <StatusBadge status="changed" detail="You marked it reviewed, and the video it uses has changed since." />
            ) : graphic.status === "ready" ? (
              <StatusBadge status="to_review" />
            ) : null}
          </Group>
        </div>
        {withVideo.length >= 2 && (
          <Button
            size="compact-sm"
            variant={comparing ? "light" : "default"}
            leftSection={<Icons.compare size={ICON_SIZE.inline} />}
            rightSection={<Kbd size="xs">C</Kbd>}
            onClick={() => context.setCompare(!comparing)}
            aria-pressed={comparing}
          >
            {comparing ? "Comparing" : "Compare tries"}
          </Button>
        )}
      </div>

      <p className={classes.words} aria-label="The words">
        {segments.map((segment, index) =>
          segment.beat === null ? (
            <span key={index}>{segment.text}</span>
          ) : (
            <button
              key={index}
              type="button"
              className={classes.beat}
              data-current={segment.beat.id === currentBeat || undefined}
              onClick={() => segment.beat && sync.seekFrame(segment.beat.frame)}
              title="Go to this beat"
            >
              {segment.text}
            </button>
          ),
        )}
      </p>

      {item.tries.length > 1 && !comparing && (
        <div className={classes.trySwitch}>
          <Text size="xs" c="dimmed">
            Tries
          </Text>
          <SegmentedControl
            size="xs"
            value={shown ? String(shown.attempt.id) : ""}
            onChange={(value) => setShownId(Number(value))}
            aria-label="The try shown"
            data={item.tries.map((one, index) => ({
              value: String(one.attempt.id),
              label: (
                <span className={classes.tryLabel}>
                  <span className={classes.tryKey}>{index + 1}</span>
                  {one.label}
                  {one.inUse && <Icons.inUse size={12} aria-label="In use" />}
                </span>
              ),
            }))}
          />
          {shown !== undefined &&
            (shown.inUse ? (
              <Text size="xs" c="dimmed">
                {shown.label} is in the video{graphic.used?.because === "picked" ? " (your pick)" : ""}
              </Text>
            ) : (
              <Tooltip label={shown.attempt.misfit ? `Cannot be used now: ${shown.attempt.misfit}` : "Put this try in the video"} multiline maw={300}>
                <span>
                  <Button
                    size="compact-xs"
                    variant="light"
                    disabled={!canUse(shown)}
                    onClick={() => context.decide("useTry", tryIndex(shown))}
                    rightSection={<Kbd size="xs">{tryIndex(shown) + 1}</Kbd>}
                  >
                    Use this try
                  </Button>
                </span>
              </Tooltip>
            ))}
        </div>
      )}

      {resolved === null ? (
        <div className={classes.stageEmpty}>
          The video cannot be shown until the theme, the brief and the voice take are ready.
        </div>
      ) : (
        <div
          className={comparing ? classes.compareGrid : classes.stage}
          data-count={comparing ? members.length : undefined}
          style={comparing ? undefined : { maxWidth: `max(320px, calc((100dvh - 480px) * ${ratioValue.toFixed(4)}))` }}
        >
          {(comparing ? members : [shown ?? null]).map((one) => (
            <div key={one ? one.attempt.id : "none"} className={classes.member}>
              <GraphicsVideoFrame
                url={one ? (soundsOf(one) ?? one.attempt.url) : null}
                poster={one?.attempt.poster_url ?? null}
                width={resolved.width}
                height={resolved.height}
                resolved={resolved}
                showSafeArea={safeArea}
                showCaptionArea={captionArea}
                emptyText={graphic.status === "working" ? "Being made" : "No video yet"}
                videoRef={sync.register(one ? String(one.attempt.id) : "none")}
                onLoaded={() => one && sync.onLoaded(String(one.attempt.id))}
              />
              {comparing && one && (
                <Group justify="space-between" gap="xs" wrap="nowrap" className={classes.memberFoot}>
                  <Text size="sm" fw={500}>
                    {one.label} <span className={classes.memberKey}>{tryIndex(one) + 1}</span>
                  </Text>
                  {one.inUse ? (
                    <StatusBadge status="in_use" size="sm" />
                  ) : (
                    <Button size="compact-xs" variant="light" disabled={!canUse(one)} onClick={() => context.decide("useTry", tryIndex(one))}>
                      Use this
                    </Button>
                  )}
                </Group>
              )}
            </div>
          ))}
        </div>
      )}
      {graphic.voice !== null && <SyncedVoice url={graphic.voice.url} register={sync.registerAudio} />}
      {resolved !== null && (
        <CompareTransport sync={sync} frames={frames} fps={fps} hasVideos={members.length > 0} beats={beatMarks} sticky={false}>
          <Switch size="xs" label="Safe area" checked={safeArea} onChange={(event) => setSafeArea(event.currentTarget.checked)} />
          <Switch size="xs" label="Caption area" checked={captionArea} onChange={(event) => setCaptionArea(event.currentTarget.checked)} />
          {engine?.key === "generated_component" && (
            <Tooltip
              label={
                shown?.attempt.sounds_url
                  ? "Plays the video with the sounds planned from its motion."
                  : "No sound preview yet: it is made once the graphic's motion is found."
              }
              multiline
              maw={280}
            >
              <span>
                <Switch
                  size="xs"
                  label="With sounds"
                  checked={withSounds}
                  disabled={comparing}
                  onChange={(event) => setWithSounds(event.currentTarget.checked)}
                />
              </span>
            </Tooltip>
          )}
        </CompareTransport>
      )}


      <Problems item={item} />

    </Stack>
  );
}

/** What is wrong or going on with the graphic, on the graphic (never a panel-wide flag). */
function Problems({ item }: { item: GraphicItem }) {
  const graphic = item.graphic;
  const failedOutright = graphic.engines.find((engine) => engine.failed_outright);
  return (
    <>
      {graphic.brief_status === "writing" && (
        <Group gap="xs">
          <Loader size="xs" />
          <Text size="sm" c="dimmed">
            {graphic.brief_then_make ? "Regenerating the brief, then the graphic" : "Regenerating the brief"}
          </Text>
        </Group>
      )}
      {graphic.status === "working" && graphic.brief_status !== "writing" && (
        <Group gap="xs">
          <Loader size="xs" />
          <Text size="sm" c="dimmed">
            A new try is being made.
          </Text>
        </Group>
      )}
      {failedOutright && (
        <Alert color="red" p="xs" title="The generated component failed">
          Its repairs are used up and nothing more will be tried for it. Regenerate to try a new one.
        </Alert>
      )}
      {graphic.last_error && (
        <Text size="sm" c="red" className={classes.wrap}>
          {graphic.last_error}
        </Text>
      )}
      {graphic.then_make_error !== null && (
        <Text size="sm" c="orange" className={classes.wrap}>
          The new brief was saved, but the graphic was not started: {graphic.then_make_error}
        </Text>
      )}
      {graphic.pick_problem !== null && (
        <Text size="sm" c="orange" className={classes.wrap}>
          {graphic.pick_problem}
        </Text>
      )}
      {item.overlay?.full_screen_note && (
        <Text size="sm" c="yellow" className={classes.wrap}>
          {item.overlay.full_screen_note}
        </Text>
      )}
      {!graphic.can_run && graphic.status !== "working" && graphic.blocked_reason !== null && (
        <Text size="sm" c="dimmed" className={classes.wrap}>
          {graphic.blocked_reason}
        </Text>
      )}
      {graphic.status === "out_of_date" && (
        <OutOfDateNotice
          size="item"
          message="Something this graphic was made from has changed."
          hint="Generate missing makes it again."
          reasons={graphic.reasons}
        />
      )}
    </>
  );
}
