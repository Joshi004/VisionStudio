import { useEffect, useMemo, useRef, type KeyboardEvent } from "react";

import { notify } from "../../../ui/notify";
import {
  SelectionToolbar,
  type EvidenceOptions,
  type FootageOptions,
  type GraphicOptions,
  type MarkAction,
} from "../SelectionToolbar";
import {
  buildLayeredSegments,
  buildPositions,
  scrollToUnit,
  useStorySelection,
  type LayeredSegment,
  type MarkRange,
} from "../storyMarks";
import {
  isOnStory,
  overlaps,
  type LayerFilter,
  type MarkEntry,
  type MarkRef,
} from "./markModel";
import type { MarkRequest, StoryMarks } from "./useStoryMarks";
import classes from "./markup.module.css";

const OVERLAPS_OWN_CLAIM = "These words overlap a claim you already marked.";
const OVERLAPS_OWN_FOOTAGE = "These words overlap footage you already marked.";

type Props = {
  story: string;
  marks: StoryMarks;
  /** The mark open in the inspector, drawn with a ring. */
  activeKey: string | null;
  /** The layer the list shows: a click on words with several marks opens that layer's first. */
  layer: LayerFilter;
  onOpen: (ref: MarkRef) => void;
};

/** The marks of a piece of the story, in the order a click tries them. */
function marksOf(segment: LayeredSegment): string[] {
  return [segment.claimId, segment.graphicId, segment.proposalId, segment.footageId].filter(
    (key): key is string => key !== null,
  );
}

/**
 * The story with every mark on it (UX-024): evidence is a background, a graphic an underline and
 * footage a line over the words; a suggestion still to review is dashed. Each mark can take the
 * focus (Tab) and opens with a click, Enter or Space. Selecting words shows the selection bar
 * (`SelectionToolbar`: Evidence E, Graphic G, Both B, Footage F, Esc).
 */
