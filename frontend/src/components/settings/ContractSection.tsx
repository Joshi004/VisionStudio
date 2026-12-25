import {
  Accordion,
  Alert,
  Badge,
  Button,
  Code,
  Group,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

import {
  useApproveContract,
  useContract,
  type ApproveResponse,
  type ContractSourceOverview,
} from "../../api/gpu";
import { formatDateTime, shortFingerprint } from "../../format";
import { ApiOperations } from "./ApiOperations";
import { ContractDiff } from "./ContractDiff";
import { ContractSourcesEditor } from "./ContractSourcesEditor";
import { Disclosure } from "../../ui/Disclosure";
import { ErrorState } from "../../ui/ErrorState";
import { SkeletonRows } from "../../ui/Skeletons";
import { StatusBadge } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { SectionHeader } from "../../ui/PageHeader";

const BASE_LABELS = { gpu: "Remote server", transcription: "Transcription" } as const;

const OUTCOME_LABELS: Record<ApproveResponse["sources"][number]["outcome"], string> = {
  approved: "Approved",
  unchanged: "Already approved",
  unstable: "Changes by itself",
  changed_again: "Changed again",
  unreachable: "Unreachable",
  unreadable: "Cannot be read",
};

function SourceStatusBadge({ source }: { source: ContractSourceOverview }) {
  if (!source.approved) {
    return <StatusBadge status="needs_you" label="Not approved" />;
  }
  switch (source.last_check?.status) {
    case "ok":
      return <StatusBadge status="done" label="Unchanged" />;
    case "changed":
      return <StatusBadge status="changed" label="Changed" detail="Changed since you approved it." />;
    case "unreadable":
      return <StatusBadge status="failed" label="Cannot be read" />;
    case "unreachable":
      return <StatusBadge status="failed" label="Unreachable" />;
    default:
      return <StatusBadge status="done" label="Approved" />;
  }
}

function SourceCard({ source }: { source: ContractSourceOverview }) {
  const { approved, pending, last_check: check } = source;
  const showCheckMessage = check && check.status !== "ok" && check.message && !pending;

  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Group gap="xs">
          <Text fw={600}>{source.name}</Text>
          <Badge variant="outline" color="gray">
            {BASE_LABELS[source.base]}
          </Badge>
          <SourceStatusBadge source={source} />
        </Group>
        <Text size="xs" c="dimmed">
          Will call: {source.called_url}
        </Text>

        {approved ? (
          <Text size="sm">
            Version {approved.api_version ?? "unknown"} · fingerprint{" "}
            <Code title={approved.fingerprint}>{shortFingerprint(approved.fingerprint)}</Code> ·
            approved{" "}
            <TimeAgo time={approved.approved_at} size="sm" c="inherit" fallback="at an unknown time" />
            {approved.operation_count !== null ? ` · ${approved.operation_count} operations` : ""}
          </Text>
        ) : (
          <Text size="sm" c="dimmed">
            Nothing approved yet.
          </Text>
        )}

        {showCheckMessage && (
          <Text size="sm" c={check.status === "not_approved" ? "dimmed" : "red"}>
            Last check: {check.message}
          </Text>
        )}

        {pending && (
          <Alert
            color="yellow"
            title={`Changed: version ${pending.api_version ?? "unknown"}, found ${formatDateTime(
              pending.fetched_at,
            )}`}
          >
            <Stack gap="sm">
              <Text size="xs">
                Approved{" "}
                <Code title={approved?.fingerprint}>
                  {approved ? shortFingerprint(approved.fingerprint) : "none"}
                </Code>{" "}
                now{" "}
                <Code title={pending.fingerprint}>{shortFingerprint(pending.fingerprint)}</Code>
              </Text>
              <ContractDiff diff={pending.diff} />
            </Stack>
          </Alert>
        )}

        {approved && approved.tags.length > 0 && (
          <Disclosure
            label="Operations"
            count={approved.operation_count ?? approved.tags.reduce((sum, tag) => sum + tag.operations.length, 0)}
          >
            <ApiOperations tags={approved.tags} />
          </Disclosure>
        )}
      </Stack>
    </Paper>
  );
}

