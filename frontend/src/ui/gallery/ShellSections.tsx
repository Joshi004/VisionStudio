import { useState } from "react";
import { Group, Paper, SimpleGrid, Stack, Text } from "@mantine/core";

import type { GpuStatus } from "../../api/gpu";
import type { HealthResponse } from "../../api/health";
import type { ActiveJobs, JobSummary } from "../../api/jobs";
import { BlockingBannerView } from "../../components/shell/BlockingBanner";
import { ActiveJobsList } from "../../components/shell/JobsIndicator";
import { SystemDot, SystemStatusPanel } from "../../components/shell/SystemStatusButton";
import { overallLabel, summarizeSystem, type SystemInput } from "../../components/shell/systemStatus";
import { GallerySection, Specimen } from "./GallerySection";

const LOADED_AT = Date.now();
const ago = (minutes: number) => new Date(LOADED_AT - minutes * 60_000).toISOString();

const HEALTHY: HealthResponse = {
  status: "ok",
  database: { ok: true, journal_mode: "wal", foreign_keys: 1, revision: "c41e9a7f2b10" },
  files: { ok: true, separate: true, problem: null },
  snapshots: { enabled: true, last_made_at: ago(300), stale: false },
  ffmpeg: { ok: true, version: "7.1.5-0+deb13u1" },
  ffprobe: { ok: true, version: "7.1.5-0+deb13u1" },
};

const GPU_OK: GpuStatus = {
  server: { state: "reachable", checked_at: ago(4), called_url: "http://remote.example:8000/health", error: null },
  contract: { state: "ok", checked_at: ago(4), sources: [], message: null },
  waiting_jobs: 0,
};

/** Made-up answers for each state the dot can show (nothing here reads the server). */
const STATES: { label: string; note: string; input: SystemInput }[] = [
  { label: "All good", note: "green", input: { backend: "answering", health: HEALTHY, gpu: GPU_OK } },
  {
    label: "Caveats",
    note: "amber: busy, an old snapshot, the API not approved with no job waiting",
    input: {
      backend: "answering",
      health: { ...HEALTHY, snapshots: { enabled: true, last_made_at: ago(60 * 24 * 5), stale: true } },
      gpu: {
        ...GPU_OK,
        server: { ...GPU_OK.server, state: "busy" },
        contract: { state: "not_approved", checked_at: null, sources: [], message: "Not approved yet: gpu." },
      },
    },
  },
  {
    label: "Remote server blocked",
    note: "red: unreachable, and the API changed with jobs waiting",
    input: {
      backend: "answering",
      health: { ...HEALTHY, snapshots: { enabled: false, last_made_at: null, stale: false } },
      gpu: {
        server: {
          state: "unreachable",
          checked_at: ago(2),
          called_url: "http://remote.example:8000/health",
          error: "Connection refused",
        },
        contract: {
          state: "changed",
          checked_at: ago(40),
          sources: [],
          message: "Differs from the approved version: gpu.",
        },
        waiting_jobs: 3,
      },
    },
  },
  {
    label: "Backend degraded",
    note: "red: the files folder cannot be written, ffprobe is missing",
    input: {
      backend: "answering",
      health: {
        ...HEALTHY,
        status: "degraded",
        files: { ok: false, separate: true, problem: "The files folder /data/files cannot be written." },
        ffprobe: { ok: false, version: null },
      },
      gpu: { ...GPU_OK, server: { state: "unknown", checked_at: null, called_url: null, error: null }, contract: { state: "unknown", checked_at: null, sources: [], message: null } },
    },
  },
  {
    label: "Backend not responding",
    note: "red: the last known status stays below",
    input: { backend: "not_responding", health: HEALTHY },
  },
  { label: "Checking", note: "before the first answer", input: { backend: "loading" } },
];

function job(id: number, fields: Partial<JobSummary>): JobSummary {
  return {
    id,
    project_id: 98,
    project_name: "Gema4VsQwen4",
    type: "generate_shot",
    status: "running",
    phase: null,
    provider: "gpu",
    attempt: 1,
    error: null,
    created_at: ago(6),
    started_at: ago(5),
    finished_at: null,
    last_checked_at: ago(0),
    can_cancel: true,
    can_resubmit: false,
    can_purge: false,
    stage: "running_on_server",
    ...fields,
  };
}

const ACTIVE: ActiveJobs = {
  jobs: [
    job(1, {}),
    job(2, { type: "render_shot_graphic", provider: "local", stage: "running", started_at: ago(1) }),
    job(3, { project_id: null, project_name: "", type: "lab_image", provider: "image", status: "queued", stage: "waiting", started_at: null }),
  ],
  running: 2,
  queued: 1,
  total: 3,
};

const NONE: ActiveJobs = { jobs: [], running: 0, queued: 0, total: 0 };

/** The app shell's status dot, its popover, the blocking banner and the jobs popover (UX-009). */
export function ShellSection() {
  const [dismissed, setDismissed] = useState<string[]>([]);
  return (
    <GallerySection
      id="shell"
      title="App shell"
      description="The top bar's status dot and popover in every state they can show (made-up answers run through summarizeSystem), the one blocking banner, and the jobs popover. The real ones are in the top bar."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        {STATES.map((state) => {
          const summary = summarizeSystem(state.input);
          return (
            <Specimen key={state.label} label={state.label} note={state.note}>
              <Group gap="xs">
                <SystemDot overall={summary.overall} />
                <Text size="xs" c="dimmed">
                  {overallLabel(summary)}
                </Text>
              </Group>
              <Paper withBorder p={0} maw={400}>
                <SystemStatusPanel summary={summary} checkedAt={state.input.backend === "loading" ? 0 : LOADED_AT} />
              </Paper>
            </Specimen>
          );
        })}
      </SimpleGrid>

      <Specimen label="Blocking banner" note="the first blocker of each state that has one; dismiss hides it until the state changes">
        <Stack gap="xs">
          {STATES.map((state) => summarizeSystem(state.input))
            .filter((summary) => summary.blockers.length > 0)
            .map((summary) => summary.blockers)
            .filter((blockers) => !dismissed.includes(blockers[0].signature))
            .map((blockers) => (
              <BlockingBannerView
                key={blockers[0].signature}
                blocker={blockers[0]}
                others={blockers.length - 1}
                onDetails={() => undefined}
                onRetry={() => undefined}
                onDismiss={() => setDismissed((list) => [...list, blockers[0].signature])}
              />
            ))}
        </Stack>
      </Specimen>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Jobs popover" note="the Jobs count in the top bar is hidden while nothing is active">
          <Paper withBorder p={0} maw={360}>
            <ActiveJobsList data={ACTIVE} loadedAt={LOADED_AT} />
          </Paper>
        </Specimen>
        <Specimen label="Jobs popover, empty" note="the words it has for no job; in the app the count hides instead">
          <Paper withBorder p={0} maw={360}>
            <ActiveJobsList data={NONE} loadedAt={LOADED_AT} />
          </Paper>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}
