import { useState } from "react";

import type { LabSampleKind } from "../../api/deletion";
import type { Selection } from "../../hooks/useSelection";
import { BulkSelectionBar } from "../bulk/BulkSelectionBar";
import { BulkDeleteLabSamplesModal } from "./BulkDeleteLabSamplesModal";

type LabSampleBulkBarProps = {
  kind: LabSampleKind;
  /** The ids of the samples the list shows now. */
  shownIds: number[];
  /** The list's Select mode: the list keeps it, to tick its own rows. */
  selection: Selection;
};

/** The Select controls of a lab's list of samples, and the dialog that deletes the ticked ones. */
export function LabSampleBulkBar({ kind, shownIds, selection }: LabSampleBulkBarProps) {
  const [asking, setAsking] = useState<number[] | null>(null);
  return (
    <>
      <BulkSelectionBar
        selection={selection}
        shownIds={shownIds}
        onDelete={() => setAsking(shownIds.filter((id) => selection.selected.has(id)))}
      />
      <BulkDeleteLabSamplesModal
        kind={kind}
        sampleIds={asking}
        onClose={() => setAsking(null)}
        onFinished={selection.stop}
      />
    </>
  );
}
