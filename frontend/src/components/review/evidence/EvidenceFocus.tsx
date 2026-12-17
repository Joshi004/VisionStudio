import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Badge, Group, SegmentedControl, Stack, Switch, Text } from "@mantine/core";

import type { EvidenceReviewItem } from "../../../api/evidence";
import { Filmstrip, ImageThumb, type FilmstripItem, type LightboxItem } from "../../../ui/media";
import type { ReviewItemContext } from "../../../ui/review";
import { SortableList } from "../../../ui/SortableList";
import { StatusBadge, researchOutcome, type StatusKey } from "../../../ui/status";
import { EvidencePreview, ReadabilityWarning } from "../../story/EvidencePreview";
import { SoundbiteClipPanel, type CutWords } from "../../story/SoundbiteClipPanel";
import classes from "../research/research.module.css";
import { stashArgument } from "../research/pieceFocus";
import { canShow, requestEvidencePreview } from "./claimDecision";
import { RELATION_LABEL, TIER_LABEL, openPiece, pieceStill, type EvidenceItem } from "./evidenceItems";

const RELATION_COLOR: Record<string, string> = {
  supports: "green",
  partly_supports: "yellow",
  contradicts: "red",
  context: "gray",
};

/** A piece's state on the filmstrip and in its head. */
function pieceStatus(piece: EvidenceReviewItem): StatusKey {
  if (!piece.usable) return "problem";
  if (piece.verdict === "accepted") return "accepted";
  if (piece.verdict === "rejected") return "rejected";
  return "to_review";
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth"];

/**
 * The evidence review's focus (§4.14): the claim's words and its sentence, a filmstrip of its
 * pieces (1–9), and the piece open: its screenshot large with the highlight boxes (click to zoom;
 * **Quote · Context** shows the page around it), a sound bite clip with its own cut, or why the
 * piece cannot be used. Below: whether an accepted piece is shown on video, the order of what is
 * shown, and the preview. A, R, Shift+A, X, P and Alt+↑/↓ decide from the bar or the keys.
 */
export function EvidenceFocus({ item, context }: { item: EvidenceItem; context: ReviewItemContext<EvidenceItem> }) {
  const claim = item.claim;
  const piece = openPiece(item);
  const index = piece !== undefined ? claim.items.indexOf(piece) : -1;
  const outcome = researchOutcome(claim.status ?? claim.result_state);
  const isBiteClaim = claim.want === "soundbite";
  const busy = context.pending !== null || item.locked !== null;

  // This claim has no player: Space and the arrows do nothing here.
  const { setPlayer } = context;
  useEffect(() => setPlayer(null), [setPlayer]);

  const filmstrip = useMemo<FilmstripItem[]>(
    () =>
      claim.items.map((one, at) => ({
        key: one.item_key,
        label: `${at + 1} · ${one.evidence_id}`,
        thumb: pieceStill(one),
        status: pieceStatus(one),
        detail: one.usable ? (one.relation ? RELATION_LABEL[one.relation] : undefined) : "Cannot be used",
      })),
    [claim.items],
  );

  const shownItems = claim.shown
    .map((key) => claim.items.find((one) => one.item_key === key))
    .filter((one): one is EvidenceReviewItem => one !== undefined);

  return (
    <Stack gap="sm">
      <div className={classes.head}>
        <div className={classes.headTitle}>
          <Text size="xs" c="dimmed" truncate>
            {item.scene.label} · {claim.origin === "owner" ? "Your mark" : "Suggestion"}
          </Text>
          <Group gap="xs" wrap="nowrap">
            <h2 className={classes.name}>{claim.claim_id}</h2>
            <StatusBadge status={outcome.status} label={outcome.label} />
            {isBiteClaim && (
              <Badge size="sm" variant="light" color="grape">
                Sound bite{claim.speaker !== null ? `: ${claim.speaker}` : ""}
              </Badge>
            )}
            <StatusBadge status={claim.decided ? "reviewed" : "to_review"} label={claim.decided ? "Decided" : "To decide"} />
          </Group>
        </div>
      </div>

      <p className={classes.words}>&ldquo;{claim.text}&rdquo;</p>
      {claim.sentence.trim() !== "" && claim.sentence.trim() !== claim.text.trim() && (
        <p className={classes.sentence}>{claim.sentence}</p>
      )}
      {claim.hint !== "" && (
        <Text size="xs" c="dimmed" className={classes.wrap}>
          Your note: {claim.hint}
        </Text>
      )}
      {claim.status === "contradicted" && (
        <Alert color="red" p="xs" title="The sources say otherwise">
          The script may be wrong here. Check it before you show this claim.
        </Alert>
      )}
      {claim.no_proof_on_screen && (
        <Text size="sm" c="dimmed">
          No proof on screen: the claim stays in the script without an evidence shot.
        </Text>
      )}

      {claim.items.length > 1 && (
        <Filmstrip
          items={filmstrip}
          value={piece?.item_key ?? null}
          onChange={(key) => context.decide("piece", claim.items.findIndex((one) => one.item_key === key))}
          label="The pieces of evidence"
        />
      )}

      {piece === undefined ? (
        <div className={classes.empty}>
          {claim.attempts.length > 0
            ? "The research found nothing to show for this claim. What was tried is in the details."
            : "The research found nothing to show for this claim."}
        </div>
      ) : (
        <PieceView key={piece.item_key} item={item} piece={piece} index={index} context={context} busy={busy} />
      )}

      {shownItems.length > 1 && !claim.no_proof_on_screen && (
        <Stack gap={4}>
          <span className={classes.label}>Shown on video, in this order</span>
          <SortableList
            items={shownItems}
            keyOf={(one) => one.item_key}
            label="Shown on video, in this order"
            disabled={busy}
            disabledReason={item.locked ?? undefined}
            onMove={(from, to) => {
              const moved = shownItems[from];
              context.decide(to < from ? "showEarlier" : "showLater", claim.items.indexOf(moved));
            }}
            render={(one) => (
              <Text size="sm" truncate>
                {one.evidence_id}
                {one.source?.publisher ? ` · ${one.source.publisher}` : ""}
              </Text>
            )}
          />
        </Stack>
      )}
    </Stack>
  );
}

type PieceViewProps = {
  item: EvidenceItem;
  piece: EvidenceReviewItem;
  index: number;
  context: ReviewItemContext<EvidenceItem>;
  busy: boolean;
};

/** The piece open: its facts, its screenshot or clip, its quote, and what it shows on video. */
function PieceView({ item, piece, index, context, busy }: PieceViewProps) {
  const claim = item.claim;
  const queryClient = useQueryClient();
  const [view, setView] = useState<"quote" | "context">("quote");
  const isClip = piece.kind === "video";
  const shown = claim.shown.includes(piece.item_key);
  const shownAt = claim.shown.indexOf(piece.item_key);
  const showable = canShow(claim, piece);
  const preview = useMutation({
    meta: { errorTitle: "Could not start the preview" },
    mutationFn: () => requestEvidencePreview(queryClient, context.projectId, piece.item_key),
  });

  const gallery: LightboxItem[] =
    piece.image_url !== null
      ? [
          {
            src: piece.image_url,
            alt: `Screenshot of the evidence ${piece.evidence_id}`,
            title: `Screenshot of ${piece.evidence_id}`,
            rects: piece.rects,
          },
          ...(piece.context_url !== null
            ? [
                {
                  src: piece.context_url,
                  alt: `Context around the evidence ${piece.evidence_id}`,
                  title: `Context of ${piece.evidence_id}`,
                  rects: piece.context_box !== null ? [piece.context_box] : [],
                },
              ]
            : []),
        ]
      : [];
  const onContext = view === "context" && piece.context_url !== null;
  const picture = gallery[onContext ? 1 : 0];

  return (
    <div className={classes.piece}>
      <div className={classes.pieceHead}>
        <span className={classes.pieceName}>
          {index + 1} · {piece.evidence_id}
        </span>
        {piece.relation !== null && (
          <Badge size="sm" variant="light" color={RELATION_COLOR[piece.relation] ?? "gray"}>
            {RELATION_LABEL[piece.relation] ?? piece.relation}
          </Badge>
        )}
        {piece.source_tier !== null && (
          <Badge size="sm" variant="outline" color="gray">
            {TIER_LABEL[piece.source_tier] ?? piece.source_tier}
          </Badge>
        )}
        <StatusBadge status={pieceStatus(piece)} label={piece.usable ? undefined : "Cannot be used"} />
        {shown && !claim.no_proof_on_screen && (
          <Text size="xs" c="dimmed">
            Shown {claim.shown.length > 1 ? (ORDINALS[shownAt] ?? `${shownAt + 1}th`) : "on video"}
          </Text>
        )}
        <div className={classes.pieceTools}>
          {piece.context_url !== null && piece.image_url !== null && (
            <SegmentedControl
              size="xs"
              value={view}
              onChange={(value) => setView(value as "quote" | "context")}
              data={[
                { value: "quote", label: "Quote" },
                { value: "context", label: "Context" },
              ]}
              aria-label="Show the quote or the page around it"
            />
          )}
          {piece.verdict === "accepted" && showable && (
            <Switch
              size="xs"
              label="Show on video"
              checked={shown}
              disabled={busy}
              onChange={() => context.decide("toggleShown", index)}
            />
          )}
        </div>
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

      {piece.usable && picture !== undefined && (
        <div className={classes.stage}>
          <ImageThumb
            key={picture.src}
            src={picture.src}
            rects={picture.rects}
            alt={picture.alt ?? ""}
            title={picture.title}
            maxHeight={340}
            gallery={gallery}
            galleryIndex={onContext ? 1 : 0}
          />
        </div>
      )}

      {isClip && (
        <SoundbiteClipPanel
          item={piece}
          projectId={context.projectId}
          claim={{ want: claim.want, speaker: claim.speaker }}
          disabled={busy}
          onAccept={(cut?: CutWords) => {
            stashArgument(item.key, cut);
            context.decide("acceptClip", index);
          }}
          onReject={() => context.decide("reject", index)}
        />
      )}

      {piece.quote !== null && !isClip && <p className={classes.quote}>&ldquo;{piece.quote}&rdquo;</p>}
      {piece.relation === "contradicts" && (
        <span className={classes.warning}>
          This source says otherwise than the claim. Show it on video only if that is what you want to say.
        </span>
      )}
      <ReadabilityWarning item={piece} />

      {piece.usable && showable && piece.verdict === "accepted" && (
        <EvidencePreview item={piece} disabled={busy} starting={preview.isPending} onStart={() => preview.mutate()} />
      )}
    </div>
  );
}
