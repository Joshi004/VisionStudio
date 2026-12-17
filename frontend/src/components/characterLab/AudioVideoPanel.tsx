import type { Dispatch, SetStateAction } from "react";
import { Button, Group, Loader, Stack, Text } from "@mantine/core";

import { avTestIsMoving, useAvTests } from "../../api/avLab";
import type { LibraryCharacter } from "../../api/characterLab";
import { ErrorState } from "../../ui/ErrorState";
import { useNow } from "../../hooks/useNow";
import { useSelection } from "../../hooks/useSelection";
import { LabSampleBulkBar } from "../lab/LabSampleBulkBar";
import { AvTestCard } from "./AvTestCard";
import { AvTestForm } from "./AvTestForm";
import type { AvFormState } from "./avLabView";

type AudioVideoPanelProps = {
  character: LibraryCharacter;
  /** The form lives in the page, so switching to the takes and back keeps what was typed. */
  form: AvFormState;
  onChange: Dispatch<SetStateAction<AvFormState>>;
};

/**
 * The Audio video lab of one character: a form to make a test, and the tests made, newest first.
 * A test stays until it is deleted. While one is moving along, the page asks again by itself.
 */
export function AudioVideoPanel({ character, form, onChange }: AudioVideoPanelProps) {
  const tests = useAvTests(character.id);
  const list = tests.data?.pages.flatMap((page) => page.tests) ?? [];
  const moving = list.some(avTestIsMoving);
  const now = useNow(moving, tests.dataUpdatedAt);
  const selection = useSelection();

  return (
    <Stack gap="lg">
      <AvTestForm character={character} form={form} onChange={onChange} />
      <Stack gap="md">
        <Group justify="space-between">
          <Text fw={600}>Tests</Text>
          {list.length > 0 && (
            <LabSampleBulkBar
              kind="av_test"
              shownIds={list.map((test) => test.id)}
              selection={selection}
            />
          )}
        </Group>
        {tests.isLoading && <Loader size="sm" />}
        {tests.isError && (
          <ErrorState
            size="sm"
            title="Could not load the tests"
            error={tests.error}
            onRetry={tests.refetch}
            retrying={tests.isRefetching}
          />
        )}
        {tests.data && list.length === 0 && (
          <Text size="sm" c="dimmed">
            No test yet. Write a text above, mark the parts to show as video and press Generate the
            test: it appears here, and stays until you delete it.
          </Text>
        )}
        {list.map((test) => (
          <AvTestCard key={test.id} test={test} now={now} selection={selection} />
        ))}
        {tests.hasNextPage && (
          <Group>
            <Button
              variant="default"
              loading={tests.isFetchingNextPage}
              onClick={() => void tests.fetchNextPage()}
            >
              Load more
            </Button>
          </Group>
        )}
      </Stack>
    </Stack>
  );
}
