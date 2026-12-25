import { useState } from "react";
import type { ReactNode } from "react";
import {
  Group,
  NumberInput,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";

import { useProjectCast } from "../../api/projectCast";
import type { ProjectDetail, ProjectUpdate } from "../../api/projects";
import { Disclosure } from "../../ui/Disclosure";
import {
  ChoiceCards,
  FieldLabel,
  FormSection,
  FormShell,
  LockedValue,
  errorFor,
  serverError,
  useFormDraft,
} from "../../ui/forms";
import {
  CALLOUT_STYLE_CHOICES,
  CAPTION_CHOICES,
  SPEECH_CHOICES,
  TAKE_SOURCE_CHOICES,
  VOICE_TRACK_CHOICES,
} from "./projectChoices";
import { PresenterOutfitField } from "./PresenterOutfitField";
import { KindIcon, OrientationShape } from "./projectVisuals";
import { STAGING_MAX_CHARS, projectKindLabel } from "./projectKinds";
import { SWITCH_HELP, choiceLabel, orientationLabel, orientationShape } from "./projectWords";
import { DELIVERY_MAX_CHARS } from "./voiceTracks";
import {
  NUMBER_FIELDS,
  SETTINGS_FIELD_LABELS,
  changedFields,
  checkDraft,
  initialDraft,
} from "./settingsDraft";
import type { Draft, DraftField } from "./settingsDraft";
import { VideoFormatChip } from "./VideoFormatChip";

type ProjectSettingsFormProps = {
  project: ProjectDetail;
  isSaving: boolean;
  /** The last save's error, or null. */
  saveError: unknown;
  /** Clears the last save's error (on any edit). */
  onEdit: () => void;
  /** Saves the changes; resolves with the saved project. */
  onSave: (changes: ProjectUpdate) => Promise<ProjectDetail>;
};

/** A field's one line, or what saving the change will do once it is changed. */
function lineFor(changed: boolean, line: string, whenChanged: string): string {
  return changed ? whenChanged : line;
}

/**
 * The project settings on `FormShell` (UX-012): the sections of the new-project dialog, with the
 * choices that cannot be changed shown read-only, the sticky save bar and the leave guard. The
 * draft survives a change saved elsewhere (`useFormDraft`).
 */
export function ProjectSettingsForm({
  project,
  isSaving,
  saveError,
  onEdit,
  onSave,
}: ProjectSettingsFormProps) {
  const form = useFormDraft<Draft>(initialDraft(project));
  const { draft, base } = form;
  const [sizesOpened, setSizesOpened] = useState(false);
  // The outfit field keeps whether "Describe a new outfit" is open; a discard starts it again.
  const [outfitRound, setOutfitRound] = useState(0);
  // The presenter and the set are the ones chosen at creation, in the project's cast.
  const cast = useProjectCast(project.id);
  const presenter = cast.data?.characters[0] ?? null;
  const set = cast.data?.environments[0] ?? null;

  const check = checkDraft(draft, project.orientation);
  const failure = saveError ? serverError(saveError, SETTINGS_FIELD_LABELS) : null;
  const explainer = project.kind === "explainer";
  const continuous = explainer && project.voice_track === "continuous";
  const changed = (field: DraftField) => draft[field] !== base[field];

  function errorAt(field: DraftField): string | undefined {
    return (changed(field) ? check.fieldErrors[field] : undefined) ?? errorFor(failure, field);
  }

  function edit<K extends DraftField>(field: K, value: Draft[K]) {
    form.set(field, value);
    onEdit();
  }

  function editCallouts(on: boolean) {
    // Motion callouts need callouts on, so switching them off puts the style back to boxes in
    // the same save.
    form.update((current) => ({
      ...current,
      callouts: on,
      callout_style: on ? current.callout_style : "boxes",
    }));
    onEdit();
  }

  // Motion callouts are only for a continuous explainer with graphics and callouts on.
  const canChooseCalloutStyle = continuous && project.graphics && draft.callouts;

  function save() {
    const changes = changedFields(base, draft);
    if (Object.keys(changes).length === 0) {
      return;
    }
    void onSave(changes).then(
      (saved) => form.acceptSaved(initialDraft(saved)),
      () => undefined,
    );
  }

  const sizeError = NUMBER_FIELDS.some((field) => errorAt(field) !== undefined);

  function numberInput(field: (typeof NUMBER_FIELDS)[number], label: string, step: number) {
    return (
      <NumberInput
        label={label}
        value={draft[field]}
        onChange={(value) => edit(field, value)}
        step={step}
        min={field === "fps" ? 12 : 256}
        max={field === "fps" ? 60 : 3840}
        decimalScale={0}
        allowNegative={false}
        clampBehavior="none"
        error={errorAt(field)}
      />
    );
  }

  function switchField(
    field: "evidence" | "footage" | "sound_effects" | "ai_suggestions" | "music_enabled" | "ambience_enabled",
    label: string,
    line: ReactNode,
    info?: string,
    disabled = false,
  ) {
    return (
      <Switch
        label={<FieldLabel info={info}>{label}</FieldLabel>}
        description={line}
        checked={draft[field]}
        disabled={disabled}
        onChange={(event) => edit(field, event.currentTarget.checked)}
        error={errorFor(failure, field)}
      />
    );
  }

  return (
    <FormShell
      dirty={form.dirty}
      onSave={save}
      onDiscard={() => {
        form.discard();
        setOutfitRound((round) => round + 1);
        onEdit();
      }}
      saving={isSaving}
      problems={check.problems}
      error={failure !== null && failure.fields.length === 0 ? failure.message : null}
      onLoadNewer={
        form.hasNewer
          ? () => {
              form.loadNewer();
              setOutfitRound((round) => round + 1);
              onEdit();
            }
          : null
      }
    >
      <FormSection title="Format" id="format">
        <TextInput
          label="Name"
          value={draft.name}
          onChange={(event) => edit("name", event.currentTarget.value)}
          maxLength={200}
          error={errorAt("name")}
        />
        <SimpleGrid cols={2} spacing="md">
          <LockedValue
            label="Orientation"
            visual={<OrientationShape orientation={project.orientation} size={18} />}
            value={`${orientationLabel(project.orientation)} · ${orientationShape(project.orientation)}`}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Video format
            </Text>
            <Group gap="sm" mih={32}>
              <VideoFormatChip format={project} />
            </Group>
          </Stack>
        </SimpleGrid>
        <Disclosure
          label="Sizes and frame rate"
          opened={sizesOpened || sizeError}
          onChange={setSizesOpened}
        >
          <Stack gap="sm" pt="xs">
            <SimpleGrid cols={2} spacing="md">
              {numberInput("gen_width", "Generation width", 64)}
              {numberInput("gen_height", "Generation height", 64)}
            </SimpleGrid>
            <Text size="xs" c="dimmed" mt={-4}>
              Sent to the video model. Multiples of 64 only.
            </Text>
            <SimpleGrid cols={2} spacing="md">
              {numberInput("out_width", "Output width", 2)}
              {numberInput("out_height", "Output height", 2)}
            </SimpleGrid>
            <Text size="xs" c="dimmed" mt={-4}>
              The size of the final video. Even numbers only. Both sizes keep the orientation's shape.
            </Text>
            <SimpleGrid cols={2} spacing="md">
              {numberInput("fps", "Frame rate", 1)}
            </SimpleGrid>
          </Stack>
        </Disclosure>
      </FormSection>

      <FormSection title="Kind" id="kind">
        <SimpleGrid cols={explainer ? 3 : 1} spacing="md">
          <LockedValue
            label="Kind"
            visual={<KindIcon kind={project.kind} size={16} />}
            value={projectKindLabel(project.kind)}
          />
          {explainer && (
            <LockedValue
              label="Presenter"
              value={cast.isLoading ? "…" : (presenter?.name ?? "None")}
            />
          )}
          {explainer && (
            <LockedValue
              label="Set"
              value={cast.isLoading ? "…" : (set?.name ?? "A studio designed from the script")}
            />
          )}
        </SimpleGrid>
      </FormSection>

      <FormSection title="Speech and voice" id="voice">
        {!explainer ? (
          <LockedValue label="Speech" value={choiceLabel(SPEECH_CHOICES, project.speech_mode)} />
        ) : (
          <>
            <LockedValue label="Voice" value={choiceLabel(VOICE_TRACK_CHOICES, project.voice_track)} />
            {continuous && (
              <ChoiceCards
                label="Voice source"
                description="Switching deletes nothing: the other kind's takes count again when you switch back."
                value={draft.take_source}
                onChange={(value) => edit("take_source", value)}
                options={TAKE_SOURCE_CHOICES}
                columns={2}
                error={errorAt("take_source")}
              />
            )}
            {continuous && (
              <Textarea
                label={
                  <FieldLabel info="Left empty, the style from the Story Bible is used, or a default.">
                    Presenter delivery
                  </FieldLabel>
                }
                description={lineFor(
                  changed("presenter_delivery"),
                  draft.take_source === "recorded"
                    ? "How the presenter should sound, for the scenes made by the speech model."
                    : "How the presenter should sound, for example pace and energy.",
                  "Saving makes every generated voice take out of date.",
                )}
                value={draft.presenter_delivery}
                onChange={(event) => edit("presenter_delivery", event.currentTarget.value)}
                maxLength={DELIVERY_MAX_CHARS}
                autosize
                minRows={2}
                maxRows={6}
                error={errorAt("presenter_delivery")}
              />
            )}
          </>
        )}
      </FormSection>

      {explainer && (
        <FormSection title="Visuals" id="visuals">
          <Title order={5}>Presenter on camera</Title>
          <Textarea
            label={
              <FieldLabel info="Left empty, the presenter stands. A studio designed from the script uses this text only when it is designed: design the studio again to change it.">
                Presenter staging
              </FieldLabel>
            }
            description={lineFor(
              changed("presenter_staging"),
              "How the presenter is placed and moves on camera, for example: seated at a desk.",
              "Saving makes every presenter shot out of date.",
            )}
            value={draft.presenter_staging}
            onChange={(event) => edit("presenter_staging", event.currentTarget.value)}
            maxLength={STAGING_MAX_CHARS}
            autosize
            minRows={2}
            maxRows={6}
            error={errorAt("presenter_staging")}
          />
          <Stack gap={4}>
            <PresenterOutfitField
              key={outfitRound}
              characterId={presenter?.library_id ?? null}
              pickedId={draft.presenter_named_look_id}
              text={draft.presenter_outfit}
              error={errorAt("presenter_outfit") ?? errorAt("presenter_named_look_id")}
              deletedPick={
                project.presenter_named_look_deleted &&
                project.presenter_named_look_id !== null &&
                project.presenter_named_look_id !== undefined
                  ? {
                      id: project.presenter_named_look_id,
                      name: project.presenter_named_look_name ?? "Saved outfit",
                    }
                  : null
              }
              onChange={(value) => {
                form.update((current) => ({
                  ...current,
                  presenter_named_look_id: value.pickedId,
                  presenter_outfit: value.text,
                }));
                onEdit();
              }}
            />
            {(changed("presenter_outfit") || changed("presenter_named_look_id")) && (
              <Text size="xs" c="dimmed">
                Saving makes the resolved looks out of date, and with them the presenter shots.
              </Text>
            )}
          </Stack>

          {continuous && (
            <>
              <Title order={5} mt="xs">
                On screen
              </Title>
              <Switch
                label={
                  <FieldLabel locked lockReason="Chosen when the project was created. It cannot be changed.">
                    Graphics
                  </FieldLabel>
                }
                description={`${project.graphics ? "On" : "Off"}: charts, diagrams and text cards timed to the presenter's words.`}
                checked={project.graphics}
                disabled
                readOnly
              />
              {switchField(
                "evidence",
                "Evidence",
                "Proof on screen for the claims that can be checked.",
                SWITCH_HELP.evidence,
              )}
              {switchField(
                "footage",
                "Footage",
                "Real pictures shown full screen while the narrator talks.",
                SWITCH_HELP.footage,
              )}
              {switchField(
                "sound_effects",
                "Sound effects",
                "A soft sound at every graphic and every piece of evidence.",
                SWITCH_HELP.soundEffects,
              )}
              {switchField(
                "ai_suggestions",
                "AI suggestions",
                "The model suggests claims, footage marks and graphics. Each round is a paid call.",
                SWITCH_HELP.aiSuggestions,
              )}
            </>
          )}

          <Title order={5} mt="xs">
            Captions and callouts
          </Title>
          <ChoiceCards
            label="Captions"
            description="Captions and callouts apply when the video is rendered: changing them makes nothing again."
            info="A change marks the videos it no longer fits as out of date."
            value={draft.caption_mode}
            onChange={(value) => edit("caption_mode", value)}
            options={CAPTION_CHOICES}
            columns={2}
            error={errorAt("caption_mode")}
          />
          <Switch
            label="Callouts"
            description="Short on-screen highlights, such as key ideas and numbers."
            checked={draft.callouts}
            onChange={(event) => editCallouts(event.currentTarget.checked)}
            error={errorFor(failure, "callouts")}
          />
          {canChooseCalloutStyle && (
            <ChoiceCards
              label="Callout style"
              value={draft.callout_style}
              onChange={(value) => edit("callout_style", value)}
              options={CALLOUT_STYLE_CHOICES}
              columns={2}
              error={errorAt("callout_style")}
            />
          )}
        </FormSection>
      )}

      <FormSection title="Music" id="music" description="Both can be changed at any time.">
        {switchField(
          "music_enabled",
          "Music",
          "Plan and generate music for this video. When off, the music steps are skipped.",
        )}
        {switchField(
          "ambience_enabled",
          "Ambience",
          "The background beds and the sounds placed in the music. When off, the video has the score and hits only.",
          "The music does not have to be placed again when ambience is switched.",
          !draft.music_enabled,
        )}
      </FormSection>
    </FormShell>
  );
}
