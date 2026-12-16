/**
 * Only one thing plays at a time (UX-001). When an audio or video element on the page starts
 * playing, every other one that is playing is paused. Elements that play together on purpose
 * carry the same `data-media-group` attribute (the graphics lab's synced videos and their voice):
 * they do not pause each other. UX-008 moves this into the media kit.
 */
export const MEDIA_GROUP_ATTRIBUTE = "data-media-group";

let installed = false;

function groupOf(element: Element): string | null {
  return element.getAttribute(MEDIA_GROUP_ATTRIBUTE);
}

function pauseOthers(event: Event) {
  const started = event.target;
  if (!(started instanceof HTMLMediaElement)) {
    return;
  }
  const group = groupOf(started);
  for (const other of document.querySelectorAll<HTMLMediaElement>("audio, video")) {
    if (other === started || other.paused) {
      continue;
    }
    if (group !== null && groupOf(other) === group) {
      continue;
    }
    other.pause();
  }
}

/** Starts listening once for the whole page. `play` does not bubble, so it is caught on the way down. */
export function installMediaCoordinator(): void {
  if (installed) {
    return;
  }
  installed = true;
  document.addEventListener("play", pauseOthers, true);
}
