import { useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useGraphicBriefs,
  useRunGraphicBrief,
  useRunOverlayBrief,
  type GraphicBriefScene,
  type GraphicOverlay,
  type GraphicShot,
  type GraphicShotBrief,
} from "../../api/graphicBriefs";
import { isJobActive } from "../../api/polling";
import { useShotGraphics } from "../../api/shotGraphics";
import { Highlighted, SearchHit, SpokenSearch } from "../common/SpokenSearch";
import { matchesQuery, queryWords, searchText } from "../common/spokenMatch";
import { KIND_LABELS, OP_LABELS } from "../graphicsLab/graphicsLabView";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { BriefEditing } from "./BriefEditorModal";
import { EDIT_BRIEF_HOVER, briefEditTarget } from "./briefDraft";
import type { BriefEditTarget } from "./briefDraft";
import { FeedbackBadge } from "./FeedbackBadge";
import { FeedbackModal } from "./FeedbackModal";
import { briefSourceText, factText } from "./briefText";
import { OwnerNote, ReviewSummary, ReviewedDivider, ReviewedLine } from "./GraphicReview";
import {
  LAPSED_LABEL,
  NOT_REVIEWED,
  firstToReview,
  graphicLabel,
  reviewCardId,
  reviewKey,
  reviewStates,
  splitForReview,
  type ReviewFilter,
  type ReviewItem,
  type ReviewState,
} from "./reviewMarks";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";

type GraphicBriefsPanelProps = {
  projectId: number;
};

const STATUS_BADGE: Record<GraphicShot["status"], { label: string; color: string }> = {
  none: { label: "No brief yet", color: "gray" },
  writing: { label: "Being written", color: "blue" },
  ready: { label: "Ready", color: "green" },
  failed: { label: "Failed", color: "red" },
  out_of_date: { label: "Out of date", color: "yellow" },
};

/**
 * What the search looks in for one card: its words, the words around them, its id (a graphic
 * shot's) or the owner's note (an overlay's, REV-009), and its scene.
 */
function briefSearchText(
  scene: GraphicBriefScene,
  shot: GraphicShot,
  overlay: GraphicOverlay | null,
): string {
  return searchText(
    shot.spoken_text,
    shot.words_before,
    shot.words_after,
    overlay ? overlay.note : shot.id,
    scene.title,
  );
}

/** One card: a graphic shot, or an overlay (`overlay` is then the same graphic, with its fields). */
type BriefCard = { shot: GraphicShot; overlay: GraphicOverlay | null };

/**
 * A scene's cards in the plan's order (its shots, then its overlays), with the reviewed marks of
 * their graphics (REV-003), which the Graphics step sets.
 */
function sceneItems(
  scene: GraphicBriefScene,
  words: string[],
  marks: Map<string, ReviewState>,
): ReviewItem<BriefCard>[] {
  const item = (shot: GraphicShot, overlay: GraphicOverlay | null) => {
    const key = reviewKey(scene.id, overlay !== null, shot.id);
    return {
      key,
      item: { shot, overlay },
      isOverlay: overlay !== null,
      review: marks.get(key) ?? NOT_REVIEWED,
      matches: matchesQuery(words, briefSearchText(scene, shot, overlay)),
    };
  };
  return [
    ...scene.shots.map((shot) => item(shot, null)),
    ...scene.overlays.map((overlay) => item(overlay, overlay)),
  ];
}

/** The note being written: which shot, or which overlay, it is on. */
type Noting = { sceneId: string; shot: GraphicShot; overlay: boolean };

/** Writing one brief is one paid model call. */
const ONE_COST: Cost = { paidCalls: 1 };

/**
 * The graphic briefs stage of a continuous explainer: for each graphic shot the cut planner
 * chose, one brief written from the shot's words and the sentences around them. A number on a
 * graphic must be said in those sentences; each part of it appears on a word of the shot.
 */
