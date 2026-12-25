import { useEffect, useRef, useState } from "react";
import { Badge, Button, Group, Stack, Text, TextInput } from "@mantine/core";

import { describeError } from "../../../api/errors";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { VERDICTS, type Verdict } from "./verdicts";
import classes from "./playground.module.css";

/** The verdict as a small badge on a card; nothing when there is none. */
export function VerdictBadge({ verdict }: { verdict: Verdict | null | undefined }) {
  const spec = VERDICTS.find((entry) => entry.value === verdict);
  if (spec === undefined) {
    return null;
  }
  return (
    <Badge size="xs" variant="light" color={spec.color}>
      {spec.label}
    </Badge>
  );
}

export type VerdictChange = { verdict?: Verdict | null; note?: string | null };

export type VerdictControlProps = {
  verdict: Verdict | null | undefined;
  note: string | null | undefined;
  /** Saves the change. A rejected promise shows its error under the control. */
  onSave: (change: VerdictChange) => Promise<unknown>;
  /** What the note is about: "what you heard", "what you saw". */
  notePlaceholder?: string;
  /** No note field: the verdict buttons only (a card's quick verdict). */
  withoutNote?: boolean;
  disabled?: boolean;
  /** Why it cannot be set now ("Nothing to judge yet: the run has no result."). */
  disabledReason?: string;
};

type SaveState = "idle" | "saving" | "saved";

/**
 * The one verdict control (§4.16): Good / Usable / Bad, pressed again to clear, saved at once,
 * and a note saved when the field is left (or Enter is pressed), which says when it was saved.
 * It replaces the Music lab's and the Graphics lab's own controls.
 */
export function VerdictControl({
  verdict,
  note,
  onSave,
  notePlaceholder = "A note: what you noticed",
  withoutNote = false,
  disabled = false,
  disabledReason,
}: VerdictControlProps) {
  const [draft, setDraft] = useState(note ?? "");
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<unknown>(null);
  const editing = useRef(false);

  // A note saved elsewhere (another tab, the drawer and the card) shows here, unless it is being edited.
  useEffect(() => {
    if (!editing.current) {
      setDraft(note ?? "");
    }
  }, [note]);

  async function save(change: VerdictChange) {
    setState("saving");
    setError(null);
    try {
      await onSave(change);
      setState("saved");
    } catch (failure) {
      setError(failure);
      setState("idle");
    }
  }

  function saveNote() {
    editing.current = false;
    const trimmed = draft.trim();
    if (trimmed !== (note ?? "")) {
      void save({ note: trimmed === "" ? null : trimmed });
    }
  }

  return (
    <Stack gap={4}>
      <Group gap="xs" wrap="nowrap" align="center">
        <Button.Group aria-label="Verdict">
          {VERDICTS.map((entry) => {
            const chosen = entry.value === verdict;
            return (
              <Button
                key={entry.value}
                size="compact-xs"
                variant={chosen ? "light" : "default"}
                color={chosen ? entry.color : undefined}
                aria-pressed={chosen}
                disabled={disabled}
                title={chosen ? "Press again to clear the verdict" : undefined}
                onClick={() => void save({ verdict: chosen ? null : entry.value })}
              >
                {entry.label}
              </Button>
            );
          })}
        </Button.Group>
        {state === "saving" && <Text className={classes.verdictSaved}>Saving…</Text>}
        {state === "saved" && (
          <Group gap={4} wrap="nowrap" className={classes.verdictSaved}>
            <Icons.done size={ICON_SIZE.inline} aria-hidden />
            Saved
          </Group>
        )}
      </Group>
      {!withoutNote && (
        <TextInput
          size="xs"
          aria-label="Note"
          placeholder={notePlaceholder}
          value={draft}
          disabled={disabled}
          maxLength={1000}
          onFocus={() => {
            editing.current = true;
          }}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={saveNote}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
        />
      )}
      {disabled && disabledReason && (
        <Text size="xs" c="dimmed">
          {disabledReason}
        </Text>
      )}
      {error !== null && (
        <Text size="xs" c="red">
          {describeError(error)}
        </Text>
      )}
    </Stack>
  );
}
