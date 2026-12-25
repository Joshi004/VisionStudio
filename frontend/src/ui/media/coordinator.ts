/**
 * Only one thing plays at a time (§4.13, UX-001, moved into the media kit in UX-008). When an
 * audio or video element on the page starts playing, every other one that is playing is paused,
 * and so is any other player that is not an element (a Web Audio preview, `claimPlayback`).
 * Elements that play together on purpose carry the same `data-media-group` attribute (the
 * members of a compare group and their voice): they do not pause each other.
 */
export const MEDIA_GROUP_ATTRIBUTE = "data-media-group";

let installed = false;

/** Players that are not media elements, by id: how to stop each one. */
const claimed = new Map<symbol, () => void>();

function groupOf(element: Element): string | null {
  return element.getAttribute(MEDIA_GROUP_ATTRIBUTE);
}

function pauseElements(except: HTMLMediaElement | null) {
  const group = except !== null ? groupOf(except) : null;
  for (const other of document.querySelectorAll<HTMLMediaElement>("audio, video")) {
    if (other === except || other.paused) {
      continue;
    }
    if (group !== null && groupOf(other) === group) {
      continue;
    }
    other.pause();
  }
}

function stopClaimed(except: symbol | null) {
  for (const [id, stop] of [...claimed]) {
    if (id !== except) {
      claimed.delete(id);
      stop();
    }
  }
}

function pauseOthers(event: Event) {
  const started = event.target;
  if (!(started instanceof HTMLMediaElement)) {
    return;
  }
  pauseElements(started);
  stopClaimed(null);
}

/** Starts listening once for the whole page. `play` does not bubble, so it is caught on the way down. */
export function installMediaCoordinator(): void {
  if (installed) {
    return;
  }
  installed = true;
  document.addEventListener("play", pauseOthers, true);
}

/**
 * For a player that is not an audio or video element (a Web Audio buffer source): call it when
 * it starts. Everything else that plays is paused, and `stop` is called when something else
 * starts later. Returns the release to call when it stops by itself.
 */
export function claimPlayback(stop: () => void): () => void {
  const id = Symbol("player");
  pauseElements(null);
  stopClaimed(id);
  claimed.set(id, stop);
  return () => {
    claimed.delete(id);
  };
}
