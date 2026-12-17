import { Badge, Group, Stack } from "@mantine/core";

import { useExtractAllEvents, useSceneEvents } from "../../api/sceneEvents";
import { stepHelp } from "../../help";
import { ErrorState } from "../../ui/ErrorState";
import { PaidButton } from "../../ui/PaidButton";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import { SceneStepList } from "../scenes/SceneStepList";
import { useEventsRunner } from "../scenes/stageActions";
import { CharacterChip } from "../scenes/storyNames";
import { useStoryNames } from "../scenes/storyNamesData";
import type { SpeechMode } from "../projects/speechModes";
import { bulkGenerateLabel, bulkGenerateTitle } from "./bulkGenerate";

type SceneEventsPanelProps = {
  projectId: number;
  /** The project's speech mode. The editor (in the scene workspace) reads it from the project. */
  speechMode: SpeechMode;
};

/**
 * The Event Extraction stage (UX-026): one row per scene with its status, how many events it has,
 * what is not covered and who speaks; a row opens the scene workspace at Events, where they are
 * read, edited and reordered. One model call per scene lists what happens in it, in story order,
 * as narration, dialogue, actions, sounds and pauses. A scene can only be extracted once it is
 * defined. **Generate missing** covers every defined scene whose events are missing or out of date.
 */
export function SceneEventsPanel({ projectId }: SceneEventsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useSceneEvents(projectId);
  const extractAll = useExtractAllEvents(projectId);
  const runner = useEventsRunner(projectId);
  const names = useStoryNames(projectId);

  const entries = data?.entries ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  // What "Generate missing" would start: the scenes that may run and are not extracted and current.
  const allCount = entries.filter((entry) => entry.can_run && entry.status !== "extracted").length;
  const anyMade = entries.some((entry) => entry.status !== "not_extracted");
  const skipped = extractAll.data?.skipped ?? [];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Scene events"
        help={stepHelp("events")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={skipped.map((item) => ({ key: item.scene_id, tone: "warning" as const, text: `Not started: ${item.title}: ${item.reason}` }))}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: bulkGenerateTitle(anyMade, "scene events"),
              body: "The model lists the narration and dialogue events of each scene that has none yet or is out of date. Earlier versions stay.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => extractAll.mutate()}
            loading={extractAll.isPending}
            disabled={isLoading || isError || extractAll.isPending || projectBlocked || allCount === 0}
          >
            {bulkGenerateLabel(anyMade, allCount)}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && <ErrorState size="sm" title="Could not load the scene events" error={error} onRetry={refetch} retrying={isRefetching} />}
      <SceneStepList
        projectId={projectId}
        entries={entries}
        runner={runner}
        tab="events"
        projectBlocked={projectBlocked}
        summary={(entry) => {
          if (entry.events === null) {
            return null;
          }
          const speakers = [...new Set(entry.events.events.map((event) => event.speaker_id).filter((id): id is string => !!id))];
          const uncovered = entry.events.uncovered.length;
          return (
            <Group gap={6}>
              <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
                {entry.events.events.length} {entry.events.events.length === 1 ? "event" : "events"}
              </Badge>
              {uncovered > 0 && (
                <Badge variant="light" color="yellow" style={{ textTransform: "none" }} title="Pieces of the scene's text that no narration or dialogue event covers">
                  {uncovered} not covered
                </Badge>
              )}
              {speakers.map((id) => (
                <CharacterChip key={id} id={id} names={names} />
              ))}
            </Group>
          );
        }}
      />
    </Stack>
  );
}