export function GraphicBriefsPanel({ projectId }: GraphicBriefsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useGraphicBriefs(projectId);
  const run = useRunGraphicBrief(projectId);
  const runOverlay = useRunOverlayBrief(projectId);
  const [noting, setNoting] = useState<Noting | null>(null);
  const [editing, setEditing] = useState<BriefEditTarget | null>(null);
  const [query, setQuery] = useState("");
  const words = useMemo(() => queryWords(query), [query]);
  // The reviewed marks are set on the Graphics step and read here from the graphics state; the
  // briefs fold the same way, read-only (REV-003).
  const graphics = useShotGraphics(projectId);
  const marks = useMemo(() => reviewStates(graphics.data?.scenes), [graphics.data]);
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const setFolded = (key: string, folded: boolean) =>
    setUnfolded((now) => {
      const next = new Set(now);
      if (folded) next.delete(key);
      else next.add(key);
      return next;
    });

  const items = (data?.scenes ?? []).flatMap((scene) => sceneItems(scene, words, marks));
  const reviewedCount = items.filter((entry) => entry.review.reviewed).length;
  // The search counts the cards the switch lists.
  const listed = items.filter((entry) => filter === "all" || !entry.review.reviewed);
  const total = listed.length;
  const matched = listed.filter((entry) => entry.matches).length;

  const startRun = (sceneId: string, shot: GraphicShot, overlay: boolean, feedback?: string) => {
    const start = () =>
      overlay
        ? runOverlay.mutate({ sceneId, overlayId: shot.id, feedback })
        : run.mutate({ sceneId, shotId: shot.id, feedback });
    // The note form already states the cost, so a rewrite with a note starts without asking again.
    if (feedback !== undefined) {
      start();
      return;
    }
    confirmThen(
      {
        title: shot.brief ? "Rewrite the brief?" : "Write the brief?",
        body: shot.brief
          ? "The model writes a new version of this brief from the shot's words. The graphics of the earlier brief stay."
          : "The model writes the brief of this graphic from the shot's words.",
        cost: ONE_COST,
        confirmLabel: shot.brief ? "Rewrite" : "Write",
      },
      start,
    );
  };

  return (
    <Stack gap="sm">
      <Paper withBorder p="md">
        <Stack gap="xs">
          <Title order={4}>Graphic briefs</Title>
          <Text size="sm" c="dimmed">
            Each graphic shot, and each graphic you suggested over some words, gets a brief: what it
            shows, the numbers it uses and the words each part appears on. A number must be said in
            its words or in the sentences around them. The model writes it, one call for each.
          </Text>
          {isLoading && <Loader size="sm" />}
          {isError && (
            <ErrorState
              size="sm"
              title="Could not load the graphic briefs"
              error={error}
              onRetry={refetch}
              retrying={isRefetching}
            />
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
        <SceneBriefs
          key={scene.id}
          scene={scene}
          words={words}
          marks={marks}
          filter={filter}
          unfolded={unfolded}
          onFolded={setFolded}
          starting={run.isPending || runOverlay.isPending}
          onRun={(shot, overlay) => startRun(scene.id, shot, overlay)}
          onNote={(shot, overlay) => setNoting({ sceneId: scene.id, shot, overlay })}
          onEdit={(shot, overlay) => setEditing(briefEditTarget(scene.id, shot, overlay))}
        />
      ))}

      {editing !== null && (
        <BriefEditing projectId={projectId} target={editing} onClose={() => setEditing(null)} />
      )}

      <FeedbackModal
        opened={noting !== null}
        title="Feedback on the graphic brief"
        what="the graphic brief"
        initialText={noting?.shot.brief?.feedback ?? ""}
        writtenByUser={false}
        submitLabel="Write with feedback"
        cost={ONE_COST}
        onCancel={() => setNoting(null)}
        onSubmit={(text) => {
          if (noting !== null) {
            startRun(noting.sceneId, noting.shot, noting.overlay, text);
          }
          setNoting(null);
        }}
      />
    </Stack>
  );
}

type SceneBriefsProps = {
  scene: GraphicBriefScene;
  /** The search's words: cards that do not match are hidden, and the matches marked. */
  words: string[];
  /** The reviewed marks of the graphics, by `reviewKey`. */
  marks: Map<string, ReviewState>;
  /** "To review" leaves the reviewed cards out. */
  filter: ReviewFilter;
  /** The reviewed cards opened for this visit, by `reviewKey`. */
  unfolded: ReadonlySet<string>;
  onFolded: (key: string, folded: boolean) => void;
  starting: boolean;
  /** `overlay` is true for a graphic over suggested words, false for a graphic shot. */
  onRun: (shot: GraphicShot, overlay: boolean) => void;
  onNote: (shot: GraphicShot, overlay: boolean) => void;
  onEdit: (shot: GraphicShot, overlay: boolean) => void;
};

