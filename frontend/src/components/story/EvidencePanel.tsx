import {
  Alert,
  Badge,
  Button,
  Code,
  CopyButton,
  Group,
  Stack,
  Text,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useEvidence,
  useImportEvidence,
  useWriteEvidenceBrief,
  type EvidenceImport,
  type EvidenceImportClaim,
  type EvidenceRound,
} from "../../api/evidence";
import type { ProjectDetail } from "../../api/projects";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { StatusBadge, researchOutcome, statusLabel, toStatus } from "../../ui/status";
import { TimeAgo } from "../../ui/TimeAgo";
import { EvidenceReview } from "./EvidenceReview";
import { Disclosure } from "../../ui/Disclosure";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";

type EvidencePanelProps = {
  project: ProjectDetail;
};

/** A research round's status, with what it waits for on hover. */
function RoundBadge({ round }: { round: EvidenceRound }) {
  const status = toStatus(round.status, "round");
  const detail =
    round.status === "brief_written"
      ? "The brief is written; the research has not come back yet."
      : round.status === "imported"
        ? "The results are imported; your review is next."
        : undefined;
  return (
    <StatusBadge
      status={status}
      label={`Round ${round.round_no}: ${statusLabel(status).toLowerCase()}`}
      detail={detail}
    />
  );
}

function claimStatusKey(claim: EvidenceImportClaim): string {
  return claim.status ?? claim.result_state;
}

/** One claim of the import report. Every text shown is plain text. */
function ImportClaimRow({ claim }: { claim: EvidenceImportClaim }) {
  const outcome = researchOutcome(claimStatusKey(claim));
  const refused = claim.items.filter((item) => !item.usable);
  const hasNotes =
    claim.problems.length > 0 ||
    claim.warnings.length > 0 ||
    refused.length > 0 ||
    claim.items.some((item) => item.warnings.length > 0);
  return (
    <Stack gap={2}>
      <Group gap="xs">
        <Text size="sm" fw={600}>
          {claim.claim_id}
        </Text>
        <StatusBadge status={outcome.status} label={outcome.label} />
        {claim.items.length > 0 && (
          <Text size="xs" c="dimmed">
            {claim.items.filter((item) => item.usable).length} of {claim.items.length} pieces usable
          </Text>
        )}
      </Group>
      {hasNotes && (
        <Stack gap={2} pl="md">
          {claim.problems.map((text) => (
            <Text key={`p-${text}`} size="xs" c="red">
              {text}
            </Text>
          ))}
          {refused.map((item) =>
            item.reasons
              .filter((text) => !claim.problems.includes(text))
              .map((text) => (
                <Text key={`r-${item.evidence_id}-${text}`} size="xs" c="red">
                  {item.evidence_id}: {text}
                </Text>
              )),
          )}
          {claim.warnings.map((text) => (
            <Text key={`w-${text}`} size="xs" c="orange">
              {text}
            </Text>
          ))}
          {claim.items.map((item) =>
            item.warnings.map((text) => (
              <Text key={`iw-${item.evidence_id}-${text}`} size="xs" c="orange">
                {item.evidence_id}: {text}
              </Text>
            )),
          )}
        </Stack>
      )}
    </Stack>
  );
}

function ImportReport({ report }: { report: EvidenceImport }) {
  return (
    <Stack gap="xs">
      <Group gap="xs">
        <Text size="sm" fw={600}>
          Import {report.version}
        </Text>
        {Object.entries(report.report.by_status).map(([key, count]) => {
          const outcome = researchOutcome(key);
          return <StatusBadge key={key} status={outcome.status} label={`${outcome.label}: ${count}`} />;
        })}
        <Text size="xs" c="dimmed">
          {report.report.usable_items} of {report.report.items} pieces of evidence usable
        </Text>
      </Group>
      {report.claims.map((claim) => (
        <ImportClaimRow key={claim.claim_id} claim={claim} />
      ))}
    </Stack>
  );
}

function CopyLine({ label, value }: { label: string; value: string }) {
  return (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
      {/* The text takes the room left; the button keeps its own width (it was clipped). */}
      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
        <Text size="xs" c="dimmed">
          {label}
        </Text>
        <Code block style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
          {value}
        </Code>
      </Stack>
      <CopyButton value={value}>
        {({ copied, copy }) => (
          <Button size="xs" variant="light" onClick={copy} style={{ flexShrink: 0 }}>
            {copied ? "Copied" : "Copy"}
          </Button>
        )}
      </CopyButton>
    </Group>
  );
}

/**
 * The research step of the evidence layer: write the brief of the claims into the files folder,
 * then do the research outside the app (a skill in Cursor or Claude). The results are then
 * imported and checked here, and reviewed claim by claim; the pipeline waits until "Review done".
 */
