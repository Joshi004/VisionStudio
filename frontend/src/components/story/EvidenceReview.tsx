import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Paper,
  Stack,
  Switch,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { api } from "../../api/client";
import { ApiError, detailMessage } from "../../api/errors";
import { pipelineBoardKey } from "../../api/pipelineBoard";
import {
  evidenceKey,
  evidenceReviewKey,
  useEvidenceReview,
  useFinishEvidenceReview,
  useSaveEvidenceClaimDecision,
  useStartEvidencePreview,
  type EvidenceClaimDecision,
  type EvidenceReview as EvidenceReviewData,
  type EvidenceReviewClaim,
  type EvidenceReviewItem,
  type SoundbiteDecision,
} from "../../api/evidence";
import { Highlighted, SearchHit, SpokenSearch } from "../common/SpokenSearch";
import { matchesQuery, queryWords, searchText } from "../common/spokenMatch";
import { DecidedDivider, DecidedLine, DecisionSummary, MovedNote } from "./DecisionReview";
import { claimDetail, useDecisionFolds } from "./decisionGroups";
import { EvidencePreview, ReadabilityWarning } from "./EvidencePreview";
import { SoundbiteClipPanel, type ClipClaim, type CutWords } from "./SoundbiteClipPanel";
import {
  firstToReview,
  reviewCardId,
  splitForReview,
  type ReviewFilter,
  type ReviewItem,
} from "./reviewMarks";
import { safeHref } from "./safeHref";
import { StatusBadge, researchOutcome } from "../../ui/status";
import { ImageThumb, Lightbox } from "../../ui/media";
import { Icons } from "../../ui/icons";
import {
  BulkActionBar,
  SelectionCheckbox,
  runBulk,
  useSelection,
  type BulkAction,
  type SelectionOf,
} from "../../ui/selection";
import { bulkAcceptProblem, isSoundbiteClip } from "./soundbiteCut";

type EvidenceReviewProps = {
  projectId: number;
};

const RELATION_LABEL: Record<string, string> = {
  supports: "Supports",
  partly_supports: "Partly supports",
  contradicts: "Contradicts",
  context: "Context",
};

const RELATION_COLOR: Record<string, string> = {
  supports: "green",
  partly_supports: "yellow",
  contradicts: "red",
  context: "gray",
};

const TIER_LABEL: Record<string, string> = {
  primary: "Primary source",
  secondary: "Secondary source",
  other: "Other source",
};

function SourceLine({ item }: { item: EvidenceReviewItem }) {
  const source = item.source;
  if (source === null) {
    return null;
  }
  const url = safeHref(source.final_url) ?? safeHref(source.url);
  const archive = safeHref(source.archive_url);
  const name = source.title ?? source.publisher ?? "Source";
  return (
    <Group gap="xs">
      <Text size="sm">
        {source.publisher !== null && source.title !== null ? `${source.publisher}: ` : ""}
        {url !== null ? (
          <a href={url} target="_blank" rel="noopener noreferrer">
            {name}
          </a>
        ) : (
          name
        )}
        {source.published !== null ? `, ${source.published}` : ""}
        {item.page !== null ? `, page ${item.page}` : ""}
      </Text>
      {archive !== null && (
        <Text size="sm">
          <a href={archive} target="_blank" rel="noopener noreferrer">
            Archive copy
          </a>
        </Text>
      )}
    </Group>
  );
}

type PieceProps = {
  projectId: number;
  item: EvidenceReviewItem;
  // The claim a video belongs to: a clip of a sound bite claim is decided in its own panel.
  clipClaim: ClipClaim;
  shown: boolean;
  disabled: boolean;
  onVerdict: (verdict: "accepted" | "rejected") => void;
  onAcceptClip: (cut?: CutWords) => void;
  onShown: (shown: boolean) => void;
  previewStarting: boolean;
  onPreview: () => void;
  /** Sound bite clips can be selected for bulk Accept and Reject (UX-021). */
  selection?: SelectionOf<string>;
  selectKey?: string;
};

