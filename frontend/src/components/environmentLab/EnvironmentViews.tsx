import { Loader, SimpleGrid, Stack, Text } from "@mantine/core";

import { useLabEnvironmentViews, useRemakeLabView } from "../../api/environmentViews";
import { EnvironmentViewCard } from "./EnvironmentViewCard";
import { confirmThen } from "../../ui/confirmAction";
import { ErrorState } from "../../ui/ErrorState";

/**
 * The views of one environment: the place seen from other directions than its canonical picture.
 * A story project's view plan creates each one, and its picture is the canonical picture edited
 * to look another way. A view can be made again from the newest canonical picture.
 */
export function EnvironmentViews({ environmentId }: { environmentId: number }) {
  const views = useLabEnvironmentViews(environmentId);
  const remake = useRemakeLabView(environmentId);

  return (
    <Stack gap="xs">
      <Text size="sm" fw={600}>
        Views
      </Text>
      {views.isLoading && <Loader size="xs" />}
      {views.isError && (
        <ErrorState
          size="sm"
          title="Could not load the views"
          error={views.error}
          onRetry={() => void views.refetch()}
          retrying={views.isRefetching}
        />
      )}
      {views.data?.length === 0 && (
        <Text size="sm" c="dimmed">
          No views yet. A story project&apos;s view plan makes them, from the picture in use.
        </Text>
      )}
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      {views.data?.map((view) => (
        <EnvironmentViewCard
          key={view.id}
          view={view}
          onRemake={() =>
            confirmThen(
              {
                title:
                  view.status === "ready"
                    ? `Regenerate the view ${view.name}?`
                    : `Generate the view ${view.name}?`,
                body: "The remote server edits the newest canonical picture to look this way. Earlier pictures are kept.",
                cost: { remoteJobs: 1, remoteUnit: "picture" },
                confirmLabel: view.status === "ready" ? "Regenerate" : "Generate",
              },
              () => remake.mutate(view.id),
            )
          }
          remaking={remake.isPending && remake.variables === view.id}
        />
      ))}
      </SimpleGrid>
    </Stack>
  );
}
