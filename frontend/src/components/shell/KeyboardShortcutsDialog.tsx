import { Fragment } from "react";
import { Modal, SimpleGrid, Stack, Text } from "@mantine/core";

import { useRegisteredShortcuts, type RegisteredShortcut } from "../../ui/keyboard";
import { ShortcutHint } from "../../ui/ShortcutHint";
import { setKeyboardShortcutsOpened, useKeyboardShortcutsOpened } from "./keyboardDialog";
import { KEYBOARD_MAP, scopeTitle, type KeyboardEntry, type KeyboardGroup } from "./keyboardMap";
import classes from "./shell.module.css";

function EntryKeys({ entry }: { entry: KeyboardEntry }) {
  if (entry.gesture) {
    return (
      <Text size="sm" c="dimmed">
        {entry.gesture}
      </Text>
    );
  }
  return (
    <span className={classes.shortcutKeys}>
      {(entry.keys ?? []).map((keys, index) => (
        <Fragment key={keys}>
          {index > 0 && (
            <Text span size="xs" c="dimmed">
              or
            </Text>
          )}
          <ShortcutHint shortcut={keys} />
        </Fragment>
      ))}
    </span>
  );
}

/**
 * The keyboard map, with the shortcuts registered now: a registered key the map does not list
 * is added to its scope's group, or to a new group.
 */
function shownGroups(registered: readonly RegisteredShortcut[]): KeyboardGroup[] {
  const groups: KeyboardGroup[] = KEYBOARD_MAP.map((group) => ({ ...group, entries: [...group.entries] }));
  for (const shortcut of registered) {
    let group = groups.find((item) => item.scope === shortcut.scope);
    if (!group) {
      group = { scope: shortcut.scope, title: scopeTitle(shortcut.scope), where: "On this page", entries: [] };
      groups.push(group);
    }
    const listed = shortcut.keys.every((keys) => group.entries.some((entry) => entry.keys?.includes(keys)));
    if (!listed && !group.entries.some((entry) => entry.does === shortcut.description)) {
      group.entries.push({ keys: [...shortcut.keys], does: shortcut.description });
    }
  }
  return groups;
}

/**
 * Every key of the app, by where it works (§4.5): the keyboard map (`keyboardMap.ts`) and the
 * shortcuts registered with `useShortcut`. Opened with `?` or from the help menu.
 */
export function KeyboardShortcutsDialog() {
  const isOpened = useKeyboardShortcutsOpened();
  const registered = useRegisteredShortcuts();
  const groups = shownGroups(registered);

  return (
    <Modal opened={isOpened} onClose={() => setKeyboardShortcutsOpened(false)} title="Keyboard shortcuts" size="xl">
      <SimpleGrid cols={2} spacing="xl" verticalSpacing="lg">
        {groups.map((group) => (
          <Stack key={group.scope} gap={6}>
            <div>
              <Text fw={600}>{group.title}</Text>
              <Text size="xs" c="dimmed">
                {group.where}
              </Text>
            </div>
            {group.entries.map((entry) => (
              <div key={entry.does} className={classes.shortcutRow}>
                <Text size="sm">{entry.does}</Text>
                <EntryKeys entry={entry} />
              </div>
            ))}
          </Stack>
        ))}
      </SimpleGrid>
    </Modal>
  );
}
