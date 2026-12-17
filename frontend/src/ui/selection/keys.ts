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

/** Whether a dialog, a drawer or a menu is open: it owns the keys while it is. */
export function overlayIsOpen(): boolean {
  return document.querySelector("[role='dialog'], [role='menu']") !== null;
}
