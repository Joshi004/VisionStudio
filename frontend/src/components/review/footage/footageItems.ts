import { useMemo } from "react";

import { useFootage } from "../../../api/footage";
import { useFootageMarks } from "../../../api/footageMarks";
import { useFootageReview, type FootageReviewMark, type FootageReviewPiece } from "../../../api/footageReview";
import type { ReviewItemState } from "../../../ui/review";
import { focusedPiece } from "../research/pieceFocus";
import { useSceneFinder, type SceneGroup } from "../research/sceneGroups";

/*
 * The footage review's items (UX-018): one per footage mark of the newest round, read from
 * `GET /footage/review`, placed in its scene by where its words start (`GET /footage-marks`).
 * Shared by the review screen and the Footage step's status, so both count the same way.
 */

export type FootageItem = {
  /** The mark's id ("f12"): the `?item=` value. */
  key: string;
  mark: FootageReviewMark;
  scene: SceneGroup;
  start: number | null;
  /** The agent's pieces of the newest import, then the owner's own files shown on the mark. */
  pieces: FootageReviewPiece[];
  portrait: boolean;
  /** Why nothing can be changed now (an import is running), or null. */
  locked: string | null;
};

export const KIND_LABEL: Record<string, string> = {
  video: "Video",
  image: "Photo",
  page: "Web page",
  pdf: "PDF page",
};

export const TIER_LABEL: Record<string, string> = {
  official: "Official source",
  press: "Press kit",
  commons: "Free-licence library",
  news: "News outlet",
  creator: "Creator's video",
  other: "Other source",
};

export const WARNING_LABEL: Record<string, string> = {
  low_resolution: "Low resolution",
  file_footage: "File footage",
  event_not_checked: "Event not checked",
  text_on_picture: "Text on the picture",
  not_official: "Not an official source",
  channel_not_publisher: "Channel is not the publisher",
  licence_unknown: "Licence unknown",
  focus_not_found: "Focus words not found",
};

/**
 * Where a mark stands. A mark whose words changed since its round cannot be decided on in it: it
 * waits for a new round, so it is not counted as waiting for the owner here (as the step did).
 */
export function footageState(item: FootageItem): ReviewItemState {
  return item.mark.decided || !item.mark.live ? "decided" : "to_review";
}

/** A piece of the agent that waits for a verdict. */
export function isUndecidedPiece(piece: FootageReviewPiece): boolean {
  return piece.origin === "agent" && piece.usable && piece.verdict === null;
}

/** Footage of another occasion than the words: accepting it asks once more. */
export function isFileFootage(piece: FootageReviewPiece): boolean {
  return piece.same_event === "no";
}

/** "Video 2", "Your file: Reuters". */
export function pieceName(piece: FootageReviewPiece): string {
  if (piece.origin === "owner") return piece.credit ? `Your file: ${piece.credit}` : "Your file";
  return `${KIND_LABEL[piece.kind ?? ""] ?? "Piece"} ${piece.piece_id}`;
}

/** A still of a piece: its poster frame or its picture. */
export function pieceStill(piece: FootageReviewPiece): string | null {
  return piece.poster_url ?? piece.image_url ?? null;
}

/** The piece open on a mark: the one picked, else the first undecided, else the first usable, else the first. */
export function openFootagePiece(item: FootageItem): FootageReviewPiece | undefined {
  const picked = focusedPiece(item.key);
  return (
    item.pieces.find((piece) => piece.item_key === picked) ??
    item.pieces.find(isUndecidedPiece) ??
    item.pieces.find((piece) => piece.usable) ??
    item.pieces[0]
  );
}

/** The marks of the newest round as review items, in the story's order, grouped by scene. */
export function useFootageItems(projectId: number) {
  const state = useFootage(projectId);
  const review = useFootageReview(projectId, state.data?.wanted === true && state.data.latest_import !== null);
  const marks = useFootageMarks(projectId);
  const scenes = useSceneFinder(projectId);
  const items = useMemo(() => {
    const data = review.data;
    if (data === undefined) return [];
    const startOf = new Map((marks.data?.marks ?? []).map((mark) => [mark.id, mark.start]));
    const locked = data.importing ? "The footage is being imported. Wait for it to finish." : null;
    const list = data.marks.map((mark, index) => {
      const start = startOf.get(mark.id) ?? null;
      const agentKeys = new Set(mark.pieces.map((piece) => piece.item_key));
      const item: FootageItem = {
        key: mark.id,
        mark,
        scene: scenes.find(start, mark.sentence || mark.text),
        start,
        pieces: [...mark.pieces, ...mark.shown.filter((piece) => !agentKeys.has(piece.item_key))],
        portrait: data.orientation === "portrait",
        locked,
      };
      return { item, index };
    });
    list.sort(
      (a, b) =>
        a.item.scene.order - b.item.scene.order ||
        (a.item.start !== null && b.item.start !== null ? a.item.start - b.item.start : 0) ||
        a.index - b.index,
    );
    return list.map((entry) => entry.item);
  }, [review.data, marks.data, scenes]);
  return { items, state, review };
}
