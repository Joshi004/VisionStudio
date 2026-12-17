import { useUpdateMusicRun, type LabMusicRun } from "../../api/musicLab";
import { VerdictControl } from "../lab/playground";

/**
 * A Music lab run's verdict and note (§4.16): the playgrounds' one `VerdictControl`, saved on
 * the run. Shown in the run drawer and on the round 2 trial cards.
 */
export function MusicRunVerdict({ run, withoutNote = false }: { run: LabMusicRun; withoutNote?: boolean }) {
  const update = useUpdateMusicRun();
  return (
    <VerdictControl
      verdict={run.verdict}
      note={run.note}
      withoutNote={withoutNote}
      notePlaceholder="A note: what you heard"
      disabled={run.url === null}
      disabledReason="Nothing to judge yet: the run has no sound."
      onSave={(change) => update.mutateAsync({ runId: run.id, body: change })}
    />
  );
}
