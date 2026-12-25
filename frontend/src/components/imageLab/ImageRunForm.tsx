import type { Dispatch, SetStateAction } from "react";
import { SegmentedControl, Select, Stack, Text, TextInput, Textarea } from "@mantine/core";

import { PRICE_PER_IMAGE_USD, type LabEngine, type LabMode } from "../../api/imageLab";
import { RunForm, summaryLine } from "../lab/playground";
import {
  blockedReason,
  DEFAULT_FORM,
  expectedImages,
  MODE_LABELS,
  MODE_NOTES,
  parseExtra,
  QWEN_MODE_LABELS,
  QWEN_MODE_NOTE,
  QWEN_SHAPES,
  SIZE_PRESETS,
  type LabFormState,
  type QwenMode,
  type QwenShape,
  type ReferenceItem,
} from "./labView";
import { ReferenceTray } from "./ReferenceTray";

const ENGINE_CHOICES: { value: LabEngine; label: string }[] = [
  { value: "qwen", label: "Qwen-Image" },
  { value: "seedream", label: "Seedream" },
];

const QWEN_MODE_SHORT: Record<QwenMode, string> = { quality: "Quality", fast: "Fast" };

type ImageRunFormProps = {
  state: LabFormState;
  onChange: Dispatch<SetStateAction<LabFormState>>;
  /** Starts a Qwen-Image run on the remote server (asked once by the button). */
  onStartQwen: () => void;
  /** Makes one Seedream call (asked once by the button). */
  onStartSeedream: () => void;
  /** The request that starts a Qwen run is on its way. */
  starting: boolean;
  /** A Seedream call is in flight (25 to 40 s). */
  running: boolean;
};

/** How many advanced fields differ from the defaults, for the Advanced control. */
function advancedChanged(state: LabFormState): number {
  const fields: (keyof LabFormState)[] =
    state.engine === "qwen"
      ? ["seed", "steps"]
      : ["model", "watermark", "seed", "imageFieldAs", "editFieldName", "extraJson"];
  return fields.filter((field) => state[field] !== DEFAULT_FORM[field]).length;
}

/**
 * The Image lab's form (§4.16): the model, then that model's basic fields (the prompt, the mode,
 * the shape or size, the references), with the protocol fields under Advanced (seed, steps,
 * watermark, the model name, how the image field is sent, Extra JSON). The two models share the
 * prompt and the seed, so the same text can be tried on both.
 */
