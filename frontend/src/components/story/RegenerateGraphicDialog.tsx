import { useState } from "react";
import { Radio, Stack } from "@mantine/core";

import type { ShotGraphic } from "../../api/shotGraphics";
import { RegenerateDialog } from "../../ui/RegenerateDialog";
import { graphicsRefusal, isGraphicBusy, lastNote, type RedoRequest } from "./redo";

type What = "brief" | "graphics";

type RegenerateGraphicDialogProps = {
  shot: ShotGraphic;
  /** "this graphic shot" or "this graphic", for the title. */
  label: string;
  onClose: () => void;
  /** Starts what was asked; on a rejection the dialog stays open (the error is a toast). */
  onRedo: (request: RedoRequest) => Promise<void>;
};

/**
 * **Regenerate…** on a graphic's card (RV-5, §4.8): a new brief and then a new graphic, or a new
 * graphic from this brief, with an optional note. The app's one note dialog with the choice of
 * what to regenerate above the note. Mounted only while open, so it starts from the graphic as it
 * is now.
 */
export function RegenerateGraphicDialog({ shot, label, onClose, onRedo }: RegenerateGraphicDialogProps) {
  const refusal = graphicsRefusal(shot);
  const outOfDate =
    shot.brief_id === null || ["out_of_date", "none", "failed"].includes(shot.brief_status);
  const [what, setWhat] = useState<What>(outOfDate || refusal !== null ? "brief" : "graphics");
  const newBrief = what === "brief";

  return (
    <RegenerateDialog
      opened
      onClose={onClose}
      title={`Regenerate ${label}`}
      description={`${newBrief ? "One call writes the brief, the other the graphic. " : ""}The earlier graphics stay on the card and can still be used.`}
      note="optional"
      noteDescription={
        newBrief && shot.brief_id === null
          ? "There is no brief to write the note against yet, so the note goes to the graphic only."
          : "The model reads it as your wish and follows it within its rules."
      }
      initialNote={lastNote(shot)}
      cost={{ paidCalls: newBrief ? 2 : 1 }}
      busyReason={isGraphicBusy(shot) ? "The graphic is being made. Wait for it to finish." : undefined}
      onSubmit={(note) => onRedo({ newBrief, note })}
    >
      <Radio.Group label="What to regenerate" value={what} onChange={(value) => setWhat(value as What)}>
        <Stack gap={6} mt={6}>
          <Radio value="brief" label="A new brief, then a new graphic" />
          <Radio
            value="graphics"
            disabled={refusal !== null}
            label={
              shot.brief_version !== null
                ? `A new graphic from this brief (v${shot.brief_version})`
                : "A new graphic from this brief"
            }
            description={refusal ?? undefined}
          />
        </Stack>
      </Radio.Group>
    </RegenerateDialog>
  );
}
