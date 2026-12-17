import {
  Accordion,
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Paper,
  SimpleGrid,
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
import { formatDateTime } from "../../format";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { tokens } from "../../ui/theme";
import { ErrorState } from "../../ui/ErrorState";
import { PaidButton } from "../../ui/PaidButton";

const PICTURE_STYLE = {
  width: "100%",
  aspectRatio: "16 / 9",
  objectFit: "cover",
  background: tokens.stage,
  borderRadius: 4,
  display: "block",
} as const;

const PLACEHOLDER_STYLE = {
  ...PICTURE_STYLE,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexDirection: "column",
  gap: 6,
} as const;

function CandidateTile({
  candidate,
  position,
  frozen,
  onChoose,
  choosing,
}: {
  candidate: ReferenceCandidate;
  position: number;
  /** The attempt was made for an older version: it is shown, but cannot be chosen from. */
  frozen: boolean;
  onChoose: () => void;
  choosing: boolean;
}) {
  const job = candidate.job;
  const failed = job !== null && (job.status === "failed" || job.status === "cancelled");
  return (
    <Stack gap={6}>
      {candidate.url !== null ? (
        <img
          src={candidate.url}
          alt={`Candidate ${position}`}
          loading="lazy"
          style={{
            ...PICTURE_STYLE,
            outline: candidate.chosen ? `3px solid ${tokens.brand}` : "none",
          }}
        />
      ) : (
        <div style={PLACEHOLDER_STYLE}>
          {job !== null && !failed ? <Loader size="sm" /> : null}
          {job !== null && <JobStatusBadge job={job} />}
        </div>
      )}
      {failed && job?.error && (
        <Text size="xs" c="red" lineClamp={3} title={job.error}>
          {job.error}
        </Text>
      )}
      {candidate.chosen ? (
        <Badge variant="filled" color="blue">
          Canonical
        </Badge>
      ) : (
        <Button
          size="compact-sm"
          variant={frozen ? "default" : "filled"}
          disabled={candidate.url === null || frozen}
          loading={choosing}
          onClick={onChoose}
        >
          Use this one
        </Button>
      )}
    </Stack>
  );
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
              Choose the one you like. It becomes the picture of version {attempt.version}.
            </Text>
          )}
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            {attempt.candidates.map((candidate, index) => (
              <CandidateTile
                key={candidate.id}
                candidate={candidate}
                position={index + 1}
                frozen={attempt.frozen}
                choosing={choosingCandidateId === candidate.id}
                onChoose={() => chooseFor(candidate.id)}
              />
            ))}
          </SimpleGrid>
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
                ? "Make the reference picture?"
                : "Make a new reference picture?",
            body: "The model writes the prompt and the remote server draws four wide pictures to choose from. Earlier attempts are kept.",
            confirmLabel: "Make pictures",
          }}
          onConfirm={() => start.mutate(environment.id)}
          loading={start.isPending}
          disabled={environment.archived || environment.picture_locked || writingPrompt}
        >
          {environment.image === null ? "Make the picture" : "Make a new picture"}
        </PaidButton>
      </Group>
      <Text size="xs" c="dimmed">
        For version {environment.version ?? "?"}. A wide, empty view of the place, with four to
        choose from.
      </Text>

      {environment.archived && (
        <Alert color="orange" p="xs">
          This environment is archived. Unarchive it to make a picture.
        </Alert>
      )}
      {environment.picture_locked && (
        <Alert color="blue" p="xs">
          A story project uses this version, and it already has its picture, so the picture cannot
          be replaced. Edit the environment to make a new version, and make its picture here.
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
          No picture has been made yet.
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
                    <Badge
                      variant="light"
                      color={attempt.status === "failed" ? "red" : "gray"}
                      size="sm"
                    >
                      {attempt.status === "ready"
                        ? "pictures"
                        : attempt.status === "failed"
                          ? "failed"
                          : "writing the prompt"}
                    </Badge>
                    <Text size="xs" c="dimmed">
                      {formatDateTime(attempt.created_at)}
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
