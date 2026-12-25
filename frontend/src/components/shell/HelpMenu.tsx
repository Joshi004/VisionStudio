import { useState } from "react";
import { Anchor, Menu, Modal, Stack, Text } from "@mantine/core";

import { useHealth } from "../../api/health";
import { formatDateTime } from "../../format";
import { useRefreshAll } from "../../hooks/useRefreshAll";
import { IconAction } from "../../ui/IconAction";
import { KeyValueList } from "../../ui/KeyValueList";
import { ShortcutHint } from "../../ui/ShortcutHint";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { notify } from "../../ui/notify";
import { AppLogo } from "./AppLogo";
import { openKeyboardShortcuts } from "./keyboardDialog";
import classes from "./shell.module.css";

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
  const [aboutOpened, setAboutOpened] = useState(false);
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
          <Menu.Item
            leftSection={<Icons.keyboard size={ICON_SIZE.button} />}
            rightSection={<ShortcutHint shortcut="?" />}
            onClick={openKeyboardShortcuts}
          >
            Keyboard shortcuts
          </Menu.Item>
          <Menu.Item leftSection={<Icons.info size={ICON_SIZE.button} />} onClick={() => setAboutOpened(true)}>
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
      <AboutDialog opened={aboutOpened} onClose={() => setAboutOpened(false)} />
    </>
  );
}
