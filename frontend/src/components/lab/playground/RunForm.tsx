import { useState, type ReactNode } from "react";
import { Button, Group, Menu, Modal, Stack, Text, TextInput } from "@mantine/core";

import { confirmAction } from "../../../ui/confirmAction";
import type { ConfirmActionOptions } from "../../../ui/confirmAction";
import type { Cost } from "../../../ui/cost";
import { Disclosure } from "../../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { PaidButton } from "../../../ui/PaidButton";
import { mergeStored, usePresets, useRememberedFlag } from "./rememberedState";
import classes from "./playground.module.css";

/** The run button of a form: what it says, what it starts, and the question it asks once. */
export type RunButtonSpec = {
  label: string;
  cost: Cost;
  confirm: Omit<ConfirmActionOptions, "cost" | "destructive">;
  onConfirm: () => void;
  /** The form asks in a dialog of its own instead (it states the cost too). */
  askInstead?: () => void;
  loading?: boolean;
  /** Why the run cannot start now: shown under the button and as its tooltip. */
  disabledReason?: string | null;
};

export type RunFormProps<T extends object> = {
  /** The lab's name, for its presets and remembered choices: `image`, `video`. */
  lab: string;
  /** The form's values now, for "Save these settings as a preset". */
  values: T;
  /** The form's defaults: a preset is laid over them, and Reset returns to them. */
  defaults: T;
  /** Replaces the form's values (a preset, Reset). */
  onValues: (values: T) => void;
  /** The basic fields: the model, the prompt, the shape. */
  children: ReactNode;
  /** Protocol and debugging fields (Seed, Steps, Extra JSON…), folded under Advanced. */
  advanced?: ReactNode;
  /** How many advanced fields differ from the defaults: shown on the Advanced control. */
  advancedChanged?: number;
  /** The summary line: "3 jobs · about $0.10 · about 8 min". */
  summary?: ReactNode;
  run: RunButtonSpec;
  /** More under the button: a licence, a note about the model. */
  footnote?: ReactNode;
};

/**
 * A playground's form (§4.16): the basic fields first, the protocol and debugging fields under
 * **Advanced** (its open state remembered), **Presets** saved in this browser, **Reset**, and at
 * the bottom, always in view, the summary line ("3 jobs · about $0.10 · about 8 min") and the run
 * button, which asks once before paid or remote-server work.
 */
export function RunForm<T extends object>({
  lab,
  values,
  defaults,
  onValues,
  children,
  advanced,
  advancedChanged = 0,
  summary,
  run,
  footnote,
}: RunFormProps<T>) {
  const presets = usePresets<T>(lab);
  const [advancedOpen, setAdvancedOpen] = useRememberedFlag(`advanced.${lab}`, false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  async function reset() {
    const yes = await confirmAction({
      title: "Reset the form?",
      body: "Every field goes back to its default, and what you typed is cleared. Your presets and runs are kept.",
      confirmLabel: "Reset the form",
      destructive: true,
    });
    if (yes) {
      onValues(defaults);
    }
  }

  function savePreset() {
    const trimmed = name.trim();
    if (trimmed === "") {
      return;
    }
    presets.save(trimmed, values);
    setNaming(false);
  }

  const blocked = run.disabledReason ?? null;

  return (
    <>
      <div className={classes.formBody}>
        <Stack gap="md">
          <Group justify="space-between" gap="xs">
            <Text size="sm" fw={600}>
              Settings
            </Text>
            <Group gap={4}>
              <Menu position="bottom-end" withinPortal>
                <Menu.Target>
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    color="gray"
                    rightSection={<Icons.menu size={ICON_SIZE.inline} />}
                  >
                    Presets
                  </Button>
                </Menu.Target>
                <Menu.Dropdown miw={240}>
                  {presets.list.length === 0 && <Menu.Label>No presets saved yet</Menu.Label>}
                  {presets.list.map((preset) => (
                    <Menu.Item key={preset.name} onClick={() => onValues(mergeStored(defaults, preset.values))}>
                      {preset.name}
                    </Menu.Item>
                  ))}
                  <Menu.Divider />
                  <Menu.Item
                    leftSection={<Icons.add size={ICON_SIZE.button} />}
                    onClick={() => {
                      setName("");
                      setNaming(true);
                    }}
                  >
                    Save these settings as a preset…
                  </Menu.Item>
                  {presets.list.length > 0 && (
                    <Menu.Sub position="left-start">
                      <Menu.Sub.Target>
                        <Menu.Sub.Item leftSection={<Icons.delete size={ICON_SIZE.button} />}>Delete a preset</Menu.Sub.Item>
                      </Menu.Sub.Target>
                      <Menu.Sub.Dropdown>
                        {presets.list.map((preset) => (
                          <Menu.Item key={preset.name} color="red" onClick={() => presets.remove(preset.name)}>
                            {preset.name}
                          </Menu.Item>
                        ))}
                      </Menu.Sub.Dropdown>
                    </Menu.Sub>
                  )}
                </Menu.Dropdown>
              </Menu>
              <Button size="compact-xs" variant="subtle" color="gray" onClick={() => void reset()}>
                Reset
              </Button>
            </Group>
          </Group>

          {children}

          {advanced && (
            <Disclosure
              label={advancedChanged > 0 ? `Advanced (${advancedChanged} changed)` : "Advanced"}
              opened={advancedOpen}
              onChange={setAdvancedOpen}
            >
              <Stack gap="md" pt="xs">
                {advanced}
              </Stack>
            </Disclosure>
          )}

          {footnote && (
            <Text size="xs" c="dimmed">
              {footnote}
            </Text>
          )}
        </Stack>
      </div>

      <div className={classes.formFooter}>
        <Stack gap={6}>
          {summary && (
            <Text size="xs" c="dimmed">
              {summary}
            </Text>
          )}
          <PaidButton
            fullWidth
            leftSection={<Icons.run size={ICON_SIZE.button} />}
            cost={run.cost}
            confirm={run.confirm}
            onConfirm={run.onConfirm}
            askInstead={run.askInstead}
            loading={run.loading}
            disabled={blocked !== null}
            disabledReason={blocked}
          >
            {run.label}
          </PaidButton>
          {blocked !== null && (
            <Text size="xs" c="dimmed">
              {blocked}
            </Text>
          )}
        </Stack>
      </div>

      <Modal opened={naming} onClose={() => setNaming(false)} title="Save as a preset" size="sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            savePreset();
          }}
        >
          <Stack>
            <TextInput
              label="Name"
              description={
                presets.list.some((preset) => preset.name === name.trim())
                  ? "A preset of this name is replaced."
                  : "Kept in this browser. Loading it fills every field."
              }
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
              maxLength={60}
              data-autofocus
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setNaming(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={name.trim() === ""}>
                Save preset
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
