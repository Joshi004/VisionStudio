import {
  Box,
  Code,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
  useMantineTheme,
  type MantineSize,
} from "@mantine/core";

import { STAGE, surfaces } from "../theme/colors";
import { tokens, type TokenName } from "../theme/tokens";
import { GallerySection, Specimen } from "./GallerySection";

const SIZES: MantineSize[] = ["xs", "sm", "md", "lg", "xl"];
const SPACING_PX: Record<string, number> = { xs: 8, sm: 12, md: 16, lg: 24, xl: 32 };

function Ramp({ name }: { name: string }) {
  const theme = useMantineTheme();
  const shades = theme.colors[name];
  return (
    <Specimen label={name}>
      <Group gap={0} wrap="nowrap" style={{ borderRadius: "var(--mantine-radius-md)", overflow: "hidden" }}>
        {shades.map((shade, index) => (
          <Stack key={shade + index} gap={4} style={{ flex: 1, minWidth: 0 }}>
            <Box h={40} bg={`${name}.${index}`} />
            <Text size="xs" c="dimmed" ta="center" className="tabular-nums">
              {index}
            </Text>
            <Text size="xs" c="dimmed" ta="center" ff="monospace" style={{ fontSize: 10 }}>
              {shade.toUpperCase()}
            </Text>
          </Stack>
        ))}
      </Group>
    </Specimen>
  );
}

const SURFACE_ROWS: { token: TokenName; key: keyof typeof surfaces.light | null; use: string }[] = [
  { token: "canvas", key: "canvas", use: "page background behind cards" },
  { token: "surface", key: "surface", use: "cards, panels, the rail" },
  { token: "raised", key: "raised", use: "menus, popovers, drawers, modals" },
  { token: "hover", key: "hover", use: "row hover, table header" },
  { token: "border", key: "border", use: "card borders, dividers" },
  { token: "borderStrong", key: "borderStrong", use: "input borders, the selected card" },
  { token: "text", key: "text", use: "body text" },
  { token: "muted", key: "muted", use: "secondary text, one-line descriptions" },
  { token: "faint", key: "faint", use: "timestamps, counts, placeholders" },
  { token: "stage", key: null, use: "behind every picture and video, in both themes" },
];

const MEANINGS: { color: string; meaning: string }[] = [
  { color: "iris", meaning: "brand: primary, focus, links, running" },
  { color: "teal", meaning: "success" },
  { color: "yellow", meaning: "warning" },
  { color: "red", meaning: "danger" },
  { color: "blue", meaning: "info" },
  { color: "orange", meaning: "attention" },
  { color: "gray", meaning: "neutral" },
];

