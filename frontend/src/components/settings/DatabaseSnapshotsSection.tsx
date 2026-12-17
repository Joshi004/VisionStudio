import { Alert, Button, Group, Loader, Text } from "@mantine/core";

import { useDbSnapshots, useMakeDbSnapshot } from "../../api/dbSnapshots";
import { describeError } from "../../api/errors";
import { formatBytes } from "../../format";
import { FormSection } from "../../ui/forms";
import { StatusBadge } from "../../ui/StatusBadge";
import { TimeAgo } from "../../ui/TimeAgo";

const ABOUT =
  "A compact, checked copy of the database, written to the `db-snapshots` folder of the files " +
  "folder on this Mac. One is made when the newest is a day old, and only the newest is kept. " +
  "The app keeps working while it is made. Restoring is a manual step described in the README.";

/** The "Backups" group of Settings: the database snapshot kept in the files folder (STOR-004). */
export function DatabaseSnapshotsSection() {
  const snapshots = useDbSnapshots();
  const make = useMakeDbSnapshot();
  const data = snapshots.data;

  let last;
  if (snapshots.isError) {
    last = (
      <Text c="red" size="sm">
        {describeError(snapshots.error)}
      </Text>
    );
  } else if (!data) {
    last = <Loader size="sm" />;
  } else if (data.running) {
    last = (
      <Group gap="xs">
        <Loader size="xs" />
        <Text size="sm">Making a snapshot…</Text>
      </Group>
    );
  } else if (data.last) {
    last = (
      <Group gap="sm" wrap="nowrap" align="center">
        <StatusBadge
          status={data.stale ? "warning" : "done"}
          label={data.stale ? "Over a day old" : "Up to date"}
        />
        <div>
          <Text size="sm" fw={500}>
            Last snapshot <TimeAgo time={data.last.made_at} c="inherit" />
          </Text>
          <Text size="xs" c="dimmed" ff="monospace">
            {data.last.name}, {formatBytes(data.last.size_bytes)}
          </Text>
        </div>
      </Group>
    );
  } else if (data.enabled) {
    last = <StatusBadge status="not_started" label="No snapshot yet" />;
  }

  return (
    <FormSection
      title="Database snapshot"
      description="A checked copy of the database, made once a day in the files folder."
      info={ABOUT}
      actions={
        <Button
          variant="default"
          onClick={() => make.mutate()}
          loading={make.isPending}
          disabled={!data?.enabled || data.running}
        >
          Make a snapshot now
        </Button>
      }
    >
      {last}

      {data && !data.enabled && data.problem && (
        <Alert color="orange" title="Snapshots are off">
          {data.problem}
        </Alert>
      )}

      {data?.last_error && (
        <Alert color="red" title="The last snapshot failed">
          {data.last_error}
        </Alert>
      )}

      {make.isError && (
        <Text c="red" size="sm">
          {describeError(make.error)}
        </Text>
      )}
    </FormSection>
  );
}
