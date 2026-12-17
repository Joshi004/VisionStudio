import { useState } from "react";
import { Button, Group, Paper, SimpleGrid, Stack, Switch, Text, TextInput } from "@mantine/core";

import { openKeyboardShortcuts } from "../../components/shell/keyboardDialog";
import { openCommandPalette } from "../../components/shell/palette/paletteStore";
import { SearchButton } from "../../components/shell/SearchButton";
import { PAGE_SEARCH_PROPS, useShortcut } from "../keyboard";
import { ShortcutHint } from "../ShortcutHint";
import { GallerySection, Specimen } from "./GallerySection";

/**
 * The keyboard kit (UX-010, §4.5): the top bar's search that opens the command palette, a live
 * `useShortcut` (listed in the `?` dialog under "Gallery" while this page is open), the guard
 * for text fields, and the page search that `/` focuses.
 */
export function KeyboardSection() {
  const [count, setCount] = useState(0);
  const [enabled, setEnabled] = useState(true);
  useShortcut("shift+d", () => setCount((value) => value + 1), {
    scope: "gallery",
    description: "Count a key press (the gallery's example)",
    enabled,
  });

  return (
    <GallerySection
      id="keyboard"
      title="Command palette and keys"
      description="⌘K opens the palette anywhere; ? lists every key. Keys never fire while typing in a field."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Search in the top bar" note="opens the palette, like ⌘K">
          <Group>
            <SearchButton />
          </Group>
        </Specimen>
        <Specimen label="Open">
          <Group gap="xs">
            <Button variant="default" onClick={openCommandPalette}>
              Open the command palette
            </Button>
            <Button variant="default" onClick={openKeyboardShortcuts}>
              Keyboard shortcuts
            </Button>
          </Group>
        </Specimen>
        <Specimen label="useShortcut" note="on while the switch is on (off: the disabled state)">
          <Paper withBorder p="md">
            <Stack gap="sm">
              <Group justify="space-between">
                <ShortcutHint shortcut="shift+d" label="Count" />
                <Text size="sm" ff="monospace">
                  {count} {count === 1 ? "press" : "presses"}
                </Text>
              </Group>
              <Switch
                label="Shortcut on"
                checked={enabled}
                onChange={(event) => setEnabled(event.currentTarget.checked)}
              />
            </Stack>
          </Paper>
        </Specimen>
        <Specimen label="Typing guard and page search" note="/ focuses this field; Shift+D typed here does not count">
          <TextInput placeholder="Search this page" aria-label="Search this page" {...PAGE_SEARCH_PROPS} />
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}
