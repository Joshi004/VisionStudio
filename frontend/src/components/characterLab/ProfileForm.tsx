import { useState } from "react";
import {
  Alert,
  Autocomplete,
  Button,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";

import {
  useCharacterOptions,
  useCreateCharacter,
  useEditCharacter,
  type LibraryCharacter,
} from "../../api/characterLab";
import { describeError } from "../../api/errors";
import {
  DEFAULT_PROFILE,
  LIMITS,
  profileFromCharacter,
  profileProblem,
  toCharacterIn,
  type EraKind,
  type ProfileFormState,
} from "./characterLabView";
import { FillFromPhoto } from "./FillFromPhoto";
import { notify } from "../../ui/notify";
import { useUnsavedChanges } from "../../ui/forms";

/** What closing the drawer or leaving the page asks while the profile has unsaved changes. */
const PROFILE_DISCARD = {
  title: "Discard the profile changes?",
  body: "The changes to this profile are not saved. They are lost if you go on.",
  confirmLabel: "Discard changes",
  cancelLabel: "Keep editing",
  destructive: true,
} as const;

type ProfileFormProps = {
  /** The character to edit, or null to make a new one. */
  character: LibraryCharacter | null;
  /** Called with the saved character. `created` is true for a new one. */
  onSaved: (character: LibraryCharacter, created: boolean) => void;
  /** Called with the Image lab id of a photo the owner used to fill the form. */
  onPhoto?: (imageId: number) => void;
};

function counter(text: string, limit: number): string {
  return `${text.length.toLocaleString()} of ${limit.toLocaleString()} characters.`;
}

/**
 * The profile step: who the character is. Only the name, the species and the appearance are
 * required. The appearance is what every picture is drawn from, so it describes the body and
 * the features that never change, not the clothes (the outfit has its own box).
 */
export function ProfileForm({ character, onSaved, onPhoto }: ProfileFormProps) {
  const [form, setForm] = useState<ProfileFormState>(() =>
    character === null ? DEFAULT_PROFILE : profileFromCharacter(character),
  );
  // What the form was last saved as (or started from): the changes since then are unsaved, and
  // closing the drawer or leaving the page asks before they are lost (UX-030).
  const [savedForm, setSavedForm] = useState(() => JSON.stringify(form));
  useUnsavedChanges(JSON.stringify(form) !== savedForm, PROFILE_DISCARD);
  const options = useCharacterOptions();
  const create = useCreateCharacter();
  const edit = useEditCharacter({ errorShownInline: true });
  const saving = create.isPending || edit.isPending;
  const failure = create.isError ? create.error : edit.isError ? edit.error : null;
  const problem = profileProblem(form);

  function update(changes: Partial<ProfileFormState>) {
    setForm((current) => ({ ...current, ...changes }));
  }

  /** Puts what the model read from a photo in the boxes that are still empty. */
  function fillFromPhoto(fields: Record<string, string>) {
    setForm((current) => ({
      ...current,
      appearance: current.appearance.trim() === "" ? (fields.appearance ?? "") : current.appearance,
      outfit: current.outfit.trim() === "" ? (fields.outfit ?? "") : current.outfit,
      personality:
        current.personality.trim() === "" ? (fields.personality ?? "") : current.personality,
    }));
  }

  function save() {
    const body = toCharacterIn(form);
    const sent = JSON.stringify(form);
    if (character === null) {
      create.mutate(body, {
        onSuccess: (made) => {
          setSavedForm(sent);
          onSaved(made, true);
        },
      });
    } else {
      edit.mutate(
        { characterId: character.id, body },
        {
          onSuccess: (changed) => {
            setSavedForm(sent);
            notify.success("Character saved.");
            onSaved(changed, false);
          },
        },
      );
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (problem === null && !saving) {
          save();
        }
      }}
    >
      <Stack gap="md">
        {character === null && (
          <FillFromPhoto mode="character" onFilled={fillFromPhoto} onPhoto={onPhoto} />
        )}
        <TextInput
          label="Name"
          required
          value={form.name}
          onChange={(event) => update({ name: event.currentTarget.value })}
          description={counter(form.name, LIMITS.name)}
        />

        <Group grow align="flex-start">
          <Autocomplete
            label="Species"
            required
            description="Pick one or type your own: human, robot, fish, dog..."
            data={options.data?.species ?? []}
            value={form.species}
            onChange={(species) => update({ species })}
          />
          <Autocomplete
            label="Gender"
            description="Optional."
            data={options.data?.genders ?? []}
            value={form.gender}
            onChange={(gender) => update({ gender })}
          />
          <TextInput
            label="Age"
            description="Years. Optional."
            inputMode="numeric"
            value={form.age}
            onChange={(event) => update({ age: event.currentTarget.value })}
          />
        </Group>

        <Stack gap={4}>
          <Text size="sm" fw={500}>
            When does it live?
          </Text>
          <SegmentedControl
            value={form.eraKind}
            onChange={(value) => update({ eraKind: value as EraKind })}
            data={[
              { value: "present", label: "Present" },
              { value: "past", label: "Past" },
              { value: "future", label: "Future" },
            ]}
          />
        </Stack>
        <Group grow align="flex-start">
          {form.eraKind !== "present" && (
            <TextInput
              label={`Years in the ${form.eraKind}`}
              required
              inputMode="numeric"
              description={`From 1 to ${LIMITS.eraYearsMax.toLocaleString()}.`}
              value={form.eraYears}
              onChange={(event) => update({ eraYears: event.currentTarget.value })}
            />
          )}
          <TextInput
            label="Setting"
            description="Optional. For example: Victorian London, Edo-period Japan."
            value={form.eraSetting}
            onChange={(event) => update({ eraSetting: event.currentTarget.value })}
          />
        </Group>

        <Textarea
          label="Appearance"
          required
          description={`The body and the features that never change: build, face, skin or fur, hair. ${counter(form.appearance, LIMITS.appearance)}`}
          value={form.appearance}
          onChange={(event) => update({ appearance: event.currentTarget.value })}
          autosize
          minRows={3}
        />
        <Textarea
          label="Outfit"
          description={`Optional. What it wears by default. ${counter(form.outfit, LIMITS.outfit)}`}
          value={form.outfit}
          onChange={(event) => update({ outfit: event.currentTarget.value })}
          autosize
          minRows={2}
        />
        <Textarea
          label="Personality"
          description={`Optional. How it behaves. It steers the voice's delivery. ${counter(form.personality, LIMITS.personality)}`}
          value={form.personality}
          onChange={(event) => update({ personality: event.currentTarget.value })}
          autosize
          minRows={2}
        />
        <Textarea
          label="Notes"
          description={`Optional. Anything else every picture and clip should keep: its height, a feature that never changes, how it moves. ${counter(form.notes, LIMITS.notes)}`}
          value={form.notes}
          onChange={(event) => update({ notes: event.currentTarget.value })}
          autosize
          minRows={2}
        />
        <Switch
          label="Has a visible mouth"
          description="Lip sync only works on a mouth that can be seen. Turn this off for a character whose mouth is never visible."
          checked={form.hasVisibleMouth}
          onChange={(event) => update({ hasVisibleMouth: event.currentTarget.checked })}
        />

        {character !== null && (
          <Text size="xs" c="dimmed">
            Changing the appearance, outfit or notes does not change the pictures already made.
            Make a new look to use them.
          </Text>
        )}

        <Stack gap={6} align="flex-start">
          <Button type="submit" loading={saving} disabled={problem !== null}>
            {character === null ? "Save and make a look" : "Save changes"}
          </Button>
          {problem !== null && form.name.trim() !== "" && (
            <Alert color="yellow" p="xs">
              {problem}
            </Alert>
          )}
          {failure !== null && (
            <Alert color="red" p="xs" title="The character was not saved">
              {describeError(failure)}
            </Alert>
          )}
        </Stack>
      </Stack>
    </form>
  );
}
