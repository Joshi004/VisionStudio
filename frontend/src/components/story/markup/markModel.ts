import type { EvidenceClaim } from "../../../api/evidenceClaims";
import type { FootageMark } from "../../../api/footageMarks";
import type { GraphicProposal } from "../../../api/graphicProposals";
import type { GraphicSuggestion, GraphicSuggestionInput } from "../../../api/projects";

/**
 * The mark-up's model (UX-024): every mark on the story, whatever its layer, as one `MarkEntry`
 * the canvas, the list, the inspector and the bulk actions share. Pure: no React here.
 */

/** The three layers of the mark-up, as the three mark-up steps name them. */
export type MarkupLayer = "evidence" | "graphic" | "footage";

export const MARKUP_LAYERS: readonly MarkupLayer[] = ["evidence", "graphic", "footage"];

/** What a mark is: a claim, the owner's graphic, footage, or a graphic the model suggested. */
export type MarkKind = "claim" | "graphic" | "footage" | "proposal";

/**
 * A mark, as the address and the inspector name it. A graphic has no lasting id (the backend
 * numbers the list in story order), so it is named by where its words start.
 */
export type MarkRef = { kind: MarkKind; id: string };

/** Where a mark stands: waiting for a decision, kept (the owner's marks are), or dismissed. */
export type MarkDecision = "to_review" | "kept" | "dismissed";

export type MarkEntry = {
  /** Unique in the list: `claim-c3`, `graphic-164`. */
  key: string;
  ref: MarkRef;
  layer: MarkupLayer;
  start: number;
  end: number;
  text: string;
  /** "owner" for the owner's own mark, "glm" for a suggestion. */
  origin: "owner" | "glm";
  /** null while a suggestion waits; the owner's marks are kept. */
  kept: boolean | null;
  decision: MarkDecision;
  /** The words are no longer in the story where the mark can find them. */
  wordsChanged: boolean;
  /** The owner's note: the research note of a claim, what footage or a graphic should show. */
  note: string;
  /** Why the model suggested it; empty for the owner's marks. */
  reason: string;
  claim: EvidenceClaim | null;
  footage: FootageMark | null;
  proposal: GraphicProposal | null;
  graphic: GraphicSuggestion | null;
};

/** Words of the story, as the backend wants them: positions in code points and the text. */
export type WordRange = { start: number; end: number; text: string };

export const LAYER_LABEL: Record<MarkupLayer, string> = {
  evidence: "Evidence",
  graphic: "Graphics",
  footage: "Footage",
};

/** One mark's kind in words, for a row, a title and the inspector. */
export const KIND_LABEL: Record<MarkKind, string> = {
  claim: "Evidence claim",
  graphic: "Graphic",
  footage: "Footage",
  proposal: "Graphic suggestion",
};

const PROPOSAL_KIND_LABEL: Record<GraphicProposal["kind_hint"], string> = {
  chart: "Chart",
  diagram: "Diagram",
  text: "Text card",
};

export function proposalKindLabel(proposal: GraphicProposal): string {
  return PROPOSAL_KIND_LABEL[proposal.kind_hint];
}

/** The nouns of a layer for counts and the bulk runner: "claim", "claims". */
export const KIND_NOUN: Record<MarkKind, { one: string; many: string }> = {
  claim: { one: "claim", many: "claims" },
  graphic: { one: "graphic", many: "graphics" },
  footage: { one: "footage mark", many: "footage marks" },
  proposal: { one: "graphic suggestion", many: "graphic suggestions" },
};

function decisionOf(kept: boolean | null): MarkDecision {
  return kept === null ? "to_review" : kept ? "kept" : "dismissed";
}

export function claimEntry(claim: EvidenceClaim): MarkEntry {
  return {
    key: `claim-${claim.id}`,
    ref: { kind: "claim", id: claim.id },
    layer: "evidence",
    start: claim.start,
    end: claim.end,
    text: claim.text,
    origin: claim.origin === "owner" ? "owner" : "glm",
    kept: claim.kept,
    decision: decisionOf(claim.kept),
    wordsChanged: claim.words_changed,
    note: claim.hint,
    reason: claim.reason,
    claim,
    footage: null,
    proposal: null,
    graphic: null,
  };
}

export function footageEntry(mark: FootageMark): MarkEntry {
  return {
    key: `footage-${mark.id}`,
    ref: { kind: "footage", id: mark.id },
    layer: "footage",
    start: mark.start,
    end: mark.end,
    text: mark.text,
    origin: mark.origin === "owner" ? "owner" : "glm",
    kept: mark.kept,
    decision: decisionOf(mark.kept),
    wordsChanged: mark.words_changed,
    note: mark.note,
    reason: mark.reason,
    claim: null,
    footage: mark,
    proposal: null,
    graphic: null,
  };
}

