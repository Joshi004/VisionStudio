/**
 * The inspector's address of a target at a review point (UX-016): `review:<scene>|<step>|<target>`,
 * with `-` for the run's own review point (not a scene's). Target keys hold `:` and `/` but never
 * `|`.
 */
export function reviewItem(sceneId: string | null, step: string, target: string): string {
  return `review:${reviewItemId(sceneId, step, target)}`;
}

/** The id part of `reviewItem` (what the inspector hands its kind). */
export function reviewItemId(sceneId: string | null, step: string, target: string): string {
  return [sceneId ?? "-", step, target].join("|");
}

/** The scene, step and target of a review item's id, or null when it is not one. */
export function parseReviewItem(id: string): { sceneId: string | null; step: string; target: string } | null {
  const parts = id.split("|");
  if (parts.length !== 3 || parts[1] === "" || parts[2] === "") {
    return null;
  }
  return { sceneId: parts[0] === "-" ? null : parts[0], step: parts[1], target: parts[2] };
}

/** "11 approved, 3 rejected with notes" (UX-016: Continue sums up first). */
export function answerSummary(approved: number, rejected: number, withNotes: number): string {
  const parts = [`${approved} approved`];
  if (rejected > 0) {
    parts.push(
      withNotes === 0
        ? `${rejected} rejected`
        : withNotes === rejected
          ? `${rejected} rejected with notes`
          : `${rejected} rejected (${withNotes} with notes)`,
    );
  }
  return parts.join(", ");
}
