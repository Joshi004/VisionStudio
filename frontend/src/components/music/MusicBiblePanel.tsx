import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useChooseMusicDirection,
  useMusicBible,
  useMusicBibleVersion,
  useRunMusicBible,
  useSaveMusicBible,
  type MusicBibleOut,
  type MusicBibleState,
} from "../../api/musicBible";
import { isJobActive } from "../../api/polling";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { ReplaceManualModal } from "../story/ReplaceManualModal";
import { MusicBibleEditor } from "./MusicBibleEditor";
import { tokens } from "../../ui/theme";
import { confirmThen } from "../../ui/confirmAction";
import { PaidButton } from "../../ui/PaidButton";
import { CostIcon } from "../../ui/CostLine";
import { StatusBadge } from "../../ui/status";
import type { Cost } from "../../ui/cost";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, OutOfDateNotice, PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";

type MusicBiblePanelProps = {
  projectId: number;
  /** Whether the project has a saved story. The Music Bible is written from the saved text. */
  hasStory: boolean;
};

/** Run / Re-run: three calls in a row (directions, the choice, the Bible). */
const RUN_COST: Cost = { paidCalls: 3 };
/** "Choose this direction": the Bible only. */
const CHOOSE_COST: Cost = { paidCalls: 1 };

/**
 * The Music Bible stage: four directions, the one chosen and why, and the Bible written for it.
 * Run / Re-run writes all three; "Choose this direction" on another card writes only the Bible
 * again. When music is switched off for the project, the panel only says so. Its title, help and
 * actions go to the step header (`PanelHeader`).
 */
