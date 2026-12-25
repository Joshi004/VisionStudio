import { Badge, Button, Group, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import { useLookStateResolution, type LookStateItem } from "../../api/lookStateResolution";
import { useSpeechAudio } from "../../api/speechAudio";
import { useSpeechUnits } from "../../api/speechUnits";
import { EmptyState } from "../../ui/EmptyState";
import { ErrorState } from "../../ui/ErrorState";
import { Icons, ICON_SIZE } from "../../ui/icons";
import { AudioPlayer } from "../../ui/media";
import { SkeletonRows } from "../../ui/Skeletons";
import { StatusBadge, toStatus } from "../../ui/status";
import { stepPath } from "../board/boardSteps";
import { CardSection } from "../entities/CardSection";
import { CharacterChip, EnvironmentChip } from "./storyNames";
import { useStoryNames, type StoryNames } from "./storyNamesData";
import { firstWords } from "./sceneWords";
import classes from "./scenes.module.css";

type TabProps = { projectId: number; sceneId: string };

/** A link that opens a step of the project at this scene (`?scene=`). */
function OpenStep({ projectId, step, sceneId, label }: { projectId: number; step: string; sceneId: string; label: string }) {
  return (
    <Button
      size="compact-sm"
      variant="default"
      component={Link}
      to={`${stepPath(projectId, step)}?scene=${encodeURIComponent(sceneId)}`}
      leftSection={<Icons.open size={ICON_SIZE.inline} />}
    >
      {label}
    </Button>
  );
}

/** How a request was settled: a kind, not a status. */
const HOW: Record<LookStateItem["how"], { label: string; color: string; title: string }> = {
  default: { label: "Default", color: "gray", title: "The look or picture as defined" },
  reuse: { label: "Reused", color: "blue", title: "A named look or state that already existed in the library" },
  new: { label: "New", color: "green", title: "Made by this resolution; its pictures are drawn later" },
};

/** One request of the scene, in its own words, and what it became. */
export function LookStateLine({ kind, item, names }: { kind: "place" | "look"; item: LookStateItem; names?: StoryNames }) {
  const how = HOW[item.how];
  return (
    <Stack gap={2}>
      <Group gap={6} wrap="wrap">
        {kind === "place" ? <EnvironmentChip id={item.subject_id} names={names} /> : <CharacterChip id={item.subject_id} names={names} />}
        <Text size="sm">&ldquo;{item.request}&rdquo;</Text>
        <Text component="span" c="dimmed" aria-label="becomes" style={{ display: "inline-flex" }}>
          <Icons.arrowRight size={ICON_SIZE.inline} />
        </Text>
        <Text size="sm" fw={500}>
          {item.id !== null ? (item.name ?? item.id) : "As defined"}
        </Text>
        <Badge variant="light" color={how.color} title={how.title} style={{ textTransform: "none" }}>
          {how.label}
        </Badge>
      </Group>
      {item.description !== null && (
        <Text size="xs" c="dimmed">
          {item.description}
        </Text>
      )}
    </Stack>
  );
}

/** The Looks and states tab: what the scene asked for, and what each request became. */
export function LooksTab({ projectId, sceneId }: TabProps) {
  const query = useLookStateResolution(projectId);
  const names = useStoryNames(projectId);
  if (query.isLoading) {
    return <SkeletonRows count={3} />;
  }
  if (query.isError) {
    return <ErrorState size="sm" title="Could not load the looks and states" error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />;
  }
  const scene = query.data?.scenes.find((item) => item.id === sceneId);
  const open = <OpenStep projectId={projectId} step="resolution" sceneId={sceneId} label="Open the step" />;
  if (!scene || query.data?.version === null) {
    return (
      <EmptyState
        size="sm"
        title="No looks or states settled yet"
        description={query.data?.blocked_reason ?? "They are settled for every scene at once, in Resolve looks and states."}
        action={open}
      />
    );
  }
  return (
    <CardSection
      title="Looks and states"
      status={!scene.resolved ? "not_started" : scene.current ? "done" : "out_of_date"}
      statusDetail={scene.resolved && !scene.current ? "The scene changed after its looks and states were settled." : undefined}
      actions={open}
    >
      <Text size="xs" c="dimmed">
        Settled for every scene at once, in one model call: regenerate them in the step.
      </Text>
      {scene.environment === null && scene.looks.length === 0 && (
        <Text size="sm" c="dimmed">
          This scene asked for nothing special.
        </Text>
      )}
      {scene.environment !== null && <LookStateLine kind="place" item={scene.environment} names={names} />}
      {scene.looks.map((look) => (
        <LookStateLine key={look.subject_id} kind="look" item={look} names={names} />
      ))}
    </CardSection>
  );
}

/** The Speech tab: the scene's speech units, who says them, and the audio made or recorded. */
export function SpeechTab({ projectId, sceneId }: TabProps) {
  const units = useSpeechUnits(projectId);
  const audio = useSpeechAudio(projectId);
  const names = useStoryNames(projectId);
  if (units.isLoading) {
    return <SkeletonRows count={4} />;
  }
  if (units.isError) {
    return <ErrorState size="sm" title="Could not load the speech" error={units.error} onRetry={() => void units.refetch()} retrying={units.isRefetching} />;
  }
  const entry = units.data?.entries.find((item) => item.id === sceneId);
  const sceneAudio = audio.data?.scenes.find((item) => item.scene_id === sceneId) ?? null;
  const take = sceneAudio?.take ?? null;
  const unitAudio = new Map((sceneAudio?.units ?? []).map((item) => [item.unit_id, item]));
  const open = <OpenStep projectId={projectId} step={take !== null ? "speech_synthesis" : "speech_units"} sceneId={sceneId} label="Open the step" />;
  if (!entry || entry.units === null) {
    return (
      <EmptyState
        size="sm"
        title="The speech is not planned yet"
        description={entry?.blocked_reason ?? "Plan the speech splits the scene's events into lines to say."}
        action={<OpenStep projectId={projectId} step="speech_units" sceneId={sceneId} label="Open Plan the speech" />}
      />
    );
  }
  const seconds = entry.units.units.reduce((sum, unit) => sum + unit.estimated_seconds, 0);
  return (
    <Stack gap="md">
      <CardSection
        title={`Speech · ${entry.units.units.length} ${entry.units.units.length === 1 ? "line" : "lines"} · about ${Math.round(seconds)} s`}
        status={toStatus(entry.status)}
        actions={open}
      >
        {entry.reasons.map((reason) => (
          <Text key={reason} size="xs" c="dimmed">
            {reason}
          </Text>
        ))}
        {take !== null && (
          <Stack gap={4}>
            <Group gap="xs">
              <Text size="sm" fw={600}>
                The scene&apos;s take
              </Text>
              <StatusBadge status={toStatus(take.status)} />
              <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
                {sceneAudio?.take_source === "recorded" ? "Recorded" : "Generated"}
              </Badge>
            </Group>
            {take.audio !== null && (
              <AudioPlayer src={take.audio.url} label={`The take of the scene`} duration={take.audio.measured_seconds} variant="compact" />
            )}
            {take.awaiting_recording && (
              <Text size="xs" c="dimmed">
                Waits for your recording.
              </Text>
            )}
          </Stack>
        )}
        <div>
          {entry.units.units.map((unit, index) => {
            const made = unitAudio.get(unit.id);
            return (
              <div key={unit.id} className={classes.unit}>
                <div className={classes.unitHead}>
                  <span>{index + 1}</span>
                  {unit.kind === "dialogue" && unit.speaker_id ? (
                    <CharacterChip id={unit.speaker_id} names={names} />
                  ) : (
                    <span>Narrator</span>
                  )}
                  {unit.delivery && <span>{firstWords(unit.delivery.emotion, 40)}</span>}
                  <span>≈ {unit.estimated_seconds.toFixed(1)} s</span>
                  {made && take === null && made.status !== "ready" && <StatusBadge status={toStatus(made.status)} />}
                </div>
                <Text size="sm" style={{ wordBreak: "break-word" }}>
                  {unit.text}
                </Text>
                {made?.audio && take === null && (
                  <AudioPlayer src={made.audio.url} label={`Line ${index + 1}`} duration={made.audio.measured_seconds} variant="compact" />
                )}
              </div>
            );
          })}
        </div>
      </CardSection>
    </Stack>
  );
}
