import { Alert, Card, Grid, Group, Progress, Stack, Table, Text } from "@mantine/core";

import type { RunDetail } from "../../api/runs";
import { count, money, plural } from "../../format";
import { ATTEMPT_STATUSES, outcomeLabel } from "../../status";

/** How far a run is, by model, and what it has spent against its cap. */
export function ProgressCard({ run }: { run: RunDetail }) {
  const { progress } = run;
  const errors = Object.entries(progress.errors_by_kind);
  const failed = progress.counts.failed ?? 0;
  const spentShare = progress.cap_usd > 0 ? (progress.spend_usd / progress.cap_usd) * 100 : 0;

  return (
    <Card withBorder>
      <Grid gap="xl">
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Stack gap="md">
            {progress.stop_message && run.status !== "running" && (
              <Alert color="orange">{progress.stop_message}</Alert>
            )}
            <div>
              <Group justify="space-between">
                <Text size="sm" fw={500}>
                  Calls
                </Text>
                <Text size="sm">
                  {count(progress.finished)} of {count(progress.attempts)} finished
                  {progress.in_flight > 0 && `, ${progress.in_flight} in flight`}
                </Text>
              </Group>
              <Progress
                mt={4}
                aria-label="Calls finished"
                value={progress.attempts ? (progress.finished / progress.attempts) * 100 : 0}
                animated={progress.in_flight > 0}
              />
            </div>
            <div>
              <Group justify="space-between">
                <Text size="sm" fw={500}>
                  Spent
                </Text>
                <Text size="sm">
                  {money(progress.spend_usd)} of the {money(progress.cap_usd)} cap
                </Text>
              </Group>
              <Progress
                mt={4}
                aria-label="Spent of the cap"
                value={Math.min(100, spentShare)}
                color={spentShare >= 90 ? "orange" : undefined}
              />
              <Text size="xs" c="dimmed" mt={4}>
                {progress.estimate_usd !== null && `Estimated ${money(progress.estimate_usd)}. `}
                {progress.spend_usd > progress.cap_usd &&
                  "The spend passed the cap because the calls already in flight were allowed to finish. "}
                {progress.possibly_billed_usd > 0 &&
                  `Up to ${money(progress.possibly_billed_usd)} more may have been billed for calls that were cut off or interrupted.`}
              </Text>
            </div>
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Table.ScrollContainer minWidth={420}>
            <Table fz="sm" verticalSpacing={4}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Model</Table.Th>
                  {ATTEMPT_STATUSES.map((status) => (
                    <Table.Th key={status.key} ta="right">
                      {status.label}
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {progress.targets.map((target) => (
                  <Table.Tr key={target.model}>
                    <Table.Td>{target.label}</Table.Td>
                    {ATTEMPT_STATUSES.map((status) => {
                      const n = target.counts[status.key] ?? 0;
                      return (
                        <Table.Td key={status.key} ta="right" c={n === 0 ? "dimmed" : undefined}>
                          {count(n)}
                        </Table.Td>
                      );
                    })}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {errors.length > 0 && (
            <Text size="sm" mt="sm">
              Tries that did not end in an answer:{" "}
              {errors.map(([kind, n]) => `${outcomeLabel(kind)} (${n})`).join(", ")}.
              {failed > 0
                ? ` ${plural(failed, "call")} failed for good.`
                : " Each was sent again."}
            </Text>
          )}
        </Grid.Col>
      </Grid>
    </Card>
  );
}
