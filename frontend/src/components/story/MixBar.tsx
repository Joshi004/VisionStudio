import { Box, Group, Progress, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { useMix } from "../../api/mixMeter";
import { tokens } from "../../ui/theme";

/** The colour of each slice. The graphics and footage colours match the lines in the story. */
const COLORS: Record<string, string> = {
  presenter: "gray",
  broll: "violet",
  footage: "orange",
  graphics: "yellow",
  evidence: "teal",
  unplanned: tokens.borderStrong,
};

/**
 * The mix meter: a rough share of the story's words for each kind of picture. It is an estimate
 * from the share of words, not exact screen time.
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

  return (
    <Stack gap={4}>
      <Progress.Root size="xl">
        {slices.map((slice) => (
          <Progress.Section
            key={slice.key}
            value={slice.percent}
            color={COLORS[slice.key] ?? "gray"}
            title={`${slice.label}: ${slice.percent}%`}
          />
        ))}
      </Progress.Root>
      <Group gap="md">
        {slices.map((slice) => (
          <Group key={slice.key} gap={6}>
            <Box
              w={10}
              h={10}
              style={{
                borderRadius: 2,
                background: `var(--mantine-color-${(COLORS[slice.key] ?? "gray").replace(".", "-")})`,
              }}
            />
            <Text size="xs">
              {slice.label}: {Math.round(slice.percent)}%
            </Text>
          </Group>
        ))}
      </Group>
      <Text size="xs" c="dimmed">
        Estimate from the share of words
        {scenes > 0 ? `; ${planned_scenes} of ${scenes} scenes have shots planned` : ""}.
        {undecided > 0 ? ` ${undecided} ${undecided === 1 ? "suggestion is" : "suggestions are"} not counted until you keep ${undecided === 1 ? "it" : "them"}.` : ""}
      </Text>
    </Stack>
  );
}
