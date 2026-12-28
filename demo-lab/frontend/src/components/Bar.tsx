import { Box } from "@mantine/core";

/**
 * A thin bar under a number in a table, so a column can be compared at a glance. One colour for
 * every row: the row's name says whose it is, and the number is always written next to it.
 */
export function Bar({ value, max }: { value: number | null; max: number }) {
  const share = value === null || max <= 0 ? 0 : Math.min(1, Math.max(0, value / max));
  return (
    <Box h={6} mt={4} miw={80} aria-hidden>
      <Box
        h="100%"
        w={`${share * 100}%`}
        miw={value ? 2 : 0}
        bg="blue.6"
        style={{ borderRadius: "0 4px 4px 0" }}
      />
    </Box>
  );
}
