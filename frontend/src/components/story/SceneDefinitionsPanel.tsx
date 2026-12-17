import { Stack } from "@mantine/core";

import { useDefineAllScenes, useSceneDefinitions } from "../../api/sceneDefinitions";
import { stepHelp } from "../../help";
import { EntityChips } from "../../ui/EntityChip";
import { ErrorState } from "../../ui/ErrorState";
import { PaidButton } from "../../ui/PaidButton";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import { SceneStepList } from "../scenes/SceneStepList";
import { useDefinitionRunner } from "../scenes/stageActions";
import { CharacterChip, EnvironmentChip } from "../scenes/storyNames";
import { useStoryNames } from "../scenes/storyNamesData";
import { bulkGenerateLabel, bulkGenerateTitle } from "./bulkGenerate";

type SceneDefinitionsPanelProps = {
  projectId: number;
};

/**
 * The Scene Definition stage (UX-026): one row per scene with its status, its place and its
 * characters by name; a row opens the scene workspace at Definition, where it is read and edited.
 * One model call per scene writes its story context, where and when it happens, who is in it,
 * the mood, the dramatic goal and where each character starts and ends. **Generate missing**
 * covers every scene that is not defined and up to date; selected scenes can be made again.
 */
export function SceneDefinitionsPanel({ projectId }: SceneDefinitionsPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } = useSceneDefinitions(projectId);
  const defineAll = useDefineAllScenes(projectId);
  const runner = useDefinitionRunner(projectId);
  const names = useStoryNames(projectId);

  const entries = data?.entries ?? [];
  const projectBlocked = (data?.blocked_reason ?? null) !== null;
  // What "Generate missing" would start: the scenes that may run and are not defined and up to date.
  const allCount = entries.filter((entry) => entry.can_run && entry.status !== "defined").length;
  const anyMade = entries.some((entry) => entry.status !== "not_defined");
  const skipped = defineAll.data?.skipped ?? [];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Scene definitions"
        help={stepHelp("scene_definitions")}
        updatedAt={dataUpdatedAt}
        blocked={data?.blocked_reason ?? null}
        notes={skipped.map((item) => ({ key: item.scene_id, tone: "warning" as const, text: `Not started: ${item.title}: ${item.reason}` }))}
        primary={
          <PaidButton
            cost={{ paidCalls: allCount }}
            confirm={{
              title: bulkGenerateTitle(anyMade, "scene definitions"),
              body: "The model writes a definition for each scene that is not defined or is out of date. Earlier versions stay.",
              confirmLabel: "Generate",
            }}
            onConfirm={() => defineAll.mutate()}
            loading={defineAll.isPending}
            disabled={isLoading || isError || defineAll.isPending || projectBlocked || allCount === 0}
          >
            {bulkGenerateLabel(anyMade, allCount)}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && <ErrorState size="sm" title="Could not load the scene definitions" error={error} onRetry={refetch} retrying={isRefetching} />}
      <SceneStepList
        projectId={projectId}
        entries={entries}
        runner={runner}
        tab="definition"
        projectBlocked={projectBlocked}
        summary={(entry) =>
          entry.definition !== null && (
            <EntityChips>
              <EnvironmentChip id={entry.definition.environment_id} names={names} />
              {entry.definition.characters.map((id) => (
                <CharacterChip key={id} id={id} names={names} />
              ))}
            </EntityChips>
          )
        }
      />
    </Stack>
  );
}
