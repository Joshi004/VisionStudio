import {
  Accordion,
  ActionIcon,
  Alert,
  Anchor,
  Autocomplete,
  Avatar,
  Badge,
  Button,
  Checkbox,
  Code,
  Collapse,
  Divider,
  Drawer,
  FileInput,
  Group,
  HoverCard,
  Kbd,
  List,
  Loader,
  Menu,
  Modal,
  MultiSelect,
  NavLink,
  NumberInput,
  Pagination,
  Paper,
  Popover,
  Progress,
  Radio,
  ScrollArea,
  SegmentedControl,
  Select,
  SimpleGrid,
  Skeleton,
  Slider,
  Stack,
  Stepper,
  Switch,
  Table,
  Tabs,
  TagsInput,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { useState } from "react";

import { tokens } from "../theme/tokens";
import { GallerySection, Specimen } from "./GallerySection";

const BADGE_COLORS = [
  { color: "teal", label: "Done" },
  { color: "iris", label: "Running" },
  { color: "gray", label: "Queued" },
  { color: "orange", label: "Needs you" },
  { color: "red", label: "Failed" },
  { color: "yellow", label: "Out of date" },
  { color: "blue", label: "Info" },
];

export function ButtonSection() {
  return (
    <GallerySection
      id="buttons"
      title="Buttons"
      description="At most one filled button per region. Secondary is default, tertiary subtle. Red only destroys; filled red only inside a confirmation."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Variants">
          <Group gap="sm">
            <Button>Generate</Button>
            <Button variant="default">Edit…</Button>
            <Button variant="light">Open review</Button>
            <Button variant="subtle">Load more</Button>
            <Button variant="light" color="red">
              Delete…
            </Button>
            <Button color="red">Delete take</Button>
          </Group>
        </Specimen>
        <Specimen label="States">
          <Group gap="sm">
            <Button loading>Generate</Button>
            <Button disabled>Generate</Button>
            <Button variant="default" disabled>
              Edit…
            </Button>
            <Button variant="default" loading>
              Save
            </Button>
          </Group>
        </Specimen>
        <Specimen label="Sizes" note="xs 26, sm 32 (default), md 36 px">
          <Group gap="sm" align="center">
            <Button size="xs" variant="default">
              Use this
            </Button>
            <Button size="sm" variant="default">
              Use this
            </Button>
            <Button size="md" variant="default">
              Use this
            </Button>
          </Group>
        </Specimen>
        <Specimen label="Action icons" note="subtle, always with a tooltip and a label">
          <Group gap="xs">
            <Tooltip label="More actions">
              <ActionIcon aria-label="More actions">
                <Text fw={700} lh={1}>
                  ···
                </Text>
              </ActionIcon>
            </Tooltip>
            <Tooltip label="More actions">
              <ActionIcon aria-label="More actions" variant="default">
                <Text fw={700} lh={1}>
                  ···
                </Text>
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Not available while a run is going">
              <ActionIcon aria-label="More actions" disabled>
                <Text fw={700} lh={1}>
                  ···
                </Text>
              </ActionIcon>
            </Tooltip>
          </Group>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

export function BadgeSection() {
  return (
    <GallerySection
      id="badges"
      title="Badges"
      description="Light, small, sentence case. Status badges will come only from StatusBadge (UX-006)."
    >
      <Specimen label="Light (default)">
        <Group gap="xs">
          {BADGE_COLORS.map(({ color, label }) => (
            <Badge key={color} color={color}>
              {label}
            </Badge>
          ))}
        </Group>
      </Specimen>
      <Specimen label="Outline, dot and filled">
        <Group gap="xs">
          <Badge variant="outline" color="iris">
            Ready
          </Badge>
          <Badge variant="outline" color="gray">
            Not started
          </Badge>
          <Badge variant="dot" color="teal">
            In use
          </Badge>
          <Badge variant="dot" color="orange">
            Needs you
          </Badge>
          <Badge variant="filled" color="iris">
            3
          </Badge>
          <Badge variant="filled" color="red">
            Failed
          </Badge>
        </Group>
      </Specimen>
      <Specimen label="Sizes">
        <Group gap="xs" align="center">
          <Badge size="xs">Landscape</Badge>
          <Badge size="sm">Landscape</Badge>
          <Badge size="md">Landscape</Badge>
          <Badge size="lg">Landscape</Badge>
        </Group>
      </Specimen>
    </GallerySection>
  );
}

export function InputSection() {
  return (
    <GallerySection
      id="inputs"
      title="Inputs"
      description="Size sm, 32 px high. A description longer than one line moves into an info hint (UX-004)."
    >
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <TextInput label="Project name" placeholder="A short name" />
        <TextInput label="With a description" description="Shown in the project list." defaultValue="Gema4VsQwen4" />
        <TextInput label="With an error" defaultValue="" error="A project needs a name." />
        <TextInput label="Disabled" defaultValue="1920 × 1088" disabled />
        <Select
          label="Orientation"
          data={["Landscape", "Portrait"]}
          defaultValue="Landscape"
          allowDeselect={false}
        />
        <NumberInput label="Frames per second" defaultValue={24} min={1} max={60} />
        <MultiSelect label="Characters" data={["Narrator", "Alibaba", "Referee"]} defaultValue={["Narrator"]} />
        <TagsInput label="Tags" defaultValue={["benchmark", "qwen"]} />
        <Autocomplete label="Voice" data={["Calm narrator", "Bright host"]} placeholder="Search voices" />
        <FileInput label="Upload a file" placeholder="Choose a video" />
        <Textarea
          label="Note for the model"
          placeholder="What should change"
          autosize
          minRows={3}
          style={{ gridColumn: "span 2" }}
        />
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="Checkbox and radio">
          <Stack gap="xs">
            <Checkbox label="Include the narrator" defaultChecked />
            <Checkbox label="Not available" disabled />
            <Radio.Group defaultValue="a">
              <Stack gap="xs">
                <Radio value="a" label="Use the first take" />
                <Radio value="b" label="Use the newest take" />
              </Stack>
            </Radio.Group>
          </Stack>
        </Specimen>
        <Specimen label="Switch and slider">
          <Stack gap="sm">
            <Switch label="Made for kids" />
            <Switch label="Publish when the render is done" defaultChecked />
            <Slider defaultValue={40} label={(value) => `${value}%`} />
          </Stack>
        </Specimen>
        <Specimen label="Segmented control" note="filters with counts">
          <Stack gap="sm">
            <SegmentedControl data={["All 42", "To review 3", "Reviewed 39"]} />
            <SegmentedControl size="xs" data={["System", "Light", "Dark"]} />
          </Stack>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

const ROWS = [
  { name: "Gema4VsQwen4", orientation: "Landscape", length: "4:12", shots: 42 },
  { name: "DeepSeek4.1Flash", orientation: "Portrait", length: "2:58", shots: 31 },
  { name: "Hack", orientation: "Portrait", length: "1:07", shots: 12 },
];

export function DataSection() {
  const [tab, setTab] = useState<string | null>("takes");
  return (
    <GallerySection
      id="data"
      title="Tabs, tables and lists"
      description="Underline tabs for page sections. Tables have a sticky header, 40 px rows and tabular numbers."
    >
      <Tabs value={tab} onChange={setTab}>
        <Tabs.List>
          <Tabs.Tab value="takes">Takes</Tabs.Tab>
          <Tabs.Tab value="history">History</Tabs.Tab>
          <Tabs.Tab value="settings" disabled>
            Settings
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <Paper withBorder p={0} style={{ overflow: "hidden" }}>
        <Table stickyHeader={false}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Project</Table.Th>
              <Table.Th>Orientation</Table.Th>
              <Table.Th ta="right">Length</Table.Th>
              <Table.Th ta="right">Shots</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {ROWS.map((row) => (
              <Table.Tr key={row.name}>
                <Table.Td>
                  <Anchor href="#data" size="sm">
                    {row.name}
                  </Anchor>
                </Table.Td>
                <Table.Td>
                  <Badge color="gray">{row.orientation}</Badge>
                </Table.Td>
                <Table.Td ta="right">{row.length}</Table.Td>
                <Table.Td ta="right">{row.shots}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="Navigation rows" note="32 px">
          <Paper withBorder p="xs">
            <NavLink label="Projects" active />
            <NavLink label="Activity" />
            <NavLink label="Lab" />
            <NavLink label="Settings" disabled />
          </Paper>
        </Specimen>
        <Specimen label="List">
          <List size="sm" spacing={4}>
            <List.Item>Each graphic is made from its brief.</List.Item>
            <List.Item>The words land on the beats they were spoken at.</List.Item>
            <List.Item>The clips have no sound; the voice take plays with them.</List.Item>
          </List>
        </Specimen>
        <Specimen label="Stepper and pagination">
          <Stack gap="md">
            <Stepper active={1} size="xs">
              <Stepper.Step label="Story" />
              <Stepper.Step label="Look" />
              <Stepper.Step label="Voice" />
            </Stepper>
            <Pagination total={6} size="sm" />
          </Stack>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

export function SurfaceSection() {
  const [open, setOpen] = useState(true);
  return (
    <GallerySection
      id="cards"
      title="Cards and surfaces"
      description="Cards have a border, radius lg and no shadow. Never more than two levels: use dividers and headings inside a card."
    >
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Paper withBorder p="md">
          <Stack gap="xs">
            <Title order={5}>Scene 1: The puzzle</Title>
            <Text size="sm" c="dimmed">
              4 shots · 0:42
            </Text>
            <Divider />
            <Text size="sm">A card with a title, a line of description and a divider.</Text>
          </Stack>
        </Paper>
        <Paper withBorder p="md" component="button" type="button" ta="left" style={{ cursor: "pointer", font: "inherit", color: "inherit" }}>
          <Stack gap="xs">
            <Title order={5}>A clickable card</Title>
            <Text size="sm" c="dimmed">
              Hover: a stronger border and the xs shadow.
            </Text>
          </Stack>
        </Paper>
        <Paper withBorder p="md">
          <Stack gap="xs">
            <Title order={5}>Two levels at most</Title>
            <Paper withBorder p="sm" bg={tokens.canvas}>
              <Text size="sm">An inner well on the canvas colour.</Text>
            </Paper>
          </Stack>
        </Paper>
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Accordion">
          <Accordion variant="separated" defaultValue="look">
            <Accordion.Item value="look">
              <Accordion.Control>Look</Accordion.Control>
              <Accordion.Panel>
                <Text size="sm">Warm light, soft shadows, a muted palette.</Text>
              </Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="voice">
              <Accordion.Control>Voice</Accordion.Control>
              <Accordion.Panel>
                <Text size="sm">Calm narrator.</Text>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        </Specimen>
        <Specimen label="Collapse" note="180 ms">
          <Stack gap="xs">
            <UnstyledButton onClick={() => setOpen((value) => !value)}>
              <Text size="sm" fw={500} c="iris">
                {open ? "Hide the details" : "Show the details"}
              </Text>
            </UnstyledButton>
            <Collapse expanded={open}>
              <Text size="sm" c="dimmed">
                The clips have no sound; the voice take plays with them.
              </Text>
            </Collapse>
          </Stack>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

export function FeedbackSection() {
  return (
    <GallerySection
      id="feedback"
      title="Alerts, loading and progress"
      description="An alert only for a state that blocks work or needs action. First loads use skeletons; loaders sit in buttons and small spots."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Alert color="red" title="The render failed">
          FFmpeg stopped at 0:41. Retry, or open the job to see why.
        </Alert>
        <Alert color="yellow" title="3 graphics are out of date">
          Their briefs changed after they were made.
        </Alert>
        <Alert color="orange" title="Needs you">
          Review 3 graphics before the run can continue.
        </Alert>
        <Alert color="blue" title="The remote server is off">
          Steps that use it wait until it is on.
        </Alert>
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="Loader">
          <Group gap="md">
            <Loader size="xs" />
            <Loader />
            <Loader type="dots" />
          </Group>
        </Specimen>
        <Specimen label="Skeleton" note="loading state">
          <Stack gap={8}>
            <Skeleton h={14} w="60%" />
            <Skeleton h={10} />
            <Skeleton h={10} w="80%" />
          </Stack>
        </Specimen>
        <Specimen label="Progress">
          <Stack gap="sm">
            <Progress value={64} />
            <Progress value={100} color="teal" />
            <Progress value={30} color="yellow" />
          </Stack>
        </Specimen>
      </SimpleGrid>
      <Specimen label="Empty" note="UX-004 adds EmptyState">
        <Paper withBorder bg={tokens.canvas} p="lg" style={{ borderStyle: "dashed" }}>
          <Text size="sm" c="dimmed" ta="center">
            No graphics yet. Generate them from the briefs.
          </Text>
        </Paper>
      </Specimen>
    </GallerySection>
  );
}

export function OverlaySection() {
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  return (
    <GallerySection
      id="overlays"
      title="Overlays"
      description="Menus, popovers, modals and drawers sit on the raised surface. Tooltips are never the only place for important information."
    >
      <Group gap="sm">
        <Tooltip label="Opens the review with the keyboard map">
          <Button variant="default">Tooltip</Button>
        </Tooltip>
        <Menu>
          <Menu.Target>
            <Button variant="default">Menu</Button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Take 3</Menu.Label>
            <Menu.Item>Use this</Menu.Item>
            <Menu.Item>Regenerate with a note…</Menu.Item>
            <Menu.Divider />
            <Menu.Item color="red">Delete…</Menu.Item>
          </Menu.Dropdown>
        </Menu>
        <Popover>
          <Popover.Target>
            <Button variant="default">Popover</Button>
          </Popover.Target>
          <Popover.Dropdown>
            <Text size="sm">Costs about $0.40 and uses the remote server.</Text>
          </Popover.Dropdown>
        </Popover>
        <HoverCard>
          <HoverCard.Target>
            <Anchor size="sm">Hover card</Anchor>
          </HoverCard.Target>
          <HoverCard.Dropdown>
            <Text size="sm">Shot 7 · 0:12–0:17</Text>
          </HoverCard.Dropdown>
        </HoverCard>
        <Button variant="default" onClick={() => setModal(true)}>
          Modal
        </Button>
        <Button variant="default" onClick={() => setDrawer(true)}>
          Drawer
        </Button>
      </Group>
      <Specimen label="Raised surface" note="as a menu draws it">
        <Paper withBorder bg={tokens.raised} shadow="md" p={4} w={240}>
          <Text size="xs" c="dimmed" px="sm" py={6}>
            Take 3
          </Text>
          {["Use this", "Regenerate with a note…"].map((label) => (
            <Text key={label} size="sm" px="sm" py={6}>
              {label}
            </Text>
          ))}
          <Divider my={4} />
          <Text size="sm" px="sm" py={6} c="red">
            Delete…
          </Text>
        </Paper>
      </Specimen>
      <Group gap="md">
        <Text size="sm">
          Keys: <Kbd>⌘</Kbd> <Kbd>K</Kbd>
        </Text>
        <Code>shot_generation</Code>
        <Avatar radius="xl" color="iris">
          VS
        </Avatar>
      </Group>
      <Specimen label="Scroll area">
        <ScrollArea h={72} type="auto">
          <Stack gap={4}>
            {Array.from({ length: 8 }, (_, index) => (
              <Text key={index} size="sm" className="tabular-nums">
                Line {index + 1} · 0:{String(index * 7).padStart(2, "0")}
              </Text>
            ))}
          </Stack>
        </ScrollArea>
      </Specimen>
      <Modal opened={modal} onClose={() => setModal(false)} title="Delete take 3?">
        <Stack gap="md">
          <Text size="sm">The take and its file are deleted. This cannot be undone.</Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button color="red" onClick={() => setModal(false)}>
              Delete take
            </Button>
          </Group>
        </Stack>
      </Modal>
      <Drawer opened={drawer} onClose={() => setDrawer(false)} title="Shot 7">
        <Stack gap="md">
          <TextInput label="Prompt" defaultValue="A referee holds up a score card." />
          <Text size="sm" c="dimmed">
            The inspector opens from the right, 440 px wide.
          </Text>
        </Stack>
      </Drawer>
    </GallerySection>
  );
}
