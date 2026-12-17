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
import {
  ActionSection,
  EmptySection,
  FactsSection,
  FilterSection,
  HeaderSection,
  HintSection,
  IconSection,
} from "./KitSections";
import { ColourSection, ShapeSection, TypeSection } from "./ThemeSections";
import { LoadStateSection, ToastSection } from "./FeedbackKitSections";
import { RegenerateSection, StatusSection } from "./VocabularySections";
import { SelectionSection } from "./SelectionSections";
import { MediaSection } from "./MediaSections";
import { ShellSection } from "./ShellSections";
import { KeyboardSection } from "./KeyboardSections";
import { FormsSection } from "./FormSections";
import { FilterMenuSection } from "./FilterMenuSections";
import { StepAnatomySection } from "./StepSections";
import { PlaygroundSection } from "./PlaygroundSections";
import { LibrarySection } from "./LibrarySections";
import { ReviewSection } from "./ReviewSections";
import { EntitySection } from "./EntitySections";
import { VirtualRowsSection } from "./VirtualRowsSections";

const CONTENTS = [
  { id: "colour", label: "Colour" },
  { id: "type", label: "Type" },
  { id: "shape", label: "Spacing and shape" },
  { id: "buttons", label: "Buttons" },
  { id: "badges", label: "Badges" },
  { id: "status", label: "Status" },
  { id: "inputs", label: "Inputs" },
  { id: "data", label: "Tabs and tables" },
  { id: "cards", label: "Cards" },
  { id: "feedback", label: "Alerts and loading" },
  { id: "overlays", label: "Overlays" },
  { id: "icons", label: "Icons" },
  { id: "headers", label: "Headers" },
  { id: "hints", label: "Hints and disclosure" },
  { id: "empty", label: "Empty states" },
  { id: "actions", label: "Icon actions" },
  { id: "facts", label: "Facts and times" },
  { id: "filters", label: "Filters" },
  { id: "filter-menus", label: "Filter menus" },
  { id: "toasts", label: "Toasts and confirmations" },
  { id: "load-states", label: "Loading, errors and empty" },
  { id: "regenerate", label: "Regenerate with a note" },
  { id: "selection", label: "Selection and bulk actions" },
  { id: "long-lists", label: "Long lists" },
  { id: "media", label: "Media kit" },
  { id: "shell", label: "App shell" },
  { id: "keyboard", label: "Command palette and keys" },
  { id: "forms", label: "Forms" },
  { id: "step", label: "Step anatomy" },
  { id: "playground", label: "Lab playground" },
  { id: "library", label: "Lab libraries" },
  { id: "review", label: "Review screen" },
  { id: "entities", label: "Characters and places" },
];

/**
 * The theme and component gallery at /dev/ui (not in the sidebar). It shows the theme of
 * ui/theme/, every Mantine component the app uses, and the kit of ui/ (UX-004), in the theme
 * chosen at the top. Later phases add their shared components here, in their loading, empty,
 * error and disabled states.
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
        <Group gap="md" style={{ rowGap: 4 }}>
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
      <StatusSection />
      <InputSection />
      <DataSection />
      <SurfaceSection />
      <FeedbackSection />
      <OverlaySection />
      <IconSection />
      <HeaderSection />
      <HintSection />
      <EmptySection />
      <ActionSection />
      <FactsSection />
      <FilterSection />
      <FilterMenuSection />
      <ToastSection />
      <LoadStateSection />
      <RegenerateSection />
      <SelectionSection />
      <VirtualRowsSection />
      <MediaSection />
      <ShellSection />
      <KeyboardSection />
      <FormsSection />
      <StepAnatomySection />
      <PlaygroundSection />
      <LibrarySection />
      <ReviewSection />
      <EntitySection />
    </Stack>
  );
}