export function proposalEntry(proposal: GraphicProposal): MarkEntry {
  return {
    key: `proposal-${proposal.id}`,
    ref: { kind: "proposal", id: proposal.id },
    layer: "graphic",
    start: proposal.start,
    end: proposal.end,
    text: proposal.text,
    origin: "glm",
    kept: proposal.kept,
    decision: decisionOf(proposal.kept),
    wordsChanged: proposal.words_changed,
    note: "",
    reason: proposal.reason,
    claim: null,
    footage: null,
    proposal,
    graphic: null,
  };
}

/** The id of a graphic in the address: where its words start. */
export function graphicRefId(graphic: { start: number }): string {
  return String(graphic.start);
}

export function graphicEntry(graphic: GraphicSuggestion): MarkEntry {
  return {
    key: `graphic-${graphic.start}`,
    ref: { kind: "graphic", id: graphicRefId(graphic) },
    layer: "graphic",
    start: graphic.start,
    end: graphic.end,
    text: graphic.text,
    origin: "owner",
    kept: true,
    decision: "kept",
    wordsChanged: false,
    note: graphic.note ?? "",
    reason: "",
    claim: null,
    footage: null,
    proposal: null,
    graphic,
  };
}

/** A graphic as it is sent back, with its note when it has one (REV-009). */
export function suggestionInput(range: WordRange, note: string | null | undefined): GraphicSuggestionInput {
  const trimmed = (note ?? "").trim();
  const { start, end, text } = range;
  return trimmed === "" ? { start, end, text } : { start, end, text, note: trimmed };
}

/** Whether the story shows the mark: a dismissed one, or one whose words are gone, is not. */
export function isOnStory(entry: MarkEntry): boolean {
  return entry.decision !== "dismissed" && !entry.wordsChanged;
}

/** A suggestion that can be kept now (its words are still there). */
export function canKeep(entry: MarkEntry): boolean {
  return entry.origin === "glm" && entry.kept !== true && !entry.wordsChanged;
}

/** A suggestion that can be dismissed now. */
export function canDismiss(entry: MarkEntry): boolean {
  return entry.origin === "glm" && entry.kept !== false && entry.ref.kind !== "graphic";
}

/** One of the owner's own marks, which can be removed. */
export function canRemove(entry: MarkEntry): boolean {
  return entry.origin === "owner";
}

/** Whether two ranges (the end not included) share at least one position. */
export { rangesOverlap as overlaps } from "../storyMarks";

// --- Filters ---------------------------------------------------------------------------------

export type LayerFilter = "all" | MarkupLayer;
export type DecisionFilter = "all" | MarkDecision | "changed";

export const LAYER_FILTERS: readonly LayerFilter[] = ["all", "evidence", "graphic", "footage"];
export const DECISION_FILTERS: readonly DecisionFilter[] = ["all", "to_review", "kept", "dismissed", "changed"];

export function matchesLayer(entry: MarkEntry, layer: LayerFilter): boolean {
  return layer === "all" || entry.layer === layer;
}

export function matchesDecision(entry: MarkEntry, decision: DecisionFilter): boolean {
  if (decision === "all") {
    return true;
  }
  if (decision === "changed") {
    return entry.wordsChanged && entry.decision !== "dismissed";
  }
  return entry.decision === decision;
}

/** The inspector's item for a mark: `mark:claim:c3`. */
export function markItem(ref: MarkRef): string {
  return `mark:${ref.kind}:${ref.id}`;
}

/** The mark an inspector id names (`claim:c3`), or null. */
export function parseMarkId(id: string): MarkRef | null {
  const at = id.indexOf(":");
  if (at <= 0) {
    return null;
  }
  const kind = id.slice(0, at);
  const rest = id.slice(at + 1);
  if (rest === "" || !(kind === "claim" || kind === "graphic" || kind === "footage" || kind === "proposal")) {
    return null;
  }
  return { kind, id: rest };
}

export function sameRef(first: MarkRef | null, second: MarkRef | null): boolean {
  return first !== null && second !== null && first.kind === second.kind && first.id === second.id;
}

/** "3 claims and 2 footage marks". */
export function countText(count: number, kind: MarkKind): string {
  const noun = KIND_NOUN[kind];
  return `${count} ${count === 1 ? noun.one : noun.many}`;
}

/** "a, b and c". */
export function listText(items: string[]): string {
  if (items.length <= 1) {
    return items.join("");
  }
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The inspector's title for a mark id (`claim:c3`): "Evidence claim". */
export function markItemTitle(id: string): string {
  const ref = parseMarkId(id);
  return ref ? KIND_LABEL[ref.kind] : "Mark";
}
