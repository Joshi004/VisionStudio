import type { ReactNode } from "react";
import { Button, Group, Stack, Switch, Text, Textarea, TextInput, Title } from "@mantine/core";

import { useCharacterOutfits, useLibraryCharacter } from "../../../api/characterLab";
import { useLibraryEnvironment } from "../../../api/environmentLab";
import { ChoiceCards, FieldLabel, LockMark } from "../../../ui/forms";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { KeyValueList } from "../../../ui/KeyValueList";
import type { KeyValueItem } from "../../../ui/KeyValueList";
import { PresenterOutfitField } from "../PresenterOutfitField";
import {
  CALLOUT_STYLE_CHOICES,
  CAPTION_CHOICES,
  KIND_CHOICES,
  ORIENTATION_CHOICES,
  SPEECH_CHOICES,
  TAKE_SOURCE_CHOICES,
  VOICE_TRACK_CHOICES,
} from "../projectChoices";
import { STAGING_MAX_CHARS } from "../projectKinds";
import { SWITCH_HELP, choiceLabel } from "../projectWords";
import { DELIVERY_MAX_CHARS } from "../voiceTracks";
import { PresenterFields } from "./PresenterFields";
import {
  STEPS,
  canChooseCalloutStyle,
  isContinuousExplainer,
  isExplainer,
} from "./newProjectForm";
import type { FieldName, NewProjectForm, StepIndex } from "./newProjectForm";

export type StepProps = {
  form: NewProjectForm;
  /** A change made by the owner. */
  set: <K extends FieldName>(field: K, value: NewProjectForm[K]) => void;
  /** A change the form makes itself (a remembered presenter that is gone), not the owner's. */
  setQuietly: <K extends FieldName>(field: K, value: NewProjectForm[K]) => void;
  /** Errors from the server, by field. */
  errors: Partial<Record<FieldName, string>>;
};

/** A switch with one line under it and the longer help behind ⓘ. */
function SwitchField({
  label,
  description,
  info,
  locked = false,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  info?: string;
  locked?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Switch
      label={
        <FieldLabel locked={locked} info={info}>
          {label}
        </FieldLabel>
      }
      description={description}
      checked={checked}
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
  );
}

/** A group of fields inside a step, with a small heading. */
function StepGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="sm">
      <Title order={5}>{title}</Title>
      {children}
    </Stack>
  );
}

export function FormatStep({ form, set, errors }: StepProps) {
  return (
    <Stack gap="lg">
      <TextInput
        label="Name"
        description="You can change it later."
        value={form.name}
        onChange={(event) => set("name", event.currentTarget.value)}
        maxLength={200}
        error={errors.name}
        data-autofocus
      />
      <ChoiceCards
        label="Orientation"
        description="It sets the size of the video."
        locked
        value={form.orientation}
        onChange={(value) => set("orientation", value)}
        options={ORIENTATION_CHOICES}
        columns={2}
        error={errors.orientation}
      />
    </Stack>
  );
}

export function KindStep({ form, set, setQuietly, errors }: StepProps) {
  return (
    <Stack gap="lg">
      <ChoiceCards
        label="Kind"
        description="What the project makes."
        locked
        value={form.kind}
        onChange={(value) => set("kind", value)}
        options={KIND_CHOICES}
        columns={2}
        error={errors.kind}
      />
      {isExplainer(form) && (
        <PresenterFields
            presenterId={form.presenterId}
            setId={form.setId}
            onPresenter={(value, byOwner) => {
              const change = byOwner ? set : setQuietly;
              change("presenterId", value);
              // The saved outfits belong to the presenter, so a pick does not carry over.
              change("outfitId", null);
            }}
            onSet={(value, byOwner) => (byOwner ? set : setQuietly)("setId", value)}
            presenterError={errors.presenterId}
            setError={errors.setId}
          />
      )}
    </Stack>
  );
}

export function SpeechStep({ form, set, errors }: StepProps) {
  if (!isExplainer(form)) {
    return (
      <ChoiceCards
        label="Speech"
        description="How the story is spoken."
        locked
        value={form.speechMode}
        onChange={(value) => set("speechMode", value)}
        options={SPEECH_CHOICES}
        error={errors.speechMode}
      />
    );
  }
  return (
    <Stack gap="lg">
      <ChoiceCards
        label="Voice"
        description="How the presenter's speech is made."
        locked
        value={form.voiceTrack}
        onChange={(value) => set("voiceTrack", value)}
        options={VOICE_TRACK_CHOICES}
        columns={2}
        error={errors.voiceTrack}
      />
      {form.voiceTrack === "continuous" && (
        <ChoiceCards
          label="Voice source"
          description="Who speaks the script. You can change it later."
          value={form.takeSource}
          onChange={(value) => set("takeSource", value)}
          options={TAKE_SOURCE_CHOICES}
          columns={2}
          error={errors.takeSource}
        />
      )}
      {form.voiceTrack === "continuous" && form.takeSource === "generated" && (
        <Textarea
          label={
            <FieldLabel info="Left empty, the style from the Story Bible is used, or a default. You can change it later in the project settings.">
              Presenter delivery (optional)
            </FieldLabel>
          }
          description="How the presenter should sound, for example pace and energy."
          value={form.delivery}
          onChange={(event) => set("delivery", event.currentTarget.value)}
          maxLength={DELIVERY_MAX_CHARS}
          autosize
          minRows={2}
          maxRows={6}
          error={errors.delivery}
        />
      )}
    </Stack>
  );
}

