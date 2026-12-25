import { Badge, Stack } from "@mantine/core";

import { useProjectCast } from "../../api/projectCast";
import { stepHelp } from "../../help";
import { EntityList, EntityRow } from "../../ui/EntityRow";
import { ErrorState } from "../../ui/ErrorState";
import { Icons } from "../../ui/icons";
import { SkeletonRows } from "../../ui/Skeletons";
import { PanelHeader } from "../../ui/step";
import { useLibraryCharacterPicture, useLibraryEnvironmentPicture } from "../entities/pictures";

function RoleBadge({ children }: { children: string }) {
  return (
    <Badge variant="light" color="gray" style={{ textTransform: "none" }}>
      {children}
    </Badge>
  );
}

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
  const presenterPicture = useLibraryCharacterPicture(presenter?.library_id ?? null);
  const setPicture = useLibraryEnvironmentPicture(set?.library_id ?? null);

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
        <EntityList aria-label="Presenter and set">
          <EntityRow
            title={presenter?.name ?? "No presenter"}
            badges={<RoleBadge>Presenter</RoleBadge>}
            picture={presenterPicture}
            placeholderIcon={Icons.characters}
            description="Speaks on camera; the voice-over uses the same voice."
          />
          <EntityRow
            title={set?.name ?? "A studio designed from the script"}
            badges={<RoleBadge>Set</RoleBadge>}
            shape="landscape"
            picture={setPicture}
            placeholderIcon={Icons.environments}
          />
        </EntityList>
      )}
    </Stack>
  );
}
