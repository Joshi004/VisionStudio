import { useState } from "react";
import {
  Alert,
  Button,
  ColorSwatch,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useGraphicTheme,
  useGraphicThemeVersion,
  useRunGraphicTheme,
  type GraphicThemeColours,
  type GraphicThemeOut,
} from "../../api/graphicTheme";
import { isJobActive } from "../../api/polling";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { FeedbackBadge } from "./FeedbackBadge";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { PaidButton } from "../../ui/PaidButton";
import { CostIcon } from "../../ui/CostLine";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, OutOfDateNotice, PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";
import type { Cost } from "../../ui/cost";

/** Writing the graphics look is one paid model call. */
const RUN_COST: Cost = { paidCalls: 1 };

type GraphicThemePanelProps = {
  projectId: number;
};

const COLOUR_LABELS: Record<keyof GraphicThemeColours, string> = {
  background: "Background",
  surface: "Surface",
  text: "Text",
  muted: "Muted text",
  accent: "Accent",
  positive: "Positive",
  negative: "Negative",
  number: "Numbers",
};

const BACKGROUND_LABELS: Record<string, string> = {
  solid: "Solid",
  gradient: "Gradient",
  grid: "Grid",
  glow: "Glow",
};

const MOTION_LABELS: Record<string, string> = {
  snappy: "Snappy",
  smooth: "Smooth",
  calm: "Calm",
};

/**
 * The graphics theme stage of a continuous explainer: the one look every chart, diagram and text
 * card of the video shares. The model writes it from the Story Bible. Generate / Regenerate makes
 * a new version, and Regenerate with a note… gives the model what to change.
 */
export function GraphicThemePanel({ projectId }: GraphicThemePanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useGraphicTheme(projectId);
  const run = useRunGraphicTheme(projectId);
  const [noting, setNoting] = useState(false);
  // The version the user picked. Until they pick one, the newest is shown.
  const [picked, setPicked] = useState<number | null>(null);

  const latest = data?.latest ?? null;
  const shownVersion = picked ?? latest?.version ?? null;
  const viewingOlder = latest !== null && shownVersion !== latest.version;
  const olderVersion = useGraphicThemeVersion(projectId, viewingOlder ? shownVersion : null);
  const shown = viewingOlder ? (olderVersion.data ?? null) : latest;

  const job = data?.job ?? null;
  const active = isJobActive(job);
  const notWanted = data !== undefined && !data.wanted;
  const blocked = data?.blocked_reason ?? null;
  const cannotRun = isLoading || isError || notWanted || blocked !== null;

  const startRun = (feedback?: string) => {
    // A new version is on its way: show it when it arrives.
    setPicked(null);
    run.mutate({ feedback });
  };

  const versionSelect =
    data && data.versions.length > 1 ? (
      <Select
        aria-label="Version"
        size="xs"
        w={190}
        allowDeselect={false}
        data={data.versions.map((version, index) => ({
          value: String(version.version),
          label: `Version ${version.version}${index === 0 ? " (newest)" : ""}`,
        }))}
        value={shownVersion === null ? null : String(shownVersion)}
        onChange={(value) => value !== null && setPicked(Number(value))}
      />
    ) : null;
  const jobShown = job !== null && job.status !== "succeeded";

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Graphics look"
        help={stepHelp("graphic_theme")}
        updatedAt={dataUpdatedAt}
        blocked={notWanted ? null : blocked}
        primary={
          notWanted ? undefined : (
            <PaidButton
              cost={RUN_COST}
              confirm={{
                title: latest ? "Regenerate the graphics look?" : "Generate the graphics look?",
                body: latest
                  ? "The model writes a new version from the Story Bible. Earlier versions stay."
                  : "The model writes the graphics look from the Story Bible.",
                confirmLabel: latest ? "Regenerate" : "Generate",
              }}
              onConfirm={() => startRun()}
              loading={run.isPending || active}
              disabled={cannotRun}
            >
              {latest ? "Regenerate" : "Generate"}
            </PaidButton>
          )
        }
        secondary={
          notWanted ? undefined : (
            <Button
              variant="default"
              onClick={() => setNoting(true)}
              disabled={cannotRun || latest === null || active}
              rightSection={<CostIcon cost={RUN_COST} />}
            >
              Regenerate with a note…
            </Button>
          )
        }
      />
      {notWanted && (
        <OffNotice
          what="Graphics"
          plural
          settingsTo={`/projects/${projectId}/settings`}
          purpose="to design their look"
        />
      )}
      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the graphics look"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {!notWanted && (versionSelect || jobShown) && (
        <Group gap="sm">
          {versionSelect}
          {jobShown && job && <JobStatusBadge job={job} />}
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" title="The last run failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {data?.out_of_date && !viewingOlder && !notWanted && (
        <OutOfDateNotice
          message="Something this look was written from has changed."
          hint="Regenerate it to make a new one."
          reasons={data.reasons}
        />
      )}

      {shown && <GraphicThemeView theme={shown} />}
      {viewingOlder && olderVersion.isError && (
        <ErrorState
          size="sm"
          title="Could not load the version"
          error={olderVersion.error}
          onRetry={() => void olderVersion.refetch()}
          retrying={olderVersion.isRefetching}
        />
      )}

      <RegenerateDialog
        opened={noting}
        title="Regenerate the graphics look with a note"
        description="The model reads your note with the version you see now and writes the graphics look again. The step's fixed instructions and checks still apply, and the earlier versions stay."
        note="required"
        initialNote={latest?.feedback ?? ""}
        cost={RUN_COST}
        onClose={() => setNoting(false)}
        onSubmit={(text = "") => {
          setNoting(false);
          startRun(text);
        }}
      />
    </Stack>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Stack gap={0}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm" fw={500}>
        {value}
      </Text>
    </Stack>
  );
}

function GraphicThemeView({ theme }: { theme: GraphicThemeOut }) {
  const { content, colours } = theme;
  const look = content.theme;
  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start">
          <Group gap="xs">
            <Text size="xs" c="dimmed">
              Version {theme.version}, written by the model.
            </Text>
            <FeedbackBadge text={theme.feedback} />
          </Group>
        </Group>

        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
          {(Object.keys(COLOUR_LABELS) as (keyof GraphicThemeColours)[]).map((key) => (
            <Group key={key} gap={8} wrap="nowrap">
              <ColorSwatch color={colours[key]} size={22} />
              <Stack gap={0}>
                <Text size="sm">{COLOUR_LABELS[key]}</Text>
                <Text size="xs" c="dimmed">
                  {colours[key]}
                </Text>
              </Stack>
            </Group>
          ))}
        </SimpleGrid>

        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
          <Detail label="Palette" value={look.palette === "dark" ? "Dark" : "Light"} />
          <Detail label="Background" value={BACKGROUND_LABELS[look.background] ?? look.background} />
          <Detail label="Motion" value={MOTION_LABELS[look.motion] ?? look.motion} />
          <Detail label="Mood" value={look.mood} />
        </SimpleGrid>

        <Text size="sm">{content.reason}</Text>

        {content.notes.map((note, index) => (
          <Alert key={`${index}:${note}`} color="yellow" title="Accent colour changed">
            {note}
          </Alert>
        ))}
      </Stack>
    </Paper>
  );
}
