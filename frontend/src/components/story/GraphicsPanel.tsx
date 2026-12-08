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
  Tooltip,
} from "@mantine/core";

import { describeError } from "../../api/errors";
import { useGraphicBriefs, useRunGraphicBrief, useRunOverlayBrief } from "../../api/graphicBriefs";
import {
  useAskGraphicAgain,
  useAskOverlayGraphicAgain,
  useMakeOverlayGraphics,
  useMakeShotGraphics,
  useSetGraphicChoice,
  useSetGraphicReviewed,
  useSetOverlayGraphicChoice,
  useSetOverlayGraphicReviewed,
  useShotGraphics,
  type ShotGraphic,
  type ShotGraphicAttempt,
  type ShotGraphicEngine,
  type ShotGraphicOverlay,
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
import { BriefEditing } from "./BriefEditorModal";
import { BriefHoverCard } from "./BriefHoverCard";
import { EDIT_BRIEF_HOVER, briefEditOptions } from "./briefDraft";
import type { BriefEditOption, BriefEditTarget } from "./briefDraft";
import { attemptLabel } from "./briefText";
import { FeedbackModal } from "./FeedbackModal";
import { OwnerNote, ReviewSummary, ReviewedDivider, ReviewedLine } from "./GraphicReview";
import { RedoModal } from "./RedoModal";
import { REDO_HOVER, type RedoRequest } from "./redo";
import {
  LAPSED_LABEL,
  firstToReview,
  graphicLabel,
  reviewCardId,
  reviewKey,
  splitForReview,
  usedLine,
  type ReviewFilter,
  type ReviewItem,
} from "./reviewMarks";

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

/**
 * What the search looks in for one card: its words, its id (a graphic shot's) or the owner's
 * note (an overlay's, REV-009), and its scene.
 */
function graphicSearchText(
  scene: ShotGraphicScene,
  shot: ShotGraphic,
  overlay: ShotGraphicOverlay | null,
): string {
  return searchText(shot.spoken_text, overlay ? overlay.note : shot.id, scene.title);
}

/** One card: a graphic shot, or an overlay (`overlay` is then the same graphic, with its fields). */
type GraphicCard = { shot: ShotGraphic; overlay: ShotGraphicOverlay | null };

/** A scene's cards in the plan's order (its shots, then its overlays), with their marks. */
function sceneItems(scene: ShotGraphicScene, words: string[]): ReviewItem<GraphicCard>[] {
  const item = (shot: ShotGraphic, overlay: ShotGraphicOverlay | null) => ({
    key: reviewKey(scene.id, overlay !== null, shot.id),
    item: { shot, overlay },
    isOverlay: overlay !== null,
    review: { reviewed: shot.reviewed, lapsed: shot.review_lapsed },
    matches: matchesQuery(words, graphicSearchText(scene, shot, overlay)),
  });
  return [
    ...scene.shots.map((shot) => item(shot, null)),
    ...scene.overlays.map((overlay) => item(overlay, overlay)),
  ];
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
  const setReviewed = useSetGraphicReviewed(projectId);
  const setOverlayReviewed = useSetOverlayGraphicReviewed(projectId);
  // The brief editor (REV-007) reads the Graphic briefs step's state: the same newest brief, the
  // words around the shot, and whether it can be edited now.
  const briefs = useGraphicBriefs(projectId);
  const editOptions = useMemo(() => briefEditOptions(briefs.data?.scenes), [briefs.data]);
  const [editing, setEditing] = useState<BriefEditTarget | null>(null);
  const [query, setQuery] = useState("");
  const words = useMemo(() => queryWords(query), [query]);
  // Reviewed marks (REV-003): the switch, and the reviewed cards opened for this visit.
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const setFolded = (key: string, folded: boolean) =>
    setUnfolded((now) => {
      const next = new Set(now);
      if (folded) next.delete(key);
      else next.add(key);
      return next;
    });
  const items = (data?.scenes ?? []).flatMap((scene) => sceneItems(scene, words));
  const reviewedCount = items.filter((entry) => entry.review.reviewed).length;
  // The search counts the cards the switch lists.
  const listed = items.filter((entry) => filter === "all" || !entry.review.reviewed);
  const total = listed.length;
  const matched = listed.filter((entry) => entry.matches).length;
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
  const reviewedError = setReviewed.isError
    ? setReviewed.error
    : setOverlayReviewed.isError
      ? setOverlayReviewed.error
      : null;
  const reviewBusy = setReviewed.isPending || setOverlayReviewed.isPending;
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
            <Alert color="red" title="Could not start a new try">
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
          {reviewedError !== null && (
            <Alert color="red" title="Could not change the reviewed mark">
              {describeError(reviewedError)}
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
          {items.length > 0 && (
            <ReviewSummary
              reviewed={reviewedCount}
              total={items.length}
              filter={filter}
              onFilter={setFilter}
              nextKey={firstToReview(items)}
            />
          )}
          {items.length > 0 && (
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
          filter={filter}
          unfolded={unfolded}
          onFolded={setFolded}
          reviewBusy={reviewBusy}
          editOptions={editOptions}
          onEditBrief={setEditing}
          shotHandlers={{
            onMake: (shot) => make.mutate({ sceneId: scene.id, shotId: shot.id }),
            onAskAgain: (shot, engine, note, fromAttempt) =>
              askAgain.mutate({ sceneId: scene.id, shotId: shot.id, engine, note, fromAttempt }),
            onRedo: (shot, request, fromAttempts) =>
              request.newBrief
                ? writeBrief
                    .mutateAsync({
                      sceneId: scene.id,
                      shotId: shot.id,
                      feedback: request.note,
                      thenMake: request.engines,
                    })
                    .then(() => undefined)
                : newTries(shot, request, (engine) =>
                    askAgain.mutateAsync({
                      sceneId: scene.id,
                      shotId: shot.id,
                      engine,
                      note: request.note,
                      fromAttempt: request.note !== undefined ? fromAttempts[engine] : undefined,
                    }),
                  ),
            onChoose: (shot, engine) =>
              setChoice.mutate({ sceneId: scene.id, shotId: shot.id, engine }),
            onPick: (shot, attemptId) =>
              setChoice.mutate({ sceneId: scene.id, shotId: shot.id, attemptId }),
            onReviewed: (shot, reviewed) => {
              setFolded(reviewKey(scene.id, false, shot.id), true);
              setReviewed.mutate({ sceneId: scene.id, shotId: shot.id, reviewed });
            },
          }}
          overlayHandlers={{
            onMake: (shot) => makeOverlay.mutate({ sceneId: scene.id, overlayId: shot.id }),
            onAskAgain: (shot, engine, note, fromAttempt) =>
              askOverlayAgain.mutate({
                sceneId: scene.id,
                overlayId: shot.id,
                engine,
                note,
                fromAttempt,
              }),
            onRedo: (shot, request, fromAttempts) =>
              request.newBrief
                ? writeOverlayBrief
                    .mutateAsync({
                      sceneId: scene.id,
                      overlayId: shot.id,
                      feedback: request.note,
                      thenMake: request.engines,
                    })
                    .then(() => undefined)
                : newTries(shot, request, (engine) =>
                    askOverlayAgain.mutateAsync({
                      sceneId: scene.id,
                      overlayId: shot.id,
                      engine,
                      note: request.note,
                      fromAttempt: request.note !== undefined ? fromAttempts[engine] : undefined,
                    }),
                  ),
            onChoose: (shot, engine) =>
              setOverlayChoice.mutate({
                sceneId: scene.id,
                overlayId: shot.id,
                engine,
              }),
            onPick: (shot, attemptId) =>
              setOverlayChoice.mutate({ sceneId: scene.id, overlayId: shot.id, attemptId }),
            onReviewed: (shot, reviewed) => {
              setFolded(reviewKey(scene.id, true, shot.id), true);
              setOverlayReviewed.mutate({ sceneId: scene.id, overlayId: shot.id, reviewed });
            },
          }}
        />
      ))}

      {editing !== null && (
        <BriefEditing projectId={projectId} target={editing} onClose={() => setEditing(null)} />
      )}
    </Stack>
  );
}

/**
 * **Redo…** with new graphics from this brief (REV-008): one **New try** per named version, each
 * asked on its own so one that cannot start does not stop the other. Rejects with every version
 * that was not started.
 */
async function newTries(
  shot: ShotGraphic,
  request: RedoRequest,
  ask: (engine: ShotGraphicEngine["key"]) => Promise<unknown>,
): Promise<void> {
  const problems: string[] = [];
  for (const engine of request.engines) {
    try {
      await ask(engine);
    } catch (error) {
      const label = shot.engines.find((entry) => entry.key === engine)?.label ?? engine;
      problems.push(`${label}: ${describeError(error)}`);
    }
  }
  if (problems.length > 0) {
    throw new Error(`Some graphics were not started. ${problems.join(" ")}`);
  }
}

/** What the buttons of one graphic do. A graphic shot and an overlay each have their own. */
type GraphicHandlers = {
  onMake: (shot: ShotGraphic) => void;
  /** A new try of one version; with `note`, the owner's note on the attempt `fromAttempt`. */
  onAskAgain: (
    shot: ShotGraphic,
    engine: ShotGraphicEngine["key"],
    note?: string,
    fromAttempt?: number,
  ) => void;
  /**
   * **Redo…** (REV-008): a new brief then the named versions, or a new try of each from this
   * brief, with the note about the try each version shows (`fromAttempts`).
   */
  onRedo: (
    shot: ShotGraphic,
    request: RedoRequest,
    fromAttempts: Partial<Record<ShotGraphicEngine["key"], number>>,
  ) => Promise<void>;
  onChoose: (shot: ShotGraphic, engine: ShotGraphicEngine["key"] | null) => void;
  /** **Use this one**: the video uses this try, of any brief, while it fits (REV-006). */
  onPick: (shot: ShotGraphic, attemptId: number) => void;
  /** Marks the graphic as reviewed, or removes the mark (REV-003). */
  onReviewed: (shot: ShotGraphic, reviewed: boolean) => void;
};

type SceneGraphicsProps = {
  scene: ShotGraphicScene;
  /** The search's words: cards that do not match are hidden, and the matches marked. */
  words: string[];
  busy: boolean;
  /** "To review" leaves the reviewed cards out. */
  filter: ReviewFilter;
  /** The reviewed cards opened for this visit, by `reviewKey`. */
  unfolded: ReadonlySet<string>;
  onFolded: (key: string, folded: boolean) => void;
  /** A reviewed mark is being changed. */
  reviewBusy: boolean;
  shotHandlers: GraphicHandlers;
  overlayHandlers: GraphicHandlers;
  /** Whether each graphic's brief can be edited by hand now, by `reviewKey` (REV-007). */
  editOptions: Map<string, BriefEditOption>;
  onEditBrief: (target: BriefEditTarget) => void;
};

function SceneGraphics({
  scene,
  words,
  busy,
  filter,
  unfolded,
  onFolded,
  reviewBusy,
  shotHandlers,
  overlayHandlers,
  editOptions,
  onEditBrief,
}: SceneGraphicsProps) {
  // The cards to review keep the plan's order and come first; the reviewed ones follow, folded.
  const { open, reviewed } = splitForReview(sceneItems(scene, words), filter);
  const anyShown = [...open, ...reviewed].some((entry) => entry.matches);
  const card = (entry: ReviewItem<GraphicCard>) => (
    <SearchHit key={entry.key} visible={entry.matches}>
      <ShotGraphics
        cardKey={entry.key}
        shot={entry.item.shot}
        isOverlay={entry.isOverlay}
        split={entry.item.overlay?.split ?? false}
        fullScreenNote={entry.item.overlay?.full_screen_note ?? null}
        ownerNote={entry.item.overlay?.note ?? null}
        words={words}
        hidden={!entry.matches}
        busy={busy}
        reviewBusy={reviewBusy}
        onFold={entry.review.reviewed ? () => onFolded(entry.key, true) : undefined}
        edit={editOptions.get(entry.key)}
        onEditBrief={onEditBrief}
        {...(entry.isOverlay ? overlayHandlers : shotHandlers)}
      />
    </SearchHit>
  );
  return (
    <SearchHit visible={anyShown}>
      <Stack gap="xs">
        <Text fw={600}>
          {scene.index !== null ? `Scene ${scene.index}: ${scene.title}` : scene.title}
        </Text>
        {open.map(card)}
        {reviewed.length > 0 && (
          <SearchHit visible={reviewed.some((entry) => entry.matches)}>
            <ReviewedDivider count={reviewed.length} />
          </SearchHit>
        )}
        {reviewed.map((entry) =>
          unfolded.has(entry.key) ? (
            card(entry)
          ) : (
            <SearchHit key={entry.key} visible={entry.matches}>
              <ReviewedLine
                cardKey={entry.key}
                label={graphicLabel(entry.item.shot.id, entry.isOverlay)}
                text={entry.item.shot.spoken_text}
                words={words}
                detail={usedLine(entry.item.shot)}
                onUnfold={() => onFolded(entry.key, false)}
              />
            </SearchHit>
          ),
        )}
      </Stack>
    </SearchHit>
  );
}

const AUTOMATIC = "automatic";
// The version switch's segment for a try the owner picked (REV-006). It cannot be chosen there.
const PICKED = "picked";
// More tries of earlier briefs than this sit behind "Earlier briefs (n)" (REV-006).
const EARLIER_SHOWN = 3;

/** Which version the video uses for a shot, and why, in one sentence. */
function usedText(shot: ShotGraphic): string {
  const used = shot.used;
  if (used === null) {
    return "No version is used yet: the video needs a current generated component, or the blocks once the component has failed.";
  }
  const name = shot.engines.find((engine) => engine.key === used.engine)?.label ?? used.engine;
  if (used.because === "picked") {
    return `Used in the video: ${name}, brief v${used.brief_version} · attempt ${used.attempt} (your pick)`;
  }
  if (used.because === "chosen") return `Used in the video: ${name} (your choice)`;
  if (used.because === "component_failed") {
    return `Used in the video: ${name} (the generated component failed)`;
  }
  return `Used in the video: ${name}`;
}

/** The brief an attempt was drawn from, from the shot's briefs (REV-004). */
function briefOf(shot: ShotGraphic, attempt: ShotGraphicAttempt) {
  return shot.briefs.find((brief) => brief.id === attempt.brief.id);
}

/**
 * The attempt a version shows: the one clicked, else the one the video uses (REV-006), else the
 * newest that has a video (an earlier brief's when the newest brief has none yet), else the newest.
 */
function shownAttempt(
  engine: ShotGraphicEngine,
  chosenId: number | undefined,
  usedId: number | undefined,
): ShotGraphicAttempt | undefined {
  return (
    engine.attempts.find((attempt) => attempt.id === chosenId) ??
    engine.attempts.find((attempt) => attempt.id === usedId) ??
    engine.attempts.find((attempt) => attempt.url !== null) ??
    engine.attempts[0]
  );
}

type ShotGraphicsProps = {
  /** The card's `reviewKey`, which **Next to review** scrolls to. */
  cardKey: string;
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
  /** The owner's note on a suggested graphic (REV-009); null for a graphic shot or no note. */
  ownerNote?: string | null;
  /** The search's words, marked in the spoken text. */
  words: string[];
  /** The search hides the card: its player is paused. */
  hidden: boolean;
  busy: boolean;
  /** A reviewed mark is being changed. */
  reviewBusy: boolean;
  /** Folds a reviewed card again; only for a reviewed card opened for this visit. */
  onFold?: () => void;
  /** Whether the brief can be edited by hand now; undefined while the briefs load. */
  edit?: BriefEditOption;
  onEditBrief: (target: BriefEditTarget) => void;
} & GraphicHandlers;

function ShotGraphics({
  cardKey,
  shot,
  isOverlay = false,
  split = false,
  fullScreenNote = null,
  ownerNote = null,
  words,
  hidden,
  busy,
  reviewBusy,
  onFold,
  edit,
  onEditBrief,
  onMake,
  onAskAgain,
  onRedo,
  onChoose,
  onPick,
  onReviewed,
}: ShotGraphicsProps) {
  const [chosen, setChosen] = useState<Partial<Record<ShotGraphicEngine["key"], number>>>({});
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [showCaptionArea, setShowCaptionArea] = useState(false);
  const [redoing, setRedoing] = useState(false);

  const { resolved } = shot;
  const fps = resolved?.fps ?? FALLBACK_FPS;
  const frames = resolved?.frames ?? 1;
  const working = shot.status === "working";
  const badge = SHOT_BADGE[shot.status];
  // The video uses the try the owner picked (REV-006).
  const picked = shot.used?.because === "picked";

  const shown = shot.engines.map((engine) => ({
    engine,
    attempt: shownAttempt(engine, chosen[engine.key], shot.used?.attempt_id),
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
    <Paper withBorder p="md" radius="md" id={reviewCardId(cardKey)}>
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={4}>
            <Group gap="xs">
              <Text size="sm" fw={600}>
                {graphicLabel(shot.id, isOverlay)}
              </Text>
              <Badge color={badge.color} variant="light">
                {badge.label}
              </Badge>
              {shot.reviewed && (
                <Badge color="green" variant="light">
                  ✓ Reviewed
                </Badge>
              )}
              {shot.review_lapsed && (
                <Badge
                  color="orange"
                  variant="light"
                  title="You marked this graphic as reviewed, and the video it uses has changed since."
                >
                  {LAPSED_LABEL}
                </Badge>
              )}
              {working && <Loader size="xs" />}
              <Text size="xs" c="dimmed">
                {shot.start_s.toFixed(1)} to {shot.end_s.toFixed(1)} s
              </Text>
              {shot.brief_version !== null && (
                <BriefHoverCard brief={shot.briefs.find((brief) => brief.id === shot.brief_id)}>
                  <Text size="xs" c="dimmed" style={{ cursor: "help" }}>
                    Brief v{shot.brief_version}
                  </Text>
                </BriefHoverCard>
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
            {ownerNote && <OwnerNote note={ownerNote} words={words} />}
          </Stack>
          <Group gap="xs">
            <ReviewButtons
              shot={shot}
              reviewBusy={reviewBusy}
              onReviewed={(reviewed) => onReviewed(shot, reviewed)}
              onFold={onFold}
            />
            <Button
              size="compact-sm"
              variant="default"
              disabled={busy || shot.brief_status === "writing"}
              onClick={() => setRedoing(true)}
              title={REDO_HOVER}
            >
              Redo…
            </Button>
            {(edit === undefined || edit.target !== null) && (
              <Button
                size="compact-sm"
                variant="default"
                disabled={
                  busy ||
                  shot.brief_status === "writing" ||
                  edit?.target == null ||
                  edit.blocked !== null
                }
                onClick={() => edit?.target && onEditBrief(edit.target)}
                title={
                  edit?.blocked ? `${EDIT_BRIEF_HOVER} Not now: ${edit.blocked}` : EDIT_BRIEF_HOVER
                }
              >
                Edit the brief…
              </Button>
            )}
            {/* Only when something is missing: a version with no current video, not being made. */}
            {shot.missing && (
              <Button
                size="compact-sm"
                loading={working || busy}
                disabled={!shot.can_run}
                onClick={() => onMake(shot)}
                title="Makes only what is missing for the newest brief. Nothing is asked again when a video is current."
              >
                Make the graphics
              </Button>
            )}
          </Group>
        </Group>

        {shot.brief_status === "writing" && (
          <Group gap="xs">
            <Loader size="xs" />
            <Text size="sm" c="dimmed">
              {shot.brief_then_make
                ? "Rewriting the brief, then making the graphics"
                : "Rewriting the brief"}
            </Text>
          </Group>
        )}
        {shot.then_make_error !== null && (
          <Text size="sm" c="orange.8" style={{ wordBreak: "break-word" }}>
            The new brief was saved, but some graphics were not started: {shot.then_make_error}
          </Text>
        )}
        {!shot.can_run &&
          !working &&
          shot.brief_status !== "writing" &&
          shot.blocked_reason !== null && (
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
          <Tooltip
            label="Automatic uses the generated component, and the building blocks only when the component failed for good. Use this one, on a try, pins that try across new briefs; Automatic or a version clears it."
            multiline
            w={320}
            withArrow
            openDelay={250}
          >
            <span>
              <SegmentedControl
                size="xs"
                value={shot.choice ?? (picked ? PICKED : AUTOMATIC)}
                disabled={busy}
                onChange={(value) => {
                  if (value === PICKED) return;
                  onChoose(shot, value === AUTOMATIC ? null : (value as ShotGraphicEngine["key"]));
                }}
                data={[
                  { value: AUTOMATIC, label: "Automatic" },
                  ...shot.engines.map((engine) => ({
                    value: engine.key,
                    label: engine.label,
                    disabled: engine.status !== "ready" && shot.choice !== engine.key,
                  })),
                  ...(picked ? [{ value: PICKED, label: "Your pick", disabled: true }] : []),
                ]}
              />
            </span>
          </Tooltip>
        </Group>
        {shot.pick_problem !== null && (
          <Text size="sm" c="orange.8" style={{ wordBreak: "break-word" }}>
            {shot.pick_problem}
          </Text>
        )}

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
              onAskAgain={(note, fromAttempt) => onAskAgain(shot, engine.key, note, fromAttempt)}
              pickDisabled={busy}
              onPick={(attemptId) => onPick(shot, attemptId)}
            />
          ))}
        </SimpleGrid>
      </Stack>
      {redoing && (
        <RedoModal
          shot={shot}
          label={isOverlay ? "this graphic" : graphicLabel(shot.id, false).toLowerCase()}
          onClose={() => setRedoing(false)}
          onRedo={(request) =>
            onRedo(
              shot,
              request,
              Object.fromEntries(
                shown.flatMap(({ engine, attempt }) =>
                  attempt !== undefined ? [[engine.key, attempt.id]] : [],
                ),
              ),
            )
          }
        />
      )}
    </Paper>
  );
}

type ReviewButtonsProps = {
  shot: ShotGraphic;
  reviewBusy: boolean;
  onReviewed: (reviewed: boolean) => void;
  onFold?: () => void;
};

/**
 * The reviewed mark of a card (REV-003): **Mark as reviewed** (again, once it has lapsed), or on a
 * reviewed card opened for this visit **Fold** and **Unmark**. A graphic with no video used cannot
 * be marked.
 */
function ReviewButtons({ shot, reviewBusy, onReviewed, onFold }: ReviewButtonsProps) {
  if (shot.reviewed) {
    return (
      <>
        {onFold && (
          <Button
            size="compact-sm"
            variant="subtle"
            onClick={onFold}
            title="Folds this card to one line again."
          >
            Fold
          </Button>
        )}
        <Button
          size="compact-sm"
          variant="default"
          disabled={reviewBusy}
          onClick={() => onReviewed(false)}
          title="Removes the mark: the card stays open on later visits."
        >
          Unmark
        </Button>
      </>
    );
  }
  const nothingUsed = shot.used === null;
  return (
    <Tooltip label="Nothing is used in the video yet" disabled={!nothingUsed}>
      <span>
        <Button
          size="compact-sm"
          variant="light"
          color="green"
          disabled={nothingUsed || reviewBusy}
          onClick={() => onReviewed(true)}
          title={
            nothingUsed
              ? undefined
              : "Folds this card to one line on every visit, until the video it uses changes. It changes nothing in the video."
          }
        >
          {shot.review_lapsed ? "Mark as reviewed again" : "Mark as reviewed"}
        </Button>
      </span>
    </Tooltip>
  );
}

/**
 * One try's button, "v3·2". A try of an earlier brief has a dashed outline (REV-006); one that
 * cannot be used now is faded, and its hover says why.
 */
function AttemptButton({
  shot,
  item,
  shown,
  onShow,
}: {
  shot: ShotGraphic;
  item: ShotGraphicAttempt;
  shown: boolean;
  onShow: (attemptId: number) => void;
}) {
  const unusable = item.url !== null && !item.fits;
  return (
    <BriefHoverCard brief={briefOf(shot, item)} note={item.note} misfit={item.misfit}>
      <Button
        size="compact-xs"
        variant={shown ? "filled" : "default"}
        color={item.url === null || unusable ? "gray" : undefined}
        style={{
          ...(item.earlier ? { borderStyle: "dashed" } : {}),
          ...(unusable && !shown ? { opacity: 0.55 } : {}),
        }}
        onClick={() => onShow(item.id)}
      >
        {attemptLabel(item.brief.version, item.attempt)}
      </Button>
    </BriefHoverCard>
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
  /** A new try; with `note`, the owner's note on the attempt `fromAttempt` (REV-005). */
  onAskAgain: (note?: string, fromAttempt?: number) => void;
  pickDisabled: boolean;
  /** **Use this one** on a try that fits (REV-006). */
  onPick: (attemptId: number) => void;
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
  pickDisabled,
  onPick,
}: VersionCardProps) {
  const badge = ENGINE_BADGE[engine.status];
  const busy = engine.status === "writing" || engine.status === "rendering";
  const { resolved } = shot;
  // The attempt a repair was made from (a component whose render failed), when it is shown.
  const repairedAttempt =
    attempt?.repair_of != null
      ? engine.attempts.find((item) => item.id === attempt.repair_of)
      : undefined;
  // New try with a note… (REV-005): the dialog starts from the version's newest note.
  const [noting, setNoting] = useState(false);
  const lastNote = engine.attempts.find((item) => item.note !== null)?.note ?? "";
  // The tries of the newest brief, then those of earlier briefs (REV-006), behind a toggle when
  // there are many, unless the one used or shown is among them.
  const newest = engine.attempts.filter((item) => !item.earlier);
  const earlier = engine.attempts.filter((item) => item.earlier);
  const [showEarlier, setShowEarlier] = useState(false);
  const earlierOpen =
    showEarlier ||
    earlier.length <= EARLIER_SHOWN ||
    earlier.some((item) => item.id === shot.used?.attempt_id || item.id === attempt?.id);
  const isUsed = attempt !== undefined && attempt.id === shot.used?.attempt_id;
  // **Use this one** pins a try (REV-006). The newest brief's newest try that fits is what the
  // version switch already chooses, so it is not offered there.
  const switchChooses = newest.find((item) => item.fits)?.id;
  const canPick = attempt !== undefined && attempt.fits && !isUsed && attempt.id !== switchChooses;
  const sameBrief =
    attempt !== undefined
      ? engine.attempts.filter((item) => item.brief.id === attempt.brief.id).length
      : 0;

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
            Its repairs are used up and nothing more will be tried for it. Press New try to try a
            new one.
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
            <Group gap={6} wrap="wrap">
              {attempt.earlier && (
                <Badge size="xs" variant="outline" color="gray" style={{ borderStyle: "dashed" }}>
                  earlier brief
                </Badge>
              )}
              {isUsed && (
                <Badge size="xs" variant="light" color="green">
                  {shot.used?.because === "picked"
                    ? "Used in the video · your pick"
                    : "Used in the video"}
                </Badge>
              )}
              <BriefHoverCard
                brief={briefOf(shot, attempt)}
                note={attempt.note}
                misfit={attempt.misfit}
              >
                <Text size="xs" c="dimmed" style={{ cursor: "help" }}>
                  Brief v{attempt.brief.version} · attempt {attempt.attempt}
                  {sameBrief > 1 ? ` of ${sameBrief}` : ""}
                  {!attempt.earlier && attempt.url !== null && !attempt.current
                    ? ", drawn for an earlier look"
                    : ""}
                  {repairedAttempt !== undefined
                    ? `, a repair of attempt ${attemptLabel(repairedAttempt.brief.version, repairedAttempt.attempt)}`
                    : ""}
                </Text>
              </BriefHoverCard>
              {canPick && (
                <Button
                  size="compact-xs"
                  variant="light"
                  disabled={pickDisabled}
                  onClick={() => attempt && onPick(attempt.id)}
                  title="The video uses this try, even after the brief is rewritten, while it still fits. Automatic or a version clears it. No model call."
                >
                  Use this one
                </Button>
              )}
            </Group>
            {attempt.earlier && attempt.url !== null && attempt.misfit !== null && (
              <Text size="xs" c="orange.8" style={{ wordBreak: "break-word" }}>
                Cannot be used now: {attempt.misfit}
              </Text>
            )}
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

        <Group gap={6}>
          <Button
            size="compact-xs"
            variant="default"
            onClick={() => onAskAgain()}
            disabled={askingDisabled}
            title="One paid model call: the model writes this version again from the same brief. The earlier tries stay."
          >
            New try
          </Button>
          <Button
            size="compact-xs"
            variant="default"
            onClick={() => setNoting(true)}
            disabled={askingDisabled}
            title="One paid model call: the model writes this version again from the same brief, reading your note with the try you see. The earlier tries stay."
          >
            New try with a note…
          </Button>
        </Group>
        <FeedbackModal
          opened={noting}
          title={`New try of the ${engine.label.toLowerCase()}, with a note`}
          what="this version of the graphic"
          initialText={lastNote}
          writtenByUser={false}
          submitLabel="New try"
          onCancel={() => setNoting(false)}
          onSubmit={(text) => {
            onAskAgain(text, attempt?.id);
            setNoting(false);
          }}
        />

        {engine.attempts.length > 1 && (
          <Group gap={4}>
            {newest.map((item) => (
              <AttemptButton
                key={item.id}
                shot={shot}
                item={item}
                shown={item.id === attempt?.id}
                onShow={onShow}
              />
            ))}
            {earlier.length > 0 && (
              <>
                {newest.length > 0 && (
                  <Text size="xs" c="dimmed" mx={2}>
                    |
                  </Text>
                )}
                {earlierOpen ? (
                  earlier.map((item) => (
                    <AttemptButton
                      key={item.id}
                      shot={shot}
                      item={item}
                      shown={item.id === attempt?.id}
                      onShow={onShow}
                    />
                  ))
                ) : (
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    onClick={() => setShowEarlier(true)}
                    title="The tries of this graphic's earlier briefs. They stay, and one that still fits can be used."
                  >
                    Earlier briefs ({earlier.length})
                  </Button>
                )}
              </>
            )}
          </Group>
        )}
      </Stack>
    </Paper>
  );
}