function PieceCard({
  projectId,
  item,
  clipClaim,
  shown,
  disabled,
  onVerdict,
  onAcceptClip,
  onShown,
  previewStarting,
  onPreview,
  selection,
  selectKey,
}: PieceProps) {
  // The Lightbox of the context picture (0) and the screenshot (1), or null while closed.
  const [contextIndex, setContextIndex] = useState<number | null>(null);
  const isClip = item.kind === "video";
  // A clip of a sound bite claim has its own Accept and Reject; any other video is context.
  const isBite = isClip && clipClaim.want === "soundbite";
  // A video of a claim that is not a sound bite is never shown on video.
  const canShow = !isClip || isBite;
  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Group gap="xs">
          {selection !== undefined && selectKey !== undefined && (
            <SelectionCheckbox selection={selection} itemKey={selectKey} label={`the clip ${item.evidence_id}`} />
          )}
          <Text size="sm" fw={600}>
            {item.evidence_id}
          </Text>
          {item.relation !== null && (
            <Badge size="sm" variant="light" color={RELATION_COLOR[item.relation] ?? "gray"}>
              {RELATION_LABEL[item.relation] ?? item.relation}
            </Badge>
          )}
          {item.source_tier !== null && (
            <Badge size="sm" variant="outline" color="gray">
              {TIER_LABEL[item.source_tier] ?? item.source_tier}
            </Badge>
          )}
          {item.usable && item.verdict === null && <StatusBadge status="to_review" />}
          {item.verdict === "accepted" && <StatusBadge status="accepted" />}
          {item.verdict === "rejected" && <StatusBadge status="rejected" />}
        </Group>

        {!item.usable && (
          <Stack gap={2}>
            <Text size="sm" c="red" fw={600}>
              This piece cannot be used.
            </Text>
            {item.reasons.map((text) => (
              <Text key={text} size="xs" c="red">
                {text}
              </Text>
            ))}
          </Stack>
        )}

        {item.usable && item.image_url !== null && (
          <Stack gap={4} align="flex-start">
            <ImageThumb
              src={item.image_url}
              rects={item.rects}
              alt={`Screenshot of the evidence ${item.evidence_id}`}
              title={`Screenshot of ${item.evidence_id}`}
              maxHeight={360}
            />
            {item.context_url !== null && (
              <Button size="compact-xs" variant="subtle" onClick={() => setContextIndex(0)}>
                Show context
              </Button>
            )}
          </Stack>
        )}

        {item.quote !== null && (
          <Text size="sm" style={{ fontStyle: "italic" }}>
            &ldquo;{item.quote}&rdquo;
          </Text>
        )}
        <SourceLine item={item} />
        {item.what_it_says !== null && <Text size="sm">{item.what_it_says}</Text>}
        {item.agent_notes !== null && item.agent_notes !== "" && (
          <Text size="xs" c="dimmed">
            Agent&apos;s notes: {item.agent_notes}
          </Text>
        )}
        {item.relation === "contradicts" && (
          <Alert color="red" p="xs">
            This source says otherwise than the claim. Show it on video only if that is what you
            want to say.
          </Alert>
        )}
        {item.warnings.map((text) => (
          <Text key={text} size="xs" c="orange">
            {text}
          </Text>
        ))}

        <ReadabilityWarning item={item} />

        {isClip && (
          <SoundbiteClipPanel
            item={item}
            projectId={projectId}
            claim={clipClaim}
            disabled={disabled}
            onAccept={onAcceptClip}
            onReject={() => onVerdict("rejected")}
          />
        )}

        {item.usable && isBite && item.verdict === "accepted" && (
          <Checkbox
            size="xs"
            label="Show on video"
            checked={shown}
            disabled={disabled}
            onChange={(event) => onShown(event.currentTarget.checked)}
          />
        )}

        {item.usable && !isBite && (
          <Group gap="sm">
            <Button
              size="xs"
              color="green"
              variant={item.verdict === "accepted" ? "filled" : "light"}
              disabled={disabled}
              onClick={() => onVerdict("accepted")}
            >
              Accept
            </Button>
            <Button
              size="xs"
              color="gray"
              variant={item.verdict === "rejected" ? "filled" : "light"}
              disabled={disabled}
              onClick={() => onVerdict("rejected")}
            >
              Reject
            </Button>
            {item.verdict === "accepted" && canShow && (
              <Checkbox
                size="xs"
                label="Show on video"
                checked={shown}
                disabled={disabled}
                onChange={(event) => onShown(event.currentTarget.checked)}
              />
            )}
          </Group>
        )}

        {item.usable && (!isClip || isBite) && item.verdict === "accepted" && (
          <EvidencePreview
            item={item}
            disabled={disabled}
            starting={previewStarting}
            onStart={onPreview}
          />
        )}
      </Stack>

      {item.usable && item.image_url !== null && item.context_url !== null && (
        <Lightbox
          items={[
            {
              src: item.context_url,
              alt: `Context around the evidence ${item.evidence_id}`,
              title: `Context of ${item.evidence_id}`,
              rects: item.context_box !== null ? [item.context_box] : [],
            },
            {
              src: item.image_url,
              alt: `Screenshot of the evidence ${item.evidence_id}`,
              title: `Screenshot of ${item.evidence_id}`,
              rects: item.rects,
            },
          ]}
          index={contextIndex}
          onIndexChange={setContextIndex}
          onClose={() => setContextIndex(null)}
        />
      )}
    </Paper>
  );
}

