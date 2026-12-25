import { Button, Group, Paper, Select, Stack, Text, TextInput } from "@mantine/core";

import { describeError } from "../../api/errors";
import type { SceneEvent } from "../../api/sceneEvents";
import type {
  SceneStagingContent,
  StagingEnvironment,
  StagingMove,
  StagingPlacement,
  StagingSaveInput,
} from "../../api/sceneStaging";
import { FormSection, FormShell, useFormDraft } from "../../ui/forms";
import { IconAction } from "../../ui/IconAction";
import { Icons } from "../../ui/icons";
import { eventOptions } from "../scenes/sceneWords";

type SceneStagingEditorProps = {
  /** The scene's newest staging; the form starts from it. */
  initial: SceneStagingContent;
  /** The story's characters, for the names. */
  characters: { id: string; name: string }[];
  /** The scene's environment, for its zones; None when it is not known. */
  environment: StagingEnvironment | null;
  /** The scene's events: a move happens after one of them, chosen by its words. */
  events: readonly SceneEvent[];
  saving: boolean;
  error: unknown;
  onSave: (staging: StagingSaveInput) => void;
  /** Discard: closes the editor. */
  onCancel: () => void;
};

const SIDES = ["ahead", "left", "right", "behind"];
const SCREEN_SIDES = ["left", "right", "center"];

const sideOptions = SIDES.map((value) => ({ value, label: value }));
const screenOptions = SCREEN_SIDES.map((value) => ({ value, label: value }));

type Draft = {
  placements: StagingPlacement[];
  groupSide: string;
  between: string[];
  cameraHalf: string | null;
  note: string;
  moves: StagingMove[];
};

function toDraft(staging: SceneStagingContent): Draft {
  return {
    placements: staging.placements,
    groupSide: staging.group_side,
    between: staging.axis.between,
    cameraHalf: staging.axis.camera_half,
    note: staging.axis.note,
    moves: staging.moves,
  };
}

function problemsOf(draft: Draft): string[] {
  return draft.moves.flatMap((move, index) =>
    move.after_event_id === "" ? [`Move ${index + 1}: choose the event it follows.`] : [],
  );
}

/**
 * One scene's staging as a form (UX-026): each character's zone, posture, what they face, their
 * side of the screen and what is behind them; the group's background, the axis and the moves. A
 * move happens after an event picked by its words. The server checks everything the way it
 * checks the model's answer, and says what is wrong.
 */
