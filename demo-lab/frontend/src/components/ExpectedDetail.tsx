import { Box, List, Text } from "@mantine/core";

import type { ExpectedOut } from "../api/suites";

/** Where an expected answer comes from: its CUAD column, the deadline's steps, the review note. */
export function ExpectedDetail({ entry }: { entry: ExpectedOut }) {
  return (
    <>
      {entry.sources.length > 0 && (
        <Box>
          <Text size="xs" fw={600} c="dimmed">
            Where the expected answer comes from
          </Text>
          {entry.sources.map((source, index) => (
            <Text key={index} size="xs" ff="monospace" style={{ wordBreak: "break-word" }}>
              {source.label} = "{source.raw}"
            </Text>
          ))}
        </Box>
      )}
      {entry.calculation && (
        <Box>
          <Text size="xs" fw={600} c="dimmed">
            How the deadline is worked out
          </Text>
          <List size="xs" spacing={2}>
            {entry.calculation.map((step, index) => (
              <List.Item key={index}>{step}</List.Item>
            ))}
          </List>
        </Box>
      )}
      {entry.review && (
        <Text size="xs">
          <Text span fw={600} size="xs">
            Review:{" "}
          </Text>
          {entry.review}
        </Text>
      )}
    </>
  );
}