function decisionOf(claim: EvidenceReviewClaim): EvidenceClaimDecision {
  return {
    items: claim.items.flatMap((item) => {
      if (!item.usable || item.verdict === null) {
        return [];
      }
      // A PUT replaces the whole decision, so an accepted clip sends its details back as they
      // are saved (the cut is found again by the server only when the words change).
      const saved = item.verdict === "accepted" ? item.soundbite?.decision : null;
      return [
        {
          item_key: item.item_key,
          verdict: item.verdict,
          ...(saved != null
            ? {
                soundbite: {
                  first_word: saved.first_word,
                  last_word: saved.last_word,
                  speaker: saved.speaker,
                  role: saved.role,
                  venue: saved.venue,
                  recorded: saved.recorded,
                  acknowledged_flags: saved.acknowledged_flags,
                  rights_note: saved.rights_note,
                  music_drop: saved.music_drop,
                },
              }
            : {}),
        },
      ];
    }),
    shown: claim.shown,
    no_proof_on_screen: claim.no_proof_on_screen,
  };
}

type DecisionItem = EvidenceClaimDecision["items"][number];

function isClipKeyOf(claim: EvidenceReviewClaim, itemKey: string): boolean {
  return claim.items.some((item) => item.item_key === itemKey && item.kind === "video");
}

// What shows on video once `itemKey` is shown: a sound bite clip is shown alone, and nothing
// is shown beside it (the server refuses both).
function shownWith(claim: EvidenceReviewClaim, current: string[], itemKey: string): string[] {
  const others = current.filter((entry) => entry !== itemKey);
  if (isClipKeyOf(claim, itemKey)) {
    return [itemKey];
  }
  return [...others.filter((entry) => !isClipKeyOf(claim, entry)), itemKey];
}

