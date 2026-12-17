import { useMemo, useState } from "react";
import { Badge, Button } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";

import {
  refreshEnvironmentLibrary,
  requestArchiveEnvironment,
  useLibraryEnvironments,
  type LibraryEnvironment,
} from "../../api/environmentLab";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { DeleteDialog } from "../../ui/selection";
import { ImagePreview, MediaCard, PendingPreview } from "../lab/playground";
import { LibraryGrid, archiveActions, useArchivedFilter } from "../lab/library";
import { useLibraryItemsDeletion } from "../library/useLibraryItemsDeletion";
import { eraText } from "./environmentLabView";

type EnvironmentLibraryProps = {
  onOpen: (environmentId: number) => void;
  onNew: () => void;
};

const NOUN = ["environment", "environments"] as const;

const keyOf = (item: LibraryEnvironment) => item.id;
const labelOf = (item: LibraryEnvironment) => item.name;
const isArchived = (item: LibraryEnvironment) => item.archived;
const searchText = (item: LibraryEnvironment) =>
  [item.name, eraText(item), item.description, item.origin?.project_name ?? ""].join(" ");

/** The badges of a card and of the page's header: the version, archived, made by a project. */
export function EnvironmentBadges({
  environment,
  full = false,
}: {
  environment: LibraryEnvironment;
  full?: boolean;
}) {
  return (
    <>
      {environment.version !== null && (
        <Badge variant="light" title="The newest version of this environment">
          v{environment.version}
        </Badge>
      )}
      {environment.archived && (
        <Badge variant="light" color="gray" leftSection={<Icons.archive size={ICON_SIZE.badge} />}>
          Archived
        </Badge>
      )}
      {environment.origin !== null && (
        <Badge
          variant="light"
          color="teal"
          title={`Made from the environment "${environment.origin.discovery_id}" of the project ${environment.origin.project_name}`}
        >
          {full ? `From ${environment.origin.project_name}` : "From a project"}
        </Badge>
      )}
    </>
  );
}

/**
 * The Environments library (§4.16, UX-030), on the same template as the characters: every place
 * as a card, newest first, with search, the archived filter and selection; the bulk bar archives
 * (with Undo) or deletes through the one `DeleteDialog`.
 */
export function EnvironmentLibrary({ onOpen, onNew }: EnvironmentLibraryProps) {
  const queryClient = useQueryClient();
  const { includeArchived } = useArchivedFilter();
  const library = useLibraryEnvironments(includeArchived);
  const environments = useMemo(
    () => library.data?.pages.flatMap((page) => page.environments) ?? [],
    [library.data],
  );
  const [asking, setAsking] = useState<{ id: number; name: string }[] | null>(null);
  const deletion = useLibraryItemsDeletion({ kind: "environment", items: asking, onClose: () => setAsking(null) });

  const newButton = (
    <Button size="xs" leftSection={<Icons.add size={ICON_SIZE.button} />} onClick={onNew}>
      New environment
    </Button>
  );

  return (
    <LibraryGrid
      items={environments}
      keyOf={keyOf}
      searchText={searchText}
      noun={NOUN}
      query={library}
      onOpen={onOpen}
      description="A description and a wide picture of the empty place. Every change makes a new version, and each version keeps its own picture."
      actions={newButton}
      archived={{ isArchived }}
      minCardWidth={240}
      skeletonRatio={16 / 9}
      emptyTitle="No environments yet."
      emptyDescription="Make one here, or let a story project make its places."
      emptyAction={newButton}
      renderCard={(environment, context) => (
        <MediaCard
          itemKey={environment.id}
          selection={context.selection}
          focused={context.focused}
          onOpen={() => onOpen(environment.id)}
          label={environment.name}
          preview={
            environment.image !== null ? (
              <ImagePreview src={environment.image.url} alt={`${environment.name}, reference picture`} ratio={16 / 9} />
            ) : (
              <PendingPreview ratio={16 / 9}>No picture yet</PendingPreview>
            )
          }
          title={environment.name}
          subtitle={eraText(environment)}
          status={<EnvironmentBadges environment={environment} />}
        />
      )}
      bulkActions={(selected) => [
        ...archiveActions({
          items: selected,
          keyOf,
          labelOf,
          isArchived,
          setArchived: (item, archived) => requestArchiveEnvironment(item.id, archived),
          noun: NOUN,
          onSettled: () => void refreshEnvironmentLibrary(queryClient),
        }),
        {
          id: "delete",
          label: "Delete…",
          icon: Icons.delete,
          destructive: true,
          onRun: () => setAsking(selected.map((item) => ({ id: item.id, name: item.name }))),
        },
      ]}
    >
      <DeleteDialog {...deletion} />
    </LibraryGrid>
  );
}