export function ColourSection() {
  return (
    <GallerySection
      id="colour"
      title="Colour"
      description="One brand colour, cool neutrals and fixed meanings (§4.1). Switch the theme to see the dark values."
    >
      <Stack gap="lg">
        <Ramp name="iris" />
        <Ramp name="gray" />
        <Ramp name="dark" />
      </Stack>
      <Specimen label="Surfaces and text">
        <Paper withBorder p={0} style={{ overflow: "hidden" }}>
          <Table stickyHeader={false} highlightOnHover={false}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th w={64} />
                <Table.Th>Token</Table.Th>
                <Table.Th>Light</Table.Th>
                <Table.Th>Dark</Table.Th>
                <Table.Th>Use</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {SURFACE_ROWS.map((row) => (
                <Table.Tr key={row.token}>
                  <Table.Td>
                    <Box
                      w={40}
                      h={24}
                      style={{
                        background: tokens[row.token],
                        border: `1px solid ${tokens.borderStrong}`,
                        borderRadius: "var(--mantine-radius-sm)",
                      }}
                    />
                  </Table.Td>
                  <Table.Td>
                    <Code>{tokens[row.token]}</Code>
                  </Table.Td>
                  <Table.Td ff="monospace" fz="xs">
                    {row.key ? surfaces.light[row.key] : STAGE}
                  </Table.Td>
                  <Table.Td ff="monospace" fz="xs">
                    {row.key ? surfaces.dark[row.key] : STAGE}
                  </Table.Td>
                  <Table.Td c="dimmed" fz="sm">
                    {row.use}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Paper>
      </Specimen>
      <Specimen label="Meaning colours" note="filled, light, and as text">
        <SimpleGrid cols={{ base: 2, md: 4 }} spacing="sm">
          {MEANINGS.map(({ color, meaning }) => (
            <Paper withBorder key={color} p="sm">
              <Stack gap={8}>
                <Group gap={6}>
                  <Box w={18} h={18} bg={`var(--mantine-color-${color}-filled)`} style={{ borderRadius: 4 }} />
                  <Box w={18} h={18} bg={`var(--mantine-color-${color}-light)`} style={{ borderRadius: 4 }} />
                  <Text fw={600} size="sm" c={color}>
                    {color}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed">
                  {meaning}
                </Text>
              </Stack>
            </Paper>
          ))}
        </SimpleGrid>
      </Specimen>
    </GallerySection>
  );
}

const TYPE_ROLES = [
  { role: "Page title", spec: "24 / 32 · 600", node: <Title order={2}>Gema4VsQwen4</Title> },
  { role: "Section title", spec: "18 / 26 · 600", node: <Title order={4}>Graphics of scene 2</Title> },
  { role: "Card title", spec: "15 / 22 · 600", node: <Title order={5}>Scene 1: The puzzle</Title> },
  {
    role: "Body",
    spec: "14 / 21 · 400",
    node: <Text>Each graphic is made from its brief and the project&apos;s theme, timed to the words.</Text>,
  },
  {
    role: "Small",
    spec: "13 / 19 · 400",
    node: (
      <Text size="sm" c="dimmed">
        One line of description under a section title.
      </Text>
    ),
  },
  {
    role: "Label",
    spec: "12 / 16 · 600, capitals · rail and sidebar only",
    node: (
      <Text size="xs" fw={600} c="dimmed" tt="uppercase" style={{ letterSpacing: "0.04em" }}>
        Story
      </Text>
    ),
  },
  {
    role: "Monospace",
    spec: "ids, paths, prompts, code",
    node: <Code>projects/98/shots/s01_sh07/take_3.mp4</Code>,
  },
  {
    role: "Tabular numbers",
    spec: "tables, timers, counts, timecodes",
    node: (
      <Stack gap={0} className="tabular-nums">
        <Text>0:12–0:17 · 11.1 s · 1,088 px</Text>
        <Text>1:07–1:41 · 34.0 s · 1,920 px</Text>
      </Stack>
    ),
  },
];

export function TypeSection() {
  return (
    <GallerySection
      id="type"
      title="Type"
      description="Inter Variable; the body is 14 px. Mantine's font sizes are xs 12, sm 13, md 14, lg 16, xl 18."
    >
      <Paper withBorder p="md">
        <Stack gap="md">
          {TYPE_ROLES.map((row) => (
            <Group key={row.role} align="baseline" wrap="nowrap" gap="lg">
              <Stack gap={0} w={200} style={{ flexShrink: 0 }}>
                <Text size="sm" fw={500}>
                  {row.role}
                </Text>
                <Text size="xs" c="dimmed">
                  {row.spec}
                </Text>
              </Stack>
              <Box style={{ minWidth: 0 }}>{row.node}</Box>
            </Group>
          ))}
        </Stack>
      </Paper>
      <Specimen label="Font sizes">
        <Group gap="lg" align="baseline">
          {SIZES.map((size) => (
            <Text key={size} size={size}>
              {size} Aa
            </Text>
          ))}
        </Group>
      </Specimen>
    </GallerySection>
  );
}

export function ShapeSection() {
  const theme = useMantineTheme();
  return (
    <GallerySection
      id="shape"
      title="Spacing, radius and shadow"
      description="A 4 px grid. Cards use radius lg, modals and drawers xl. Shadows are light; dark mode leans on borders."
    >
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="Spacing">
          <Stack gap={8}>
            {SIZES.map((size) => (
              <Group key={size} gap="sm" wrap="nowrap">
                <Text size="xs" c="dimmed" w={24}>
                  {size}
                </Text>
                <Box h={12} w={theme.spacing[size]} bg="iris.4" style={{ borderRadius: 2 }} />
                <Text size="xs" c="dimmed" className="tabular-nums">
                  {SPACING_PX[size]} px
                </Text>
              </Group>
            ))}
          </Stack>
        </Specimen>
        <Specimen label="Radius">
          <Group gap="sm">
            {SIZES.map((size) => (
              <Stack key={size} gap={4} align="center">
                <Box
                  w={48}
                  h={48}
                  style={{
                    borderRadius: theme.radius[size],
                    border: `1px solid ${tokens.borderStrong}`,
                    background: tokens.surface,
                  }}
                />
                <Text size="xs" c="dimmed">
                  {size}
                </Text>
              </Stack>
            ))}
          </Group>
        </Specimen>
        <Specimen label="Shadow">
          <Group gap="sm">
            {SIZES.map((size) => (
              <Stack key={size} gap={4} align="center">
                <Paper withBorder={false} shadow={size} w={48} h={48} p={0} bg={tokens.raised} />
                <Text size="xs" c="dimmed">
                  {size}
                </Text>
              </Stack>
            ))}
          </Group>
        </Specimen>
      </SimpleGrid>
      <Specimen label="The stage" note="behind every picture and video, the same in both themes">
        <Box
          className="app-stage"
          style={{
            aspectRatio: "16 / 9",
            maxWidth: 480,
            borderRadius: "var(--mantine-radius-md)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Text size="sm" c="inherit">
            1920 × 1080 · 0:12
          </Text>
        </Box>
      </Specimen>
    </GallerySection>
  );
}
