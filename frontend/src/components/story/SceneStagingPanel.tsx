import { Stack, Text } from "@mantine/core";

import { useSceneStaging, useStageAllScenes } from "../../api/sceneStaging";
import { stepHelp } from "../../help";
import { EntityChips } from "../../ui/EntityChip";
import { ErrorState } from "../../ui/ErrorState";
import { PaidButton } from "../../ui/PaidButton";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import { SceneStepList } from "../scenes/SceneStepList";
import { zoneName } from "../scenes/sceneWords";
import { useStagingRunner } from "../scenes/stageActions";
import { CharacterChip } from "../scenes/storyNames";
import { useStoryNames } from "../scenes/storyNamesData";
import { bulkGenerateLabel, bulkGenerateTitle } from "./bulkGenerate";

type SceneStagingPanelProps = {
  projectId: number;
};

/**
 * The Scene Staging stage (UX-026): one row per scene with its status and who stands where, by
 * name; a row opens the scene workspace at Staging, where it is read and edited. One model call
 * per scene decides where each character stands, which way they face, which side of the screen
 * they are on and what is behind them, so two people in one room keep their own backgrounds. A
 * scene can be staged once it is defined and its events are extracted.
 */
export function SceneStagingPanel({ projectId }: SceneStagingPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useSceneStaging(projectId);
  const stageAll = useStageAllScenes(projectId);
  const runner = useStagingRunner(projectId);
  const names = useStoryNames(projectId);

  const entries = data?.entries ?? [];
  const environments = data?.environments ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  const allCount = entries.filter((entry) => entry.can_run && entry.status !== "staged").length;
  const anyMade = entries.some((entry) => entry.status !== "not_staged");
  const skipped = stageAll.data?.skipped ?? [];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Scene staging"
        help={stepHelp("scene_staging")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={skipped.map((item) => ({ key: item.scene_id, tone: "warning" as const, text: `Not started: ${item.title}: ${item.reason}` }))}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: bulkGenerateTitle(anyMade, "scene stagings"),
              body: "The model stages each scene that is not staged yet or is out of date. Earlier versions stay.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => stageAll.mutate()}
            loading={stageAll.isPending}
            disabled={isLoading || isError || stageAll.isPending || projectBlocked || allCount === 0}
          >
            {bulkGenerateLabel(anyMade, allCount)}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && <ErrorState size="sm" title="Could not load the scene staging" error={error} onRetry={refetch} retrying={isRefetching} />}
      <SceneStepList
        projectId={projectId}
        entries={entries}
        runner={runner}
        tab="staging"
        projectBlocked={projectBlocked}
        summary={(entry) =>
          entry.staging !== null &&
          entry.staging.placements.length > 0 && (
            <EntityChips>
              {entry.staging.placements.map((placement) => (
                <span key={placement.character_id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <CharacterChip id={placement.character_id} names={names} />
                  <Text component="span" size="xs" c="dimmed">
                    at {zoneName(environments, placement.zone)}
                  </Text>
                </span>
              ))}
              {entry.staging.moves.length > 0 && (
                <Text component="span" size="xs" c="dimmed">
                  · {entry.staging.moves.length} {entry.staging.moves.length === 1 ? "move" : "moves"}
                </Text>
              )}
            </EntityChips>
          )
        }
      />
    </Stack>
  );
}
