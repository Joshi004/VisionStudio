import { useState } from "react";
import {
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  UnstyledButton,
} from "@mantine/core";

import { useLibraryEnvironments, type LibraryEnvironment } from "../../api/environmentLab";
import { ErrorState } from "../../ui/ErrorState";
import { useSelection } from "../../hooks/useSelection";
import { BulkSelectionBar } from "../bulk/BulkSelectionBar";
import { BulkDeleteLibraryItemsModal } from "../library/BulkDeleteLibraryItemsModal";
import { eraText } from "./environmentLabView";
import { tokens } from "../../ui/theme";
import { SkeletonCards } from "../../ui/Skeletons";

type EnvironmentLibraryProps = {
  onOpen: (environmentId: number) => void;
  onNew: () => void;
};

const PICTURE_STYLE = {
  width: "100%",
  aspectRatio: "16 / 9",
  objectFit: "cover",
  background: tokens.stage,
  borderRadius: 4,
  display: "block",
} as const;

type CardSelection = {
  /** Select mode: a click ticks the card instead of opening it. */
  selecting: boolean;
  checked: boolean;
  onToggle: () => void;
};

function EnvironmentCard({
  environment,
  onOpen,
  selection,
}: {
  environment: LibraryEnvironment;
  onOpen: () => void;
  selection: CardSelection;
}) {
  return (
    <Paper withBorder p="xs">
      <UnstyledButton
        onClick={selection.selecting ? selection.onToggle : onOpen}
        style={{ display: "block", width: "100%" }}
      >
        <Stack gap={6}>
          {selection.selecting && (
            <Checkbox
              checked={selection.checked}
              readOnly
              tabIndex={-1}
              style={{ pointerEvents: "none" }}
              aria-label={`Select ${environment.name}`}
            />
          )}
          {environment.image !== null ? (
            <img
              src={environment.image.url}
              alt={`${environment.name}, reference picture`}
              loading="lazy"
              style={PICTURE_STYLE}
            />
          ) : (
            <div
              style={{
                ...PICTURE_STYLE,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text size="xs" c="dimmed">
                No picture yet
              </Text>
            </div>
          )}
          <Text size="sm" fw={600} lineClamp={1} title={environment.name}>
            {environment.name}
          </Text>
          <Text size="xs" c="dimmed" lineClamp={1} title={eraText(environment)}>
            {eraText(environment)}
          </Text>
          <Group gap={4}>
            {environment.version !== null && (
              <Badge variant="light" color="blue" title="The newest version">
                v{environment.version}
              </Badge>
            )}
            {environment.archived && (
              <Badge variant="light" color="orange">
                archived
              </Badge>
            )}
            {environment.origin !== null && (
              <Badge
                variant="light"
                color="teal"
                title={`Made from the project ${environment.origin.project_name}`}
              >
                from project
              </Badge>
            )}
          </Group>
        </Stack>
      </UnstyledButton>
    </Paper>
  );
}

/**
 * The library: every environment as a card, newest first. Archived environments are hidden
 * unless asked for. Select mode ticks several cards to delete them together.
 */
export function EnvironmentLibrary({ onOpen, onNew }: EnvironmentLibraryProps) {
  const [showArchived, setShowArchived] = useState(false);
  const library = useLibraryEnvironments(showArchived);
  const environments = library.data?.pages.flatMap((page) => page.environments) ?? [];
  const selection = useSelection();
  const [bulkDeleting, setBulkDeleting] = useState<{ id: number; name: string }[] | null>(null);

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start">
        <Text size="sm" c="dimmed" maw={680}>
          Your places: a description and a wide reference picture of the empty place. Open one to
          make its picture. Every change makes a new version, and each version keeps its own
          picture.
        </Text>
        <Group gap="md">
          <Switch
            label="Show archived"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.currentTarget.checked)}
          />
          <BulkSelectionBar
            selection={selection}
            shownIds={environments.map((environment) => environment.id)}
            onDelete={() =>
              setBulkDeleting(
                environments
                  .filter((environment) => selection.selected.has(environment.id))
                  .map((environment) => ({ id: environment.id, name: environment.name })),
              )
            }
          />
          <Button onClick={onNew}>New environment</Button>
        </Group>
      </Group>

      {library.isLoading && <SkeletonCards count={6} cols={3} mediaRatio={16 / 9} lines={1} />}
      {library.isError && (
        <ErrorState
          title="Could not load the environments"
          error={library.error}
          onRetry={library.refetch}
          retrying={library.isRefetching}
        />
      )}
      {library.data && environments.length === 0 && (
        <Text size="sm" c="dimmed">
          {showArchived ? "No environments yet." : "No environments yet. Press New environment."}
        </Text>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 4 }} spacing="sm">
        {environments.map((environment) => (
          <EnvironmentCard
            key={environment.id}
            environment={environment}
            onOpen={() => onOpen(environment.id)}
            selection={{
              selecting: selection.selecting,
              checked: selection.selected.has(environment.id),
              onToggle: () => selection.toggle(environment.id),
            }}
          />
        ))}
      </SimpleGrid>

      {library.hasNextPage && (
        <Group>
          <Button
            variant="default"
            loading={library.isFetchingNextPage}
            onClick={() => void library.fetchNextPage()}
          >
            Load more
          </Button>
        </Group>
      )}

      <BulkDeleteLibraryItemsModal
        kind="environment"
        items={bulkDeleting}
        onClose={() => setBulkDeleting(null)}
        onFinished={selection.stop}
      />
    </Stack>
  );
}
