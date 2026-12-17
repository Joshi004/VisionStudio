import { useState } from "react";
import {
  Alert,
  Badge,
  Group,
  List,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import {
  useMusicPlacement,
  useMusicPlacementVersion,
  useRunMusicPlacement,
  type MusicPlacementOut,
  type PlacedSound,
  type PlacementEdge,
} from "../../api/musicPlacement";
import { isJobActive } from "../../api/polling";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { Disclosure } from "../../ui/Disclosure";
import { MusicPlacementStrip } from "./MusicPlacementStrip";
import { MusicPreviewPlayer } from "./MusicPreviewPlayer";
import {
  JOIN_LABELS,
  KIND_COLORS,
  KIND_LABELS,
} from "./musicPlanView";
import { formatClock, formatClockRange, formatClockTenths } from "../../format";
import { PaidButton } from "../../ui/PaidButton";
import { EmptyState } from "../../ui/EmptyState";
import { SkeletonRows } from "../../ui/Skeletons";
import { OffNotice, OutOfDateNotice, PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";

type MusicPlacementPanelProps = {
  projectId: number;
};

const LADDER_LABELS = [
  "found in the window",
  "found after widening the window",
  "a gentler technique",
  "covered by a sound that already exists",
  "chosen by the model",
  "flagged",
];

const CHOSEN_BY_LABELS: Record<string, string> = {
  code: "code",
  model: "the model",
};

/** A placed position, where tenths matter: "1:15.4". */
function exact(seconds: number): string {
  return formatClockTenths(seconds);
}

/**
 * The music placement stage: where every selected music take sits on the finished video's
 * timeline, with its fades, its joins and every fallback that was needed. Run / Re-run places the
 * music again. Nothing here is edited by hand. When music is switched off, the panel only says so.
 */
export function MusicPlacementPanel({ projectId }: MusicPlacementPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useMusicPlacement(projectId);
  const run = useRunMusicPlacement(projectId);
  // The version the user picked. Until they pick one, the newest is shown.
  const [picked, setPicked] = useState<number | null>(null);

  const latest = data?.latest ?? null;
  const shownVersion = picked ?? latest?.version ?? null;
  const viewingOlder = latest !== null && shownVersion !== latest.version;
  const olderVersion = useMusicPlacementVersion(
    projectId,
    viewingOlder ? shownVersion : null,
  );
  const shown = viewingOlder ? (olderVersion.data ?? null) : latest;

  const job = data?.job ?? null;
  const active = isJobActive(job);
  const musicOff = data !== undefined && !data.music_enabled;
  const blocked = data?.blocked_reason ?? null;
  const nothing = data?.nothing_to_place ?? false;

  const startRun = () => {
    // A new version is on its way: show it when it arrives.
    setPicked(null);
    run.mutate();
  };

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Music placement"
        help={stepHelp("music_placement")}
        updatedAt={dataUpdatedAt}
        blocked={musicOff ? null : blocked}
        primary={
          musicOff ? undefined : (
            <PaidButton
              cost={{ paidCalls: 1 }}
              confirm={{
                title: latest ? "Regenerate the placement?" : "Place the music?",
                body: "The model places every anchor of the plan on the real moments of the video, in one call. Earlier versions stay.",
                confirmLabel: latest ? "Regenerate" : "Generate",
              }}
              onConfirm={startRun}
              loading={run.isPending || active}
              disabled={isLoading || isError || nothing || blocked !== null}
            >
              {latest ? "Regenerate" : "Generate"}
            </PaidButton>
          )
        }
      />
      {musicOff && (
        <OffNotice what="Music" settingsTo={`/projects/${projectId}/settings`} purpose="to place it" />
      )}
      {!musicOff && nothing && (
        <EmptyState
          title="Nothing to place"
          description="No cue of the plan needs a recording."
        />
      )}
      {isLoading && <SkeletonRows count={4} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the music placement"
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
          message="Something this placement was made from has changed."
          hint="Regenerate it to place the music again."
          reasons={data.reasons}
        />
      )}

      {shown && (
        <MusicPlacementView projectId={projectId} placement={shown} />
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
    </Stack>
  );
}

/** The placement over the time strip, then what was checked and every fallback. */
function MusicPlacementView({
  projectId,
  placement,
}: {
  projectId: number;
  placement: MusicPlacementOut;
}) {
  const { content } = placement;
  const { facts } = content;
  const inside = facts.inside_speech;
  const withFallbacks = content.placements.filter(
    (item) => item.fallbacks.length > 0,
  );

  return (
    <Stack gap="sm">
      <Paper withBorder p="md">
        <Stack gap="sm">
          <Group gap="sm">
            <Title order={5}>The placement</Title>
            <Text size="xs" c="dimmed">
              Version {placement.version}, {content.placements.length} sounds
              placed on {formatClock(content.timeline.total_s)} of story
            </Text>
          </Group>
          <MusicPlacementStrip projectId={projectId} content={content} />
          <ScenePreviews projectId={projectId} content={content} />
        </Stack>
      </Paper>

      <Paper withBorder p="md">
        <Stack gap={4}>
          <Title order={5}>What was checked</Title>
          {inside.length === 0 ? (
            <Text size="sm" c="green">
              No music starts or stops inside a spoken word.
            </Text>
          ) : (
            <>
              <Text size="sm" c="orange">
                These points could not be kept out of a spoken word:
              </Text>
              <List size="sm">
                {inside.map((item) => (
                  <List.Item key={`${item.cue_id}-${item.edge}`}>
                    The {item.edge === "end" ? "stop" : "start"} of{" "}
                    {item.cue_id} at {exact(item.second)}
                    {item.flagged ? " (flagged)" : ""}.
                  </List.Item>
                ))}
              </List>
            </>
          )}
          {facts.unmeasured.length > 0 && (
            <Text size="sm" c="orange">
              These could not be measured, so the planned seconds were used:{" "}
              {facts.unmeasured.join(", ")}.
            </Text>
          )}
          {facts.model_asked > 0 && (
            <Text size="sm" c={facts.model_failed ? "orange" : undefined}>
              The model was asked to choose among real moments for{" "}
              {facts.model_asked} point
              {facts.model_asked === 1 ? "" : "s"}
              {facts.model_failed
                ? `, but could not answer: ${facts.model_failed}`
                : "."}
            </Text>
          )}
        </Stack>
      </Paper>

      {content.flags.length > 0 && (
        <Paper withBorder p="md">
          <Stack gap={4}>
            <Title order={5}>Flagged for you</Title>
            <List size="sm">
              {content.flags.map((flag, index) => (
                <List.Item key={index}>
                  <Text size="sm" c="orange" span>
                    {flag.message}
                  </Text>
                </List.Item>
              ))}
            </List>
          </Stack>
        </Paper>
      )}

      <Paper withBorder p="md">
        <Stack gap="xs">
          <Title order={5}>Every sound</Title>
          {content.placements.length === 0 && (
            <Text size="sm" c="dimmed">
              Nothing was placed.
            </Text>
          )}
          {content.placements.map((item) => (
            <PlacedLine
              key={item.item_id}
              projectId={projectId}
              item={item}
              rate={content.sample_rate}
            />
          ))}
        </Stack>
      </Paper>

      {content.joins.length > 0 && (
        <Paper withBorder p="md">
          <Disclosure label="Joins">
            <Stack gap={4} pt={4}>
              <List size="sm">
                {content.joins.map((join) => (
                  <List.Item key={`${join.from_cue}-${join.to_cue}`}>
                    {join.from_cue} to {join.to_cue}: a{" "}
                    {JOIN_LABELS[join.type] ?? join.type} at {exact(join.point_s)}
                    , {exact(join.length_s)} long
                    {join.made_as !== join.type
                      ? `, made as a ${JOIN_LABELS[join.made_as] ?? join.made_as}`
                      : ""}
                    .{join.notes.length > 0 ? ` ${join.notes.join(" ")}` : ""}
                  </List.Item>
                ))}
              </List>
  </Stack>
          </Disclosure>
        </Paper>
      )}

      {withFallbacks.length > 0 && (
        <Paper withBorder p="md">
          <Disclosure label="Where it was not straightforward">
            <Stack gap={4} pt={4}>
              {withFallbacks.map((item) => (
                <Stack key={item.item_id} gap={0}>
                  <Text size="sm" fw={600}>
                    {item.cue_id}: {item.summary}
                  </Text>
                  <List size="xs">
                    {item.fallbacks.map((note, index) => (
                      <List.Item key={index}>{note}</List.Item>
                    ))}
                  </List>
                </Stack>
              ))}
  </Stack>
          </Disclosure>
        </Paper>
      )}

      {content.choices.length > 0 && (
        <Paper withBorder p="md">
          <Disclosure label="What the model chose">
            <Stack gap={4} pt={4}>
              <List size="sm">
                {content.choices.map((choice) => (
                  <List.Item key={choice.id}>
                    {choice.cue_id},{" "}
                    {choice.edge === "at" ? "the sound" : `the ${choice.edge}`}:{" "}
                    {choice.picked}
                    {choice.reason ? ` (${choice.reason})` : ""}
                  </List.Item>
                ))}
              </List>
  </Stack>
          </Disclosure>
        </Paper>
      )}

      {(content.h3_sounds.length > 0 || content.mix_requests.length > 0) && (
        <Paper withBorder p="md">
          <Disclosure label="For the mix">
            <Stack gap={4} pt={4}>
              {content.h3_sounds.length > 0 && (
                <>
                  <Text size="sm">Sounds made with the clips, found at:</Text>
                  <List size="sm">
                    {content.h3_sounds.map((sound) => (
                      <List.Item key={sound.cue_id}>
                        {sound.cue_id} at {exact(sound.chosen_s)}:{" "}
                        {sound.description}
                      </List.Item>
                    ))}
                  </List>
                </>
              )}
              {content.mix_requests.length > 0 && (
                <>
                  <Text size="sm">
                    Swells of an ambience bed that hide a start or a stop:
                  </Text>
                  <List size="sm">
                    {content.mix_requests.map((request, index) => (
                      <List.Item key={index}>
                        {request.cue_id} at {exact(request.second)},{" "}
                        {exact(request.length_s)}: {request.reason}
                      </List.Item>
                    ))}
                  </List>
                </>
              )}
  </Stack>
          </Disclosure>
        </Paper>
      )}
    </Stack>
  );
}

/** "cue_2  Score  0:10.00 to 0:42.50: a quiet piano line", then how each edge was found. */
function PlacedLine({
  projectId,
  item,
  rate,
}: {
  projectId: number;
  item: PlacedSound;
  rate: number;
}) {
  const start = item.story_start_sample / rate;
  const end = start + item.length_samples / rate;
  return (
    <Stack gap={2}>
      <Group gap="xs" wrap="nowrap" align="flex-start">
        <Badge
          size="sm"
          variant="light"
          color={KIND_COLORS[item.kind] ?? "gray"}
          style={{ flexShrink: 0 }}
        >
          {KIND_LABELS[item.kind] ?? item.kind}
        </Badge>
        <Text size="sm">
          <b>{item.item_id}</b>,{" "}
          {item.moment
            ? `lands at ${exact(item.moment.chosen_s)}`
            : formatClockRange(start, end, true)}
          : {item.summary}
        </Text>
      </Group>
      <Disclosure label="How it was placed">
        <Stack gap={2} pt={2}>
          {item.start && <EdgeLine label="Starts" edge={item.start} />}
          {item.end && <EdgeLine label="Stops" edge={item.end} />}
          {item.moment && (
            <Text size="xs" c="dimmed">
              Lands on {item.moment.description} (
              {LADDER_LABELS[item.moment.ladder_step] ?? "found"}, by{" "}
              {CHOSEN_BY_LABELS[item.moment.chosen_by] ?? item.moment.chosen_by}).
            </Text>
          )}
          {(item.join_in || item.join_out) && (
            <Text size="xs" c="dimmed">
              {item.join_in
                ? `Comes in from ${item.join_in.cue_id} (${JOIN_LABELS[item.join_in.type] ?? item.join_in.type}). `
                : ""}
              {item.join_out
                ? `Goes out into ${item.join_out.cue_id} (${JOIN_LABELS[item.join_out.type] ?? item.join_out.type}).`
                : ""}
            </Text>
          )}
          {item.slide_s !== 0 && (
            <Text size="xs" c="dimmed">
              Moved {exact(Math.abs(item.slide_s))}{" "}
              {item.slide_s > 0 ? "later" : "earlier"} to line up with the planned
              change of mood.
            </Text>
          )}
        </Stack>
      </Disclosure>
      {item.notes.map((note) => (
        <Text key={note} size="xs" c="orange">
          {note}
        </Text>
      ))}
      {item.role === "cue" && (
        <MusicPreviewPlayer
          projectId={projectId}
          target={{ cueId: item.cue_id }}
          label="Hear it in context"
        />
      )}
    </Stack>
  );
}

/** A preview of each scene with the music placed as it is, to hear how it sits with the story. */
function ScenePreviews({
  projectId,
  content,
}: {
  projectId: number;
  content: MusicPlacementOut["content"];
}) {
  const scenes = content.timeline.scenes;
  const [sceneRef, setSceneRef] = useState<string | null>(null);
  if (scenes.length === 0) {
    return null;
  }
  const chosen = sceneRef ?? scenes[0].ref;
  return (
    <Stack gap="xs">
      <Group gap="sm" align="flex-end">
        <Select
          aria-label="Scene to hear"
          w={260}
          allowDeselect={false}
          data={scenes.map((scene) => ({ value: scene.ref, label: scene.title }))}
          value={chosen}
          onChange={setSceneRef}
        />
        <Text size="xs" c="dimmed">
          Hear the music with the clips&apos; sound and the narration of one scene.
        </Text>
      </Group>
      <MusicPreviewPlayer
        key={chosen}
        projectId={projectId}
        target={{ sceneId: chosen.slice("scene:".length) }}
        label="Hear the scene"
      />
    </Stack>
  );
}

function EdgeLine({ label, edge }: { label: string; edge: PlacementEdge }) {
  return (
    <Text size="xs" c={edge.flagged ? "red" : "dimmed"}>
      {label} at {exact(edge.chosen_s)} (planned {exact(edge.nominal_s)}):{" "}
      {edge.description}, {LADDER_LABELS[edge.ladder_step] ?? "found"}
      {edge.chosen_by === "model" ? ", chosen by the model" : ""}.
    </Text>
  );
}