export function StoryCanvas({ story, marks, activeKey, layer, onOpen }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const positions = useMemo(() => buildPositions(story), [story]);
  const { entries, has } = marks;

  const shown = useMemo(() => entries.filter(isOnStory), [entries]);
  const byKey = useMemo(() => new Map(entries.map((entry) => [entry.key, entry])), [entries]);
  const segments = useMemo(() => {
    const ranges = (pick: (entry: MarkEntry) => boolean): MarkRange[] =>
      shown.filter(pick).map((entry) => ({ id: entry.key, start: entry.start, end: entry.end }));
    return buildLayeredSegments(
      story,
      ranges((entry) => entry.ref.kind === "graphic"),
      ranges((entry) => entry.ref.kind === "claim"),
      ranges((entry) => entry.ref.kind === "footage"),
      positions,
      ranges((entry) => entry.ref.kind === "proposal"),
    );
  }, [story, shown, positions]);

  const { selection, clear } = useStorySelection(rootRef, story, positions);

  // A mark opened from the list (or the address) is scrolled into view in the story.
  const canvasRef = useRef<HTMLDivElement>(null);
  const activeStart = activeKey === null ? undefined : byKey.get(activeKey)?.start;
  useEffect(() => {
    if (activeStart !== undefined) {
      scrollToUnit(rootRef.current, positions.toUnit[activeStart] ?? 0, canvasRef.current);
    }
  }, [activeStart, positions]);

  const ownClaims = shown.filter((entry) => entry.ref.kind === "claim" && entry.origin === "owner");
  const ownFootage = shown.filter((entry) => entry.ref.kind === "footage" && entry.origin === "owner");
  const evidenceBlockedReason =
    marks.lockReason("evidence") ??
    (selection && ownClaims.some((entry) => overlaps(selection, entry)) ? OVERLAPS_OWN_CLAIM : null);
  const footageBlockedReason =
    marks.lockReason("footage") ??
    (selection && ownFootage.some((entry) => overlaps(selection, entry)) ? OVERLAPS_OWN_FOOTAGE : null);

  function open(segment: LayeredSegment) {
    const keys = marksOf(segment);
    if (keys.length === 0) {
      return;
    }
    // Words with several marks: a click on the open one moves to the next; otherwise the
    // layer the list shows comes first.
    const at = activeKey === null ? -1 : keys.indexOf(activeKey);
    let key = at >= 0 ? keys[(at + 1) % keys.length] : keys[0];
    if (at < 0 && layer !== "all") {
      key = keys.find((candidate) => byKey.get(candidate)?.layer === layer) ?? key;
    }
    const entry = byKey.get(key);
    if (entry) {
      onOpen(entry.ref);
    }
  }

  function onMarkKey(event: KeyboardEvent, segment: LayeredSegment) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open(segment);
    }
  }

  async function markSelection(
    action: MarkAction,
    evidence: EvidenceOptions,
    footage: FootageOptions,
    graphic: GraphicOptions,
  ) {
    if (!selection) {
      return;
    }
    const range = { start: selection.start, end: selection.end, text: selection.text };
    const requests: MarkRequest[] = [];
    if (action === "evidence" || action === "both") {
      requests.push({ layer: "evidence", range, hint: evidence.hint, kind: evidence.kind });
    }
    if (action === "graphic" || action === "both") {
      requests.push({ layer: "graphic", range, note: graphic.note });
    }
    if (action === "footage") {
      requests.push({ layer: "footage", range, note: footage.note, kind: footage.kind });
    }
    const saved = await marks.mark(requests);
    if (saved.length === requests.length) {
      clear();
    } else if (saved.length > 0) {
      clear();
      notify.info(
        "The words are marked as evidence, but the graphic was not saved. Open the mark and use Also suggest a graphic to try again.",
        { title: "Only the evidence was marked" },
      );
    }
  }

  return (
    <div ref={canvasRef} className={classes.canvas}>
      <div
        ref={rootRef}
        className={classes.story}
        aria-label="Story, to mark evidence, graphics and footage"
      >
        {segments.map((segment) => {
          const keys = marksOf(segment);
          if (keys.length === 0) {
            return (
              <span key={segment.start} data-start={segment.start}>
                {segment.text}
              </span>
            );
          }
          const claim = segment.claimId ? byKey.get(segment.claimId) : undefined;
          const footage = segment.footageId ? byKey.get(segment.footageId) : undefined;
          const labels = [
            claim ? (claim.decision === "to_review" ? "Evidence suggestion" : "Evidence") : null,
            segment.graphicId ? "Graphic" : null,
            segment.proposalId ? "Graphic suggestion" : null,
            footage ? (footage.decision === "to_review" ? "Footage suggestion" : "Footage") : null,
          ].filter((label): label is string => label !== null);
          const active = activeKey !== null && keys.includes(activeKey);
          return (
            <mark
              key={segment.start}
              data-start={segment.start}
              className={classes.mark}
              data-evidence={claim ? claim.decision : undefined}
              data-graphic={segment.graphicId ? "kept" : segment.proposalId ? "to_review" : undefined}
              data-footage={footage ? footage.decision : undefined}
              data-active={active || undefined}
              tabIndex={0}
              role="button"
              aria-label={`${labels.join(", ")}: ${segment.text}`}
              title={labels.join(", ")}
              onClick={() => {
                // Letting go after selecting words is also a click: do not open a mark then.
                if (!window.getSelection()?.isCollapsed) {
                  return;
                }
                open(segment);
              }}
              onKeyDown={(event) => onMarkKey(event, segment)}
            >
              {segment.text}
            </mark>
          );
        })}
      </div>
      {selection && (has.evidence || has.graphic || has.footage) && (
        <SelectionToolbar
          key={`${selection.start}-${selection.end}`}
          selection={selection}
          canEvidence={has.evidence}
          canGraphic={has.graphic}
          canFootage={has.footage}
          evidenceBlockedReason={evidenceBlockedReason}
          footageBlockedReason={footageBlockedReason}
          graphicBlockedReason={marks.lockReason("graphic")}
          busy={marks.marking}
          onMark={(action, options, footageOptions, graphicOptions) =>
            void markSelection(action, options, footageOptions, graphicOptions)
          }
          onCancel={clear}
        />
      )}
    </div>
  );
}
