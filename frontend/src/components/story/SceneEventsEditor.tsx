import { Button, Group, Select, Stack, Text, TextInput, Textarea } from "@mantine/core";

import { describeError } from "../../api/errors";
import type { SceneEvent, SceneEventInput } from "../../api/sceneEvents";
import { FormSection, FormShell, useFormDraft } from "../../ui/forms";
import { IconAction } from "../../ui/IconAction";
import { Icons } from "../../ui/icons";
import { SortableList } from "../../ui/SortableList";
import type { SpeechMode } from "../projects/speechModes";

type SceneEventsEditorProps = {
  /** The project's speech mode: the type it does not use is left out of the type list. */
  speechMode: SpeechMode;
  /** The scene's newest events; the form starts from them. */
  initial: SceneEvent[];
  /** The story's characters, for who speaks a line. */
  characters: { id: string; name: string }[];
  saving: boolean;
  error: unknown;
  onSave: (events: SceneEventInput[]) => void;
  /** Discard: closes the editor. */
  onCancel: () => void;
};

type EventType = SceneEventInput["type"];

const TYPE_OPTIONS: { value: EventType; label: string }[] = [
  { value: "narration", label: "Narration" },
  { value: "dialogue", label: "Dialogue" },
  { value: "action", label: "Action" },
  { value: "sound_event", label: "Sound" },
  { value: "pause", label: "Pause" },
];

/** The types a speech mode allows: no dialogue without lines, no narration without a narrator. */
function typeOptionsFor(speechMode: SpeechMode) {
  const forbidden = speechMode === "no_dialogue" ? "dialogue" : speechMode === "no_narration" ? "narration" : null;
  return TYPE_OPTIONS.filter((option) => option.value !== forbidden);
}

/** A row being edited. Every field is kept while the type changes; only the type's own are sent. */
type Row = {
  /** The row's own key for the list (the event's id, or a new one): the server renumbers the ids. */
  key: string;
  type: EventType;
  text: string;
  speaker_id: string | null;
  emotion: string;
  description: string;
};

function toRow(event: SceneEvent): Row {
  return {
    key: event.id,
    type: event.type,
    text: event.text ?? "",
    speaker_id: event.speaker_id ?? null,
    emotion: event.delivery?.emotion ?? "",
    description: event.description ?? "",
  };
}

/** The fields of the row's type. The server sets the ids from the order. */
function toInput(row: Row): SceneEventInput {
  switch (row.type) {
    case "narration":
      return { type: "narration", text: row.text };
    case "dialogue":
      return {
        type: "dialogue",
        speaker_id: row.speaker_id,
        text: row.text,
        ...(row.emotion.trim() !== "" ? { delivery: { emotion: row.emotion } } : {}),
      };
    case "action":
    case "sound_event":
      return { type: row.type, description: row.description };
    case "pause":
      return { type: "pause" };
  }
}

/** Why Save cannot be pressed yet. */
function problemsOf(rows: readonly Row[]): string[] {
  const problems: string[] = [];
  rows.forEach((row, index) => {
    if ((row.type === "narration" || row.type === "dialogue") && row.text.trim() === "") {
      problems.push(`Event ${index + 1} has no words.`);
    }
    if ((row.type === "action" || row.type === "sound_event") && row.description.trim() === "") {
      problems.push(`Event ${index + 1} has no description.`);
    }
  });
  return problems;
}

let newKeys = 0;

/**
 * One scene's events as a form (UX-026): the type of each event, the words of a narration or a
 * line, who speaks it, and the description of an action or a sound. The order changes with
 * Alt+↑/↓ or the arrows (`SortableList`). The server checks that the spoken words come from the
 * scene's text, in order, and says which event is wrong. It numbers the events from the order.
 */