export function VisualsStep({ form, set, errors }: StepProps) {
  if (!isExplainer(form)) {
    return (
      <Text size="sm" c="dimmed">
        A story has no visual choices to make now: its characters, places and pictures are made
        from the story once it is written. Go on to review the project.
      </Text>
    );
  }
  const continuous = isContinuousExplainer(form);
  return (
    <Stack gap="xl">
      <StepGroup title="Presenter on camera">
        <Textarea
          label={
            <FieldLabel info="Left empty, the presenter stands. You can change it later in the project settings.">
              Presenter staging (optional)
            </FieldLabel>
          }
          description="How the presenter is placed and moves, for example: seated at a desk, little movement."
          value={form.staging}
          onChange={(event) => set("staging", event.currentTarget.value)}
          maxLength={STAGING_MAX_CHARS}
          autosize
          minRows={2}
          maxRows={6}
          error={errors.staging}
        />
        <PresenterOutfitField
          key={form.presenterId ?? "none"}
          characterId={form.presenterId === null ? null : Number(form.presenterId)}
          pickedId={form.outfitId}
          text={form.outfit}
          error={errors.outfit ?? errors.outfitId}
          onChange={(value) => {
            set("outfitId", value.pickedId);
            set("outfit", value.text);
          }}
        />
      </StepGroup>

      {continuous && (
        <StepGroup title="On screen">
          <SwitchField
            label="Graphics"
            description="Charts, diagrams and text cards timed to the presenter's words."
            info={SWITCH_HELP.graphics}
            locked
            checked={form.graphics}
            onChange={(on) => set("graphics", on)}
          />
          <SwitchField
            label="Evidence"
            description="Proof on screen for the claims that can be checked."
            info={SWITCH_HELP.evidence}
            checked={form.evidence}
            onChange={(on) => set("evidence", on)}
          />
          <SwitchField
            label="Footage"
            description="Real pictures shown full screen while the narrator talks."
            info={SWITCH_HELP.footage}
            checked={form.footage}
            onChange={(on) => set("footage", on)}
          />
          <SwitchField
            label="Sound effects"
            description="A soft sound at every graphic and every piece of evidence."
            info={SWITCH_HELP.soundEffects}
            checked={form.soundEffects}
            onChange={(on) => set("soundEffects", on)}
          />
          <SwitchField
            label="AI suggestions"
            description="The model suggests claims, footage marks and graphics. Each round is a paid call."
            info={SWITCH_HELP.aiSuggestions}
            checked={form.aiSuggestions}
            onChange={(on) => set("aiSuggestions", on)}
          />
        </StepGroup>
      )}

      <StepGroup title="Captions and callouts">
        <ChoiceCards
          label="Captions"
          description="The words are timed to the presenter's voice either way."
          value={form.captionMode}
          onChange={(value) => set("captionMode", value)}
          options={CAPTION_CHOICES}
          columns={2}
          error={errors.captionMode}
        />
        <SwitchField
          label="Callouts"
          description="Short on-screen highlights, such as key ideas and numbers."
          checked={form.callouts}
          onChange={(on) => set("callouts", on)}
        />
        {canChooseCalloutStyle(form) && (
          <ChoiceCards
            label="Callout style"
            value={form.calloutStyle}
            onChange={(value) => set("calloutStyle", value)}
            options={CALLOUT_STYLE_CHOICES}
            columns={2}
            error={errors.calloutStyle}
          />
        )}
        <Text size="xs" c="dimmed">
          Captions and callouts can be changed at any time in the project settings.
        </Text>
      </StepGroup>
    </Stack>
  );
}

function onOff(on: boolean): string {
  return on ? "On" : "Off";
}

/** A label in the review list, with the lock when the choice cannot be changed later. */
function ReviewLabel({ children, locked = false }: { children: ReactNode; locked?: boolean }) {
  return (
    <Group gap={4} wrap="nowrap" component="span" style={{ display: "inline-flex" }}>
      <span>{children}</span>
      {locked && <LockMark />}
    </Group>
  );
}

