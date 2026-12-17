import { useState } from "react";
import { Button, Group, SimpleGrid, Stack, Switch, Text, TextInput } from "@mantine/core";

import {
  ChoiceCards,
  FieldLabel,
  FormSection,
  FormShell,
  GuardedModal,
  LockedValue,
  SaveBar,
  ShapeFrame,
  useFormDraft,
  useRequestClose,
  useUnsavedDraft,
} from "../forms";
import { Icons } from "../icons";
import { GallerySection, Specimen } from "./GallerySection";

type Demo = { name: string; shape: "wide" | "tall"; captions: boolean };

const SAVED: Demo = { name: "Qwen4Architecture", shape: "wide", captions: true };

/** A FormShell that saves nowhere: Save waits a second and keeps the values. */
function FormShellDemo() {
  const [saved, setSaved] = useState<Demo>(SAVED);
  const form = useFormDraft(saved);
  const [saving, setSaving] = useState(false);
  const problems = form.draft.name.trim() === "" ? ["Name cannot be empty."] : [];
  return (
    <FormShell
      dirty={form.dirty}
      saving={saving}
      problems={problems}
      onDiscard={form.discard}
      onLoadNewer={form.hasNewer ? form.loadNewer : null}
      onSave={() => {
        setSaving(true);
        window.setTimeout(() => {
          setSaving(false);
          setSaved(form.draft);
          form.acceptSaved(form.draft);
        }, 1000);
      }}
    >
      <FormSection title="Format" description="One line about the section; more behind the info mark." info="Longer help, in **Markdown**.">
        <TextInput
          label="Name"
          value={form.draft.name}
          onChange={(event) => form.set("name", event.currentTarget.value)}
          error={form.draft.name.trim() === "" ? "Name cannot be empty." : undefined}
        />
        <ChoiceCards
          label="Shape"
          description="Shown as cards with a picture."
          locked
          value={form.draft.shape}
          onChange={(value) => form.set("shape", value)}
          columns={2}
          options={[
            { value: "wide", label: "Landscape · 16:9", description: "1920 × 1080.", visual: <ShapeFrame ratio={16 / 9} /> },
            { value: "tall", label: "Portrait · 9:16", description: "1080 × 1920.", visual: <ShapeFrame ratio={9 / 16} /> },
          ]}
        />
        <Switch
          label={<FieldLabel info="More about captions.">Captions</FieldLabel>}
          description="A switch with one line."
          checked={form.draft.captions}
          onChange={(event) => form.set("captions", event.currentTarget.checked)}
        />
      </FormSection>
      <Group>
        <Button
          variant="default"
          size="xs"
          onClick={() => setSaved((current) => ({ ...current, captions: !current.captions }))}
        >
          Change the saved values elsewhere
        </Button>
        <Text size="xs" c="dimmed">
          With a change made here first, the form keeps it and offers the newer version.
        </Text>
      </Group>
    </FormShell>
  );
}

function ModalEditor() {
  const [text, setText] = useState("");
  useUnsavedDraft(text);
  const close = useRequestClose();
  return (
    <Stack gap="md">
      <TextInput
        label="A note"
        description="Type something, then press Escape, the X or Cancel: it asks first."
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        data-autofocus
      />
      <Group justify="flex-end">
        <Button variant="default" onClick={() => close?.()}>
          Cancel
        </Button>
      </Group>
    </Stack>
  );
}

/** FormShell, SaveBar, ChoiceCards, LockedValue and the guarded modal (UX-012, §4.15). */
export function FormsSection() {
  const [modalOpened, setModalOpened] = useState(false);
  const [choice, setChoice] = useState<"a" | "b" | "c">("a");
  return (
    <GallerySection
      id="forms"
      title="Forms"
      description="FormShell: sections, the sticky save bar that appears once something changed and says why Save is disabled, field errors from the browser's checks or the server's detail, and the leave guard. Change a field to see the bar."
    >
      <FormShellDemo />
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="SaveBar: ready">
          <SaveBar inline visible onSave={() => undefined} onDiscard={() => undefined} />
        </Specimen>
        <Specimen label="SaveBar: saving">
          <SaveBar inline visible saving onSave={() => undefined} onDiscard={() => undefined} />
        </Specimen>
        <Specimen label="SaveBar: Save disabled, with the reasons">
          <SaveBar
            inline
            visible
            onSave={() => undefined}
            onDiscard={() => undefined}
            problems={["Generation width must be a multiple of 64.", "Frame rate must be a whole number from 12 to 60."]}
          />
        </Specimen>
        <Specimen label="SaveBar: the save failed (no field named)">
          <SaveBar
            inline
            visible
            onSave={() => undefined}
            onDiscard={() => undefined}
            error="Could not reach the backend. Check that it is running, then try again."
          />
        </Specimen>
        <Specimen label="ChoiceCards: an option disabled, an error">
          <ChoiceCards
            label="Voice source"
            value={choice}
            onChange={setChoice}
            columns={3}
            error="Voice source must be generated or recorded."
            options={[
              { value: "a", label: "Generated voice", description: "Spoken by the speech model." },
              { value: "b", label: "Recorded voice", description: "You record it." },
              { value: "c", label: "Not available", description: "Disabled.", disabled: true },
            ]}
          />
        </Specimen>
        <Specimen label="LockedValue: chosen at creation">
          <Stack gap="sm">
            <LockedValue label="Orientation" visual={<ShapeFrame ratio={16 / 9} size={18} />} value="Landscape · 16:9" />
            <LockedValue label="Kind" visual={<Icons.explainerKind size={16} />} value="Explainer" />
          </Stack>
        </Specimen>
        <Specimen label="GuardedModal: closing asks when something changed">
          <Group>
            <Button variant="default" onClick={() => setModalOpened(true)}>
              Open a guarded modal
            </Button>
          </Group>
        </Specimen>
      </SimpleGrid>
      <GuardedModal opened={modalOpened} onClose={() => setModalOpened(false)} title="A guarded modal">
        <ModalEditor />
      </GuardedModal>
    </GallerySection>
  );
}
