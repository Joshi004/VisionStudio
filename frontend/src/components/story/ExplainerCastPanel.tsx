import { Paper, Stack } from "@mantine/core";

import { useProjectCast } from "../../api/projectCast";
import { stepHelp } from "../../help";
import { ErrorState } from "../../ui/ErrorState";
import { KeyValueList } from "../../ui/KeyValueList";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";

type ExplainerCastPanelProps = {
  projectId: number;
};

/**
 * The cast of an explainer: its presenter and its set, chosen when the project was created.
 * They cannot be changed, and the presenter's voice is also the narrator's.
 */
export function ExplainerCastPanel({ projectId }: ExplainerCastPanelProps) {
  const cast = useProjectCast(projectId);
  const presenter = cast.data?.characters[0];
  const set = cast.data?.environments[0];

  return (
    <Stack gap="sm">
      <PanelHeader title="Presenter and set" help={stepHelp("cast")} updatedAt={cast.dataUpdatedAt} />
      {cast.isPending && <SkeletonRows count={2} />}
      {cast.isError && (
        <ErrorState
          size="sm"
          title="Could not load the presenter and the set"
          error={cast.error}
          onRetry={() => void cast.refetch()}
          retrying={cast.isRefetching}
        />
      )}
      {cast.data && (
        <Paper withBorder p="md">
          <KeyValueList
            items={[
              { label: "Presenter", value: presenter?.name ?? "None" },
              { label: "Set", value: set?.name ?? "A studio designed from the script" },
            ]}
          />
        </Paper>
      )}
    </Stack>
  );
}
