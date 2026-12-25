import type { MusicPlacementContent, PlacedSound } from "../../api/musicPlacement";
import { formatClockRange, formatClockTenths, formatSeconds } from "../../format";
import { useMusicTakeIndex, type HearTarget } from "./musicHearing";
import { JOIN_LABELS, KIND_COLORS, KIND_LABELS } from "./musicPlanView";
import { MusicTimeline, type TimelineBlock, type TimelineLane } from "./MusicTimeline";

type MusicPlacementStripProps = {
  projectId: number;
  content: MusicPlacementContent;
};

/**
 * The placed music against the story it was placed on (UX-022): the scenes, the speech and the
 * shot cuts, then the score, the ambience beds and the sounds at their exact seconds, as a
 * timeline with a playhead. A fade is drawn as a ramp at the end of a block, a join as a marker,
 * and a point that could not be placed well in red. Click a placed sound to hear the part of
 * its take the story uses, from where it sits.
 */
export function MusicPlacementStrip({ projectId, content }: MusicPlacementStripProps) {
  const { timeline, placements, joins, flags } = content;
  const index = useMusicTakeIndex(projectId);
  const rate = content.sample_rate;
  const total = Math.max(timeline.total_s, 1);

  const hearOf = (item: PlacedSound): HearTarget | null => {
    const known = index.byId.get(item.take_id);
    const url = known?.take.run?.url;
    if (!known || !url) return null;
    const sourceIn = item.source_in_sample / rate;
    return {
      key: `${item.item_id}:${item.take_id}`,
      label: `${item.cue_id.replace("cue_", "Cue ")} · ${KIND_LABELS[item.kind] ?? item.kind} · ${known.label}`,
      url,
      duration: known.take.run?.duration_s ?? null,
      storyStart: item.story_start_sample / rate,
      sourceIn,
      sourceOut: sourceIn + item.length_samples / rate,
    };
  };

  const placementBlock = (item: PlacedSound): TimelineBlock => {
    const start = item.story_start_sample / rate;
    const length = item.length_samples / rate;
    const share = (samples: number) => (item.length_samples > 0 ? samples / item.length_samples : 0);
    const flagged = item.start?.flagged || item.end?.flagged;
    return {
      key: item.item_id,
      start,
      end: start + Math.max(length, 0.05),
      color: flagged ? "red" : (KIND_COLORS[item.kind] ?? "gray"),
      title: `${item.item_id}: ${KIND_LABELS[item.kind] ?? item.kind}, ${formatClockRange(start, start + length, true)}. ${item.summary}`,
      text: item.cue_id.replace("cue_", ""),
      fadeIn: share(item.fade_in.samples),
      fadeOut: share(item.fade_out.samples),
      hear: hearOf(item),
    };
  };
  const ofLane = (lane: string) => placements.filter((item) => item.lane === lane).map(placementBlock);

  const lanes: TimelineLane[] = [
    {
      label: "Scenes",
      blocks: timeline.scenes.map((scene, position) => ({
        key: scene.ref,
        start: scene.start_s,
        end: scene.end_s,
        color: position % 2 === 0 ? "gray" : "dark",
        title: scene.title,
        text: scene.title,
      })),
    },
    {
      label: "Speech",
      blocks: timeline.speech.map((unit) => ({
        key: unit.ref,
        start: unit.start_s,
        end: unit.end_s,
        color: unit.kind === "narration" ? "grape" : "pink",
        title: `${unit.kind === "narration" ? "Narration" : "Dialogue"} ${unit.ref}`,
        opacity: 0.55,
      })),
    },
    {
      label: "Cuts",
      blocks: timeline.cuts_s.map((cut) => ({
        key: `cut-${cut}`,
        start: cut,
        end: cut + total * 0.002,
        color: "gray",
        title: `Shot cut at ${formatClockTenths(cut)}`,
      })),
    },
    { label: "Score", blocks: ofLane("score") },
    { label: "Beds", blocks: ofLane("bed") },
    { label: "Sounds", blocks: ofLane("sounds") },
    {
      label: "Joins",
      blocks: joins.map((join) => ({
        key: `${join.from_cue}-${join.to_cue}`,
        start: join.point_s - join.length_s / 2,
        end: join.point_s + join.length_s / 2,
        color: "indigo",
        title: `${JOIN_LABELS[join.type] ?? join.type} from ${join.from_cue} to ${join.to_cue} at ${formatClockTenths(join.point_s)}, ${formatSeconds(join.length_s, 2)} long${
          join.made_as !== join.type ? ` (made as ${JOIN_LABELS[join.made_as] ?? join.made_as})` : ""
        }`,
      })),
    },
    {
      label: "Flags",
      blocks: flags.map((flag, position) => ({
        key: `flag-${position}`,
        start: flag.second,
        end: flag.second + total * 0.003,
        color: "red",
        title: flag.message,
      })),
    },
  ];

  return <MusicTimeline lanes={lanes} total={timeline.total_s} label="Music placement timeline" />;
}