/** The claim's whole decision with one piece's verdict set (a PUT replaces the whole decision). */
function verdictDecision(
  claim: EvidenceReviewClaim,
  itemKey: string,
  verdict: "accepted" | "rejected",
  soundbite?: SoundbiteDecision,
  cut?: CutWords,
): EvidenceClaimDecision {
  const current = decisionOf(claim);
  const item = claim.items.find((entry) => entry.item_key === itemKey);
  const isBiteClaim = claim.want === "soundbite";
  // A cut is only the owner's words: the server finds the times and fills in the details.
  const items = [
    ...current.items.filter((entry) => entry.item_key !== itemKey),
    {
      item_key: itemKey,
      verdict,
      ...(soundbite !== undefined ? { soundbite } : {}),
      ...(cut !== undefined ? { cut } : {}),
    },
  ];
  const others = current.shown.filter((entry) => entry !== itemKey);
  // An accepted piece is shown by default; the owner can untick it. Saving new details of a
  // clip that is already accepted keeps it as it was shown or not. A video that is only
  // context is never shown, and a web page or PDF accepted beside a shown clip is not shown.
  const wasAccepted = item?.verdict === "accepted";
  const showNow =
    verdict === "accepted" &&
    (item?.kind !== "video" || isBiteClaim) &&
    (wasAccepted ? current.shown.includes(itemKey) : true) &&
    (isClipKeyOf(claim, itemKey) || !others.some((entry) => isClipKeyOf(claim, entry)));
  const shown = showNow ? shownWith(claim, current.shown, itemKey) : others;
  return { items, shown, no_proof_on_screen: shown.length > 0 ? false : current.no_proof_on_screen };
}

/** A sound bite clip's key in the selection: its claim and its piece. */
function clipKey(claim: EvidenceReviewClaim, item: EvidenceReviewItem): string {
  return `${claim.claim_id}/${item.item_key}`;
}

/** One piece's part of a claim's decision before a change, so the change can be undone. */
type PieceBefore = { entry: DecisionItem | undefined; shown: string[]; noProof: boolean };

function pieceBefore(claim: EvidenceReviewClaim, itemKey: string): PieceBefore {
  const current = decisionOf(claim);
  return {
    entry: current.items.find((entry) => entry.item_key === itemKey),
    shown: current.shown,
    noProof: current.no_proof_on_screen,
  };
}

/** The claim's decision with one piece back as it was (undecided when it had no verdict). */
function restoredDecision(claim: EvidenceReviewClaim, itemKey: string, before: PieceBefore): EvidenceClaimDecision {
  const current = decisionOf(claim);
  const items = [
    ...current.items.filter((entry) => entry.item_key !== itemKey),
    ...(before.entry !== undefined ? [before.entry] : []),
  ];
  const accepted = new Set(items.filter((entry) => entry.verdict === "accepted").map((entry) => entry.item_key));
  const shown = before.shown.filter((key) => accepted.has(key));
  return { items, shown, no_proof_on_screen: shown.length > 0 ? false : before.noProof };
}

