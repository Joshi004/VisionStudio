import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import { ErrorState } from "../../ui/ErrorState";
import {
  useAcceptAsIs,
  useStaleness,
  type AcceptStage,
  type StalenessItem,
} from "../../api/staleness";
import { EmptyState } from "../../ui/EmptyState";
import { Icons } from "../../ui/icons";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import { stepHelp } from "../../help";
import { stepPath } from "../board/boardSteps";

type StalenessPanelProps = {
  projectId: number;
};

/**
 * The stages that "Accept as is" is offered for. The server decides which items can be accepted;
 * this only narrows the stage name to the type the request takes.
 */
const ACCEPT_STAGES: readonly string[] = [
  "story_bible",
  "character_discovery",
  "environment_discovery",
  "scene_discovery",
  "relations",
  "scene_definitions",
  "events",
  "scene_staging",
  "speech_units",
  "shot_plans",
  "shot_definitions",
  "references",
  "prompts",
];

function isAcceptStage(stage: string): stage is AcceptStage {
  return ACCEPT_STAGES.includes(stage);
}

function itemKey(item: StalenessItem): string {
  return [item.stage, item.scene_id, item.shot_id, item.discovery_id, item.unit_id].join("/");
}

/**
 * Everything in the project that is out of date, by step, with the reasons. An artifact whose
 * content is still right can be kept as it is ("Accept as is"): that makes no job and calls no
 * model, and what was made from it stays as it is. For the rest, make it again in its own
 * panel.
 */
export function StalenessPanel({ projectId }: StalenessPanelProps) {
  const { data, isLoading, isError, error, refetch, isRefetching, dataUpdatedAt } =
    useStaleness(projectId);
  const accept = useAcceptAsIs(projectId);

  function acceptItem(item: StalenessItem) {
    if (!isAcceptStage(item.stage)) {
      return;
    }
    accept.mutate({ stage: item.stage, sceneId: item.scene_id, shotId: item.shot_id });
  }

  const count = data?.count ?? 0;

  return (
    <Stack gap="sm">
      <PanelHeader
        title="What is out of date"
        help={stepHelp("out_of_date")}
        updatedAt={dataUpdatedAt}
        primary={
          <Button
            component={Link}
            to={`${stepPath(projectId, "run")}?scope=out_of_date`}
            disabled={count === 0}
            leftSection={<Icons.run size={16} />}
          >
            Run only what is out of date
          </Button>
        }
      />
      {isLoading && <SkeletonRows count={6} />}
      {isError && (
        <ErrorState
          size="sm"
          title="Could not load what is out of date"
          error={error}
          onRetry={refetch}
          retrying={isRefetching}
        />
      )}
      {data !== undefined && count === 0 && (
        <EmptyState
          icon={Icons.done}
          title="Everything is up to date"
          description="Nothing was made from inputs that changed since."
        />
      )}
      {data !== undefined && count > 0 && (
        <Paper withBorder p="md">
          <Stack gap="md">
            {data.groups.map((group) => (
              <Stack key={group.step} gap={6}>
                <Group gap="xs">
                  <Text fw={600} size="sm">
                    {group.label}
                  </Text>
                  <Badge size="sm" variant="light" color="yellow">
                    {group.items.length}
                  </Badge>
                </Group>
                {group.items.map((item) => (
                  <Group key={itemKey(item)} justify="space-between" align="flex-start" wrap="nowrap">
                    <Stack gap={2}>
                      <Text size="sm">{item.title}</Text>
                      {item.reasons.map((reason, index) => (
                        <Text key={`${index}:${reason}`} size="xs" c="dimmed">
                          {reason}
                        </Text>
                      ))}
                    </Stack>
                    {item.acceptable && (
                      <Button
                        size="compact-xs"
                        variant="default"
                        onClick={() => acceptItem(item)}
                        loading={accept.isPending}
                        style={{ flexShrink: 0 }}
                      >
                        Accept as is
                      </Button>
                    )}
                  </Group>
                ))}
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
