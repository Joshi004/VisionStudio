import { Alert, List, Stack, Text } from "@mantine/core";

import type { BulkOutcome } from "../../api/deletion";

/** What a bulk delete did: the items deleted, and each one that was refused with the reason. */
export function BulkResultList({ outcomes }: { outcomes: BulkOutcome[] }) {
  const deleted = outcomes.filter((outcome) => outcome.error === null);
  const refused = outcomes.filter((outcome) => outcome.error !== null);
  return (
    <Stack gap="xs">
      {deleted.length > 0 && (
        <Alert color="green" title={`${deleted.length} deleted`}>
          <List size="sm">
            {deleted.map((outcome) => (
              <List.Item key={outcome.key}>{outcome.label}</List.Item>
            ))}
          </List>
        </Alert>
      )}
      {refused.length > 0 && (
        <Alert color="red" title={`${refused.length} not deleted`}>
          <List size="sm">
            {refused.map((outcome) => (
              <List.Item key={outcome.key}>
                {outcome.label}: <Text span size="sm">{outcome.error}</Text>
              </List.Item>
            ))}
          </List>
        </Alert>
      )}
    </Stack>
  );
}