function ClaimCard({
  projectId,
  claim,
  editable,
  saving,
  onSave,
  previewingKey,
  onPreview,
  words,
  onFold,
  selection,
}: {
  projectId: number;
  claim: EvidenceReviewClaim;
  /** The selection of sound bite clips, for bulk Accept and Reject. */
  selection?: SelectionOf<string>;
  editable: boolean;
  saving: boolean;
  onSave: (claimId: string, decision: EvidenceClaimDecision) => void;
  previewingKey: string | null;
  onPreview: (itemKey: string) => void;
  /** The search's words, marked in the claim's words, sentence and note. */
  words: string[];
  /** Folds a decided card the owner opened (REV-010). */
  onFold?: () => void;
}) {
  const outcome = researchOutcome(claim.status ?? claim.result_state);
  const disabled = !editable || saving;
  const isBiteClaim = claim.want === "soundbite";
  const clipClaim: ClipClaim = { want: claim.want, speaker: claim.speaker };
  // The pieces that can be shown: not a video of a claim that is not a sound bite.
  const showable = claim.items.filter(
    (item) => item.usable && (item.kind !== "video" || isBiteClaim),
  );
  const save = (decision: EvidenceClaimDecision) => onSave(claim.claim_id, decision);

  const setVerdict = (
    itemKey: string,
    verdict: "accepted" | "rejected",
    soundbite?: SoundbiteDecision,
    cut?: CutWords,
  ) => save(verdictDecision(claim, itemKey, verdict, soundbite, cut));

  const setShown = (itemKey: string, on: boolean) => {
    const current = decisionOf(claim);
    save({
      ...current,
      shown: on ? shownWith(claim, current.shown, itemKey) : current.shown.filter((e) => e !== itemKey),
      no_proof_on_screen: on ? false : current.no_proof_on_screen,
    });
  };

  const move = (itemKey: string, step: -1 | 1) => {
    const current = decisionOf(claim);
    const from = current.shown.indexOf(itemKey);
    const to = from + step;
    if (from < 0 || to < 0 || to >= current.shown.length) {
      return;
    }
    const shown = [...current.shown];
    [shown[from], shown[to]] = [shown[to], shown[from]];
    save({ ...current, shown });
  };

  const setNoProof = (on: boolean) => {
    const current = decisionOf(claim);
    save({ ...current, shown: on ? [] : current.shown, no_proof_on_screen: on });
  };

  const idOf = (itemKey: string) =>
    claim.items.find((item) => item.item_key === itemKey)?.evidence_id ?? itemKey;

  return (
    <Paper withBorder p="md" id={reviewCardId(claim.claim_id)}>
      <Stack gap="sm">
        <Group gap="xs">
          <Text fw={700}>{claim.claim_id}</Text>
          <Badge size="sm" variant="outline" color="gray">
            {claim.origin === "owner" ? "Your mark" : "Suggestion"}
          </Badge>
          <StatusBadge status={outcome.status} label={outcome.label} />
          {isBiteClaim && (
            <Badge size="sm" variant="filled" color="grape">
              Sound bite{claim.speaker !== null ? `: ${claim.speaker}` : ""}
            </Badge>
          )}
          <StatusBadge status={claim.decided ? "reviewed" : "to_review"} />
          {onFold !== undefined && (
            <Button size="compact-xs" variant="subtle" ml="auto" onClick={onFold}>
              Close
            </Button>
          )}
        </Group>

        <Text size="sm" fw={600}>
          &ldquo;
          <Highlighted text={claim.text} words={words} />
          &rdquo;
        </Text>
        <Text size="xs" c="dimmed">
          <Highlighted text={claim.sentence} words={words} />
        </Text>
        {claim.hint !== "" && (
          <Text size="xs" c="dimmed">
            Your note: <Highlighted text={claim.hint} words={words} />
          </Text>
        )}
        {claim.summary !== "" && <Text size="sm">{claim.summary}</Text>}

        {claim.status === "contradicted" && (
          <Alert color="red" title="The sources say otherwise">
            The script may be wrong here. Check it before you show this claim.
          </Alert>
        )}
        {claim.problems.map((text) => (
          <Text key={`p-${text}`} size="xs" c="red">
            {text}
          </Text>
        ))}
        {claim.warnings.map((text) => (
          <Text key={`w-${text}`} size="xs" c="orange">
            {text}
          </Text>
        ))}

        {(claim.status === "not_found" || claim.status === "blocked") &&
          claim.attempts.length > 0 && (
            <Stack gap={2}>
              <Text size="xs" fw={600}>
                What was tried
              </Text>
              {claim.attempts.map((attempt, index) => (
                <Text key={index} size="xs" c="dimmed">
                  {attempt.what}: {attempt.outcome}
                </Text>
              ))}
            </Stack>
          )}

        {claim.items.map((item) => (
          <PieceCard
            key={item.item_key}
            projectId={projectId}
            item={item}
            clipClaim={clipClaim}
            shown={claim.shown.includes(item.item_key)}
            disabled={disabled}
            onVerdict={(verdict) => setVerdict(item.item_key, verdict)}
            onAcceptClip={(cut) => setVerdict(item.item_key, "accepted", undefined, cut)}
            onShown={(on) => setShown(item.item_key, on)}
            previewStarting={previewingKey === item.item_key}
            onPreview={() => onPreview(item.item_key)}
            selection={isSoundbiteClip(item, claim.want) ? selection : undefined}
            selectKey={clipKey(claim, item)}
          />
        ))}

        {claim.shown.length > 1 && (
          <Stack gap={4}>
            <Text size="xs" fw={600}>
              Shown on video, in this order
            </Text>
            {claim.shown.map((itemKey, index) => (
              <Group key={itemKey} gap="xs">
                <Text size="sm">
                  {index + 1}. {idOf(itemKey)}
                </Text>
                <Button
                  size="compact-xs"
                  variant="subtle"
                  disabled={disabled || index === 0}
                  onClick={() => move(itemKey, -1)}
                >
                  Up
                </Button>
                <Button
                  size="compact-xs"
                  variant="subtle"
                  disabled={disabled || index === claim.shown.length - 1}
                  onClick={() => move(itemKey, 1)}
                >
                  Down
                </Button>
              </Group>
            ))}
          </Stack>
        )}

        <Switch
          label="No proof on screen"
          description={
            showable.length === 0
              ? "This claim has no usable evidence to show. It stays in the script without an evidence shot."
              : isBiteClaim
                ? "No clip plays for this claim: the narrator reads the quote, even if a piece is accepted."
                : "The claim stays in the script without an evidence shot, even if a piece is accepted."
          }
          checked={claim.no_proof_on_screen}
          disabled={disabled}
          onChange={(event) => setNoProof(event.currentTarget.checked)}
        />
      </Stack>
    </Paper>
  );
}