export function SceneStagingEditor({ initial, characters, environment, events, saving, error, onSave, onCancel }: SceneStagingEditorProps) {
  const form = useFormDraft<Draft>(toDraft(initial));
  const { placements, groupSide, between, cameraHalf, note, moves } = form.draft;
  const set = form.set;

  const nameOf = (id: string) => characters.find((item) => item.id === id)?.name ?? id;
  const zoneOptions = (environment?.zones ?? []).map((zone) => ({ value: zone.id, label: `${zone.name} (${zone.side})` }));
  const placed = placements.map((item) => item.character_id);
  const facesOptions = [
    { group: "A side", items: SIDES.map((value) => ({ value, label: value })) },
    { group: "A zone", items: (environment?.zones ?? []).map((zone) => ({ value: zone.id, label: zone.name })) },
    { group: "A character", items: placed.map((id) => ({ value: id, label: nameOf(id) })) },
  ];
  const facesFor = (self: string) =>
    facesOptions.map((group) => ({ ...group, items: group.items.filter((option) => option.value !== self) })).filter((group) => group.items.length > 0);
  const characterOptions = placed.map((id) => ({ value: id, label: nameOf(id) }));
  const afterOptions = eventOptions(events, nameOf, moves.map((move) => move.after_event_id));

  const changePlacement = (index: number, part: Partial<StagingPlacement>) =>
    set("placements", placements.map((item, position) => (position === index ? { ...item, ...part } : item)));
  const changeMove = (index: number, part: Partial<StagingMove>) =>
    set("moves", moves.map((item, position) => (position === index ? { ...item, ...part } : item)));

  const save = () =>
    onSave({
      placements,
      // Who is only heard is decided by the scene's definition and the model; it is kept as it is.
      off_screen: initial.off_screen ?? [],
      axis: { between, camera_half: between.length === 2 ? cameraHalf : null, note },
      group_side: groupSide,
      moves,
      // Who arrives or leaves is decided when the scene is staged: it is kept as it is.
      presence: initial.presence ?? [],
    });

  return (
    <FormShell
      dirty={form.dirty}
      onSave={save}
      onDiscard={() => {
        form.discard();
        onCancel();
      }}
      saving={saving}
      problems={problemsOf(form.draft)}
      error={error ? describeError(error) : null}
      onLoadNewer={form.hasNewer ? form.loadNewer : null}
    >
      <FormSection title="Where each character stands">
        {placements.map((placement, index) => (
          <Paper key={placement.character_id} withBorder p="sm" radius="sm">
            <Stack gap="xs">
              <Text size="sm" fw={600}>
                {nameOf(placement.character_id)}
              </Text>
              <Group gap="xs" align="flex-end" grow>
                <Select
                  label="Zone"
                  data={zoneOptions}
                  value={placement.zone}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changePlacement(index, { zone: value })}
                />
                <Select
                  label="Faces"
                  data={facesFor(placement.character_id)}
                  value={placement.faces}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changePlacement(index, { faces: value })}
                />
              </Group>
              <Group gap="xs" align="flex-end" grow>
                <Select
                  label="Screen side"
                  data={screenOptions}
                  value={placement.screen_side}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changePlacement(index, { screen_side: value as StagingPlacement["screen_side"] })}
                />
                <Select
                  label="Behind them"
                  data={sideOptions}
                  value={placement.background_side}
                  allowDeselect={false}
                  onChange={(value) =>
                    value !== null && changePlacement(index, { background_side: value as StagingPlacement["background_side"] })
                  }
                />
              </Group>
              <TextInput
                label="Posture"
                value={placement.posture}
                onChange={(event) => changePlacement(index, { posture: event.currentTarget.value })}
              />
            </Stack>
          </Paper>
        ))}
        {(initial.off_screen ?? []).length > 0 && (
          <Text size="sm" c="dimmed">
            Only heard, not placed: {(initial.off_screen ?? []).map(nameOf).join(", ")}
          </Text>
        )}
      </FormSection>

      <FormSection title="Background and axis">
        <Select
          label="Group background"
          description="Seen behind everyone in a two-shot or a wide shot."
          data={sideOptions}
          value={groupSide}
          allowDeselect={false}
          onChange={(value) => value !== null && set("groupSide", value)}
        />
        {placed.length >= 2 && (
          <Group gap="xs" align="flex-end" grow>
            <Select
              label="Axis: first"
              data={characterOptions}
              value={between[0] ?? null}
              onChange={(value) => value !== null && set("between", [value, between[1] ?? ""])}
            />
            <Select
              label="Axis: second"
              data={characterOptions}
              value={between[1] ?? null}
              onChange={(value) => value !== null && set("between", [between[0] ?? "", value])}
            />
            <Select label="Camera side" data={sideOptions} value={cameraHalf} onChange={(value) => set("cameraHalf", value)} />
          </Group>
        )}
        <TextInput
          label="Axis note"
          description="Optional: one line on how the conversation is covered."
          value={note}
          onChange={(event) => set("note", event.currentTarget.value)}
        />
      </FormSection>

      <FormSection title="Moves" description="Saving adds a version written by you; the shots after it go out of date.">
        {moves.length === 0 && (
          <Text size="sm" c="dimmed">
            Nobody moves in this scene.
          </Text>
        )}
        {moves.map((move, index) => (
          <Paper key={index} withBorder p="sm" radius="sm">
            <Stack gap="xs">
              <Group gap="xs" align="flex-end" wrap="nowrap">
                <Select
                  label={`Move ${index + 1}: after`}
                  placeholder="Choose the event"
                  data={afterOptions}
                  value={move.after_event_id === "" ? null : move.after_event_id}
                  allowDeselect={false}
                  searchable
                  style={{ flex: 1 }}
                  onChange={(value) => value !== null && changeMove(index, { after_event_id: value })}
                />
                <IconAction
                  icon={Icons.remove}
                  label={`Remove move ${index + 1}`}
                  onClick={() => set("moves", moves.filter((_, position) => position !== index))}
                />
              </Group>
              <Group gap="xs" align="flex-end" grow>
                <Select
                  label="Who"
                  data={characterOptions}
                  value={move.character_id}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changeMove(index, { character_id: value })}
                />
                <Select
                  label="Goes to"
                  data={zoneOptions}
                  value={move.zone}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changeMove(index, { zone: value })}
                />
              </Group>
              <Group gap="xs" align="flex-end" grow>
                <Select
                  label="Faces"
                  data={facesFor(move.character_id)}
                  value={move.faces}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changeMove(index, { faces: value })}
                />
                <Select
                  label="Screen side"
                  data={screenOptions}
                  value={move.screen_side}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changeMove(index, { screen_side: value as StagingMove["screen_side"] })}
                />
                <Select
                  label="Behind"
                  data={sideOptions}
                  value={move.background_side}
                  allowDeselect={false}
                  onChange={(value) => value !== null && changeMove(index, { background_side: value as StagingMove["background_side"] })}
                />
              </Group>
            </Stack>
          </Paper>
        ))}
        {placed.length > 0 && environment !== null && (
          <Group>
            <Button
              variant="default"
              size="xs"
              leftSection={<Icons.add size={14} />}
              onClick={() =>
                set("moves", [
                  ...moves,
                  {
                    after_event_id: events[0]?.id ?? "",
                    character_id: placed[0],
                    zone: environment.zones[0]?.id ?? "",
                    faces: "ahead",
                    screen_side: "center",
                    background_side: "behind",
                  },
                ])
              }
            >
              Add a move
            </Button>
          </Group>
        )}
      </FormSection>
    </FormShell>
  );
}
