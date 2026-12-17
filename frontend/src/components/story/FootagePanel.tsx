import { Alert, Badge, Button, Group, Menu, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useContinueWithoutFootage,
  useImportFootage,
  useUndoNoFootage,
  useWriteFootageBrief,
  type FootageImport,
  type FootageImportMark,
  type FootageMarkState,
} from "../../api/footage";
import type { ProjectDetail } from "../../api/projects";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { StatusBadge, researchOutcome, toStatus } from "../../ui/status";
import { Disclosure } from "../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { countStates, isOpen } from "../../ui/review";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, PanelHeader, type StepNote } from "../../ui/step";
import { stepHelp } from "../../help";
import { footageState, useFootageItems } from "../review/footage/footageItems";
import {
  OpenReviewButton,
  ResearchRoundSection,
  ReviewStatusLine,
  RoundBadge,
} from "../review/research/ResearchStepParts";

type FootagePanelProps = {
  project: ProjectDetail;
};

/** Where one footage mark stands: the owner's own file, reviewed, none wanted, or waiting. */
function MarkStateBadge({ state }: { state: FootageMarkState["state"] }) {
  const status = toStatus(state, "footageMark");
  if (state === "owner_file") {
    return <StatusBadge status={status} label="Your file" />;
  }
  if (state === "no_footage") {
    return <StatusBadge status={status} label="No footage here" />;
  }
  if (state === "waiting") {
    return <StatusBadge status={status} detail="Waits for the research." />;
  }
  return <StatusBadge status={status} />;
}

function markStatusKey(mark: FootageImportMark): string {
  return mark.status ?? mark.result_state;
}

/** One mark of the import report. Every text shown is plain text. */
function ImportMarkRow({ mark }: { mark: FootageImportMark }) {
  const outcome = researchOutcome(markStatusKey(mark));
  const refused = mark.items.filter((item) => !item.usable);
  const hasNotes =
    mark.problems.length > 0 ||
    mark.warnings.length > 0 ||
    refused.length > 0 ||
    mark.items.some((item) => item.warnings.length > 0);
  return (
    <Stack gap={2}>
      <Group gap="xs">
        <Text size="sm" fw={600}>
          {mark.mark_id}
        </Text>
        <StatusBadge status={outcome.status} label={outcome.label} />
        {mark.items.length > 0 && (
          <Text size="xs" c="dimmed">
            {mark.items.filter((item) => item.usable).length} of {mark.items.length} pieces usable
          </Text>
        )}
      </Group>
      {hasNotes && (
        <Stack gap={2} pl="md">
          {mark.problems.map((text) => (
            <Text key={`p-${text}`} size="xs" c="red">
              {text}
            </Text>
          ))}
          {refused.map((item) =>
            item.reasons
              .filter((text) => !mark.problems.includes(text))
              .map((text) => (
                <Text key={`r-${item.piece_id}-${text}`} size="xs" c="red">
                  {item.piece_id}: {text}
                </Text>
              )),
          )}
          {mark.warnings.map((text) => (
            <Text key={`w-${text}`} size="xs" c="orange">
              {text}
            </Text>
          ))}
          {mark.items.map((item) =>
            item.warnings.map((text) => (
              <Text key={`iw-${item.piece_id}-${text}`} size="xs" c="orange">
                {item.piece_id}: {text}
              </Text>
            )),
          )}
        </Stack>
      )}
    </Stack>
  );
}

function ImportReport({ report }: { report: FootageImport }) {
  return (
    <Stack gap="xs">
      <Group gap="xs">
        {Object.entries(report.report.by_status).map(([key, count]) => {
          const outcome = researchOutcome(key);
          return <StatusBadge key={key} status={outcome.status} label={`${outcome.label}: ${count}`} />;
        })}
        <Text size="xs" c="dimmed">
          {report.report.usable_items} of {report.report.items} pieces of footage usable
        </Text>
      </Group>
      {report.marks.map((mark) => (
        <ImportMarkRow key={mark.mark_id} mark={mark} />
      ))}
    </Stack>
  );
}

/**
 * The Footage step (UX-018): the review's status with **Open review** (each mark is decided on
 * the review screen, with the cut of a video dragged on its trimmer), the marks folded, then the
 * research round folded after it. A round's brief is written into the files folder and the
 * research is done outside the app; only the full render waits for it. "Continue without
 * footage" lets the render go on with the shots already planned.
 */
