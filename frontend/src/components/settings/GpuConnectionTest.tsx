import { Anchor, Button, Group, Paper, Skeleton, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import { describeError } from "../../api/errors";
import { REMOTE_SERVER_SETTINGS } from "../shell/systemStatus";
import { TimeAgo } from "../../ui/TimeAgo";
import { SectionHeader } from "../../ui/PageHeader";
import { StatusBadge, StatusIcon } from "../../ui/StatusBadge";
import { ICON_SIZE, Icons } from "../../ui/icons";
import type { StatusKey } from "../../ui/status";
import {
  useGpuConnection,
  useTestGpuConnection,
  type ConnectionTest,
  type ConnectionTestResult,
} from "../../api/gpu";

const CONNECTION_HELP =
  "**Test connection** calls the health endpoint of the remote server address saved in Settings, " +
  "then checks the server's API against the version you approved. Nothing else in the app calls " +
  "the server while a page loads, so this is the way to see whether it answers now.";

function Outcome({ result }: { result: ConnectionTest }) {
  let badge;
  if (result.reachable) {
    badge = <StatusBadge status="done" label={`Answering in ${result.elapsed_ms} ms`} />;
  } else if (result.busy) {
    badge = <StatusBadge status="warning" label="Busy, not down" />;
  } else {
    badge = <StatusBadge status="problem" label="Not answering" />;
  }
  const reason = !result.reachable ? (result.error ?? "No reason given.") : null;
  return (
    <Stack gap={4}>
      <Group gap="xs">
        {badge}
        {result.reachable && result.default_partition && (
          <Text size="sm" c="dimmed">
            Default partition {result.default_partition}
          </Text>
        )}
      </Group>
      {reason && <Text size="sm">{reason}</Text>}
      <Text size="xs" c="dimmed" style={{ overflowWrap: "anywhere" }}>
        Called {result.called_url} <TimeAgo time={result.checked_at} size="xs" c="inherit" />
      </Text>
    </Stack>
  );
}

/** One line about the API check that ran together with the test. */
function ContractLine({ contract }: { contract: ConnectionTestResult["contract"] }) {
  let status: StatusKey;
  let text: string;
  if (contract === null) {
    status = "off";
    text = "API check skipped: the server did not answer the health check.";
  } else {
    switch (contract.status) {
      case "ok":
        status = "done";
        text = "API unchanged: it matches the approved version.";
        break;
      case "changed": {
        const names = contract.sources
          .filter((item) => item.status === "changed" || item.status === "unreadable")
          .map((item) => item.name);
        status = "warning";
        text = `API changed (${names.join(", ")}). Review it under Remote server API below.`;
        break;
      }
      case "not_approved":
        status = "needs_you";
        text = "API not approved yet. Approve it under Remote server API below.";
        break;
      default: {
        const reason = contract.sources.find((item) => item.status === "unreachable")?.message;
        status = "problem";
        text = `The API could not be fetched${reason ? `: ${reason}` : "."}`;
      }
    }
  }
  return (
    <Group gap={6} wrap="nowrap" align="flex-start">
      <span style={{ display: "inline-flex", paddingTop: 3 }}>
        <StatusIcon status={status} />
      </span>
      <Text size="sm">{text}</Text>
    </Group>
  );
}

/** The remote server connection test (System, UX-027): the last result and **Test connection**. */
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
      <Stack gap={6}>
        <Skeleton h={20} w={180} radius="sm" />
        <Skeleton h={10} w="60%" radius="sm" />
      </Stack>
    );
  } else if (connection.data?.last_test) {
    status = <Outcome result={connection.data.last_test} />;
  } else {
    status = <StatusBadge status="not_started" label="Not tested yet for this address" />;
  }

  return (
    <Stack gap="sm">
      <SectionHeader
        title="Remote server connection"
        description={
          <>
            Whether the remote server answers at the address saved in{" "}
            <Anchor component={Link} to={REMOTE_SERVER_SETTINGS} size="sm">
              Settings
            </Anchor>
            .
          </>
        }
        info={CONNECTION_HELP}
        actions={
          <Button
            variant="default"
            onClick={() => test.mutate()}
            loading={test.isPending}
            leftSection={<Icons.remoteServer size={ICON_SIZE.button} />}
          >
            Test connection
          </Button>
        }
      />
      <Paper withBorder p="md">
        <Stack gap="sm">
          {status}
          {test.data && <ContractLine contract={test.data.contract} />}
          {test.isError && (
            <Text c="red" size="sm">
              The test could not run: {describeError(test.error)}
            </Text>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