export function MusicBiblePanel({ projectId, hasStory }: MusicBiblePanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useMusicBible(projectId);
  const run = useRunMusicBible(projectId);
  const choose = useChooseMusicDirection(projectId);
  const save = useSaveMusicBible(projectId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // The version the user picked. Until they pick one, the newest is shown.
  const [picked, setPicked] = useState<number | null>(null);

  const latest = data?.latest ?? null;
  const shownVersion = picked ?? latest?.version ?? null;
  const viewingOlder = latest !== null && shownVersion !== latest.version;
  const olderVersion = useMusicBibleVersion(projectId, viewingOlder ? shownVersion : null);
  const shown = viewingOlder ? (olderVersion.data ?? null) : latest;

  const job = data?.job ?? null;
  const active = isJobActive(job);
  const musicOff = data !== undefined && !data.music_enabled;
  const blocked = data?.blocked_reason ?? null;

  const startRun = (confirmReplaceManual: boolean) => {
    // A new version is on its way: show it when it arrives.
    setPicked(null);
    run.mutate({ confirmReplaceManual });
  };

  const startChoose = (version: number, directionId: string) =>
    confirmThen(
      {
        title: "Rewrite the Music Bible for this direction?",
        body:
          data?.latest?.source === "manual"
            ? "The model rewrites the Music Bible from this direction, as a new version above your edited one. Your version stays in the list of versions. The themes, plan and cues made from the Bible go out of date."
            : "The model rewrites the Music Bible from this direction, as a new version. The current version stays in the list of versions. The themes, plan and cues made from the Bible go out of date.",
        cost: CHOOSE_COST,
        confirmLabel: "Use this direction",
      },
      () => {
        setPicked(null);
        choose.mutate({ version, directionId });
      },
    );

  const runButton = (
    <PaidButton
      cost={RUN_COST}
      confirm={{
        title: latest ? "Regenerate the Music Bible?" : "Generate the Music Bible?",
        body: "The model writes four directions, chooses one and expands it into a new version. Earlier versions stay.",
        confirmLabel: latest ? "Regenerate" : "Generate",
      }}
      onConfirm={() => startRun(false)}
      askInstead={data?.needs_confirmation ? () => setConfirming(true) : undefined}
      loading={run.isPending || active}
      disabled={!hasStory || isLoading || isError || editing || musicOff || blocked !== null}
    >
      {latest ? "Regenerate" : "Generate"}
    </PaidButton>
  );
  const editButton = (
    <Button
      variant="default"
      onClick={() => {
        save.reset();
        setPicked(null);
        setEditing(true);
      }}
      disabled={musicOff || editing || latest === null || active || blocked !== null}
    >
      Edit
    </Button>
  );

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Music Bible"
        help={stepHelp("music_bible")}
        updatedAt={dataUpdatedAt}
        blocked={
          !hasStory
            ? "Save the story first: the Music Bible is written from the saved text."
            : musicOff
              ? null
              : blocked
        }
        primary={musicOff ? undefined : runButton}
        secondary={musicOff ? undefined : editButton}
      />
      {musicOff && (
        <OffNotice what="Music" settingsTo={`/projects/${projectId}/settings`} purpose="to plan it" />
      )}
      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the Music Bible"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {!musicOff && ((data && data.versions.length > 1) || (job && job.status !== "succeeded")) && (
        <Group gap="sm">
          {data && data.versions.length > 1 && (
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
          )}
          {job && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" title="The last run failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {data?.out_of_date && !viewingOlder && !musicOff && (
        <OutOfDateNotice
          message="Something this version was written from has changed."
          hint="Regenerate it to write a new one."
          reasons={data.reasons}
        />
      )}

      {editing && latest && data && (
        <Paper withBorder p="md">
          <MusicBibleEditor
            initial={latest.content}
            state={data}
            saving={save.isPending}
            error={save.error}
            onSave={(content) => save.mutate(content, { onSuccess: () => setEditing(false) })}
            onCancel={() => setEditing(false)}
          />
        </Paper>
      )}
      {shown && !editing && (
        <MusicBibleView
          bible={shown}
          scenes={data?.scenes ?? []}
          characters={data?.characters ?? []}
          places={data?.places ?? []}
          explainer={data?.explainer ?? false}
          busy={active || choose.isPending}
          onChoose={(directionId) => startChoose(shown.version, directionId)}
        />
      )}
      {viewingOlder && olderVersion.isError && (
        <ErrorState
          size="sm"
          title="Could not load the version"
          error={olderVersion.error}
          onRetry={() => void olderVersion.refetch()}
          retrying={olderVersion.isRefetching}
        />
      )}
      <ReplaceManualModal
        opened={confirming}
        title="Regenerate the Music Bible?"
        what="The newest Music Bible (or its chosen direction)"
        confirmLabel="Regenerate"
        cost={RUN_COST}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          startRun(true);
        }}
      />
    </Stack>
  );
}

type MusicBibleViewProps = {
  bible: MusicBibleOut;
  scenes: MusicBibleState["scenes"];
  characters: MusicBibleState["characters"];
  places: MusicBibleState["places"];
  /** A continuous explainer: no themes and no ambience, a role and an energy for each section. */
  explainer: boolean;
  busy: boolean;
  onChoose: (directionId: string) => void;
};

function sourceLabel(source: string) {
  return source === "manual" ? "written by you" : "written by the model";
}

