import { Menu, useMantineColorScheme, type MantineColorScheme } from "@mantine/core";

import { IconAction } from "../../ui/IconAction";
import { ICON_SIZE, Icons, type AppIcon } from "../../ui/icons";
import classes from "./shell.module.css";

const OPTIONS: { value: MantineColorScheme; label: string; icon: AppIcon }[] = [
  { value: "auto", label: "System", icon: Icons.themeSystem },
  { value: "light", label: "Light", icon: Icons.themeLight },
  { value: "dark", label: "Dark", icon: Icons.themeDark },
];

/**
 * Light, dark, or follow the system (D-4), in the top bar. Mantine remembers the choice in local
 * storage, and the script in index.html applies it before the first paint.
 */
export function ThemeMenu() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const chosen = OPTIONS.find((option) => option.value === colorScheme) ?? OPTIONS[0];
  return (
    <Menu position="bottom-end" offset={6} shadow="md" width={180}>
      <Menu.Target>
        <IconAction icon={chosen.icon} label={`Theme: ${chosen.label}`} size="lg" iconSize={ICON_SIZE.nav} />
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Theme</Menu.Label>
        {OPTIONS.map((option) => (
          <Menu.Item
            key={option.value}
            leftSection={<option.icon size={ICON_SIZE.button} />}
            rightSection={option.value === colorScheme ? <Icons.chosen size={ICON_SIZE.button} aria-label="Chosen" /> : undefined}
            className={option.value === colorScheme ? classes.menuItemCurrent : undefined}
            onClick={() => setColorScheme(option.value)}
          >
            {option.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
