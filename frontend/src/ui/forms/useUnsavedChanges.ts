import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

import { confirmAction } from "../confirmAction";
import type { ConfirmActionOptions } from "../confirmAction";

/**
 * A part of the page that can be closed on its own (a scene, a floating window). Each editor
 * that holds unsaved changes is registered with the nearest one, so closing that part can ask
 * first, and only about what it would lose.
 */
export type UnsavedScope = {
  readonly parent: UnsavedScope | null;
  /** Scopes of one kind under the same parent replace each other (one scene open at a time). */
  readonly kind: string | null;
};

type Source = { scope: UnsavedScope | null; prompt: ConfirmActionOptions };

/** The question asked before changes that are not saved are thrown away. */
export const DISCARD_CHANGES: ConfirmActionOptions = {
  title: "Discard your changes?",
  body: "You have changes that are not saved. They are lost if you go on.",
  confirmLabel: "Discard changes",
  cancelLabel: "Keep editing",
  destructive: true,
};

const sources = new Map<symbol, Source>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isWithin(scope: UnsavedScope | null, ancestor: UnsavedScope): boolean {
  for (let current = scope; current !== null; current = current.parent) {
    if (current === ancestor) {
      return true;
    }
  }
  return false;
}

function dirtySources(within?: UnsavedScope | null): Source[] {
  const all = [...sources.values()];
  return within === undefined || within === null
    ? all
    : all.filter((source) => isWithin(source.scope, within));
}

/** Whether something holds unsaved changes: anywhere, or inside one scope. */
export function hasUnsavedChanges(within?: UnsavedScope | null): boolean {
  return dirtySources(within).length > 0;
}

/**
 * Whether an editor with unsaved changes sits in a scope of the same kind as `scope`, under the
 * same parent, other than `scope` itself: opening `scope` would close it.
 */
export function hasUnsavedChangesInSiblings(scope: UnsavedScope): boolean {
  return [...sources.values()].some((source) => {
    for (let current = source.scope; current !== null; current = current.parent) {
      if (current !== scope && current.kind === scope.kind && current.parent === scope.parent) {
        return true;
      }
    }
    return false;
  });
}

/**
 * Asks before unsaved changes are lost, when there are any (inside `within` when given).
 * Resolves true when nothing would be lost or the owner chose to discard.
 */
export function confirmDiscardChanges(within?: UnsavedScope | null): Promise<boolean> {
  const dirty = dirtySources(within);
  if (dirty.length === 0) {
    return Promise.resolve(true);
  }
  return confirmAction(dirty[0].prompt);
}

/** The question for leaving the page: the first editor with changes words it. */
export function leavePrompt(): ConfirmActionOptions {
  return dirtySources()[0]?.prompt ?? DISCARD_CHANGES;
}

export const UnsavedScopeContext = createContext<UnsavedScope | null>(null);

/** A new scope under the nearest one. Provide it with `UnsavedScopeContext`. */
export function useNewUnsavedScope(kind: string | null = null): UnsavedScope {
  const parent = useContext(UnsavedScopeContext);
  const [scope] = useState<UnsavedScope>(() => ({ parent, kind }));
  return scope;
}

/** Re-renders when the scope gains or loses unsaved changes. */
export function useScopeHasUnsavedChanges(scope: UnsavedScope): boolean {
  return useSyncExternalStore(subscribe, () => hasUnsavedChanges(scope));
}

/**
 * The leave guard (UX-001; moved to `ui/forms/` in UX-012, where `FormShell` builds on it). While `dirty` is true, leaving the
 * page (another step, another page, closing or reloading the tab) asks first, and so does
 * closing the scope the editor sits in. `prompt` words the question; it must be a constant.
 * `UnsavedChangesGuard`, mounted once in the layout, does the asking for page changes; a modal or
 * drawer asks through `GuardedModal` / `GuardedDrawer` / `useGuardedClose` (`./guardedOverlays`).
 */
export function useUnsavedChanges(dirty: boolean, prompt: ConfirmActionOptions = DISCARD_CHANGES): void {
  const scope = useContext(UnsavedScopeContext);
  useEffect(() => {
    if (!dirty) {
      return;
    }
    const id = Symbol("unsaved");
    sources.set(id, { scope, prompt });
    emit();
    return () => {
      sources.delete(id);
      emit();
    };
  }, [dirty, scope, prompt]);
}

/**
 * For an editor whose whole draft is one value: true while the draft differs from what it
 * started as, and registered with the leave guard meanwhile. Mount the editor only while
 * editing, so it starts from the saved value each time.
 */
export function useUnsavedDraft(draft: unknown): boolean {
  const dirty = useDraftChanged(draft);
  useUnsavedChanges(dirty);
  return dirty;
}

/**
 * True while `draft` differs from what it was on the first render, without the leave guard: for
 * an editor's **Discard changes** / **Cancel** button (§4.11). Mount the editor only while editing.
 */
export function useDraftChanged(draft: unknown): boolean {
  const [start] = useState(() => JSON.stringify(draft));
  return JSON.stringify(draft) !== start;
}
