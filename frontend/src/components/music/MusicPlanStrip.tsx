import type { MusicPlanCue, MusicPlanTimeline } from "../../api/musicPlan";
import { formatClock, formatClockRange } from "../../format";
import { useMusicTakeIndex, type HearTarget } from "./musicHearing";
import { KIND_COLORS, KIND_LABELS, cueSpan } from "./musicPlanView";
import { MusicTimeline, type TimelineBlock, type TimelineLane } from "./MusicTimeline";

type MusicPlanStripProps = {
  projectId: number;
  /** The version shown: its cues are heard only when the takes were made for it. */
  version: number;
  timeline: MusicPlanTimeline;
  cues: MusicPlanCue[];
};

/**
 * The whole story as a timeline (UX-022): the scenes, the narration and dialogue, and the plan's
 * cues in lanes (score, ambience beds, point sounds and hits, silence). Hover a block for what it
 * is; click a cue that has a take to hear it from where it starts, with the playhead running
 * along the story. Positions are the nominal seconds of the anchors; exact points come later.
 */
export function MusicPlanStrip({ projectId, version, timeline, cues }: MusicPlanStripProps) {
  const index = useMusicTakeIndex(projectId);
  const total = Math.max(timeline.total_s, 1);

  const hearOf = (cue: MusicPlanCue): HearTarget | null => {
    if (index.planVersion !== version) return null;
    const known = index.inUse.get(cue.id);
    const url = known?.take.run?.url;
    if (!known || !url) return null;
    const { start, end } = cueSpan(cue);
    return {
      key: `${cue.id}:${known.take.id}`,
      label: `${cue.id.replace("cue_", "Cue ")} · ${KIND_LABELS[cue.kind] ?? cue.kind} · ${known.label}`,
      url,
      duration: known.take.run?.duration_s ?? null,
      storyStart: start,
      sourceIn: 0,
      sourceOut: cue.at ? null : Math.max(end - start, 0.5),
    };
  };

  const cueBlocks = (kinds: string[]): TimelineBlock[] =>
    cues
      .filter((cue) => kinds.includes(cue.kind))
      .map((cue) => {
        const { start, end } = cueSpan(cue);
        return {
          key: cue.id,
          // A point sound or hit is drawn as a thin bar.
          start,
          end: cue.at ? start + total * 0.004 : end,
          color: KIND_COLORS[cue.kind] ?? "gray",
          title: `${cue.id}: ${KIND_LABELS[cue.kind] ?? cue.kind}, ${cue.at ? formatClock(start) : formatClockRange(start, end)}. ${cue.summary}`,
          text: cue.id.replace("cue_", ""),
          hear: cue.kind === "silence" ? null : hearOf(cue),
        };
      });

  const lanes: TimelineLane[] = [
    {
      label: "Scenes",
      blocks: timeline.scenes.map((scene, position) => ({
        key: scene.ref,
        start: scene.start_s,
        end: scene.end_s,
        color: position % 2 === 0 ? "gray" : "dark",
        title: scene.mood ? `${scene.title} (${scene.mood.start}, then ${scene.mood.middle}, then ${scene.mood.end})` : scene.title,
        text: scene.title,
      })),
    },
    {
      label: "Speech",
      blocks: timeline.units.map((unit) => ({
        key: unit.ref,
        start: unit.start_s,
        end: unit.end_s,
        color: unit.kind === "narration" ? "grape" : "pink",
        title: `${unit.speaker ?? "Narration"}${unit.off_screen ? " (off screen)" : ""}: ${unit.text}`,
        opacity: 0.55,
      })),
    },
    { label: "Score", blocks: cueBlocks(["score"]) },
    { label: "Beds", blocks: cueBlocks(["bed"]) },
    { label: "Sounds", blocks: cueBlocks(["point", "hit"]) },
    { label: "Silence", blocks: cueBlocks(["silence"]) },
  ];

  return <MusicTimeline lanes={lanes} total={timeline.total_s} label="Music plan timeline" />;
}
