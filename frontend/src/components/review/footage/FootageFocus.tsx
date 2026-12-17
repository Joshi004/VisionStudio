import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Badge, Group, Select, Stack, Text } from "@mantine/core";

import {
  FOOTAGE_REVIEW_USE_MAX_S,
  FOOTAGE_REVIEW_USE_MIN_S,
  type FootageFraming,
  type FootageReviewPiece,
} from "../../../api/footageReview";
import { formatSeconds } from "../../../format";
import { notify } from "../../../ui/notify";
import {
  Filmstrip,
  ImageThumb,
  RangeTrimmer,
  VideoPlayer,
  ratioOf,
  type FilmstripItem,
  type TrimRange,
  type VideoPlayerHandle,
} from "../../../ui/media";
import type { ReviewItemContext } from "../../../ui/review";
import { SortableList } from "../../../ui/SortableList";
import { StatusBadge, researchOutcome, type StatusKey } from "../../../ui/status";
import { FootagePreview } from "../../story/FootagePreview";
import { stashArgument } from "../research/pieceFocus";
import classes from "../research/research.module.css";
import {
  KIND_LABEL,
  TIER_LABEL,
  WARNING_LABEL,
  openFootagePiece,
  pieceName,
  pieceStill,
  type FootageItem,
} from "./footageItems";
import { requestFootagePreview } from "./footageRequests";

/** One frame, for ← and →: the stored videos run at 25 fps or close to it. */
const FRAME_S = 1 / 25;

const FRAMING_OPTIONS = [
  { value: "fit", label: "Fit over a blurred copy" },
  { value: "left", label: "Crop: left" },
  { value: "centre", label: "Crop: centre" },
  { value: "right", label: "Crop: right" },
];

function pieceStatus(piece: FootageReviewPiece): StatusKey {
  if (!piece.usable) return "problem";
  if (piece.verdict === "accepted" || piece.origin === "owner") return "accepted";
  if (piece.verdict === "rejected") return "rejected";
  return "to_review";
}

/**
 * The footage review's focus (§4.14): the mark's words, a filmstrip of its pieces (1–9), and the
 * piece open: a video large with the part shown, its frames half a second apart as a scrubber and
 * the trimmer (one save when a drag ends); or the photo or page with its focus boxes. Below: the
 * order of what is shown and, for a portrait project, the crop.
 */
export function FootageFocus({ item, context }: { item: FootageItem; context: ReviewItemContext<FootageItem> }) {
  const mark = item.mark;
  const piece = openFootagePiece(item);
  const index = piece !== undefined ? item.pieces.indexOf(piece) : -1;
  const busy = context.pending !== null || item.locked !== null;

  const filmstrip = useMemo<FilmstripItem[]>(
    () =>
      item.pieces.map((one, at) => ({
        key: one.item_key,
        label: `${at + 1} · ${one.origin === "owner" ? "Your file" : (KIND_LABEL[one.kind ?? ""] ?? "Piece")}`,
        thumb: pieceStill(one),
        status: pieceStatus(one),
        detail: one.usable ? undefined : "Cannot be used",
      })),
    [item.pieces],
  );

  const outcome = mark.status !== null ? researchOutcome(mark.status) : null;
  const shown = mark.shown;

  return (
    <Stack gap="sm">
      <div className={classes.head}>
        <div className={classes.headTitle}>
          <Text size="xs" c="dimmed" truncate>
            {item.scene.label}
            {mark.kind_hint && mark.kind_hint !== "any" ? ` · wants a ${mark.kind_hint}` : ""}
          </Text>
          <Group gap="xs" wrap="nowrap">
            <h2 className={classes.name}>{mark.id}</h2>
            {outcome !== null && <StatusBadge status={outcome.status} label={outcome.label} />}
            {!mark.live ? (
              <StatusBadge status="changed" label="Words changed" />
            ) : (
              <StatusBadge status={mark.decided ? "reviewed" : "to_review"} label={mark.decided ? "Decided" : "To decide"} />
            )}
          </Group>
        </div>
      </div>

      <p className={classes.words}>{mark.text}</p>
      {mark.sentence.trim() !== "" && mark.sentence.trim() !== mark.text.trim() && (
        <p className={classes.sentence}>{mark.sentence}</p>
      )}
      {mark.note !== "" && (
        <Text size="xs" c="dimmed" className={classes.wrap}>
          Your note: {mark.note}
        </Text>
      )}
      {!mark.live && (
        <Alert color="yellow" p="xs">
          The words or the note of this mark changed since the round was written, so its pieces cannot be decided on.
          Write a new round to research it again.
        </Alert>
      )}
      {mark.no_footage && (
        <Text size="sm" c="dimmed">
          No footage here: the shots already planned stay.
        </Text>
      )}

      {item.pieces.length > 1 && (
        <Filmstrip
          items={filmstrip}
          value={piece?.item_key ?? null}
          onChange={(key) => context.decide("piece", item.pieces.findIndex((one) => one.item_key === key))}
          label="The pieces of footage"
        />
      )}

      {piece === undefined ? (
        <EmptyFocus item={item} context={context} />
      ) : (
        <PieceView key={piece.item_key} item={item} piece={piece} index={index} context={context} busy={busy} />
      )}

      {shown.length > 1 && !mark.no_footage && (
        <Stack gap={4}>
          <span className={classes.label}>Shown on video, in this order</span>
          <SortableList
            items={shown}
            keyOf={(one) => one.item_key}
            label="Shown on video, in this order"
            disabled={busy}
            disabledReason={item.locked ?? undefined}
            onMove={(from, to) =>
              context.decide(
                to < from ? "showEarlier" : "showLater",
                item.pieces.findIndex((one) => one.item_key === shown[from].item_key),
              )
            }
            render={(one) => (
              <Group gap="xs" wrap="nowrap">
                <Badge size="sm" variant="light" color={one.origin === "owner" ? "blue" : "gray"}>
                  {KIND_LABEL[one.kind ?? ""] ?? "Piece"}
                </Badge>
                <Text size="sm" truncate>
                  {one.origin === "owner" ? pieceName(one) : (one.what_it_shows ?? pieceName(one))}
                </Text>
              </Group>
            )}
          />
        </Stack>
      )}

      {item.portrait && (
        <Select
          size="xs"
          w={260}
          label="Portrait framing"
          allowDeselect={false}
          data={FRAMING_OPTIONS}
          value={mark.framing ?? "fit"}
          disabled={busy}
          onChange={(value) => {
            stashArgument(item.key, value === null || value === "fit" ? null : (value as FootageFraming));
            context.decide("framing");
          }}
        />
      )}
    </Stack>
  );
}

