import { useState } from "react";

import { Icons } from "../../ui/icons";
import { BulkActionBar, DeleteDialog } from "../../ui/selection";
import type { SelectionOf } from "../../ui/selection";
import { useLibraryItemsDeletion } from "./useLibraryItemsDeletion";

type LibraryBulkActionsProps = {
  kind: "character" | "environment";
  /** The library's selection: the grid keeps it, to draw its own cards. */
  selection: SelectionOf<number>;
  /** The selected items with their names, shown or hidden by the archived filter. */
  selected: { id: number; name: string }[];
};

/**
 * The bulk bar of a library grid (§4.10) and the dialog that deletes the selected characters or
 * environments. What was deleted leaves the selection; what was kept stays selected.
 */
export function LibraryBulkActions({ kind, selection, selected }: LibraryBulkActionsProps) {
  const [asking, setAsking] = useState<{ id: number; name: string }[] | null>(null);
  const deletion = useLibraryItemsDeletion({
    kind,
    items: asking,
    onClose: () => setAsking(null),
    onFinished: (deleted) => selection.remove(deleted),
  });
  return (
    <>
      <BulkActionBar
        selection={selection}
        hiddenHint="Selected, but archived and hidden now. Actions apply to them too."
        actions={[
          {
            id: "delete",
            label: "Delete…",
            icon: Icons.delete,
            destructive: true,
            onRun: () => setAsking(selected.map((item) => ({ id: item.id, name: item.name }))),
          },
        ]}
      />
      <DeleteDialog {...deletion} />
    </>
  );
}
