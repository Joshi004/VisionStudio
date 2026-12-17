import { useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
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
import { SelectAllHeader, SelectionCheckbox, selectableRowProps, useListKeyboard, useSelection } from "../../ui/selection";
import type { SelectionOf } from "../../ui/selection";
import { LibraryBulkActions } from "../library/LibraryBulkActions";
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

function EnvironmentCard({
  environment,
  onOpen,
  selection,
  focused,
}: {
  environment: LibraryEnvironment;
  onOpen: () => void;
  selection: SelectionOf<number>;
  /** The grid's keyboard is on this card (J/K). */
  focused?: boolean;
}) {
  return (
    <Paper
      withBorder
      p="xs"
      {...selectableRowProps(selection, environment.id, { variant: "card", focused })}
    >
      <SelectionCheckbox selection={selection} itemKey={environment.id} label={environment.name} overlay />
      <UnstyledButton
        onClick={onOpen}
        style={{ display: "block", width: "100%" }}
      >
        <Stack gap={6}>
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

function keyOfItem(item: LibraryEnvironment): number {
  return item.id;
}

/**
 * The library: every environment as a card, newest first. Archived environments are hidden
 * unless asked for. Cards can be selected to delete several
 * together (§4.10): the checkbox or ⌘-click selects, J/K move, X selects, Enter opens.
 */
export function EnvironmentLibrary({ onOpen, onNew }: EnvironmentLibraryProps) {
  const [showArchived, setShowArchived] = useState(false);
  const library = useLibraryEnvironments(showArchived);
  const environments = useMemo(() => library.data?.pages.flatMap((page) => page.environments) ?? [], [library.data]);
  const ids = useMemo(() => environments.map((item) => item.id), [environments]);
  // The selection survives "Show archived": what it hides stays selected, counted as hidden.
  const selection = useSelection<number, LibraryEnvironment>({ orderedKeys: ids, items: environments, keyOf: keyOfItem });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({ keys: ids, containerRef, selection, onOpen });

  return (
    <Stack gap="md" ref={containerRef}>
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
          <SelectAllHeader selection={selection} noun="environments" />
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
            selection={selection}
            focused={keyboard.focusedKey === environment.id}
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

      <LibraryBulkActions kind="environment" selection={selection} selected={selection.items} />
    </Stack>
  );
}