function ApproveOutcome({ result }: { result: ApproveResponse }) {
  return (
    <Alert
      color={result.approved ? "green" : "yellow"}
      title={result.approved ? "Approved" : "Nothing was approved"}
    >
      <Stack gap="xs">
        {!result.approved && (
          <Text size="sm">
            Approval is all or nothing: every source must answer the same twice, so none of these
            was recorded.
          </Text>
        )}
        {result.sources.map((item) => (
          <Stack key={item.name} gap={2}>
            <Text size="sm">
              <b>{item.name}</b>: {OUTCOME_LABELS[item.outcome]}
              {item.message ? `. ${item.message}` : ""}
            </Text>
            {item.diff && <ContractDiff diff={item.diff} />}
          </Stack>
        ))}
      </Stack>
    </Alert>
  );
}

const CONTRACT_HELP =
  "The app records your remote server's API (its guide and its OpenAPI spec). Once you approve it, " +
  "any difference blocks new remote server jobs until you review and approve the change.";

/** The last API check's outcome, in words. */
const CHECK_WORDS: Record<string, string> = {
  ok: "unchanged",
  changed: "changed",
  not_approved: "not approved yet",
  unreachable: "could not be fetched",
  unreadable: "could not be read",
};

/**
 * The approved remote server API, any change waiting for review, and the editor for its sources.
 * On System (UX-027).
 */
export function ContractSection() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useContract();
  const approve = useApproveContract();

  let body;
  if (isLoading) {
    body = <SkeletonRows count={4} />;
  } else if (isError || !data) {
    body = (
      <ErrorState
        size="sm"
        title="Could not load the recorded remote server API"
        error={error}
        onRetry={refetch}
        retrying={isRefetching}
      />
    );
  } else {
    const anyNotApproved = data.sources.some((item) => item.approved === null);
    const pendingFingerprints = data.sources.flatMap((item) =>
      item.pending ? [[item.name, item.pending.fingerprint] as const] : [],
    );
    const buttonLabel = anyNotApproved
      ? "Capture and approve"
      : pendingFingerprints.length > 0
        ? "Approve this change"
        : null;

    body = (
      <Stack gap="sm">
        {data.sources.every((item) => item.approved === null) && (
          <Text size="sm" c="dimmed">
            Nothing approved yet.
          </Text>
        )}

        {data.sources.map((item) => (
          <SourceCard key={item.name} source={item} />
        ))}

        {buttonLabel && (
          <Group gap="sm">
            <Button
              onClick={() => approve.mutate(Object.fromEntries(pendingFingerprints))}
              loading={approve.isPending}
            >
              {buttonLabel}
            </Button>
            <Text size="xs" c="dimmed">
              Takes a few seconds: each source is fetched twice, a few seconds apart.
            </Text>
          </Group>
        )}

        {approve.data && <ApproveOutcome result={approve.data} />}

        <Accordion variant="contained" radius="md">
          <Accordion.Item value="sources">
            <Accordion.Control>
              Sources ({data.sources_setting.sources.length}
              {data.sources_setting.source === "saved" ? ", edited" : ", defaults"})
            </Accordion.Control>
            <Accordion.Panel>
              <ContractSourcesEditor
                key={JSON.stringify(data.sources_setting)}
                saved={data.sources_setting}
              />
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      </Stack>
    );
  }

  const lastCheck = data?.last_check ? (
    <>
      Last checked{" "}
      <TimeAgo time={data.last_check.checked_at} size="sm" c="inherit" />:{" "}
      {CHECK_WORDS[data.last_check.status] ?? data.last_check.status.replace("_", " ")}.
    </>
  ) : data ? (
    "Not checked yet for these addresses."
  ) : null;

  return (
    <Stack gap="sm">
      <SectionHeader
        title="Remote server API"
        description={lastCheck}
        info={CONTRACT_HELP}
      />
      <Paper withBorder p="md">
        {body}
      </Paper>
    </Stack>
  );
}
