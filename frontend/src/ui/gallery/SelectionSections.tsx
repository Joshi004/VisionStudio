import { useMemo, useRef, useState } from "react";
import { Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Table, Text } from "@mantine/core";

import { ApiError } from "../../api/errors";
import { confirmAction } from "../confirmAction";
import { FilterChips } from "../FilterChips";
import { Icons } from "../icons";
import { notify } from "../notify";
import { SkeletonRows } from "../Skeletons";
import { StatusBadge } from "../StatusBadge";
import { tokens } from "../theme/tokens";
import {
  BulkActionBar,
  BulkResultList,
  DeleteDialog,
  SelectAllHeader,
  SelectionCheckbox,
  openBulkResultDialog,
  runBulk,
  selectableRowProps,
  useListKeyboard,
  useSelection,
} from "../selection";
import type { BulkOutcome, DeleteDialogItem } from "../selection";
import { GallerySection, Specimen } from "./GallerySection";

type Piece = { id: number; name: string; state: "to_review" | "done" | "failed" };

const PIECES: Piece[] = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  name: `Piece ${index + 1}: ${["harbour at dawn", "station clock", "luggage cart", "map of the line"][index % 4]}`,
  state: index % 5 === 3 ? "failed" : index % 3 === 0 ? "done" : "to_review",
}));

type Filter = "all" | "to_review" | "failed";

/** A request sent nowhere: it waits a moment, and piece 4 always fails. */
function pretend(piece: Piece): Promise<void> {
  return new Promise((resolve, reject) =>
    setTimeout(() => {
      if (piece.id === 4) {
        reject(new ApiError("The example refuses this one: it is the gallery.", 409));
      } else {
        resolve();
      }
    }, 450),
  );
}

const SAMPLE_OUTCOMES: BulkOutcome[] = [
  { item: null, key: "1", label: "Job 812", status: "done", message: null },
  { item: null, key: "2", label: "Job 813", status: "done", message: null },
  { item: null, key: "3", label: "Job 814", status: "failed", message: "This job is already running on the remote server and cannot be cancelled." },
  { item: null, key: "4", label: "Job 815", status: "skipped", message: "Not done: the run was stopped before it." },
];

