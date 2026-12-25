import { Button, Group, Loader, Stack, Text } from "@mantine/core";

import { takeStatus, useCharacterTakes } from "../../api/characterLab";
import { ErrorState } from "../../ui/ErrorState";
import { useNow } from "../../hooks/useNow";
import type { CharacterTake } from "../../api/characterLab";
import { TakeCard } from "./TakeCard";

type TakeGalleryProps = {
  characterId: number;
  /** "New take from this": the page fills the Create panel from the take. */
  onReuse: (take: CharacterTake) => void;
};

/**
 * Everything made with this character, newest first, a page at a time. A take goes only with
 * the picture, speech or clip it made, deleted in its lab. While one is running the page asks
 * again by itself, and the clock of each running step counts up.
 */
export function TakeGallery({ characterId, onReuse }: TakeGalleryProps) {
  const gallery = useCharacterTakes(characterId);
  const takes = gallery.data?.pages.flatMap((page) => page.takes) ?? [];
  const moving = takes.some((take) => takeStatus(take) === "running");
  const now = useNow(moving, gallery.dataUpdatedAt);

  return (
    <Stack gap="md">
      <Text fw={600}>Gallery</Text>
      {gallery.isLoading && <Loader size="sm" />}
      {gallery.isError && (
        <ErrorState
          size="sm"
          title="Could not load the gallery"
          error={gallery.error}
          onRetry={gallery.refetch}
          retrying={gallery.isRefetching}
        />
      )}
      {gallery.data && takes.length === 0 && (
        <Text size="sm" c="dimmed">
          Nothing made with this character yet. Use Create above: what you make appears here, and
          stays.
        </Text>
      )}
      {takes.map((take) => (
        <TakeCard key={take.id} take={take} now={now} onReuse={onReuse} />
      ))}
      {gallery.hasNextPage && (
        <Group>
          <Button
            variant="default"
            loading={gallery.isFetchingNextPage}
            onClick={() => void gallery.fetchNextPage()}
          >
            Load more
          </Button>
        </Group>
      )}
    </Stack>
  );
}
