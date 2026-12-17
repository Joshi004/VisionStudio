import { useState } from "react";
import { Alert, Button, Group, Modal, Stack, Text, Textarea } from "@mantine/core";
import { CostIcon, CostLine } from "../../ui/CostLine";
import type { Cost } from "../../ui/cost";

/** The longest note the server accepts. */
const FEEDBACK_MAX_CHARS = 2000;

type FeedbackFormProps = {
  /** What the model is asked to rewrite, for example "the prompt of this shot". */
  what: string;
  /** The note the newest version was made with, so the user can add to it. */
  initialText: string;
  /** True when the newest version was written by the user. */
  writtenByUser: boolean;
  submitLabel: string;
  /** What submitting starts, shown above the buttons. Submitting is the confirmation. */
  cost?: Cost;
  onCancel: () => void;
  onSubmit: (text: string) => void;
};

/** Rebuilt every time the modal opens, so the field always starts from `initialText`. */
function FeedbackForm({
  what,
  initialText,
  writtenByUser,
  submitLabel,
  cost,
  onCancel,
  onSubmit,
}: FeedbackFormProps) {
  const [text, setText] = useState(initialText);
  const note = text.trim();

  return (
    <Stack gap="md">
      <Text size="sm">
        Write what is wrong or what you want different. The model reads your note together
        with the version you see now, and writes {what} again. The fixed instructions of the
        step and every check stay as they are, so the new version still has to follow them.
      </Text>
      {writtenByUser && (
        <Alert color="yellow" p="xs" title="Your own version is newest">
          The newest version was written by you. The model&apos;s new version is added on top of
          it, and yours stays in the list of versions.
        </Alert>
      )}
      <Textarea
        label="Your feedback"
        description="Plain text. It is used once, for this rewrite."
        autosize
        minRows={4}
        maxRows={12}
        maxLength={FEEDBACK_MAX_CHARS}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        data-autofocus
      />
      <Text size="xs" c="dimmed" ta="right">
        {text.length} of {FEEDBACK_MAX_CHARS}
      </Text>
      {cost && <CostLine cost={cost} />}
      <Group justify="flex-end">
        <Button variant="default" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          disabled={note === ""}
          onClick={() => onSubmit(note)}
          rightSection={cost ? <CostIcon cost={cost} /> : undefined}
        >
          {submitLabel}
        </Button>
      </Group>
    </Stack>
  );
}

type FeedbackModalProps = FeedbackFormProps & {
  opened: boolean;
  title: string;
};

/**
 * Asks the user for a note on the newest version of something the model wrote. The note is
 * given to the model once, next to the version it is about. Nothing is sent from here: the
 * caller starts the job in `onSubmit`. With `cost`, the form states what submitting starts,
 * so the caller starts the job without asking again.
 */
export function FeedbackModal({ opened, title, ...form }: FeedbackModalProps) {
  return (
    <Modal opened={opened} onClose={form.onCancel} title={title} centered size="lg">
      <FeedbackForm {...form} />
    </Modal>
  );
}
