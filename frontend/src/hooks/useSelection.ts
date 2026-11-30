import { useState } from "react";

/**
 * The state of a "Select" mode on a list: whether the mode is on, and which ids are ticked.
 * Leaving the mode forgets the ticks.
 */
export function useSelection() {
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  function start() {
    setSelecting(true);
  }

  function stop() {
    setSelecting(false);
    setSelected(new Set());
  }

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  /** Ticks exactly these ids. */
  function set(ids: number[]) {
    setSelected(new Set(ids));
  }

  function clear() {
    setSelected(new Set());
  }

  return { selecting, selected, start, stop, toggle, set, clear };
}

export type Selection = ReturnType<typeof useSelection>;
