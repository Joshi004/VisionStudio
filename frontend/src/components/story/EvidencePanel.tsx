import { Alert, Badge, Button, Group, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useImportEvidence,
  useWriteEvidenceBrief,
  type EvidenceImport,
  type EvidenceImportClaim,
} from "../../api/evidence";
import type { ProjectDetail } from "../../api/projects";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { StatusBadge, researchOutcome } from "../../ui/status";
import { countStates, isOpen } from "../../ui/review";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { evidenceState, useEvidenceItems } from "../review/evidence/evidenceItems";
import {
  OpenReviewButton,
  ResearchRoundSection,
  ReviewStatusLine,
  RoundBadge,
} from "../review/research/ResearchStepParts";

type EvidencePanelProps = {
  project: ProjectDetail;
};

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

/**
 * The Evidence step (UX-018): the review's status with **Open review** (each claim is decided on
 * the review screen), then the research round folded after it. A round's brief is written into
 * the files folder, the research is done outside the app (a skill in Cursor or Claude), and its
 * results are imported and checked here; the pipeline waits until "Review done".
 */
export function EvidencePanel({ project }: EvidencePanelProps) {
  const { items, state, review } = useEvidenceItems(project.id);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = state;
  const write = useWriteEvidenceBrief(project.id);
  const importResults = useImportEvidence(project.id);

  const round = data?.round ?? null;
  const job = data?.job ?? null;
  const importJob = data?.import_job ?? null;
  const latestImport = data?.latest_import ?? null;
  const off = data?.wanted === false;
  const counts = countStates(items.map(evidenceState));
  const firstOpen = items.find((item) => isOpen(evidenceState(item))) ?? items[0];
  const reviewing = latestImport !== null && items.length > 0;

  const writeButton = (
    <Button
      key="write"
      variant={!reviewing && !(round !== null && data?.can_import === true) ? "filled" : "default"}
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
        variant={!reviewing && data?.can_import === true ? "filled" : "default"}
        onClick={() => importResults.mutate()}
        loading={importResults.isPending}
        disabled={data?.can_import !== true}
      >
        {latestImport === null ? "Import evidence" : "Import again"}
      </Button>
    ) : null;
  const openReview = reviewing ? (
    <OpenReviewButton
      projectId={project.id}
      kind="evidence"
      open={counts.open}
      firstKey={firstOpen?.key ?? null}
      hint="Decide each claim's evidence with the keys"
    />
  ) : null;
  // The next thing to do leads: the review once results are in, else importing, else writing.
  const importFirst = importButton !== null && data?.can_import === true;
  const primary = openReview ?? (importFirst ? importButton : writeButton);
  const secondary = openReview !== null ? (
    <>
      {importButton}
      {writeButton}
    </>
  ) : importFirst ? (
    writeButton
  ) : (
    (importButton ?? undefined)
  );

  const notes: StepNote[] = [];
  if (job?.status === "failed") {
    notes.push({ tone: "warning", key: "brief", text: `The brief was not written: ${job.error ?? "the job failed."}` });
  }
  if (importJob?.status === "failed") {
    notes.push({ tone: "warning", key: "import", text: `The evidence was not imported: ${importJob.error ?? "the job failed."}` });
  }

  const roundBadges =
    round !== null ? (
      <Group gap={6} wrap="nowrap">
        <RoundBadge round={round} />
        {round.out_of_date && <StatusBadge status="out_of_date" label="New claims since this brief" />}
        {importJob !== null && importJob.status !== "succeeded" && importJob.status !== "failed" && <JobStatusBadge job={importJob} />}
        {job !== null && job.status !== "succeeded" && job.status !== "failed" && <JobStatusBadge job={job} />}
      </Group>
    ) : undefined;

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Evidence"
        help={stepHelp("evidence")}
        updatedAt={dataUpdatedAt}
        primary={off ? undefined : primary}
        secondary={off ? undefined : secondary}
        notes={notes}
        blocked={data?.wanted === true && data.awaiting === null ? data.blocked_reason : null}
      />

      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the evidence" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {review.isError && (
        <ErrorState
          size="sm"
          title="Could not load the review"
          error={review.error}
          onRetry={() => void review.refetch()}
          retrying={review.isRefetching}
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
          {data.awaiting !== null && (
            <Alert color="orange" title="Needs you">
              {data.awaiting}
            </Alert>
          )}

          {reviewing ? (
            <ReviewStatusLine
              counts={counts}
              noun={["claim", "claims"]}
              done={review.data?.done === true}
              extra={
                data.waiting_claims > 0 ? (
                  <StatusBadge status="waiting" label={`${data.waiting_claims} waiting for research`} />
                ) : undefined
              }
            />
          ) : (
            <Group gap="xs">
              <Badge variant="light">
                {data.claims_count} {data.claims_count === 1 ? "claim counts" : "claims count"}
              </Badge>
              {data.reviewed_claims > 0 && <StatusBadge status="reviewed" label={`${data.reviewed_claims} reviewed`} />}
              {data.waiting_claims > 0 && (
                <StatusBadge status="waiting" label={`${data.waiting_claims} waiting for research`} />
              )}
            </Group>
          )}

          {round !== null && (
            <ResearchRoundSection
              round={round}
              count={round.claims}
              noun={["claim", "claims"]}
              skill={data.skill}
              prompt={data.prompt}
              imported={latestImport !== null}
              importNote={
                data.can_import !== true && data.import_blocked_reason !== null
                  ? data.import_blocked_reason
                  : "When the agent has finished, import its results: every piece of evidence is checked, and the files that pass are copied into the app."
              }
              report={
                latestImport !== null
                  ? { label: `Import ${latestImport.version} report`, content: <ImportReport report={latestImport} /> }
                  : undefined
              }
              badges={roundBadges}
            />
          )}
        </>
      )}
    </Stack>
  );
}
