import { useState } from "react";
import { Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useChooseThemeCandidate,
  useMusicThemes,
  useRegenerateThemeVersion,
  useRunMusicThemes,
  type MusicThemeEntry,
  type ThemeCandidate,
  type ThemeCheck,
  type ThemeVersion,
} from "../../api/musicThemes";
import type { LabMusicRun } from "../../api/musicLab";
import { isJobActive } from "../../api/polling";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { Measurements } from "../musicLab/MusicRunRating";
import { tokens } from "../../ui/theme";
import { confirmThen } from "../../ui/confirmAction";
import { CostIcon, CostLine } from "../../ui/CostLine";
import { StatusBadge } from "../../ui/status";
import { Disclosure } from "../../ui/Disclosure";
import type { Cost } from "../../ui/cost";
import { AudioPlayer } from "../../ui/media";

type MusicThemesPanelProps = {
  projectId: number;
};

/**
 * The themes of the Music Bible, recorded: several candidates of each, the one chosen as its
 * canonical recording, and a version for each emotion. Recording starts only from the buttons
 * here or from a pipeline run. When music is switched off the panel only says so.
 */
export function MusicThemesPanel({ projectId }: MusicThemesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useMusicThemes(projectId);
  const run = useRunMusicThemes(projectId);
  // What the confirmation is for: every theme (`all`) or one theme id. None when closed.
  const [confirming, setConfirming] = useState<{ themeId?: string } | null>(null);

  const musicOff = data !== undefined && !data.music_enabled;
  const blocked = data?.blocked_reason ?? null;
  const themes = data?.themes ?? [];
  const anyActive = themes.some((theme) => theme.active);
  const anyWork = themes.some((theme) => theme.action !== null && !theme.active);

  const start = (themeId: string | undefined, confirmReplaceOwner: boolean) => {
    run.mutate({ themeId, confirmReplaceOwner });
  };
  const costOf = (themeId: string | undefined): Cost => {
    const count = themes.filter(
      (theme) =>
        (themeId === undefined || theme.theme_id === themeId) &&
        theme.action !== null &&
        !theme.active,
    ).length;
    return {
      paidCalls: count,
      remoteJobs: count * (data?.candidates_per_theme ?? 1),
      remoteUnit: "recording",
      upTo: true,
    };
  };
  const ask = (themeId: string | undefined) => {
    const targets = themes.filter((theme) => themeId === undefined || theme.theme_id === themeId);
    if (targets.some((theme) => theme.needs_confirmation)) {
      setConfirming({ themeId });
    } else {
      confirmThen(
        {
          title: themeId === undefined ? "Generate the themes?" : "Generate this theme?",
          body: "For each theme the model writes a prompt, then the remote server records its candidates. Earlier recordings stay in the Music lab.",
          cost: costOf(themeId),
          confirmLabel: "Generate",
        },
        () => start(themeId, false),
      );
    }
  };

  return (
    <Stack gap="sm">
      <Paper withBorder p="md">
        <Stack gap="sm">
          <Group justify="space-between" align="flex-start">
            <Stack gap={2}>
              <Title order={4}>Music themes</Title>
              <Text size="sm" c="dimmed">
                Each theme of the Music Bible is recorded as a few candidates. The one you or the
                checks pick is the recording in use; a version of it is then made for each
                emotion.
              </Text>
            </Stack>
            <Button
              onClick={() => ask(undefined)}
              rightSection={<CostIcon cost={costOf(undefined)} />}
              loading={run.isPending || anyActive}
              disabled={isLoading || isError || musicOff || blocked !== null || !anyWork}
            >
              {themes.every((theme) => theme.version === null) ? "Generate all" : `Generate missing (${themes.filter((theme) => theme.action !== null && !theme.active).length})`}
            </Button>
          </Group>

          {musicOff && (
            <Alert color="gray" title="Music is switched off">
              This project is made without music, so this step is skipped. Turn music on in the{" "}
              <Link to={`/projects/${projectId}/settings`}>project settings</Link> to record the
              themes.
            </Alert>
          )}
          {!musicOff && blocked !== null && (
            <Text size="sm" c="dimmed">
              {blocked}
            </Text>
          )}
          {data && !musicOff && blocked === null && (
            <Text size="xs" c="dimmed">
              {data.candidates_per_theme} candidates of {data.duration_s} s for each theme. Both can
              be changed in the settings.
            </Text>
          )}
          {isLoading && <Loader size="sm" />}
          {isError && (
            <ErrorState
              size="sm"
              title="Could not load the music themes"
              error={error}
              onRetry={refetch}
              retrying={isRefetching}
            />
          )}
        </Stack>
      </Paper>

      {themes.map((theme) => (
        <ThemeCard
          key={theme.theme_id}
          projectId={projectId}
          theme={theme}
          onRecord={() => ask(theme.theme_id)}
          recording={run.isPending}
        />
      ))}

      <Modal
        opened={confirming !== null}
        onClose={() => setConfirming(null)}
        title="Regenerate the themes?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            A theme whose recording you picked has changed. Regenerating it makes new candidates
            and replaces your pick once one is in use. The earlier recordings stay in the Music
            lab.
          </Text>
          <CostLine cost={costOf(confirming?.themeId)} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirming(null)}>
              Cancel
            </Button>
            <Button
              data-autofocus
              onClick={() => {
                const themeId = confirming?.themeId;
                setConfirming(null);
                start(themeId, true);
              }}
            >
              Regenerate
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

type ThemeCardProps = {
  projectId: number;
  theme: MusicThemeEntry;
  onRecord: () => void;
  recording: boolean;
};

function statusBadge(theme: MusicThemeEntry) {
  if (theme.active) {
    return <StatusBadge status="running" detail="Recording" />;
  }
  if (theme.done) {
    return <StatusBadge status="done" />;
  }
  if (theme.out_of_date) {
    return <StatusBadge status="out_of_date" />;
  }
  if (theme.version === null) {
    return <StatusBadge status="not_started" />;
  }
  return theme.chosen_candidate_id === null ? (
    <StatusBadge status="to_review" detail="Listen to the candidates and use one." />
  ) : (
    <StatusBadge status="ready" detail="The emotional versions can be generated." />
  );
}

function recordLabel(theme: MusicThemeEntry) {
  if (theme.action === "versions") {
    return "Generate the versions";
  }
  if (theme.action === "candidates") {
    return "Generate more candidates";
  }
  return theme.version === null ? "Generate" : "Regenerate";
}

function fieldsLine(fields: MusicThemeEntry["fields"]) {
  if (fields === null) {
    return "";
  }
  const parts = [
    fields.bpm !== undefined ? `${String(fields.bpm)} bpm` : null,
    typeof fields.keyscale === "string" ? fields.keyscale : null,
    fields.time_signature !== undefined ? `${String(fields.time_signature)} time` : null,
    fields.duration !== undefined ? `${String(fields.duration)} s` : null,
  ];
  return parts.filter((part) => part !== null).join(", ");
}

function ThemeCard({ projectId, theme, onRecord, recording }: ThemeCardProps) {
  const choose = useChooseThemeCandidate(projectId);
  const regenerate = useRegenerateThemeVersion(projectId);
  const job = theme.job;
  const caption = typeof theme.fields?.caption === "string" ? theme.fields.caption : null;
  const recorded = new Set(theme.versions.map((version) => version.emotion));
  const missing = theme.emotions.filter((emotion) => !recorded.has(emotion));

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Stack gap={2}>
            <Group gap="xs">
              <Title order={5}>{theme.name}</Title>
              {theme.main && <Badge size="sm">Main theme</Badge>}
              {statusBadge(theme)}
            </Group>
            <Text size="sm">
              Stands for {theme.stands_for.kind}: {theme.stands_for.description}
            </Text>
            <Text size="xs" c="dimmed">
              {theme.signature_instrument}
              {theme.emotions.length > 0 ? `. Feels: ${theme.emotions.join(", ")}` : ""}
            </Text>
          </Stack>
          <Button
            variant="default"
            size="xs"
            onClick={onRecord}
            rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}
            loading={recording}
            disabled={theme.active || theme.action === null}
          >
            {recordLabel(theme)}
          </Button>
        </Group>

        {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        {job?.status === "failed" && (
          <Alert color="red" title="The last prompt job failed">
            {job.error ?? "The job failed."}
          </Alert>
        )}
        {theme.out_of_date && (
          <Alert color="yellow" title="Out of date">
            <List size="sm">
              {theme.reasons.map((reason) => (
                <List.Item key={reason}>{reason}</List.Item>
              ))}
            </List>
          </Alert>
        )}

        {caption !== null && (
          <Disclosure label="Technical">
            <Text size="xs" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {`What was sent: ${fieldsLine(theme.fields)}\n${caption}`}
            </Text>
          </Disclosure>
        )}

        {theme.candidates.length > 0 && (
          <Stack gap="xs">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase">
              Candidates
              {theme.chosen_by !== null && (
                <> (picked {theme.chosen_by === "owner" ? "by you" : "by the checks"})</>
              )}
            </Text>
            <SimpleGrid cols={{ base: 1, md: 2 }}>
              {theme.candidates.map((candidate) => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  busy={theme.active || choose.isPending}
                  onChoose={() =>
                    choose.mutate({ themeId: theme.theme_id, candidateId: candidate.id })
                  }
                />
              ))}
            </SimpleGrid>
          </Stack>
        )}

        {(theme.versions.length > 0 || missing.length > 0) && theme.chosen_candidate_id !== null && (
          <Stack gap="xs">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase">
              Emotional versions
            </Text>
            <SimpleGrid cols={{ base: 1, md: 2 }}>
              {theme.versions.map((version) => (
                <VersionCard
                  key={version.id}
                  version={version}
                  busy={theme.active || regenerate.isPending}
                  onRegenerate={() =>
                    confirmThen(
                      {
                        title: `Regenerate the ${version.emotion} version?`,
                        body: "The remote server records a new take of this version. The one in use stays until the new one is ready.",
                        cost: { remoteJobs: 1, remoteUnit: "recording" },
                        confirmLabel: "Regenerate",
                      },
                      () => regenerate.mutate({ themeId: theme.theme_id, emotion: version.emotion }),
                    )
                  }
                />
              ))}
              {missing.map((emotion) => (
                <Paper key={emotion} withBorder p="sm">
                  <Text size="sm" fw={600}>
                    {emotion}
                  </Text>
                  <StatusBadge status="not_started" />
                </Paper>
              ))}
            </SimpleGrid>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

/** The player, or why there is none yet. */
function Recording({ run }: { run: LabMusicRun | null }) {
  if (run === null) {
    return null;
  }
  if (run.url !== null) {
    return <AudioPlayer src={run.url} label={`Recording ${run.id}`} duration={run.duration_s} variant="compact" />;
  }
  if (isJobActive(run.job)) {
    return (
      <Text size="xs" c="dimmed">
        Waiting for the sound. This page updates by itself.
      </Text>
    );
  }
  if (run.job?.status === "failed") {
    return (
      <Alert color="red" p="xs" title="The recording failed">
        <Text size="xs" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {run.job.error ?? "The job failed."}
        </Text>
      </Alert>
    );
  }
  return null;
}

function CheckLine({ check }: { check: ThemeCheck | null }) {
  if (check === null) {
    return null;
  }
  if (check.passed) {
    return (
      <Text size="xs" c="green">
        Passed the checks.
      </Text>
    );
  }
  return (
    <Text size="xs" c="orange">
      Did not pass: {check.problems.join(" ")}
    </Text>
  );
}

function CandidateCard({
  candidate,
  busy,
  onChoose,
}: {
  candidate: ThemeCandidate;
  busy: boolean;
  onChoose: () => void;
}) {
  const { run } = candidate;
  return (
    <Paper
      withBorder
      p="sm"
      style={candidate.chosen ? { borderColor: tokens.brand } : undefined}
    >
      <Stack gap="xs">
        <Group justify="space-between">
          <Text size="sm" fw={600}>
            Candidate {candidate.position}
          </Text>
          {candidate.chosen && <StatusBadge status="in_use" />}
        </Group>
        <Recording run={run} />
        {run !== null && <Measurements run={run} />}
        <CheckLine check={candidate.check} />
        {!candidate.chosen && run?.url != null && (
          <Group>
            <Button variant="default" size="xs" disabled={busy} onClick={onChoose}>
              Use this
            </Button>
          </Group>
        )}
      </Stack>
    </Paper>
  );
}

function VersionCard({
  version,
  busy,
  onRegenerate,
}: {
  version: ThemeVersion;
  busy: boolean;
  onRegenerate: () => void;
}) {
  const { run } = version;
  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Group justify="space-between">
          <Text size="sm" fw={600}>
            {version.emotion}
          </Text>
          {!version.current && <StatusBadge status="out_of_date" detail="Made from an earlier pick" />}
        </Group>
        <Recording run={run} />
        {run !== null && <Measurements run={run} />}
        <CheckLine check={version.check} />
        {version.current && (
          <Group>
            <Button
              variant="default"
              size="xs"
              disabled={busy}
              onClick={onRegenerate}
              rightSection={<CostIcon cost={{ remoteJobs: 1 }} size={12} />}
            >
              Regenerate
            </Button>
          </Group>
        )}
      </Stack>
    </Paper>
  );
}
