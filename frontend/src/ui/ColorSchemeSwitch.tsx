import { SegmentedControl, useMantineColorScheme, type MantineColorScheme } from "@mantine/core";

const OPTIONS: { value: MantineColorScheme; label: string }[] = [
  { value: "auto", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * Light, dark, or follow the system. Mantine remembers the choice in local storage, and the
 * script in index.html applies it before the first paint. A temporary home in today's header;
 * UX-009 moves it into the app shell's menu.
 */
export function ColorSchemeSwitch() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <SegmentedControl
      size="xs"
      aria-label="Theme"
      value={colorScheme}
      onChange={(value) => setColorScheme(value as MantineColorScheme)}
      data={OPTIONS}
    />
  );
}