function SceneBriefs({
  scene,
  words,
  marks,
  filter,
  unfolded,
  onFolded,
  starting,
  onRun,
  onNote,
  onEdit,
}: SceneBriefsProps) {
  // The briefs to review keep the plan's order and come first; the reviewed ones follow, folded.
  const { open, reviewed } = splitForReview(sceneItems(scene, words, marks), filter);
  const anyShown = [...open, ...reviewed].some((entry) => entry.matches);
  const card = (entry: ReviewItem<BriefCard>) => (
    <SearchHit key={entry.key} visible={entry.matches}>
      <ShotBrief
        cardKey={entry.key}
        shot={entry.item.shot}
        overlay={entry.item.overlay ?? undefined}
        review={entry.review}
        words={words}
        starting={starting}
        onFold={entry.review.reviewed ? () => onFolded(entry.key, true) : undefined}
        onRun={(item) => onRun(item, entry.isOverlay)}
        onNote={(item) => onNote(item, entry.isOverlay)}
        onEdit={(item) => onEdit(item, entry.isOverlay)}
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
                detail={
                  entry.item.shot.brief !== null
                    ? `Brief v${entry.item.shot.brief.version}`
                    : "No brief"
                }
                onUnfold={() => onFolded(entry.key, false)}
              />
            </SearchHit>
          ),
        )}
      </Stack>
    </SearchHit>
  );
}

type ShotBriefProps = {
  /** The card's `reviewKey`, which **Next to review** scrolls to. */
  cardKey: string;
  shot: GraphicShot;
  /** Set for a graphic overlay: it has a heading of its own and no planner's description. */
  overlay?: GraphicOverlay;
  /** The reviewed mark of its graphic, shown here read-only (it is set on the Graphics step). */
  review: ReviewState;
  words: string[];
  starting: boolean;
  /** Folds a reviewed card again; only for a reviewed card opened for this visit. */
  onFold?: () => void;
  onRun: (shot: GraphicShot) => void;
  onNote: (shot: GraphicShot) => void;
  onEdit: (shot: GraphicShot) => void;
};

