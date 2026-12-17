import { getHotkeyHandler } from "@mantine/hooks";

import { isTypingTarget, overlayIsOpen } from "../selection/keys";

/**
 * The app's one keyboard dispatcher and the registry of the shortcuts that work right now
 * (UI/UX revamp §4.5). Components add shortcuts with `useShortcut`; the `?` dialog reads the
 * registry (`useRegisteredShortcuts`) next to the full keyboard map.
 *
 * Shortcuts are written as in `ui/shortcuts.ts`: "mod+k", "?", "[", "esc", "shift+left", and a
 * sequence as two steps with a space: "g p" (G, then P within a second and a half). A symbol
 * ("?", "/", "]") matches the character typed, whether or not it takes Shift.
 *
 * One listener on the document handles every shortcut, so the newest one wins: a shortcut a
 * page or a toolbar adds (G for Graphic while words are selected) takes the key from an older,
 * wider one (G then P). Keys are matched with `@mantine/hooks`' hotkey matcher. A key press is
 * ignored while typing in a field and while a dialog, drawer or menu is open, unless the
 * shortcut says otherwise or is bound to an element (`within`) that has the focus.
 */

export type ShortcutOptions = {
  /** Where it works, as a keyboard map group: "everywhere", "project", "markup", "cut", ... */
  scope: string;
  /** What it does, for the keyboard map: "Go to Projects". */
  description: string;
  /** Only while the key press happens inside this element (a slider, a player). */
  within?: () => HTMLElement | null;
  /** Also while typing in a field. Only for keys with ⌘ or Ctrl, which type nothing. */
  inFields?: boolean;
  /** Also while a dialog, drawer or menu is open. */
  whileOverlay?: boolean;
};

export type RegisteredShortcut = {
  id: number;
  keys: readonly string[];
  scope: string;
  description: string;
};

type Registration = RegisteredShortcut &
  Omit<ShortcutOptions, "scope" | "description"> & {
    handler: (event: KeyboardEvent) => void;
  };

/** How long the second key of a sequence ("g p") is waited for. */
const SEQUENCE_MS = 1500;

const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock"]);

/** The arrow names of `ui/shortcuts.ts` in the names Mantine's matcher knows. */
const MANTINE_KEYS: Record<string, string> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  up: "ArrowUp",
  down: "ArrowDown",
};

const registrations = new Map<number, Registration>();
const listeners = new Set<() => void>();
let snapshot: readonly RegisteredShortcut[] = [];
let nextId = 1;
let installed = false;
let pending: { first: string; at: number } | null = null;

function emit() {
  snapshot = [...registrations.values()].map(({ id, keys, scope, description }) => ({ id, keys, scope, description }));
  listeners.forEach((listener) => listener());
}

/** One step of a shortcut ("mod+k", "shift+left") in the notation of Mantine's matcher. */
function toMantine(step: string): string {
  return step
    .split("+")
    .map((part) => MANTINE_KEYS[part.toLowerCase()] ?? part)
    .join("+");
}

/** One symbol ("?", "/", "["): whatever Shift it takes on the keyboard in use. */
const SYMBOL = /^[^\p{L}\p{N}\s+]$/u;

/** Whether the key press is this one step, with exactly these modifiers. */
function matches(step: string, event: KeyboardEvent): boolean {
  if (SYMBOL.test(step)) {
    return event.key === step && !event.metaKey && !event.ctrlKey && !event.altKey;
  }
  let hit = false;
  getHotkeyHandler([[toMantine(step), () => (hit = true), { preventDefault: false }]])(event);
  return hit;
}

function steps(shortcut: string): string[] {
  return shortcut.trim().split(/\s+/);
}

function applies(registration: Registration, event: KeyboardEvent, typing: boolean, overlay: boolean): boolean {
  if (registration.within) {
    const element = registration.within();
    return element !== null && event.target instanceof Node && element.contains(event.target);
  }
  if (typing && !registration.inFields) {
    return false;
  }
  return !overlay || registration.whileOverlay === true;
}

function fire(registration: Registration, event: KeyboardEvent) {
  event.preventDefault();
  registration.handler(event);
}

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || MODIFIER_KEYS.has(event.key)) {
    return;
  }
  const typing = isTypingTarget(event.target);
  const overlay = overlayIsOpen();
  // Newest first: the shortcut added last is the most specific one.
  const candidates = [...registrations.values()]
    .reverse()
    .filter((registration) => applies(registration, event, typing, overlay));

  const waiting = pending !== null && event.timeStamp - pending.at < SEQUENCE_MS ? pending.first : null;
  pending = null;
  if (waiting !== null) {
    for (const registration of candidates) {
      for (const shortcut of registration.keys) {
        const [first, second] = steps(shortcut);
        if (second !== undefined && first === waiting && matches(second, event)) {
          fire(registration, event);
          return;
        }
      }
    }
  }

  for (const registration of candidates) {
    for (const shortcut of registration.keys) {
      const [first, second] = steps(shortcut);
      if (!matches(first, event)) {
        continue;
      }
      if (second === undefined) {
        fire(registration, event);
      } else {
        event.preventDefault();
        pending = { first, at: event.timeStamp };
      }
      return;
    }
  }
}

function install() {
  if (!installed && typeof document !== "undefined") {
    document.addEventListener("keydown", onKeyDown);
    installed = true;
  }
}

/** Adds a shortcut; the returned function takes it away. Use `useShortcut` in components. */
export function registerShortcut(
  keys: readonly string[],
  handler: (event: KeyboardEvent) => void,
  options: ShortcutOptions,
): () => void {
  install();
  const id = nextId;
  nextId += 1;
  registrations.set(id, { id, keys, handler, ...options });
  emit();
  return () => {
    registrations.delete(id);
    emit();
  };
}

export function subscribeShortcuts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The shortcuts registered now, oldest first. */
export function registeredShortcuts(): readonly RegisteredShortcut[] {
  return snapshot;
}
