import { Alert, Badge, Group, Stack, Text } from "@mantine/core";

import { ErrorState } from "../../ui/ErrorState";
import { isJobActive } from "../../api/polling";
import { useLookStateResolution, useResolveLooksAndStates, type LookStateScene } from "../../api/lookStateResolution";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { PromptHoverCard } from "./PromptHoverCard";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { PaidButton } from "../../ui/PaidButton";
import { SkeletonRows } from "../../ui/Skeletons";
import { OutOfDateNotice, PanelHeader } from "../../ui/step";
import { useUrlParam } from "../../ui/useUrlState";
import { stepHelp } from "../../help";
import { LookStateLine } from "../scenes/otherTabs";
import { SCENE_PARAM, usePointedRow } from "../scenes/sceneList";
import { useSceneOpener } from "../scenes/sceneOpener";
import { SceneWorkspace } from "../scenes/SceneWorkspace";
import { useStoryNames } from "../scenes/storyNamesData";

type LooksAndStatesPanelProps = {
  projectId: number;
};

/**
 * The scenes as rows (UX-026): each scene's requests, in its own words, with the character or
 * place by name and picture, and what each became. A row opens the scene workspace at Looks and
 * states; `?scene=` scrolls to and marks a scene.
 */
function SceneRows({ projectId, scenes }: { projectId: number; scenes: readonly LookStateScene[] }) {
  const opener = useSceneOpener();
  const names = useStoryNames(projectId);
  const [pointed] = useUrlParam("scene", SCENE_PARAM);
  const pointedRef = usePointedRow(pointed, scenes.length > 0);
  return (
    <EntityList aria-label="Scenes">
      {scenes.map((scene) => (
        <EntityRow
          key={scene.id}
          ref={scene.id === pointed ? pointedRef : undefined}
          noPicture
          title={scene.title}
          subtitle={`Scene ${scene.index}`}
          status={!scene.resolved ? "not_started" : scene.current ? "done" : "out_of_date"}
          statusDetail={scene.resolved && !scene.current ? "The scene was regenerated after its looks and states were settled." : undefined}
          onOpen={() => opener.open(scene.id, "looks")}
          active={opener.isActive(scene.id) || scene.id === pointed}
        >
          <Stack gap={6}>
            {scene.environment === null && scene.looks.length === 0 && (
              <Text size="sm" c="dimmed">
                Nothing special asked for.
              </Text>
            )}
            {scene.environment !== null && <LookStateLine kind="place" item={scene.environment} names={names} />}
            {scene.looks.map((look) => (
              <LookStateLine key={look.subject_id} kind="look" item={look} names={names} />
            ))}
          </Stack>
          {opener.inline?.id === scene.id && (
            <SceneWorkspace projectId={projectId} sceneId={scene.id} tab={opener.inline.tab} onTab={opener.setInlineTab} withTabs />
          )}
        </EntityRow>
      ))}
    </EntityList>
  );
}

/**
 * The look and environment-state resolution: after all scenes are defined, one model call maps
 * every look and state they asked for to the default, an existing named look or state, or one
 * new entry that scenes with the same need share. Pictures for the new ones are made later.
 */
export function LooksAndStatesPanel({ projectId }: LooksAndStatesPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useLookStateResolution(projectId);
  const resolve = useResolveLooksAndStates(projectId);

  const job = data?.job ?? null;
  const active = isJobActive(job);
  const version = data?.version ?? null;
  const scenes = data?.scenes ?? [];
  const reasons = data?.reasons ?? [];

  return (
    <Stack gap="sm">
      <PanelHeader
        title="Looks and environment states"
        help={stepHelp("resolution")}
        updatedAt={dataUpdatedAt}
        blocked={active ? null : (data?.blocked_reason ?? null)}
        primary={
          <PaidButton
            cost={{ paidCalls: 1 }}
            confirm={{
              title:
                version !== null
                  ? "Regenerate the looks and states?"
                  : "Generate the looks and states?",
              body: "The model settles the looks and environment states every scene asked for. Earlier versions stay.",
              confirmLabel: version !== null ? "Regenerate" : "Generate",
            }}
            onConfirm={() => resolve.mutate()}
            loading={resolve.isPending || active}
            disabled={isLoading || isError || !(data?.can_run ?? false)}
          >
            {version !== null ? "Regenerate" : "Generate"}
          </PaidButton>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load the looks and states"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {(version !== null || (job !== null && job.status !== "succeeded")) && (
        <Group gap="xs">
          {version !== null && (
            <PromptHoverCard jobId={version.job_id} source={version.source}>
              <Badge variant="light" style={{ cursor: "help" }}>
                v{version.version}
              </Badge>
            </PromptHoverCard>
          )}
          {job !== null && job.status !== "succeeded" && <JobStatusBadge job={job} />}
        </Group>
      )}
      {job?.status === "failed" && (
        <Alert color="red" p="xs" title="The last resolution failed">
          {job.error ?? "The job failed."}
        </Alert>
      )}
      {reasons.length > 0 && (
        <OutOfDateNotice
          message="Something the looks and states were settled from has changed."
          hint="Regenerate them to settle them again."
          reasons={reasons}
        />
      )}
      {version !== null && scenes.length > 0 && <SceneRows projectId={projectId} scenes={scenes} />}
    </Stack>
  );
}
