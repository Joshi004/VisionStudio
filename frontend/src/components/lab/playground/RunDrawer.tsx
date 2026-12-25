import type { ReactNode } from "react";
import { Button, Code, Drawer, Group, Menu, Stack, Text, Title } from "@mantine/core";

import { Disclosure } from "../../../ui/Disclosure";
import { ErrorState } from "../../../ui/ErrorState";
import { IconAction } from "../../../ui/IconAction";
import { ICON_SIZE, Icons, type AppIcon } from "../../../ui/icons";
import { KeyValueList, type KeyValueItem } from "../../../ui/KeyValueList";
import { SkeletonMedia } from "../../../ui/Skeletons";
import classes from "./playground.module.css";

/** One "Use as…" target: "Reference in the form", "First frame of a video". */
export type UseAsTarget = { label: string; onClick: () => void; disabled?: boolean; icon?: AppIcon };

export type RunDrawerProps = {
  /** The open run's id, or null when closed. */
  runId: number | null;
  onClose: () => void;
  /** "Qwen-Image · Run 12" once loaded. */
  title?: ReactNode;
  /** The status next to the title (`RunStatus`). */
  status?: ReactNode;
  /** The run is loading or could not be loaded. */
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Puts the run's settings back into the form, then closes the drawer. */
  onLoadIntoForm?: () => void;
  /** Why Load into the form is not offered for this run (a lip-synced clip). */
  loadDisabledReason?: string;
  /** The menu of other places the result can go. */
  useAs?: UseAsTarget[];
  /** Opens the dialog that asks before deleting the run. */
  onDelete?: () => void;
  /** The runs before and after it in the gallery, as shown. */
  onPrevious?: (() => void) | null;
  onNext?: (() => void) | null;
  /** The viewer or player, the verdict and "What was sent". */
  children?: ReactNode;
  /** The preview's shape while loading. */
  ratio?: number;
  /** What is open, for the arrows and the error: "run" (a saved voice, a take). */
  noun?: string;
  /** The delete button's words: "Delete…" by default, "Drop…" for a sound kit take. */
  deleteLabel?: string;
};

/**
 * A run's detail (§4.16): a drawer at `?run=` with the viewer or player, its verdict, a readable
 * "What was sent" with the exact request folded under it, and Load into the form, Use as… and
 * Delete. Previous and Next step through the gallery as it is shown.
 */
export function RunDrawer({
  runId,
  onClose,
  title,
  status,
  loading = false,
  error,
  onRetry,
  onLoadIntoForm,
  loadDisabledReason,
  useAs = [],
  onDelete,
  onPrevious,
  onNext,
  children,
  ratio = 1,
  noun = "run",
  deleteLabel = "Delete…",
}: RunDrawerProps) {
  return (
    <Drawer
      opened={runId !== null}
      onClose={onClose}
      position="right"
      size={720}
      title={
        <Group gap="sm" wrap="nowrap" miw={0}>
          <Title order={4} component="span" lineClamp={1}>
            {title ?? (runId !== null ? `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${runId}` : "")}
          </Title>
          {status}
        </Group>
      }
    >
      <Stack gap="md">
        <Group justify="space-between" wrap="nowrap">
          <Group gap="xs">
            {onLoadIntoForm && (
              <Button
                size="xs"
                variant="default"
                leftSection={<Icons.edit size={ICON_SIZE.button} />}
                onClick={onLoadIntoForm}
              >
                Load into the form
              </Button>
            )}
            {!onLoadIntoForm && loadDisabledReason && (
              <Text size="xs" c="dimmed">
                {loadDisabledReason}
              </Text>
            )}
            {useAs.length > 0 && (
              <Menu position="bottom-start" withinPortal>
                <Menu.Target>
                  <Button size="xs" variant="default" rightSection={<Icons.menu size={ICON_SIZE.button} />}>
                    Use as…
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  {useAs.map((target) => (
                    <Menu.Item
                      key={target.label}
                      disabled={target.disabled}
                      leftSection={target.icon ? <target.icon size={ICON_SIZE.button} /> : undefined}
                      onClick={target.onClick}
                    >
                      {target.label}
                    </Menu.Item>
                  ))}
                </Menu.Dropdown>
              </Menu>
            )}
            {onDelete && (
              <Button
                size="xs"
                variant="subtle"
                color="red"
                leftSection={<Icons.delete size={ICON_SIZE.button} />}
                onClick={onDelete}
              >
                {deleteLabel}
              </Button>
            )}
          </Group>
          {(onPrevious !== undefined || onNext !== undefined) && (
            <Group gap={4} wrap="nowrap">
              <IconAction
                icon={Icons.previous}
                label={`Previous ${noun}`}
                disabled={!onPrevious}
                onClick={() => onPrevious?.()}
              />
              <IconAction icon={Icons.next} label={`Next ${noun}`} disabled={!onNext} onClick={() => onNext?.()} />
            </Group>
          )}
        </Group>

        {loading && <SkeletonMedia ratio={ratio} />}
        {error !== undefined && error !== null && (
          <ErrorState title={`Could not load the ${noun}`} error={error} onRetry={onRetry} />
        )}
        {children}
      </Stack>
    </Drawer>
  );
}

export type WhatWasSentProps = {
  /** The prompt or the text, as it was sent. */
  prompt?: string | null;
  promptLabel?: string;
  /** The settings in words: Model, Shape, Seed… */
  items: KeyValueItem[];
  /** The exact request and answer, folded away: label and JSON value. */
  raw?: { label: string; value: unknown }[];
  /** More, under the settings (the references sent). */
  children?: ReactNode;
};

/**
 * "What was sent" (§4.16): the prompt, the settings in words, and the exact request and answer
 * folded under "Technical".
 */
export function WhatWasSent({ prompt, promptLabel = "Prompt", items, raw = [], children }: WhatWasSentProps) {
  const shownRaw = raw.filter((entry) => entry.value !== null && entry.value !== undefined);
  return (
    <Stack gap="sm">
      <Text size="sm" fw={600}>
        What was sent
      </Text>
      {prompt !== undefined && prompt !== null && prompt !== "" && (
        <Stack gap={2}>
          <Text size="xs" c="dimmed">
            {promptLabel}
          </Text>
          <Text className={classes.sentPrompt}>{prompt}</Text>
        </Stack>
      )}
      <KeyValueList items={items} labelWidth={150} />
      {children}
      {shownRaw.length > 0 && (
        <Disclosure label="Technical" title="The exact request and answer">
          <Stack gap="sm">
            {shownRaw.map((entry) => (
              <Stack key={entry.label} gap={4}>
                <Text size="xs" fw={600} c="dimmed">
                  {entry.label}
                </Text>
                <Code block className={classes.sentJson}>
                  {JSON.stringify(entry.value, null, 2)}
                </Code>
              </Stack>
            ))}
          </Stack>
        </Disclosure>
      )}
    </Stack>
  );
}
