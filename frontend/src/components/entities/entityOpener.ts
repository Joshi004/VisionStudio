import { useCallback } from "react";

import { useInspector } from "../board/useInspector";

/** The two kinds of card the inspector shows for the cast of a project. */
export type EntityKind = "character" | "environment";

/** The tabs of a card, in the address (`?item=character:mira&tab=looks`). */
export type CharacterTab = "overview" | "definition" | "looks" | "details";
export type EnvironmentTab = "overview" | "views" | "states" | "definition" | "details";

/** The inspector's address of a character or place, by its id in the story. */
export function entityItem(kind: EntityKind, id: string): string {
  return `${kind}:${id}`;
}

/**
 * Opens the card of a character or place in the project's inspector
 * (`?item=character:<id>&tab=…`), where Back closes it.
 */
export function useEntityOpener(kind: EntityKind) {
  const inspector = useInspector();
  const open = useCallback(
    (id: string, tab?: string) => inspector.open(entityItem(kind, id), tab),
    [inspector, kind],
  );
  return {
    open,
    /** The card the inspector shows now. */
    isActive: (id: string) => inspector.item === entityItem(kind, id),
  };
}
