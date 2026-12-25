import { useEffect, useRef } from "react";

import { urlParam } from "../../ui/useUrlState";

/** The scene the address points at (`?scene=`): the Overview's matrix and the palette open it. */
export const SCENE_PARAM = urlParam.string();

/** Scrolls the row the address points at into view once the list is there. */
export function usePointedRow(pointed: string, ready: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pointed !== "" && ready) {
      ref.current?.scrollIntoView({ block: "center" });
    }
  }, [pointed, ready]);
  return ref;
}

/** The scenes whose title or description has every word of the search. */
export function matchScene(entry: { title: string; description: string; index: number }, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${entry.index} ${entry.title} ${entry.description}`.toLowerCase();
  return words.every((word) => text.includes(word));
}