/** The four directions (the chosen one marked), then the Bible written for it. */
function MusicBibleView({
  bible,
  scenes,
  characters,
  places,
  explainer,
  busy,
  onChoose,
}: MusicBibleViewProps) {
  const { content, choice } = bible;
  const sceneTitle = (id: string) => scenes.find((scene) => scene.id === id)?.title ?? id;
  const refName = (kind: string, ref: string | null | undefined) => {
    const list = kind === "place" ? places : characters;
    return list.find((item) => item.id === ref)?.name ?? ref;
  };

  return (
    <Stack gap="sm">
      <Paper withBorder p="md">
        <Stack gap="sm">
          <Group gap="sm">
            <Title order={5}>Four directions</Title>
            <Text size="xs" c="dimmed">
              Version {bible.version}, {sourceLabel(bible.source)}
            </Text>
          </Group>
          <SimpleGrid cols={{ base: 1, md: 2 }}>
            {bible.directions.map((direction) => {
              const chosen = direction.id === choice.direction_id;
              return (
                <Paper
                  key={direction.id}
                  withBorder
                  p="sm"
                  style={chosen ? { borderColor: tokens.brand } : undefined}
                >
                  <Stack gap={6}>
                    <Group justify="space-between" wrap="nowrap">
                      <Text fw={600}>{direction.name}</Text>
                      {chosen && (
                        <StatusBadge
                          status="in_use"
                          detail={choice.by === "owner" ? "Picked by you" : "Picked by the model"}
                        />
                      )}
                    </Group>
                    <Text size="sm">{direction.summary}</Text>
                    <Text size="xs" c="dimmed">
                      Instruments: {direction.instruments.join(", ")}
                    </Text>
                    <Text size="xs" c="dimmed">
                      Feel: {direction.feel}
                    </Text>
                    <Text size="xs" c="dimmed">
                      Different because: {direction.differs_by}
                    </Text>
                    {chosen ? (
                      <Text size="sm">{choice.reasons}</Text>
                    ) : (
                      <Group>
                        <Button
                          variant="default"
                          size="xs"
                          disabled={busy}
                          rightSection={<CostIcon cost={CHOOSE_COST} />}
                          onClick={() => onChoose(direction.id)}
                        >
                          Use this direction…
                        </Button>
                      </Group>
                    )}
                  </Stack>
                </Paper>
              );
            })}
          </SimpleGrid>
        </Stack>
      </Paper>

      <Paper withBorder p="md">
        <Stack gap="sm">
          <Title order={5}>The Bible</Title>
          <Text size="sm">{content.concept}</Text>

          <Section title="Instruments">
            <Text size="sm">{content.sound_world.instruments.join(", ")}</Text>
          </Section>
          {content.sound_world.avoid.length > 0 && (
            <Section title="Avoid">
              <Text size="sm">{content.sound_world.avoid.join(", ")}</Text>
            </Section>
          )}
          <Section title="Musical feel">
            <Text size="sm">Tempo: {content.musical_feel.tempo}</Text>
            <Text size="sm">Mode: {content.musical_feel.mode_leaning}</Text>
            <Text size="sm">Density: {content.musical_feel.density}</Text>
          </Section>

          {!explainer && (
            <Section title="Themes">
              {content.themes.map((theme) => (
                <Stack key={theme.id} gap={2}>
                  <Group gap="xs">
                    <Text size="sm" fw={600}>
                      {theme.name}
                    </Text>
                    {theme.main && <Badge size="sm">Main theme</Badge>}
                  </Group>
                  <Text size="sm">
                    Stands for {theme.stands_for.kind}
                    {theme.stands_for.ref
                      ? ` ${refName(theme.stands_for.kind, theme.stands_for.ref)}`
                      : ""}
                    : {theme.stands_for.description}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {theme.signature_instrument}
                    {theme.emotions.length > 0 ? `. Feels: ${theme.emotions.join(", ")}` : ""}
                  </Text>
                </Stack>
              ))}
            </Section>
          )}

          <Section title={explainer ? "Section arc" : "Arc"}>
            {content.arc.map((entry) => (
              <Text key={entry.scene_id} size="sm">
                <b>{sceneTitle(entry.scene_id)}:</b>
                {entry.role ? ` [${entry.role}, ${entry.energy ?? "?"} energy]` : ""} {entry.music}
              </Text>
            ))}
          </Section>

          <Section title="Restraint">
            <Text size="sm">{content.restraint.amount}</Text>
            {content.restraint.silence_rules.length > 0 && (
              <List size="sm">
                {content.restraint.silence_rules.map((rule, index) => (
                  <List.Item key={index}>{rule}</List.Item>
                ))}
              </List>
            )}
          </Section>

          {!explainer && (
            <Section title="Ambience signature">
              <Text size="sm">{content.ambience_signature}</Text>
            </Section>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Stack gap={2}>
      <Text size="xs" fw={700} c="dimmed" tt="uppercase">
        {title}
      </Text>
      {children}
    </Stack>
  );
}
