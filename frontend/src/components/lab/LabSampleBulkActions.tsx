import { useState } from "react";

import type { LabSampleKind } from "../../api/deletion";
import { Icons } from "../../ui/icons";
import { BulkActionBar, DeleteDialog } from "../../ui/selection";
import type { SelectionOf } from "../../ui/selection";
import { useLabSamplesDeletion } from "./useLabSamplesDeletion";

type LabSampleBulkActionsProps = {
  kind: LabSampleKind;
  /** The list's selection: the list keeps it, to draw its own rows. */
  selection: SelectionOf<number>;
};

/**
 * The bulk bar of a lab's list of samples (§4.10) and the dialog that deletes the selected ones.
 * What was deleted leaves the selection; what was kept stays selected.
 */
export function LabSampleBulkActions({ kind, selection }: LabSampleBulkActionsProps) {
  const [asking, setAsking] = useState<number[] | null>(null);
  const deletion = useLabSamplesDeletion({
    kind,
    sampleIds: asking,
    onClose: () => setAsking(null),
    onFinished: (deleted) => selection.remove(deleted),
  });
  return (
    <>
      <BulkActionBar
        selection={selection}
        actions={[
          {
            id: "delete",
            label: "Delete…",
            icon: Icons.delete,
            destructive: true,
            onRun: () => setAsking(selection.keys),
          },
        ]}
      />
      <DeleteDialog {...deletion} />
    </>
  );
}

