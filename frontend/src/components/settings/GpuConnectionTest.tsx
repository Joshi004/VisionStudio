import { Button, Group, Paper, Stack, Text } from "@mantine/core";

import { describeError } from "../../api/errors";
import { TimeAgo } from "../../ui/TimeAgo";
import {
  useGpuConnection,
  useTestGpuConnection,
  type ConnectionTest,
  type ConnectionTestResult,
} from "../../api/gpu";

function Outcome({ result }: { result: ConnectionTest }) {
  return (
    <Stack gap={2}>
      {result.reachable ? (
        <Text c="green" fw={500}>
          Reachable in {result.elapsed_ms} ms
          {result.default_partition ? ` · default partition ${result.default_partition}` : ""}
        </Text>
      ) : result.busy ? (
        <Text c="orange" fw={500}>
          Busy, not down: {result.error ?? "no reason given"}
        </Text>
      ) : (
        <Text c="red" fw={500}>
          Unreachable: {result.error ?? "no reason given"}
        </Text>
      )}
      <Text size="xs" c="dimmed">
        Called {result.called_url}{" "}
        <TimeAgo time={result.checked_at} size="xs" c="inherit" />
      </Text>
    </Stack>
  );
}

/** One line about the API check that ran together with the test. */
function ContractLine({ contract }: { contract: ConnectionTestResult["contract"] }) {
  if (contract === null) {
    return (
      <Text size="sm" c="dimmed">
        API check skipped: the server did not answer the health check.
      </Text>
    );
  }

  switch (contract.status) {
    case "ok":
      return (
        <Text size="sm" c="green">
          API unchanged: it matches the approved version.
        </Text>
      );
    case "changed": {
      const names = contract.sources
        .filter((item) => item.status === "changed" || item.status === "unreadable")
        .map((item) => item.name);
      return (
        <Text size="sm" c="orange">
          API changed ({names.join(", ")}). Review it under remote server API below.
        </Text>
      );
    }
    case "not_approved":
      return (
        <Text size="sm" c="blue">
          API not approved yet. Approve it under remote server API below.
        </Text>
      );
    case "unreachable": {
      const reason = contract.sources.find((item) => item.status === "unreachable")?.message;
      return (
        <Text size="sm" c="red">
          The API could not be fetched{reason ? `: ${reason}` : "."}
        </Text>
      );
    }
  }
}

export function GpuConnectionTest() {
  const connection = useGpuConnection();
  const test = useTestGpuConnection();

  let status;
  if (connection.isError) {
    status = (
      <Text c="red" size="sm">
        Could not load the last test result: {describeError(connection.error)}
      </Text>
    );
  } else if (connection.isLoading) {
    status = (
      <Text c="dimmed" size="sm">
        Loading the last test result…
      </Text>
    );
  } else if (connection.data?.last_test) {
    status = <Outcome result={connection.data.last_test} />;
  } else {
    status = (
      <Text c="dimmed" size="sm">
        Not tested yet for this address.
      </Text>
    );
  }

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Text fw={600}>Remote server connection</Text>
            <Text size="sm" c="dimmed">
              Tests the saved remote server URL by calling its health endpoint, then checks its API
              against the approved version. Nothing else in the app calls the server while a page
              loads.
            </Text>
          </Stack>
          <Button onClick={() => test.mutate()} loading={test.isPending}>
            Test connection
          </Button>
        </Group>

        {status}

        {test.data && <ContractLine contract={test.data.contract} />}

        {test.isError && (
          <Text c="red" size="sm">
            Could not run the test: {describeError(test.error)}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
