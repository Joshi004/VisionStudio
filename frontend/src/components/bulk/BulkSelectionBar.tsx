import { Button, Group, Text } from "@mantine/core";

import type { Selection } from "../../hooks/useSelection";

type BulkSelectionBarProps = {
  selection: Selection;
  /** The ids of everything shown now: "Select all shown" ticks these. */
  shownIds: number[];
  /** Opens the bulk delete dialog. */
  onDelete: () => void;
};

/**
 * The controls of a list's Select mode: a "Select" button, and once it is on, how many are ticked,
 * "Select all shown", "Delete selected" and "Cancel". Only what is shown can be selected.
 */
export function BulkSelectionBar({ selection, shownIds, onDelete }: BulkSelectionBarProps) {
  if (!selection.selecting) {
    return (
      <Button variant="default" size="compact-sm" onClick={selection.start}>
        Select
      </Button>
    );
  }
  const count = selection.selected.size;
  const allShown = shownIds.length > 0 && shownIds.every((id) => selection.selected.has(id));
  return (
    <Group gap="xs">
      <Text size="sm">{count} selected</Text>
      <Button
        variant="default"
        size="compact-sm"
        onClick={() => (allShown ? selection.clear() : selection.set(shownIds))}
        disabled={shownIds.length === 0}
      >
        {allShown ? "Clear" : "Select all shown"}
      </Button>
      <Button color="red" size="compact-sm" onClick={onDelete} disabled={count === 0}>
        Delete selected
      </Button>
      <Button variant="subtle" size="compact-sm" onClick={selection.stop}>
        Cancel
      </Button>
    </Group>
  );
}
