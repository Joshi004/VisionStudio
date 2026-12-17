import { useState } from "react";
import type { ReactNode } from "react";
import { Alert, Button, Checkbox, Group, Modal, Stack, Text, Textarea } from "@mantine/core";

import { CostIcon, CostLine } from "./CostLine";
import type { Cost } from "./cost";
import { ICON_SIZE, Icons } from "./icons";

/** The longest note the server accepts (`user_feedback.MAX_CHARS`). */
export const NOTE_MAX_CHARS = 2000;

/** The overwrite consent where the newest version is the owner's own (hand-edited). */
export const OVERWRITE_OWN_VERSION =
  "Put the model's new version above mine (mine stays in the list of versions)";

const DEFAULT_NOTE_DESCRIPTION =
  "The model reads it with the version you see now and follows it within the step's rules. It is used once.";

export type RegenerateDialogProps = {
  opened: boolean;
  onClose: () => void;
  /** "Regenerate the prompt of shot 3 with a note". */
  title: string;
  /** What is regenerated and what happens to the version there now, in a sentence or two. */
  description?: ReactNode;
  /** Whether the owner must write a note before the button works. */
  note: "required" | "optional";
  /** The note field's label; "Your note" or "Note (optional)" by default. */
  noteLabel?: string;
  noteDescription?: string;
  notePlaceholder?: string;
  /** The note the field starts with, such as the note the newest version was made with. */
  initialNote?: string;
  maxLength?: number;
  /** Choices above the note, such as what to regenerate. */
  children?: ReactNode;
  /** A caveat in a yellow box above the note ("Your own version is newest"). */
  notice?: ReactNode;
  /**
   * Overwrite consent: a box the owner ticks before the button works, worded as what happens
   * ("Put the model's version above mine").
   */
  overwrite?: string;
  /** What the button starts. The dialog is the confirmation: nothing asks again. */
  cost?: Cost;
  /** Why it cannot start now; it replaces the cost line and disables the button. */
  busyReason?: string;
  /** "Regenerate" by default. */
  submitLabel?: string;
  /**
   * Starts the work with the trimmed note (undefined when an optional note is empty). A promise
   * keeps the dialog open with the button spinning; it closes when the promise resolves and stays
   * open when it rejects (the error is the mutation's toast).
   */
  onSubmit: (note: string | undefined) => void | Promise<unknown>;
};

type FormProps = Omit<RegenerateDialogProps, "opened" | "title">;

/** Mounted only while the dialog is open, so the note always starts from `initialNote`. */
function RegenerateForm({
  onClose,
  description,
  note: noteRule,
  noteLabel,
  noteDescription = DEFAULT_NOTE_DESCRIPTION,
  notePlaceholder,
  initialNote = "",
  maxLength = NOTE_MAX_CHARS,
  children,
  notice,
  overwrite,
  cost,
  busyReason,
  submitLabel = "Regenerate",
  onSubmit,
}: FormProps) {
  const [text, setText] = useState(initialNote);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const note = text.trim();
  const required = noteRule === "required";
  const blockedReason =
    busyReason ??
    (required && note === ""
      ? "Write a note first."
      : overwrite !== undefined && !consent
        ? "Tick the box above first."
        : undefined);

  const submit = () => {
    if (blockedReason !== undefined) {
      return;
    }
    const result = onSubmit(note === "" ? undefined : note);
    if (result instanceof Promise) {
      setSending(true);
      result
        .then(onClose)
        .catch(() => undefined)
        .finally(() => setSending(false));
    } else {
      onClose();
    }
  };

  return (
    <Stack gap="md">
      {description !== undefined && (typeof description === "string" ? <Text size="sm">{description}</Text> : description)}
      {children}
      {notice !== undefined && (
        <Alert color="yellow" p="xs" icon={<Icons.warning size={ICON_SIZE.button} />}>
          {notice}
        </Alert>
      )}
      <Stack gap={4}>
        <Textarea
          label={noteLabel ?? (required ? "Your note" : "Note (optional)")}
          description={noteDescription}
          placeholder={notePlaceholder}
          autosize
          minRows={4}
          maxRows={12}
          maxLength={maxLength}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              submit();
            }
          }}
          withAsterisk={required}
          data-autofocus
        />
        <Text size="xs" c="dimmed" ta="right">
          {text.length} of {maxLength}
        </Text>
      </Stack>
      {overwrite !== undefined && (
        <Checkbox
          label={overwrite}
          checked={consent}
          onChange={(event) => setConsent(event.currentTarget.checked)}
        />
      )}
      {busyReason !== undefined ? (
        <Text size="sm" fw={600}>
          {busyReason}
        </Text>
      ) : (
        cost !== undefined && <CostLine cost={cost} />
      )}
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose} disabled={sending}>
          Cancel
        </Button>
        <Button
          loading={sending}
          disabled={blockedReason !== undefined}
          title={blockedReason}
          onClick={submit}
          leftSection={<Icons.regenerateWithNote size={ICON_SIZE.button} />}
          rightSection={cost !== undefined && busyReason === undefined ? <CostIcon cost={cost} /> : undefined}
        >
          {submitLabel}
        </Button>
      </Group>
    </Stack>
  );
}

/**
 * **Regenerate with a note…** (§4.11), the one note dialog of the app: what it regenerates, a note
 * (required or optional, by caller), the cost line, and overwrite consent where the newest version
 * is the owner's own. The dialog is the confirmation, so the caller starts the work without asking
 * again. ⌘/Ctrl + Enter submits.
 */
export function RegenerateDialog({ opened, title, ...form }: RegenerateDialogProps) {
  return (
    <Modal opened={opened} onClose={form.onClose} title={title} size="lg">
      <RegenerateForm {...form} />
    </Modal>
  );
}