/**
 * The owner's review of the newest import: one card per claim with its checked evidence, a
 * verdict for each usable piece, what is shown on video, and "Review done". Every change is saved
 * at once. Everything the agent wrote is shown as plain text.
 */
export function EvidenceReview({ projectId }: EvidenceReviewProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useEvidenceReview(projectId);
  const save = useSaveEvidenceClaimDecision(projectId);
  const finish = useFinishEvidenceReview(projectId);
  const preview = useStartEvidencePreview(projectId);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const words = useMemo(() => queryWords(query), [query]);
  const claims = data?.claims ?? [];
  // What is still to decide comes first; decided claims fold into "Decided (n)" (REV-010).
  const items: ReviewItem<EvidenceReviewClaim>[] = claims.map((claim) => ({
    key: claim.claim_id,
    item: claim,
    isOverlay: false,
    review: { reviewed: claim.decided, lapsed: false },
    matches: matchesQuery(words, searchText(claim.text, claim.sentence, claim.hint)),
  }));
  const folds = useDecisionFolds(
    data === undefined ? null : claims.map((claim) => ({ key: claim.claim_id, decided: claim.decided })),
  );
  const { reviewed: decided } = splitForReview(items, filter);
  // The search counts the cards the switch lists.
  const listed = items.filter((entry) => filter === "all" || !entry.review.reviewed);
  const matched = listed.filter((entry) => entry.matches).length;

  const onSave = (claimId: string, decision: EvidenceClaimDecision) =>
    save.mutate({ claimId, decision });

  // Sound bite clips: selected on their cards, accepted or rejected together (UX-021).
  const clips = claims.flatMap((claim) =>
    claim.items
      .filter((item) => isSoundbiteClip(item, claim.want))
      .map((item) => ({ key: clipKey(claim, item), claimId: claim.claim_id, itemKey: item.item_key, item, claim })),
  );
  const shownCards = new Set(
    items
      .filter((entry) => entry.matches && (!entry.review.reviewed || folds.unfolded.has(entry.key)))
      .map((entry) => entry.key),
  );
  const selection = useSelection({
    orderedKeys: clips.filter((clip) => shownCards.has(clip.claimId)).map((clip) => clip.key),
    knownKeys: clips.map((clip) => clip.key),
  });
  const bulkVerdict = useBulkClipVerdict(projectId);
  const selectedClips = clips.filter((clip) => selection.has(clip.key));
  const acceptable = selectedClips.filter(
    (clip) => clip.item.verdict !== "accepted" && bulkAcceptProblem(clip.item, clip.claim.speaker) === null,
  );
  const rejectable = selectedClips.filter((clip) => clip.item.verdict !== "rejected");
  // Why the first skipped clip is skipped: the tooltip names one reason for all.
  const acceptSkip =
    selectedClips
      .filter((clip) => !acceptable.includes(clip))
      .map((clip) =>
        clip.item.verdict === "accepted" ? "are accepted already" : bulkAcceptProblem(clip.item, clip.claim.speaker),
      )
      .find((reason) => reason !== null) ?? undefined;

  const runVerdict = (verdict: "accepted" | "rejected", targets: typeof clips) => {
    // Pieces of one claim share one decision, so they are saved one at a time, each from the
    // newest review the previous save returned.
    const before = new Map<string, PieceBefore>();
    const newestClaim = (claimId: string) => bulkVerdict.newest()?.claims.find((claim) => claim.claim_id === claimId);
    const decide = (clip: (typeof clips)[number], make: (claim: EvidenceReviewClaim) => EvidenceClaimDecision) => {
      const claim = newestClaim(clip.claimId);
      if (claim === undefined) {
        return Promise.reject(new Error("This claim is no longer in the review."));
      }
      return bulkVerdict.mutation.mutateAsync({ claimId: clip.claimId, decision: make(claim) });
    };
    void runBulk({
      verb:
        verdict === "accepted"
          ? { label: "Accept", doing: "Accepting", done: "accepted" }
          : { label: "Reject", doing: "Rejecting", done: "rejected" },
      noun: ["sound bite clip", "sound bite clips"],
      items: targets,
      keyOf: (clip) => clip.key,
      labelOf: (clip) => `${clip.claimId}: ${clip.item.evidence_id}`,
      concurrency: 1,
      run: (clip) =>
        decide(clip, (claim) => {
          before.set(clip.key, pieceBefore(claim, clip.itemKey));
          return verdictDecision(claim, clip.itemKey, verdict);
        }),
      undo: {
        verb: { label: "Undo", doing: "Undoing", done: "undone" },
        run: (clip) =>
          decide(clip, (claim) => {
            const was = before.get(clip.key);
            return was === undefined ? decisionOf(claim) : restoredDecision(claim, clip.itemKey, was);
          }),
      },
    });
  };

  const bulkActions: BulkAction[] = [
    {
      id: "accept",
      label: "Accept",
      icon: Icons.accept,
      applies: acceptable.length,
      skipReason: acceptSkip,
      noneReason: `None of the selected clips can be accepted together: they ${acceptSkip ?? "cannot be accepted"}. Accept them on their cards.`,
      disabledReason: data?.editable === false ? "The review cannot be changed now." : null,
      onRun: () => runVerdict("accepted", acceptable),
    },
    {
      id: "reject",
      label: "Reject",
      icon: Icons.reject,
      applies: rejectable.length,
      skipReason: "are rejected already",
      noneReason: "The selected clips are rejected already.",
      disabledReason: data?.editable === false ? "The review cannot be changed now." : null,
      onRun: () => runVerdict("rejected", rejectable),
    },
  ];

  const renderCard = (claim: EvidenceReviewClaim, onFold?: () => void) =>
    data === undefined ? null : (
      <ClaimCard
        projectId={projectId}
        claim={claim}
        editable={data.editable}
        saving={save.isPending}
        onSave={onSave}
        previewingKey={preview.isPending ? preview.variables : null}
        onPreview={(itemKey) => preview.mutate(itemKey)}
        words={words}
        onFold={onFold}
        selection={selection}
      />
    );

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="center">
        <Title order={5}>Review the evidence</Title>
        {data?.done === true && (
          <StatusBadge status="done" label="Review done" />
        )}
      </Group>
      <Text size="xs" c="dimmed">
        Nothing reaches the video without your acceptance. Decide every claim, then press Review
        done. Changing a decision afterwards takes the review back until you press it again. Claims
        reviewed in an earlier round are kept as they were and are not listed here.
      </Text>

      {isLoading && <Loader size="sm" />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the review"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {data !== undefined && data.blocked_reason !== null && (
        <Alert color="gray">{data.blocked_reason}</Alert>
      )}

      {data !== undefined && claims.length > 0 && (
        <>
          <DecisionSummary
            toDecide={data.undecided.length}
            total={claims.length}
            filter={filter}
            onFilter={setFilter}
            nextKey={firstToReview(items)}
            noun="claim"
          />
          <SpokenSearch value={query} onChange={setQuery} matched={matched} total={listed.length} />
        </>
      )}

      {data !== undefined &&
        items.map((entry) =>
          !entry.review.reviewed ? (
            <SearchHit key={entry.key} visible={entry.matches}>
              {renderCard(entry.item)}
            </SearchHit>
          ) : folds.moved.has(entry.key) ? (
            <SearchHit key={`moved-${entry.key}`} visible={entry.matches}>
              <MovedNote
                label={entry.key}
                text={entry.item.text}
                onShow={() => folds.show(entry.key)}
              />
            </SearchHit>
          ) : null,
        )}

      {data !== undefined && decided.length > 0 && (
        <SearchHit visible={decided.some((entry) => entry.matches)}>
          <DecidedDivider count={decided.length} />
        </SearchHit>
      )}
      {data !== undefined &&
        decided.map((entry) => (
          <SearchHit key={entry.key} visible={entry.matches}>
            {folds.unfolded.has(entry.key) ? (
              renderCard(entry.item, () => folds.setFolded(entry.key, true))
            ) : (
              <DecidedLine
                cardKey={entry.key}
                label={entry.key}
                text={entry.item.text}
                words={words}
                detail={claimDetail(entry.item)}
                onUnfold={() => folds.setFolded(entry.key, false)}
              />
            )}
          </SearchHit>
        ))}



      {data !== undefined && data.claims.length > 0 && (
        <Group justify="space-between" align="center">
          <Text size="sm" c={data.undecided.length > 0 ? "orange" : "dimmed"}>
            {data.undecided.length > 0
              ? `Still to decide: ${data.undecided.join(", ")}`
              : "Every claim is decided."}
          </Text>
          <Button
            onClick={() => finish.mutate()}
            loading={finish.isPending}
            disabled={!data.editable || data.undecided.length > 0 || data.done}
          >
            Review done
          </Button>
        </Group>
      )}
      <BulkActionBar selection={selection} actions={bulkActions} />
    </Stack>
  );
}

/**
 * Saves one claim's decision for a bulk Accept or Reject of sound bite clips. Its failures are
 * listed in the bulk result dialog, so no toast. `newest` is the review as the last save left it.
 */
function useBulkClipVerdict(projectId: number) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    meta: { errorTitle: "Could not save the decision", errorShownInline: true },
    mutationFn: async (input: { claimId: string; decision: EvidenceClaimDecision }) => {
      const { data, error, response } = await api.PUT(
        "/api/projects/{project_id}/evidence/review/claims/{claim_id}",
        {
          params: { path: { project_id: projectId, claim_id: input.claimId } },
          body: input.decision,
        },
      );
      if (!data) {
        throw new ApiError(
          detailMessage(error, `Could not save the decision (HTTP ${response.status}).`),
          response.status,
        );
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(evidenceReviewKey(projectId), data);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: evidenceKey(projectId), exact: true }),
        queryClient.invalidateQueries({ queryKey: pipelineBoardKey(projectId) }),
      ]);
    },
  });
  const newest = () => queryClient.getQueryData<EvidenceReviewData>(evidenceReviewKey(projectId));
  return { mutation, newest };
}
