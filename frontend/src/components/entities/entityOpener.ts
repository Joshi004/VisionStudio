import { useCallback, useState } from "react";
import { useMatches } from "react-router";

import { useInspector } from "../board/useInspector";
import { routeHandle } from "../shell/routeHandle";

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
 * Opens the card of a character or place. In the project's workspace it opens in the inspector
 * (`?item=character:<id>&tab=…`), where Back closes it. Elsewhere (the classic view has no
 * inspector) the row unfolds the card under itself; opening it again folds it.
 */
export function useEntityOpener(kind: EntityKind) {
  const inspector = useInspector();
  const matches = useMatches();
  const inWorkspace = matches.some((match) => routeHandle(match).width === "workspace");
  const [inline, setInline] = useState<string | null>(null);

  const open = useCallback(
    (id: string, tab?: string) => {
      if (inWorkspace) {
        inspector.open(entityItem(kind, id), tab);
      } else {
        setInline((current) => (current === id ? null : id));
      }
    },
    [inWorkspace, inspector, kind],
  );

  return {
    /** True inside the project's workspace, where the inspector shows the card. */
    inWorkspace,
    open,
    /** The card shown now: in the inspector, or unfolded under its row. */
    isActive: (id: string) => (inWorkspace ? inspector.item === entityItem(kind, id) : inline === id),
    /** Outside the workspace, the id whose card is unfolded under its row. */
    inline: inWorkspace ? null : inline,
  };
}
