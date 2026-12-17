import { useMemo } from "react";

import { useMusicTakes, type MusicTake } from "../../api/musicTakes";

/** A take to hear from a timeline: its file, and where in it the story's part starts and ends. */
export type HearTarget = {
  key: string;
  /** "Cue 3 · Score · Wording 2". */
  label: string;
  url: string;
  duration: number | null;
  /** The story second the heard part starts at (for the playhead). */
  storyStart: number;
  /** The second in the file to start from, and where to stop (null: the end). */
  sourceIn: number;
  sourceOut: number | null;
};

type KnownTake = { take: MusicTake; cueId: string; label: string };

function takeName(take: MusicTake): string {
  return take.wording !== null ? `Wording ${take.wording}` : "Rewritten prompt";
}

/**
 * Every music take of the project by id, and the take in use of each cue, for hearing a cue from
 * the plan's or the placement's timeline (UX-022). Only takes with a recording are listed.
 */
export function useMusicTakeIndex(projectId: number) {
  const takes = useMusicTakes(projectId);
  return useMemo(() => {
    const byId = new Map<number, KnownTake>();
    const inUse = new Map<string, KnownTake>();
    for (const item of takes.data?.items ?? []) {
      for (const take of item.takes) {
        if (take.run?.url == null) continue;
        const known = { take, cueId: item.cue_id, label: takeName(take) };
        byId.set(take.id, known);
        if (take.id === item.selected_take_id && !inUse.has(item.cue_id)) inUse.set(item.cue_id, known);
      }
    }
    return { byId, inUse, planVersion: takes.data?.plan_version ?? null };
  }, [takes.data]);
}
