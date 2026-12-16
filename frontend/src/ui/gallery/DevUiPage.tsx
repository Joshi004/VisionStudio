import { Anchor, Group, Stack, Text, Title } from "@mantine/core";

import { usePageTitle } from "../../hooks/usePageTitle";
import { ColorSchemeSwitch } from "../ColorSchemeSwitch";
import {
  BadgeSection,
  ButtonSection,
  DataSection,
  FeedbackSection,
  InputSection,
  OverlaySection,
  SurfaceSection,
} from "./ComponentSections";
import { ColourSection, ShapeSection, TypeSection } from "./ThemeSections";

const CONTENTS = [
  { id: "colour", label: "Colour" },
  { id: "type", label: "Type" },
  { id: "shape", label: "Spacing and shape" },
  { id: "buttons", label: "Buttons" },
  { id: "badges", label: "Badges" },
  { id: "inputs", label: "Inputs" },
  { id: "data", label: "Tabs and tables" },
  { id: "cards", label: "Cards" },
  { id: "feedback", label: "Alerts and loading" },
  { id: "overlays", label: "Overlays" },
];

/**
 * The theme and component gallery at /dev/ui (not in the sidebar). It shows the theme of
 * ui/theme/ and every Mantine component the app uses, in the theme chosen at the top. Later
 * phases add their shared components here, in their loading, empty, error and disabled states.
 */
export function DevUiPage() {
  usePageTitle("UI gallery");
  return (
    <Stack gap="xl" maw={1120} pb="xl">
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start">
          <Stack gap={4}>
            <Title order={2}>UI gallery</Title>
            <Text c="dimmed">The theme and the components the app is built from. Switch the theme to compare.</Text>
          </Stack>
          <ColorSchemeSwitch />
        </Group>
        <Group gap="md">
          {CONTENTS.map((item) => (
            <Anchor key={item.id} href={`#${item.id}`} size="sm">
              {item.label}
            </Anchor>
          ))}
        </Group>
      </Stack>
      <ColourSection />
      <TypeSection />
      <ShapeSection />
      <ButtonSection />
      <BadgeSection />
      <InputSection />
      <DataSection />
      <SurfaceSection />
      <FeedbackSection />
      <OverlaySection />
    </Stack>
  );
}