function ShotBrief({
  cardKey,
  shot,
  overlay,
  review,
  words,
  starting,
  onFold,
  onRun,
  onNote,
  onEdit,
}: ShotBriefProps) {
  const active = isJobActive(shot.job);
  const badge = STATUS_BADGE[shot.status];
  const hasBrief = shot.brief !== null;

  return (
    <Paper withBorder p="md" id={reviewCardId(cardKey)}>
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={4}>
            <Group gap="xs">
              <Text size="sm" fw={600}>
                {graphicLabel(shot.id, overlay !== undefined)}
              </Text>
              <Badge color={badge.color} variant="light">
                {badge.label}
              </Badge>
              {review.reviewed && (
                <Badge
                  color="green"
                  variant="light"
                  title="Its graphic is marked as reviewed on the Graphics step."
                  leftSection={<Icons.reviewed size={ICON_SIZE.badge} />}
                >
                  Reviewed
                </Badge>
              )}
              {review.lapsed && (
                <Badge
                  color="orange"
                  variant="light"
                  title="Its graphic was marked as reviewed, and the video it uses has changed since."
                >
                  {LAPSED_LABEL}
                </Badge>
              )}
              {shot.brief && <FeedbackBadge text={shot.brief.feedback} />}
              <Text size="xs" c="dimmed">
                {shot.start_s.toFixed(1)} to {shot.end_s.toFixed(1)} s
              </Text>
            </Group>
            <ShotWords shot={shot} words={words} />
            {!overlay && (
              <Text size="xs" c="dimmed">
                Planner's description: {shot.description}
              </Text>
            )}
            {overlay?.note && <OwnerNote note={overlay.note} words={words} />}
          </Stack>
          <Group gap="xs">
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
            {hasBrief && (
              <Button
                size="compact-sm"
                variant="default"
                disabled={!shot.can_run || active || starting}
                onClick={() => onNote(shot)}
                rightSection={<CostIcon cost={ONE_COST} size={12} />}
                title="One paid model call: writes a new version of this brief from the shot's words. The graphics of the earlier brief stay and can still be used; make the graphics again from the Graphics step or with Redo. You write what should be different."
              >
                Rewrite with a note…
              </Button>
            )}
            {hasBrief && (
              <Button
                size="compact-sm"
                variant="default"
                disabled={!shot.can_run || active || starting}
                onClick={() => onEdit(shot)}
                title={EDIT_BRIEF_HOVER}
              >
                Edit the brief…
              </Button>
            )}
            <Button
              size="compact-sm"
              loading={active || starting}
              disabled={!shot.can_run}
              onClick={() => onRun(shot)}
              rightSection={<CostIcon cost={ONE_COST} size={12} />}
              title={
                hasBrief
                  ? "One paid model call: writes a new version of this brief from the shot's words. The graphics of the earlier brief stay and can still be used; make the graphics again from the Graphics step or with Redo."
                  : "One paid model call: writes the brief of this graphic from the shot's words."
              }
            >
              {hasBrief ? "Rewrite the brief" : "Write the brief"}
            </Button>
          </Group>
        </Group>

        {!shot.can_run && !active && shot.blocked_reason !== null && (
          <Text size="xs" c="dimmed">
            {shot.blocked_reason}
          </Text>
        )}
        {shot.job && shot.job.status !== "succeeded" && <JobStatusBadge job={shot.job} />}
        {shot.last_error && (
          <Text size="sm" c="red" style={{ wordBreak: "break-word" }}>
            {shot.last_error}
          </Text>
        )}
        {shot.status === "out_of_date" && (
          <Alert color="yellow" title="Out of date">
            <Stack gap={4}>
              <Text size="sm">
                Something this brief was written from has changed. Press Rewrite the brief to make a
                new one.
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

        {shot.brief && <BriefDetails brief={shot.brief} />}
      </Stack>
    </Paper>
  );
}

/** The shot's words, with the sentences around them dimmed: numbers may come from those too. */
function ShotWords({ shot, words }: { shot: GraphicShot; words: string[] }) {
  return (
    <Text size="sm" style={{ wordBreak: "break-word" }}>
      {shot.words_before && (
        <Text span c="dimmed">
          <Highlighted text={shot.words_before} words={words} />{" "}
        </Text>
      )}
      <Text span fw={600}>
        <Highlighted text={shot.spoken_text} words={words} />
      </Text>
      {shot.words_after && (
        <Text span c="dimmed">
          {" "}
          <Highlighted text={shot.words_after} words={words} />
        </Text>
      )}
    </Text>
  );
}

function BriefDetails({ brief }: { brief: GraphicShotBrief }) {
  const { content } = brief;
  return (
    <Stack gap="md">
      <Group gap="xs">
        <Badge variant="light">{KIND_LABELS[content.kind]}</Badge>
        <Text size="xs" c="dimmed">
          Version {brief.version}, {briefSourceText(brief.source)}.
        </Text>
      </Group>

      <Stack gap={2}>
        <Text size="sm" fw={600}>
          {content.intent}
        </Text>
        <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {content.visual_brief}
        </Text>
      </Stack>

      {content.facts.length > 0 || content.derived.length > 0 ? (
        <Table.ScrollContainer minWidth={420}>
          <Table withTableBorder verticalSpacing={4} fz="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Id</Table.Th>
                <Table.Th>Number</Table.Th>
                <Table.Th>Value</Table.Th>
                <Table.Th>Where it comes from</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {content.facts.map((fact) => (
                <Table.Tr key={fact.id}>
                  <Table.Td>{fact.id}</Table.Td>
                  <Table.Td>{fact.label}</Table.Td>
                  <Table.Td fw={600}>{factText(fact)}</Table.Td>
                  <Table.Td>said as &ldquo;{fact.said_as}&rdquo;</Table.Td>
                </Table.Tr>
              ))}
              {content.derived.map((item) => (
                <Table.Tr key={item.id}>
                  <Table.Td>{item.id}</Table.Td>
                  <Table.Td>{item.label}</Table.Td>
                  <Table.Td>worked out by code</Table.Td>
                  <Table.Td>
                    {OP_LABELS[item.op]} of {item.of.join(", ")}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      ) : (
        <Text size="xs" c="dimmed">
          No numbers: the graphic shows no figures.
        </Text>
      )}

      <Table.ScrollContainer minWidth={420}>
        <Table withTableBorder verticalSpacing={4} fz="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Beat</Table.Th>
              <Table.Th>At</Table.Th>
              <Table.Th>When the shot says</Table.Th>
              <Table.Th>What appears</Table.Th>
              <Table.Th>Shows</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {content.beats.map((beat) => (
              <Table.Tr key={beat.id}>
                <Table.Td>{beat.id}</Table.Td>
                <Table.Td>{beat.at_s !== null ? `${beat.at_s.toFixed(1)} s` : "?"}</Table.Td>
                <Table.Td>&ldquo;{beat.phrase}&rdquo;</Table.Td>
                <Table.Td>{beat.shows}</Table.Td>
                <Table.Td>{beat.refs.join(", ")}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Stack>
  );
}