function ReviewGroup({
  step,
  items,
  onEdit,
}: {
  step: StepIndex;
  items: KeyValueItem[];
  onEdit: (step: StepIndex) => void;
}) {
  return (
    <Stack gap={6}>
      <Group justify="space-between" wrap="nowrap">
        <Title order={5}>{STEPS[step]}</Title>
        <Button
          variant="subtle"
          size="compact-sm"
          leftSection={<Icons.edit size={ICON_SIZE.inline} />}
          onClick={() => onEdit(step)}
        >
          Edit
        </Button>
      </Group>
      <KeyValueList items={items} labelWidth={170} />
    </Stack>
  );
}

/** Every choice, grouped by step, with a way back to each (§4.6). */
export function ReviewStep({ form, onEdit }: { form: NewProjectForm; onEdit: (step: StepIndex) => void }) {
  const explainer = isExplainer(form);
  const continuous = isContinuousExplainer(form);
  const presenterId = form.presenterId === null ? null : Number(form.presenterId);
  const presenter = useLibraryCharacter(explainer ? presenterId : null);
  const set = useLibraryEnvironment(explainer && form.setId !== null ? Number(form.setId) : null);
  const outfits = useCharacterOutfits(explainer && form.outfitId !== null ? presenterId : null);

  const outfitText =
    form.outfitId !== null
      ? (outfits.data?.find((outfit) => outfit.id === form.outfitId)?.name ?? "A saved outfit")
      : form.outfit.trim() !== ""
        ? `New: ${form.outfit.trim()}`
        : "The character's usual outfit";

  const format: KeyValueItem[] = [
    { label: "Name", value: form.name.trim() },
    {
      label: <ReviewLabel locked>Orientation</ReviewLabel>,
      value:
        form.orientation === null
          ? null
          : choiceLabel(ORIENTATION_CHOICES, form.orientation),
    },
  ];
  const kind: KeyValueItem[] = [
    { label: <ReviewLabel locked>Kind</ReviewLabel>, value: choiceLabel(KIND_CHOICES, form.kind) },
    ...(explainer
      ? [
          {
            label: <ReviewLabel locked>Presenter</ReviewLabel>,
            value: presenterId === null ? null : (presenter.data?.name ?? "…"),
          },
          {
            label: <ReviewLabel locked>Set</ReviewLabel>,
            value: form.setId === null ? "A studio designed from the script" : (set.data?.name ?? "…"),
          },
        ]
      : []),
  ];
  const speech: KeyValueItem[] = explainer
    ? [
        {
          label: <ReviewLabel locked>Voice</ReviewLabel>,
          value: choiceLabel(VOICE_TRACK_CHOICES, form.voiceTrack),
        },
        ...(continuous
          ? [
              { label: "Voice source", value: choiceLabel(TAKE_SOURCE_CHOICES, form.takeSource) },
              ...(form.takeSource === "generated"
                ? [
                    {
                      label: "Presenter delivery",
                      value: form.delivery.trim() || "From the Story Bible, or a default",
                    },
                  ]
                : []),
            ]
          : []),
      ]
    : [
        {
          label: <ReviewLabel locked>Speech</ReviewLabel>,
          value: choiceLabel(SPEECH_CHOICES, form.speechMode),
        },
      ];
  const visuals: KeyValueItem[] = explainer
    ? [
        { label: "Presenter staging", value: form.staging.trim() || "Standing" },
        { label: "Presenter outfit", value: outfitText },
        ...(continuous
          ? [
              { label: <ReviewLabel locked>Graphics</ReviewLabel>, value: onOff(form.graphics) },
              { label: "Evidence", value: onOff(form.evidence) },
              { label: "Footage", value: onOff(form.footage) },
              { label: "Sound effects", value: onOff(form.soundEffects) },
              {
                label: "AI suggestions",
                value: form.aiSuggestions ? "On (each round is a paid call)" : "Off",
              },
            ]
          : []),
        { label: "Captions", value: choiceLabel(CAPTION_CHOICES, form.captionMode) },
        { label: "Callouts", value: onOff(form.callouts) },
        ...(canChooseCalloutStyle(form)
          ? [{ label: "Callout style", value: choiceLabel(CALLOUT_STYLE_CHOICES, form.calloutStyle) }]
          : []),
      ]
    : [{ label: "Visuals", value: "Made from the story once it is written" }];

  return (
    <Stack gap="lg">
      <Text size="sm" c="dimmed">
        The choices with a lock cannot be changed after the project is created.
      </Text>
      <ReviewGroup step={0} items={format} onEdit={onEdit} />
      <ReviewGroup step={1} items={kind} onEdit={onEdit} />
      <ReviewGroup step={2} items={speech} onEdit={onEdit} />
      <ReviewGroup step={3} items={visuals} onEdit={onEdit} />
    </Stack>
  );
}
