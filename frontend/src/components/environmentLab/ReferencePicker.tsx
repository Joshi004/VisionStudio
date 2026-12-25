import {
  Accordion,
  Alert,
  Badge,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
} from "@mantine/core";

import {
  useChooseReference,
  useEnvironmentReferences,
  useStartReference,
  type EnvironmentReference,
  type LibraryEnvironment,
  type ReferenceCandidate,
} from "../../api/environmentLab";
import { TimeAgo } from "../../ui/TimeAgo";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ErrorState } from "../../ui/ErrorState";
import { PaidButton } from "../../ui/PaidButton";
import { StatusBadge, toStatus } from "../../ui/status";
import { CandidatePicker, type Candidate } from "../lab/library";

/** A candidate picture of an attempt, for the picker: its picture, or its job while it is made. */
function candidateOf(candidate: ReferenceCandidate, index: number): Candidate {
  const job = candidate.job;
  const failed = job !== null && (job.status === "failed" || job.status === "cancelled");
  return {
    key: candidate.id,
    label: `Candidate ${index + 1}`,
    src: candidate.url,
    chosen: candidate.chosen,
    error: failed ? (job?.error ?? "This picture could not be made.") : null,
    pending:
      candidate.url === null && job !== null ? (
        <>
          {!failed && <Loader size="sm" />}
          <JobStatusBadge job={job} />
        </>
      ) : undefined,
  };
}

function AttemptView({
  attempt,
  chooseFor,
  choosingCandidateId,
}: {
  attempt: EnvironmentReference;
  chooseFor: (candidateId: number) => void;
  choosingCandidateId: number | null;
}) {
  return (
    <Stack gap="sm">
      {attempt.status === "writing_prompt" && (
        <Group gap="sm">
          <Loader size="sm" />
          <Text size="sm">Writing the prompt...</Text>
          {attempt.prompt_job !== null && <JobStatusBadge job={attempt.prompt_job} />}
        </Group>
      )}
      {attempt.status === "failed" && (
        <Alert color="red" title="This picture could not be made">
          {attempt.error ?? "No reason was given."}
        </Alert>
      )}
      {attempt.status === "ready" && (
        <Stack gap="sm">
          {attempt.from_project && (
            <Badge variant="light" color="teal" w="fit-content">
              made by a story project
            </Badge>
          )}
          {attempt.frozen ? (
            <Text size="xs" c="dimmed">
              Made for version {attempt.version}, which is frozen: a newer version exists, or a
              project pins this version with its picture, so this choice cannot be changed.
            </Text>
          ) : (
            <Text size="sm" fw={500}>
              Use the one you like. It becomes the picture of version {attempt.version}.
            </Text>
          )}
          <CandidatePicker
            kind="image"
            ratio="16:9"
            noun="candidates"
            minWidth={220}
            useDisabledReason={
              attempt.frozen ? `Version ${attempt.version} is frozen: its picture cannot be changed.` : null
            }
            usingKey={choosingCandidateId}
            onUse={chooseFor}
            candidates={attempt.candidates.map((candidate, index) => candidateOf(candidate, index))}
          />
          {!attempt.frozen && (
            <Text size="xs" c="dimmed">
              The pictures take a few minutes. This page updates by itself.
            </Text>
          )}
        </Stack>
      )}
      {attempt.prompt !== null && (
        <Text size="xs" c="dimmed" lineClamp={3} title={attempt.prompt}>
          Prompt: {attempt.prompt}
        </Text>
      )}
    </Stack>
  );
}

/**
 * Making the picture of an environment's newest version: a model writes the prompt, four wide
 * pictures are drawn, and the one you choose becomes the version's canonical picture. Earlier
 * attempts are listed below, and are read-only once a newer version exists or a project pins
 * the version with its picture. A picture a story project made is one picture, taken as the
 * version's canonical picture by itself.
 */
export function ReferencePicker({ environment }: { environment: LibraryEnvironment }) {
  const references = useEnvironmentReferences(environment.id);
  const start = useStartReference();
  const choose = useChooseReference();
  const attempts = references.data ?? [];
  const [newest, ...earlier] = attempts;
  const writingPrompt = attempts.some((attempt) => attempt.status === "writing_prompt" && !attempt.frozen);
  const choosingCandidateId = choose.isPending ? (choose.variables?.candidateId ?? null) : null;

  function chooseFor(attempt: EnvironmentReference, candidateId: number) {
    choose.mutate({ referenceId: attempt.id, candidateId });
  }

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Text size="sm" fw={600}>
          Reference picture
        </Text>
        <PaidButton
          size="compact-sm"
          cost={{ paidCalls: 1, remoteJobs: 4, remoteUnit: "picture" }}
          confirm={{
            title:
              environment.image === null
                ? "Generate the reference picture?"
                : "Regenerate the reference picture?",
            body: "The model writes the prompt and the remote server draws four wide pictures to choose from. Earlier attempts are kept.",
            confirmLabel: environment.image === null ? "Generate" : "Regenerate",
          }}
          onConfirm={() => start.mutate(environment.id)}
          loading={start.isPending}
          disabled={environment.archived || environment.picture_locked || writingPrompt}
        >
          {environment.image === null ? "Generate the picture" : "Regenerate the picture"}
        </PaidButton>
      </Group>
      <Text size="xs" c="dimmed">
        For version {environment.version ?? "?"}. A wide, empty view of the place, with four to
        choose from.
      </Text>

      {environment.archived && (
        <Alert color="orange" p="xs">
          This environment is archived. Unarchive it to generate a picture.
        </Alert>
      )}
      {environment.picture_locked && (
        <Alert color="blue" p="xs">
          A story project uses this version, and it already has its picture, so the picture cannot
          be replaced. Edit the environment to make a new version, and generate its picture here.
        </Alert>
      )}
      {references.isLoading && <Loader size="xs" />}
      {references.isError && (
        <ErrorState
          size="sm"
          title="Could not load the pictures"
          error={references.error}
          onRetry={() => void references.refetch()}
          retrying={references.isRefetching}
        />
      )}
      {references.data && attempts.length === 0 && (
        <Text size="xs" c="dimmed">
          Not started: no picture yet.
        </Text>
      )}

      {newest !== undefined && (
        <Paper withBorder p="sm">
          <AttemptView
            attempt={newest}
            chooseFor={(candidateId) => chooseFor(newest, candidateId)}
            choosingCandidateId={choosingCandidateId}
          />
        </Paper>
      )}

      {earlier.length > 0 && (
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            Earlier attempts
          </Text>
          <Accordion variant="contained">
            {earlier.map((attempt) => (
              <Accordion.Item key={attempt.id} value={String(attempt.id)}>
                <Accordion.Control>
                  <Group gap="xs">
                    <Text size="sm" fw={500}>
                      Version {attempt.version}
                    </Text>
                    <StatusBadge
                      status={toStatus(attempt.status)}
                      detail={attempt.status === "writing_prompt" ? "Writing the prompt" : undefined}
                    />
                    <Text size="xs" c="dimmed">
                      <TimeAgo time={attempt.created_at} size="xs" c="inherit" />
                    </Text>
                  </Group>
                </Accordion.Control>
                <Accordion.Panel>
                  <AttemptView
                    attempt={attempt}
                    chooseFor={(candidateId) => chooseFor(attempt, candidateId)}
                    choosingCandidateId={choosingCandidateId}
                  />
                </Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
        </Stack>
      )}
    </Stack>
  );
}