export function SceneEventsEditor({ speechMode, initial, characters, saving, error, onSave, onCancel }: SceneEventsEditorProps) {
  const form = useFormDraft<Row[]>(initial.map(toRow));
  const rows = form.draft;
  const setRows = (change: (current: Row[]) => Row[]) => form.update(change);
  const typeOptions = typeOptionsFor(speechMode);

  const change = (key: string, part: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...part } : row)));
  const move = (from: number, to: number) =>
    setRows((current) => {
      const next = [...current];
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });

  const speakerOptions = [
    ...characters.map((item) => ({ value: item.id, label: item.name })),
    ...rows
      .map((row) => row.speaker_id)
      .filter((id): id is string => id !== null && !characters.some((item) => item.id === id))
      .filter((id, index, all) => all.indexOf(id) === index)
      .map((id) => ({ value: id, label: `${id} (not in the story now)` })),
  ];

  return (
    <FormShell
      dirty={form.dirty}
      onSave={() => onSave(rows.map(toInput))}
      onDiscard={() => {
        form.discard();
        onCancel();
      }}
      saving={saving}
      problems={problemsOf(rows)}
      error={error ? describeError(error) : null}
      onLoadNewer={form.hasNewer ? form.loadNewer : null}
    >
      <FormSection
        title="Events, in story order"
        description="Alt+↑/↓ moves the focused event. Saving puts the speech after it out of date."
      >
        {rows.length === 0 ? (
          <Text size="sm" c="dimmed">
            No events. Add one.
          </Text>
        ) : (
          <SortableList
            items={rows}
            keyOf={(row) => row.key}
            label="The scene's events, in order"
            onMove={move}
            trailing={(row, index) => (
              <IconAction
                icon={Icons.remove}
                label={`Remove event ${index + 1}`}
                size="sm"
                onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
              />
            )}
            render={(row, index) => (
              <Stack gap={6}>
                <Group gap="xs" wrap="nowrap" align="flex-end">
                  <Select
                    aria-label={`Type of event ${index + 1}`}
                    data={typeOptions}
                    value={row.type}
                    allowDeselect={false}
                    w={130}
                    onChange={(value) => value !== null && change(row.key, { type: value as EventType })}
                  />
                  {row.type === "dialogue" && (
                    <Select
                      aria-label={`Who speaks event ${index + 1}`}
                      placeholder="Who speaks"
                      data={speakerOptions}
                      value={row.speaker_id}
                      searchable
                      style={{ flex: 1 }}
                      onChange={(value) => change(row.key, { speaker_id: value })}
                    />
                  )}
                </Group>
                {(row.type === "narration" || row.type === "dialogue") && (
                  <Textarea
                    aria-label={`Words of event ${index + 1}`}
                    placeholder="Copied from the scene's text, not shortened"
                    autosize
                    minRows={1}
                    value={row.text}
                    onChange={(event) => change(row.key, { text: event.currentTarget.value })}
                  />
                )}
                {row.type === "dialogue" && (
                  <TextInput
                    aria-label={`How event ${index + 1} is said`}
                    placeholder="How it is said (optional): whispering"
                    value={row.emotion}
                    onChange={(event) => change(row.key, { emotion: event.currentTarget.value })}
                  />
                )}
                {(row.type === "action" || row.type === "sound_event") && (
                  <TextInput
                    aria-label={`Description of event ${index + 1}`}
                    placeholder="One plain sentence"
                    value={row.description}
                    onChange={(event) => change(row.key, { description: event.currentTarget.value })}
                  />
                )}
                {row.type === "pause" && (
                  <Text size="xs" c="dimmed">
                    A meaningful silence here.
                  </Text>
                )}
              </Stack>
            )}
          />
        )}
        <Group>
          <Button
            variant="default"
            size="xs"
            leftSection={<Icons.add size={14} />}
            onClick={() =>
              setRows((current) => [
                ...current,
                { key: `new-${++newKeys}`, type: typeOptions[0].value, text: "", speaker_id: null, emotion: "", description: "" },
              ])
            }
          >
            Add an event
          </Button>
        </Group>
      </FormSection>
    </FormShell>
  );
}