export function EvidencePanel({ project }: EvidencePanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useEvidence(
    project.id,
  );
  const write = useWriteEvidenceBrief(project.id);
  const importResults = useImportEvidence(project.id);

  const round = data?.round ?? null;
  const job = data?.job ?? null;
  const failed = job?.status === "failed";
  const importJob = data?.import_job ?? null;
  const importFailed = importJob?.status === "failed";
  const latestImport = data?.latest_import ?? null;
  const off = data?.wanted === false;

  const writeButton = (
    <Button
      key="write"
      variant={round !== null && data?.can_import === true ? "default" : "filled"}
      onClick={() => write.mutate()}
      loading={write.isPending}
      disabled={isLoading || isError || data?.can_write_brief !== true}
    >
      {round === null ? "Write the brief" : "Write a new round"}
    </Button>
  );
  const importButton =
    round !== null ? (
      <Button
        key="import"
        variant={data?.can_import === true ? "filled" : "default"}
        onClick={() => importResults.mutate()}
        loading={importResults.isPending}
        disabled={data?.can_import !== true}
      >
        {latestImport === null ? "Import evidence" : "Import"}
      </Button>
    ) : null;
  // The next thing to do leads: importing once a round's research can come in, else writing.
  const importFirst = importButton !== null && data?.can_import === true;

  const notes: StepNote[] = [];
  if (failed) {
    notes.push({ tone: "warning", key: "brief", text: `The brief was not written: ${job.error ?? "the job failed."}` });
  }
  if (importFailed) {
    notes.push({
      tone: "warning",
      key: "import",
      text: `The evidence was not imported: ${importJob.error ?? "the job failed."}`,
    });
  }

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Evidence"
        help={stepHelp("evidence")}
        updatedAt={dataUpdatedAt}
        primary={off ? undefined : importFirst ? importButton : writeButton}
        secondary={off ? undefined : importFirst ? writeButton : (importButton ?? undefined)}
        notes={notes}
        blocked={data?.wanted === true && data.awaiting === null ? data.blocked_reason : null}
      />

      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the evidence"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {off && (
        <OffNotice
          what="Evidence"
          description="Evidence is for a continuous explainer with evidence switched on, so this step is skipped."
          settingsTo={`/projects/${project.id}/settings`}
        />
      )}

      {data?.wanted === true && (
        <>
          <Group gap="xs">
            <Badge variant="light">
              {data.claims_count} {data.claims_count === 1 ? "claim counts" : "claims count"}
            </Badge>
            {data.reviewed_claims > 0 && (
              <StatusBadge status="reviewed" label={`${data.reviewed_claims} reviewed`} />
            )}
            {data.waiting_claims > 0 && (
              <StatusBadge status="waiting" label={`${data.waiting_claims} waiting for research`} />
            )}
            {round !== null && <RoundBadge round={round} />}
            {round?.out_of_date === true && (
              <StatusBadge status="out_of_date" label="New claims since this brief" />
            )}
            {importJob !== null && importJob.status !== "succeeded" && importJob.status !== "failed" && (
              <JobStatusBadge job={importJob} />
            )}
            {job !== null && job.status !== "succeeded" && job.status !== "failed" && (
              <JobStatusBadge job={job} />
            )}
          </Group>

          {data.awaiting !== null && (
            <Alert color="orange" title="Needs you">
              {data.awaiting}
            </Alert>
          )}

          {round !== null && (
            // The research round folds away once its results are in, so the review leads.
            <Disclosure
              key={latestImport === null ? "open" : "folded"}
              label={`Research round ${round.round_no}`}
              defaultOpened={latestImport === null}
            >
              <Stack gap="xs">
                <Text size="sm">
                  Round {round.round_no} carries {round.claims}{" "}
                  {round.claims === 1 ? "claim" : "claims"} and was written{" "}
                  <TimeAgo time={round.created_at} c="inherit" size="sm" />. Research happens
                  outside the app: paste the prompt into Cursor or Claude, in the round's folder.
                </Text>
                {round.host_folder !== null ? (
                  <CopyLine label="Folder (on your Mac)" value={round.host_folder} />
                ) : (
                  <Text size="sm">
                    The folder is <Code>{round.folder}</Code> inside the files folder. Set the
                    files folder through <Code>docker-compose.files.yml</Code> to see its path
                    on your Mac here.
                  </Text>
                )}
                <CopyLine label={`Prompt (skill: ${data.skill})`} value={data.prompt} />
                <Text size="xs" c="dimmed">
                  {data.can_import !== true && data.import_blocked_reason !== null
                    ? data.import_blocked_reason
                    : "When the agent has finished, import its results: every piece of evidence is checked, and the files that pass are copied into the app."}
                </Text>
              </Stack>
            </Disclosure>
          )}
          {latestImport !== null && <EvidenceReview projectId={project.id} />}
          {latestImport !== null && (
            <Disclosure label={`Import ${latestImport.version} report`}>
              <ImportReport report={latestImport} />
            </Disclosure>
          )}
        </>
      )}
    </Stack>
  );
}
