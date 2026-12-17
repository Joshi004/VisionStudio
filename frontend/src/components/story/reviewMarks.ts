/*
 * The key of one graphic, the same in the Graphics and Graphic briefs steps and on the review
 * screen. The fold model that lived here served the old per-step reviews; the review screen
 * (`ui/review/`) replaced it for graphics (UX-017) and for evidence and footage (UX-018).
 */

/** The key of one graphic: a shot's id, or an overlay's `{first}-{last}`. */
export function reviewKey(sceneId: string, isOverlay: boolean, itemId: string): string {
  return `${sceneId}/${isOverlay ? "overlay" : "shot"}/${itemId}`;
}