/** Nothing found for the mark: no player for the keys. */
function EmptyFocus({ item, context }: { item: FootageItem; context: ReviewItemContext<FootageItem> }) {
  const { setPlayer } = context;
  useEffect(() => setPlayer(null), [setPlayer]);
  return (
    <div className={classes.empty}>
      {item.mark.attempts.length > 0
        ? "The research found nothing for this mark. What was tried is in the details."
        : "The research found nothing for this mark."}
    </div>
  );
}

type PieceViewProps = {
  item: FootageItem;
  piece: FootageReviewPiece;
  index: number;
  context: ReviewItemContext<FootageItem>;
  busy: boolean;
};

function PieceView({ item, piece, index, context, busy }: PieceViewProps) {
  const queryClient = useQueryClient();
  const player = useRef<VideoPlayerHandle | null>(null);
  const [position, setPosition] = useState(0);
  const isVideo = piece.kind === "video" && piece.video_url !== null;
  const use = piece.use;
  const windowS = piece.window_s;
  const canTrim = isVideo && piece.usable && piece.origin === "agent" && use !== null && windowS !== null && windowS > 0;
  // The part just dragged shows at once; the server's answer replaces it.
  const [dragged, setDragged] = useState<TrimRange | null>(null);
  const savedKey = `${use?.start_s}-${use?.end_s}`;
  const [lastSaved, setLastSaved] = useState(savedKey);
  if (lastSaved !== savedKey) {
    setLastSaved(savedKey);
    setDragged(null);
  }
  const range: TrimRange | null = dragged ?? (use ? { start: use.start_s, end: use.end_s } : null);
  const preview = useMutation({
    meta: { errorTitle: "Could not start the preview" },
    mutationFn: () => requestFootagePreview(queryClient, context.projectId, piece.item_key),
  });

  // The review keys drive the video: Space, ← → one frame, Shift+← → one second.
  const { setPlayer } = context;
  useEffect(() => {
    if (!isVideo) {
      setPlayer(null);
      return;
    }
    setPlayer({
      toggle: () => {
        const element = player.current?.element;
        if (element) {
          if (element.paused) player.current?.play();
          else player.current?.pause();
        }
      },
      step: (direction) => {
        const element = player.current?.element;
        if (element) {
          player.current?.pause();
          player.current?.seek(Math.max(element.currentTime + direction * FRAME_S, 0));
        }
      },
      jump: (direction) => {
        const element = player.current?.element;
        if (element) player.current?.seek(Math.max(element.currentTime + direction, 0));
      },
    });
    return () => setPlayer(null);
  }, [isVideo, setPlayer]);

  const saveRange = (next: TrimRange) => {
    const length = next.end - next.start;
    if (length > FOOTAGE_REVIEW_USE_MAX_S + 0.001 || length < FOOTAGE_REVIEW_USE_MIN_S - 0.001) {
      notify.info(`The part shown lasts ${FOOTAGE_REVIEW_USE_MIN_S} to ${FOOTAGE_REVIEW_USE_MAX_S} seconds.`, {
        title: "Not saved",
        id: "footage-use-length",
      });
      setDragged(null);
      return;
    }
    const rounded = { start: Math.round(next.start * 1000) / 1000, end: Math.round(next.end * 1000) / 1000 };
    setDragged(rounded);
    stashArgument(item.key, rounded);
    context.decide("setUse", index);
  };

  return (
    <div className={classes.piece}>
      <div className={classes.pieceHead}>
        <span className={classes.pieceName}>
          {index + 1} · {pieceName(piece)}
        </span>
        {piece.tier !== null && (
          <Badge size="sm" variant="light" color={piece.tier === "official" ? "green" : "gray"}>
            {TIER_LABEL[piece.tier] ?? piece.tier}
          </Badge>
        )}
        <StatusBadge
          status={pieceStatus(piece)}
          label={!piece.usable ? "Cannot be used" : piece.origin === "owner" ? "Your file" : undefined}
        />
        {piece.warnings.map((warning) => (
          <Badge key={warning.code} size="sm" variant="outline" color="orange" title={warning.message}>
            {WARNING_LABEL[warning.code] ?? warning.code}
          </Badge>
        ))}
      </div>

      {!piece.usable && (
        <Stack gap={2}>
          <Text size="sm" fw={600} c="red">
            This piece did not pass the checks and cannot be used.
          </Text>
          {piece.reasons.map((text) => (
            <span key={text} className={classes.problem}>
              {text}
            </span>
          ))}
        </Stack>
      )}

      {piece.usable && isVideo && piece.video_url !== null && (
        <>
          <div className={classes.stage}>
            <VideoPlayer
              src={piece.video_url}
              poster={piece.poster_url}
              ratio={ratioOf(piece.width, piece.height)}
              range={range}
              duration={windowS}
              maxHeight={280}
              muted
              label={piece.what_it_shows ?? "The video"}
              handleRef={player}
              onTimeUpdate={setPosition}
            />
          </div>
          {canTrim && range !== null && windowS !== null && (
            <Stack gap={2}>
              <RangeTrimmer
                duration={windowS}
                value={range}
                onChange={saveRange}
                minLength={FOOTAGE_REVIEW_USE_MIN_S}
                position={position}
                onSeek={(seconds) => player.current?.seek(seconds)}
                disabled={busy}
                label="Part shown"
                background={
                  piece.strip_url !== null && piece.strip !== null ? <SpriteFrames url={piece.strip_url} strip={piece.strip} /> : undefined
                }
              />
              <Text size="xs" c="dimmed">
                The part shown lasts {FOOTAGE_REVIEW_USE_MIN_S} to {FOOTAGE_REVIEW_USE_MAX_S} s of the {formatSeconds(windowS)} video; it is saved when you let go.
              </Text>
            </Stack>
          )}
        </>
      )}

      {piece.usable && !isVideo && piece.image_url !== null && (
        <div className={classes.stage}>
          <ImageThumb
            src={piece.image_url}
            rects={piece.kind === "image" ? [] : piece.focus_rects}
            alt={piece.what_it_shows ?? "The picture"}
            title={piece.what_it_shows ?? "The picture"}
            maxHeight={340}
          />
        </div>
      )}

      {piece.what_it_shows !== null && piece.origin === "agent" && (
        <Text size="sm" className={classes.wrap}>
          {piece.what_it_shows}
        </Text>
      )}
      {piece.same_event === "no" && (
        <span className={classes.warning}>Another occasion than the words describe (file footage): accepting it asks once more.</span>
      )}

      {piece.usable && (
        <FootagePreview preview={piece.preview} disabled={busy} starting={preview.isPending} onStart={() => preview.mutate()} />
      )}
    </div>
  );
}

type SpriteFramesProps = {
  url: string;
  strip: NonNullable<FootageReviewPiece["strip"]>;
};

/**
 * The video's frames, half a second apart, cut from the one sprite the server stores, side by
 * side behind the trimmer's handles: the frame strip is the scrubber (a click on it seeks).
 */
function SpriteFrames({ url, strip }: SpriteFramesProps) {
  const frames = Math.max(0, Math.min(strip.frames, strip.columns * strip.rows));
  return (
    <>
      {Array.from({ length: frames }, (_, at) => {
        const column = at % strip.columns;
        const row = Math.floor(at / strip.columns);
        return (
          <span
            key={at}
            className={classes.spriteFrame}
            style={{
              backgroundImage: `url("${url}")`,
              backgroundSize: `${strip.columns * 100}% ${strip.rows * 100}%`,
              backgroundPosition: `${strip.columns > 1 ? (column / (strip.columns - 1)) * 100 : 0}% ${
                strip.rows > 1 ? (row / (strip.rows - 1)) * 100 : 0
              }%`,
            }}
          />
        );
      })}
    </>
  );
}
