import { Progress, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { useMix } from "../../api/mixMeter";
import { InfoHint } from "../../ui/InfoHint";
import { tokens } from "../../ui/theme";
import classes from "./markup/markup.module.css";

/** The colour of each slice. The graphics and footage colours match the lines in the story. */
const COLORS: Record<string, string> = {
  presenter: "gray",
  broll: "violet",
  footage: "orange",
  graphics: "yellow",
  evidence: "teal",
  unplanned: tokens.borderStrong,
};

function swatchColour(key: string): string {
  const colour = COLORS[key] ?? "gray";
  return colour.startsWith("var(") ? colour : `var(--mantine-color-${colour}-filled)`;
}

/**
 * The mix meter, on one line: a rough share of the story's words for each kind of picture. It is
 * an estimate from the share of words, not exact screen time (the ⓘ says so).
 */
export function MixBar({ projectId }: { projectId: number }) {
  const mix = useMix(projectId);

  if (mix.isError) {
    return (
      <Text size="xs" c="red">
        {describeError(mix.error)}
      </Text>
    );
  }
  if (!mix.data || mix.data.blocked_reason !== null || mix.data.slices.length === 0) {
    return null;
  }
  const { slices, undecided, planned_scenes, scenes } = mix.data;
  const about = [
    "An estimate from the share of words, not exact screen time.",
    scenes > 0 ? `${planned_scenes} of ${scenes} scenes have shots planned.` : "",
    undecided > 0
      ? `${undecided} ${undecided === 1 ? "suggestion is" : "suggestions are"} not counted until you keep ${undecided === 1 ? "it" : "them"}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes.mix}>
      <span className={classes.stripLabel}>Mix</span>
      <Progress.Root size="sm" className={classes.mixBar} aria-label="The mix of pictures">
        {slices.map((slice) => (
          <Progress.Section
            key={slice.key}
            value={slice.percent}
            color={COLORS[slice.key] ?? "gray"}
            title={`${slice.label}: ${slice.percent}%`}
          />
        ))}
      </Progress.Root>
      <span className={classes.mixLegend}>
        {slices.map((slice) => (
          <span key={slice.key}>
            <span className={classes.swatch} style={{ background: swatchColour(slice.key) }} aria-hidden />
            {slice.label} {Math.round(slice.percent)}%
          </span>
        ))}
      </span>
      <InfoHint label="About the mix">{about}</InfoHint>
    </div>
  );
}
