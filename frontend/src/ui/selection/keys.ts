/**
 * Whether a key press belongs to a text field, a textarea, a select or an editable element: the
 * list and global keys ignore it then (§4.5).
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return true;
  }
  if (target instanceof HTMLInputElement) {
    // A checkbox or a radio takes no typing: the list keys still work on it.
    return !["checkbox", "radio", "button", "submit", "reset", "range"].includes(target.type);
  }
  return false;
}

function anyShown(selector: string): boolean {
  // A popover or menu that is kept mounted while closed has no layout: it does not count.
  return [...document.querySelectorAll(selector)].some((element) => element.getClientRects().length > 0);
}

/** Whether a dialog, a drawer, a popover or a menu is open: it owns the keys while it is. */
export function overlayIsOpen(): boolean {
  return anyShown("[role='dialog'], [role='menu']");
}

/** Whether a modal dialog or drawer is open (a popover or a menu is not modal). */
export function modalIsOpen(): boolean {
  return anyShown("[role='dialog'][aria-modal='true']");
}
