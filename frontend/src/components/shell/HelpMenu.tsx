import { Fragment, useState } from "react";
import { Anchor, Menu, Modal, SimpleGrid, Stack, Text } from "@mantine/core";

import { useHealth } from "../../api/health";
import { formatDateTime } from "../../format";
import { useRefreshAll } from "../../hooks/useRefreshAll";
import { IconAction } from "../../ui/IconAction";
import { KeyValueList } from "../../ui/KeyValueList";
import { ShortcutHint } from "../../ui/ShortcutHint";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { notify } from "../../ui/notify";
import { AppLogo } from "./AppLogo";
import { KEYBOARD_MAP, type KeyboardEntry } from "./keyboardMap";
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

/** Every key that works today, by where it works (`keyboardMap.ts`). */
export function KeyboardShortcutsDialog({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <Modal opened={opened} onClose={onClose} title="Keyboard shortcuts" size="xl">
      <SimpleGrid cols={2} spacing="xl" verticalSpacing="lg">
        {KEYBOARD_MAP.map((group) => (
          <Stack key={group.title} gap={6}>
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

/** The app's name, when this copy was built, and the versions the backend reports. */
export function AboutDialog({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { data } = useHealth();
  return (
    <Modal opened={opened} onClose={onClose} title="About Vision AI STD" size="md">
      <Stack gap="md">
        <div className={classes.aboutHead}>
          <AppLogo size={40} />
          <div>
            <Text fw={600}>Vision AI STD</Text>
            <Text size="sm" c="dimmed">
              Story and explainer videos, from the script to YouTube.
            </Text>
          </div>
        </div>
        <KeyValueList
          labelWidth={150}
          items={[
            { label: "This copy built", value: formatDateTime(__APP_BUILT_AT__) },
            { label: "Database revision", value: data?.database.revision, mono: true },
            { label: "FFmpeg", value: data?.ffmpeg.version, mono: true },
            {
              label: "API",
              value: (
                <Anchor href="/api/docs" target="_blank" rel="noopener noreferrer" size="sm">
                  Open the API reference
                </Anchor>
              ),
            },
          ]}
        />
      </Stack>
    </Modal>
  );
}

/**
 * The top bar's help (§4.4): the keyboard shortcuts, About, and Refresh all (D-10), which loads
 * every page's data again. Pages update by themselves, so it is rarely needed.
 */
export function HelpMenu() {
  const [dialog, setDialog] = useState<"keys" | "about" | null>(null);
  const { refresh, isRefreshing } = useRefreshAll();

  async function refreshAll() {
    await refresh();
    notify.success("Every page's data was loaded again.", { id: "refresh-all" });
  }

  return (
    <>
      <Menu position="bottom-end" offset={6} shadow="md" width={240}>
        <Menu.Target>
          <IconAction icon={Icons.help} label="Help" size="lg" iconSize={ICON_SIZE.nav} />
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<Icons.keyboard size={ICON_SIZE.button} />} onClick={() => setDialog("keys")}>
            Keyboard shortcuts
          </Menu.Item>
          <Menu.Item leftSection={<Icons.info size={ICON_SIZE.button} />} onClick={() => setDialog("about")}>
            About Vision AI STD
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            leftSection={<Icons.reload size={ICON_SIZE.button} className={isRefreshing ? "app-spin" : undefined} />}
            onClick={() => void refreshAll()}
            disabled={isRefreshing}
          >
            Refresh all
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <KeyboardShortcutsDialog opened={dialog === "keys"} onClose={() => setDialog(null)} />
      <AboutDialog opened={dialog === "about"} onClose={() => setDialog(null)} />
    </>
  );
}
