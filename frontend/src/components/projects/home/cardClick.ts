import type { MouseEvent } from "react";

/** Clicks on these keep their own meaning; a click anywhere else on a card or row opens it. */
const OWN_CLICK = "a[href], button, input, label, [role='menuitem'], [data-selection-check]";

/** A click on the card or row itself, not on a link, a button or the checkbox inside it. */
export function isPlainCardClick(event: MouseEvent<HTMLElement>): boolean {
  const target = event.target as HTMLElement;
  // A menu's dropdown is drawn elsewhere in the page, but its clicks still bubble through React.
  return event.currentTarget.contains(target) && target.closest(OWN_CLICK) === null;
}