export function FootagePanel({ project }: FootagePanelProps) {
  const { items, state, review } = useFootageItems(project.id);
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = state;
  const write = useWriteFootageBrief(project.id);
  const continueWithout = useContinueWithoutFootage(project.id);
  const undo = useUndoNoFootage(project.id);
  const importResults = useImportFootage(project.id);

  const round = data?.round ?? null;
  const job = data?.job ?? null;
  const importJob = data?.import_job ?? null;
  const latestImport = data?.latest_import ?? null;
  const off = data?.wanted === false;
  const counts = countStates(items.map(footageState));
  const firstOpen = items.find((item) => isOpen(footageState(item))) ?? items[0];
  const reviewing = latestImport !== null && items.length > 0;
  // The next thing to do leads: the review once results are in, else importing, else writing.
  const importFirst = round !== null && data?.can_import === true;

  const writeButton = (
    <Button
      key="write"
      variant={!reviewing && !importFirst ? "filled" : "default"}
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
        variant={!reviewing && importFirst ? "filled" : "default"}
        onClick={() => importResults.mutate()}
        loading={importResults.isPending}
        disabled={data?.can_import !== true}
      >
        {latestImport === null ? "Import footage" : "Import again"}
      </Button>
    ) : null;
  const continueButton = (
    <Button
      key="continue"
      variant="default"
      onClick={() => continueWithout.mutate()}
      loading={continueWithout.isPending}
      disabled={isLoading || isError || data?.can_continue_without !== true}
    >
      Continue without footage
    </Button>
  );
  const openReview = reviewing ? (
    <OpenReviewButton
      projectId={project.id}
      kind="footage"
      open={counts.open}
      firstKey={firstOpen?.key ?? null}
      hint="Decide each mark's footage with the keys, and drag the part of a video shown"
    />
  ) : null;

  const notes: StepNote[] = [];
  if (job?.status === "failed") {
    notes.push({ tone: "warning", key: "brief", text: `The brief was not written: ${job.error ?? "the job failed."}` });
  }
  if (importJob?.status === "failed") {
    notes.push({ tone: "warning", key: "import", text: `The footage was not imported: ${importJob.error ?? "the job failed."}` });
  }

  const roundBadges =
    round !== null ? (
      <Group gap={6} wrap="nowrap">
        <RoundBadge round={round} />
        {round.out_of_date && <StatusBadge status="out_of_date" label="New marks since this brief" />}
        {importJob !== null && importJob.status !== "succeeded" && importJob.status !== "failed" && <JobStatusBadge job={importJob} />}
        {job !== null && job.status !== "succeeded" && job.status !== "failed" && <JobStatusBadge job={job} />}
      </Group>
    ) : undefined;

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Footage"
        help={stepHelp("footage")}
        updatedAt={dataUpdatedAt}
        primary={off ? undefined : (openReview ?? (importFirst ? importButton : writeButton))}
        secondary={
          off ? undefined : openReview !== null ? (
            <>
              {importButton}
              {writeButton}
            </>
          ) : (
            <>
              {importFirst ? writeButton : importButton}
              {continueButton}
            </>
          )
        }
        more={
          !off && openReview !== null ? (
            <Menu.Item
              leftSection={<Icons.continue size={ICON_SIZE.inline} />}
              disabled={isLoading || isError || data?.can_continue_without !== true}
              onClick={() => continueWithout.mutate()}
            >
              Continue without footage
            </Menu.Item>
          ) : undefined
        }
        notes={notes}
        blocked={data?.wanted === true && data.awaiting === null ? data.blocked_reason : null}
      />

      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState size="sm" title="Could not load the footage" error={error} onRetry={refetch} retrying={isRefetching} />
      )}
      {review.isError && (
        <ErrorState
          size="sm"
          title="Could not load the footage review"
          error={review.error}
          onRetry={() => void review.refetch()}
          retrying={review.isRefetching}
        />
      )}
      {off && (
        <OffNotice
          what="Footage"
          description="Footage is for a continuous explainer with footage switched on, so this step is skipped."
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
              noun={["mark", "marks"]}
              done={review.data?.status === "reviewed"}
              extra={
                data.waiting_marks > 0 ? (
                  <StatusBadge status="waiting" label={`${data.waiting_marks} waiting for research`} />
                ) : undefined
              }
            />
          ) : (
            <Group gap="xs">
              <Badge variant="light">
                {data.marks_count} {data.marks_count === 1 ? "mark counts" : "marks count"}
              </Badge>
              {data.covered_marks > 0 && <StatusBadge status="done" label={`${data.covered_marks} with footage`} />}
              {data.skipped_marks > 0 && <StatusBadge status="off" label={`${data.skipped_marks} with no footage`} />}
              {data.waiting_marks > 0 && (
                <StatusBadge status="waiting" label={`${data.waiting_marks} waiting for research`} />
              )}
            </Group>
          )}

          {data.marks.length > 0 && (
            <Disclosure
              key={latestImport === null ? "marks-open" : "marks-folded"}
              label="Marks"
              count={data.marks.length}
              defaultOpened={latestImport === null}
            >
              <Stack gap={4}>
                {data.marks.map((mark) => (
                  <Group key={mark.id} gap="xs" wrap="nowrap" align="center">
                    <Text size="sm" fw={600}>
                      {mark.id}
                    </Text>
                    <MarkStateBadge state={mark.state} />
                    <Text size="sm" lineClamp={1} style={{ flex: 1, minWidth: 0 }}>
                      {mark.text}
                    </Text>
                    {mark.state === "no_footage" && (
                      <Button
                        size="compact-xs"
                        variant="subtle"
                        onClick={() => undo.mutate(mark.id)}
                        loading={undo.isPending && undo.variables === mark.id}
                      >
                        Undo
                      </Button>
                    )}
                  </Group>
                ))}
              </Stack>
            </Disclosure>
          )}

          {round !== null && (
            <ResearchRoundSection
              round={round}
              count={round.marks}
              noun={["mark", "marks"]}
              skill={data.skill}
              prompt={data.prompt}
              imported={latestImport !== null}
              importNote={
                data.can_import !== true && data.import_blocked_reason !== null
                  ? data.import_blocked_reason
                  : "When the agent has finished, import its results: every piece of footage is checked, and the files that pass are copied into the app."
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
