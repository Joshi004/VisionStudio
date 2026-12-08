import { useState } from "react";
import { Alert, Button, Checkbox, Group, Modal, Radio, Stack, Text, Textarea } from "@mantine/core";

import { describeError } from "../../api/errors";
import type { ShotGraphic, ShotGraphicEngineKey } from "../../api/shotGraphics";
import { graphicsRefusal, lastNote, redoCost, type RedoRequest } from "./redo";

/** The longest note the server accepts (`user_feedback.MAX_CHARS`). */
const NOTE_MAX_CHARS = 2000;

type What = "brief" | "graphics";

type RedoModalProps = {
  shot: ShotGraphic;
  /** "this graphic shot" or "this graphic", for the title. */
  label: string;
  onClose: () => void;
  /** Starts what was asked; rejects with the error to show, and the dialog stays open. */
  onRedo: (request: RedoRequest) => Promise<void>;
};

/**
 * **Redo…** on a graphic's card (RV-5, §4.8): a new brief and then new graphics, or new graphics
 * from this brief, for one or both versions, with an optional note. Mounted only while open, so
 * it always starts from the graphic as it is now.
 */
export function RedoModal({ shot, label, onClose, onRedo }: RedoModalProps) {
  const refusal = graphicsRefusal(shot);
  const outOfDate =
    shot.brief_id === null || ["out_of_date", "none", "failed"].includes(shot.brief_status);
  const [what, setWhat] = useState<What>(outOfDate || refusal !== null ? "brief" : "graphics");
  const busyEngine = (key: ShotGraphicEngineKey) =>
    shot.engines.some(
      (engine) =>
        engine.key === key && (engine.status === "writing" || engine.status === "rendering"),
    );
  const [engines, setEngines] = useState<ShotGraphicEngineKey[]>(
    shot.engines.map((engine) => engine.key).filter((key) => !busyEngine(key)),
  );
  const [text, setText] = useState(() => lastNote(shot));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const newBrief = what === "brief";
  const note = text.trim();

  const submit = () => {
    setSending(true);
    setError(null);
    onRedo({ newBrief, engines, note: note === "" ? undefined : note })
      .then(onClose)
      .catch((exc: unknown) => setError(exc))
      .finally(() => setSending(false));
  };

  return (
    <Modal opened onClose={onClose} title={`Redo ${label}`} centered size="lg">
      <Stack gap="md">
        <Radio.Group
          label="What to make again"
          value={what}
          onChange={(value) => setWhat(value as What)}
        >
          <Stack gap={6} mt={6}>
            <Radio value="brief" label="A new brief, then new graphics" />
            <Radio
              value="graphics"
              disabled={refusal !== null}
              label={
                shot.brief_version !== null
                  ? `New graphics from this brief (v${shot.brief_version})`
                  : "New graphics from this brief"
              }
              description={refusal ?? undefined}
            />
          </Stack>
        </Radio.Group>

        <Checkbox.Group
          label="Versions"
          value={engines}
          onChange={(value) => setEngines(value as ShotGraphicEngineKey[])}
        >
          <Group gap="lg" mt={6}>
            {shot.engines.map((engine) => (
              <Checkbox
                key={engine.key}
                value={engine.key}
                disabled={busyEngine(engine.key)}
                label={busyEngine(engine.key) ? `${engine.label} (being made)` : engine.label}
              />
            ))}
          </Group>
        </Checkbox.Group>

        <Textarea
          label="Note (optional)"
          description="The model reads it as your wish and follows it within its rules."
          autosize
          minRows={3}
          maxRows={10}
          maxLength={NOTE_MAX_CHARS}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          data-autofocus
        />
        {newBrief && shot.brief_id === null && note !== "" && (
          <Text size="xs" c="dimmed">
            There is no brief to write the note against yet, so the note goes to the graphics only.
          </Text>
        )}

        <Text size="sm" fw={600}>
          {engines.length > 0 ? redoCost(newBrief, engines.length) : "Choose at least one version."}
        </Text>
        <Text size="xs" c="dimmed">
          The earlier graphics stay on the card and can still be used.
        </Text>

        {error !== null && (
          <Alert color="red" title="Could not redo the graphic">
            {describeError(error)}
          </Alert>
        )}

        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={sending} disabled={engines.length === 0} onClick={submit}>
            Redo
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