/** The selection model, the bulk bar, the runner, the result dialog and the delete dialog. */
export function SelectionSection() {
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"rows" | "cards">("rows");
  const [deleting, setDeleting] = useState<Piece[] | null>(null);
  const shown = useMemo(
    () => (filter === "all" ? PIECES : PIECES.filter((piece) => piece.state === filter)),
    [filter],
  );
  const ids = useMemo(() => shown.map((piece) => piece.id), [shown]);
  const selection = useSelection<number, Piece>({
    orderedKeys: ids,
    items: shown,
    keyOf: (piece) => piece.id,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const keyboard = useListKeyboard({
    keys: ids,
    containerRef,
    selection,
    onOpen: (id) => notify.success(`Enter opens piece ${id}.`),
  });
  const selected = selection.items;
  const regenerable = selected.filter((piece) => piece.state !== "done");

  const deleteItems: DeleteDialogItem[] = (deleting ?? []).map((piece) => ({
    key: String(piece.id),
    label: piece.name,
    blockedReason: piece.state === "failed" ? "It is still used by scene 2 (an example reason)." : null,
  }));

  return (
    <GallerySection
      id="selection"
      title="Selection and bulk actions"
      description="One selection model for every list (ui/selection). Hover a row for its checkbox; ⌘-click toggles, Shift-click selects a range, J/K move, X selects, ⌘A selects what is shown, Enter opens, Esc clears. The selection survives the filter: the bar counts what it hides. Nothing here is sent anywhere."
    >
      <Group justify="space-between">
        <FilterChips
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: PIECES.length },
            { value: "to_review", label: "To review", count: PIECES.filter((p) => p.state === "to_review").length },
            { value: "failed", label: "Failed", count: PIECES.filter((p) => p.state === "failed").length },
          ]}
        />
        <SegmentedControl
          size="xs"
          value={view}
          onChange={(value) => setView(value as "rows" | "cards")}
          data={[
            { value: "rows", label: "Rows" },
            { value: "cards", label: "Cards" },
          ]}
        />
      </Group>

      <div ref={containerRef}>
        {view === "rows" ? (
          <Paper withBorder p={0}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={40}>
                    <SelectAllHeader selection={selection} noun="pieces" compact />
                  </Table.Th>
                  <Table.Th>Piece</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {shown.map((piece) => (
                  <Table.Tr
                    key={piece.id}
                    {...selectableRowProps(selection, piece.id, { focused: keyboard.focusedKey === piece.id })}
                  >
                    <Table.Td>
                      <SelectionCheckbox selection={selection} itemKey={piece.id} label={piece.name} />
                    </Table.Td>
                    <Table.Td>{piece.name}</Table.Td>
                    <Table.Td>
                      <StatusBadge status={piece.state} />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Paper>
        ) : (
          <Stack gap="xs">
            <SelectAllHeader
              selection={selection}
              noun="pieces"
              selectAll={{ total: 64, onSelect: () => void notify.success("A real list would load all 64 here.") }}
            />
            <SimpleGrid cols={{ base: 2, md: 4 }} spacing="sm">
              {shown.map((piece) => (
                <Paper
                  key={piece.id}
                  withBorder
                  p="xs"
                  {...selectableRowProps(selection, piece.id, {
                    variant: "card",
                    focused: keyboard.focusedKey === piece.id,
                  })}
                >
                  <SelectionCheckbox selection={selection} itemKey={piece.id} label={piece.name} overlay />
                  <div style={{ aspectRatio: "16 / 9", background: tokens.stage, borderRadius: 4 }} />
                  <Text size="sm" mt={6} lineClamp={1}>
                    {piece.name}
                  </Text>
                  <StatusBadge status={piece.state} size="xs" />
                </Paper>
              ))}
            </SimpleGrid>
          </Stack>
        )}
      </div>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Header states" note="disabled, and the rows while the list loads">
          <Stack gap="xs">
            <SelectAllHeader selection={selection} noun="pieces" disabled />
            <SkeletonRows count={2} framed={false} />
          </Stack>
        </Specimen>
        <Specimen label="Result of a bulk action" note="failures first, with reasons; done folded">
          <Paper withBorder p="md">
            <BulkResultList outcomes={SAMPLE_OUTCOMES} verb={{ done: "cancelled" }} noun={["job", "jobs"]} />
          </Paper>
          <Group>
            <Button
              variant="default"
              size="xs"
              onClick={() =>
                openBulkResultDialog({
                  title: "Cancel 4 jobs",
                  outcomes: SAMPLE_OUTCOMES,
                  verb: { done: "cancelled" },
                  noun: ["job", "jobs"],
                  onRetryFailed: () => notify.success("Retry failed would run the 2 again."),
                })
              }
            >
              Open the result dialog
            </Button>
          </Group>
        </Specimen>
      </SimpleGrid>

      <BulkActionBar
        selection={selection}
        selectAll={{ total: 64, onSelect: () => void notify.success("A real list would load all 64 here.") }}
        actions={[
          {
            id: "accept",
            label: "Accept",
            icon: Icons.accept,
            onRun: () =>
              void runBulk({
                verb: { label: "Accept", doing: "Accepting", done: "accepted" },
                noun: ["piece", "pieces"],
                items: selected.filter((piece) => piece.id !== 4),
                keyOf: (piece) => piece.id,
                labelOf: (piece) => piece.name,
                run: pretend,
                undo: {
                  verb: { label: "Undo", doing: "Undoing", done: "back to review" },
                  run: pretend,
                },
              }),
          },
          {
            id: "regenerate",
            label: "Regenerate with a note…",
            icon: Icons.regenerateWithNote,
            applies: regenerable.length,
            skipReason: "are done and have nothing to regenerate",
            noneReason: "Every selected piece is done: nothing to regenerate.",
            cost: { paidCalls: regenerable.length },
            // A paid bulk action asks once with the count and the cost (§4.12), then runs.
            onRun: () =>
              void confirmAction({
                title: `Regenerate ${regenerable.length} pieces?`,
                body: "Nothing is sent: this is the gallery.",
                cost: { paidCalls: regenerable.length },
                confirmLabel: `Regenerate ${regenerable.length}`,
              }).then((confirmed) => {
                if (!confirmed) return;
                void runBulk({
                  verb: { label: "Regenerate", doing: "Regenerating", done: "regenerated" },
                  noun: ["piece", "pieces"],
                  items: regenerable,
                  keyOf: (piece) => piece.id,
                  labelOf: (piece) => piece.name,
                  run: pretend,
                });
              }),
          },
          {
            id: "lock",
            label: "Lock",
            icon: Icons.lock,
            disabledReason: "An example of an action that cannot be used now.",
            onRun: () => undefined,
          },
          {
            id: "delete",
            label: "Delete…",
            icon: Icons.delete,
            destructive: true,
            inMenu: true,
            onRun: () => setDeleting(selected),
          },
        ]}
      />
      <DeleteDialog
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        noun={["piece", "pieces"]}
        items={deleteItems}
        description={(count) => `This deletes ${count} example pieces. Nothing is sent: this is the gallery.`}
        choices={[{ id: "server", label: "Also delete what is left on the remote server", defaultChecked: false }]}
        deleteItem={(key) => pretend(PIECES[Number(key) - 1])}
      />
    </GallerySection>
  );
}