export function ImageRunForm({ state, onChange, onStartQwen, onStartSeedream, starting, running }: ImageRunFormProps) {
  function set<K extends keyof LabFormState>(key: K, value: LabFormState[K]) {
    onChange((current) => ({ ...current, [key]: value }));
  }
  const qwen = state.engine === "qwen";
  const blocked = blockedReason(state);
  const images = expectedImages(state);
  const extra = parseExtra(state.extraJson);
  const quality = state.qwenMode === "quality";

  const prompt = (
    <Textarea
      label="Prompt"
      description={
        qwen
          ? "Complete sentences: the subject, the setting, the framing, the camera, the light. Words in quotes are drawn."
          : state.mode === "text_to_image"
            ? undefined
            : "Refer to the references as image 1, image 2 and so on, in the order below."
      }
      value={state.prompt}
      onChange={(event) => set("prompt", event.currentTarget.value)}
      autosize
      minRows={5}
      maxRows={14}
      disabled={running}
    />
  );

  const basic = qwen ? (
    <>
      {prompt}
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Mode
        </Text>
        <SegmentedControl
          fullWidth
          value={state.qwenMode}
          onChange={(value) => set("qwenMode", value as QwenMode)}
          data={(Object.keys(QWEN_MODE_LABELS) as QwenMode[]).map((mode) => ({
            value: mode,
            label: QWEN_MODE_SHORT[mode],
          }))}
        />
        <Text size="xs" c="dimmed">
          {QWEN_MODE_LABELS[state.qwenMode]}. {QWEN_MODE_NOTE}
        </Text>
      </Stack>
      <Select
        label="Shape"
        description="The model makes these seven shapes only."
        data={QWEN_SHAPES}
        value={state.aspectRatio}
        onChange={(value) => set("aspectRatio", (value ?? "9:16") as QwenShape)}
        allowDeselect={false}
      />
    </>
  ) : (
    <>
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Mode
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={state.mode}
          onChange={(value) => set("mode", value as LabMode)}
          data={(Object.keys(MODE_LABELS) as LabMode[]).map((mode) => ({
            value: mode,
            label: MODE_LABELS[mode].replace(" (multipart)", ""),
          }))}
          disabled={running}
        />
        <Text size="xs" c="dimmed">
          {MODE_NOTES[state.mode]}
        </Text>
      </Stack>
      {prompt}
      <Select
        label="Size"
        data={SIZE_PRESETS}
        value={state.sizePreset}
        onChange={(value) => set("sizePreset", value ?? "1632x2880")}
        allowDeselect={false}
        disabled={running}
      />
      {state.sizePreset === "custom" && (
        <TextInput
          label="Custom size"
          placeholder="1632x2880 or 2K"
          value={state.customSize}
          onChange={(event) => set("customSize", event.currentTarget.value)}
          disabled={running}
        />
      )}
      <TextInput
        label="Image set, at most"
        description="Empty: one image. A number asks for a set."
        placeholder="2"
        inputMode="numeric"
        value={state.setMax}
        onChange={(event) => set("setMax", event.currentTarget.value)}
        disabled={running}
      />
      {state.mode !== "text_to_image" && (
        <ReferenceTray
          items={state.references}
          onChange={(update: (current: ReferenceItem[]) => ReferenceItem[]) =>
            onChange((current) => ({ ...current, references: update(current.references) }))
          }
          mode={state.mode}
        />
      )}
    </>
  );

  const advanced = qwen ? (
    <>
      <TextInput
        label="Seed"
        description="Empty: a random seed."
        placeholder="42"
        inputMode="numeric"
        value={state.seed}
        onChange={(event) => set("seed", event.currentTarget.value)}
      />
      <TextInput
        label="Steps"
        description={quality ? "Empty: the server's own (40)." : "Quality mode only."}
        placeholder="40"
        inputMode="numeric"
        value={quality ? state.steps : ""}
        onChange={(event) => set("steps", event.currentTarget.value)}
        disabled={!quality}
      />
    </>
  ) : (
    <>
      <TextInput
        label="Model name"
        description="The name sent to Bitdeer."
        value={state.model}
        onChange={(event) => set("model", event.currentTarget.value)}
        disabled={running}
      />
      <TextInput
        label="Seed"
        description="Empty: not sent."
        placeholder="42"
        inputMode="numeric"
        value={state.seed}
        onChange={(event) => set("seed", event.currentTarget.value)}
        disabled={running}
      />
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Watermark
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={state.watermark}
          onChange={(value) => set("watermark", value as LabFormState["watermark"])}
          data={[
            { value: "off", label: "Off" },
            { value: "on", label: "On" },
            { value: "unset", label: "Not sent" },
          ]}
          disabled={running}
        />
      </Stack>
      {state.mode === "image_to_image" && (
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            How the image field is sent
          </Text>
          <SegmentedControl
            fullWidth
            size="xs"
            value={state.imageFieldAs}
            onChange={(value) => set("imageFieldAs", value as "list" | "string")}
            data={[
              { value: "list", label: "A list" },
              { value: "string", label: "One string" },
            ]}
            disabled={running}
          />
        </Stack>
      )}
      {state.mode === "edit" && (
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            Name of the file field
          </Text>
          <SegmentedControl
            fullWidth
            size="xs"
            value={state.editFieldName}
            onChange={(value) => set("editFieldName", value as "image" | "image[]")}
            data={[
              { value: "image", label: "image" },
              { value: "image[]", label: "image[]" },
            ]}
            disabled={running}
          />
        </Stack>
      )}
      <Textarea
        label="Extra JSON"
        description='Any other parameter, as a JSON object, such as {"guidance_scale": 7.5}. It may override the settings above (not model, prompt or image).'
        placeholder="{}"
        value={state.extraJson}
        onChange={(event) => set("extraJson", event.currentTarget.value)}
        error={extra.error ?? undefined}
        autosize
        minRows={2}
        maxRows={10}
        styles={{ input: { fontFamily: "var(--mantine-font-family-monospace)" } }}
        disabled={running}
      />
    </>
  );

  const seedreamDollars = images * PRICE_PER_IMAGE_USD;

  return (
    <RunForm
      lab="image"
      values={state}
      defaults={DEFAULT_FORM}
      onValues={(values) => onChange(values)}
      advanced={advanced}
      advancedChanged={advancedChanged(state)}
      summary={
        qwen
          ? summaryLine(["1 picture on the remote server", "no price", "a few minutes"])
          : summaryLine([
              images > 1 ? `Up to ${images} pictures` : "1 picture",
              `${images > 1 ? "up to" : "about"} $${seedreamDollars.toFixed(3)}`,
              running ? "running, usually 25 to 40 s" : "about 30 s",
            ])
      }
      footnote={
        qwen
          ? "Runs on your remote server. Each run loads the model first. Licence: non-commercial (Qwen Research License)."
          : "A paid call to Bitdeer. Nothing is retried, and a request is never reused from an earlier run."
      }
      run={
        qwen
          ? {
              label: "Generate",
              cost: { remoteJobs: 1, remoteUnit: "picture" },
              confirm: {
                title: "Generate this picture with Qwen-Image?",
                body: "Qwen-Image-2.1 makes one picture on your remote server, in a few minutes. You can leave the page: the run appears in the gallery.",
                confirmLabel: "Generate",
              },
              onConfirm: onStartQwen,
              loading: starting,
              disabledReason: blocked,
            }
          : {
              label: "Generate",
              cost: { dollars: seedreamDollars, upTo: images > 1 },
              confirm: {
                title: images > 1 ? "Generate this image set with Seedream?" : "Generate this picture with Seedream?",
                body:
                  images > 1
                    ? `Bitdeer charges for each image it makes: up to ${images} images, about $${PRICE_PER_IMAGE_USD.toFixed(3)} each. Nothing is retried.`
                    : "Bitdeer charges for the image it makes. Nothing is retried.",
                confirmLabel: "Generate",
              },
              onConfirm: onStartSeedream,
              loading: running,
              disabledReason: blocked,
            }
      }
    >
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Model
        </Text>
        <SegmentedControl
          fullWidth
          value={state.engine}
          onChange={(value) => set("engine", value as LabEngine)}
          data={ENGINE_CHOICES}
          disabled={running}
        />
        <Text size="xs" c="dimmed">
          {qwen ? "Qwen-Image-2.1 on your remote server: the model that makes the first frames." : "Seedream on Bitdeer: text to image, image to image and edit."}
        </Text>
      </Stack>
      {basic}
    </RunForm>
  );
}
