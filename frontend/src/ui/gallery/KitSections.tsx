import { useState } from "react";
import {
  Badge,
  Button,
  Group,
  Menu,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";

import {
  formatClock,
  formatClockRange,
  formatClockTenths,
  formatDuration,
  formatRelative,
  formatSeconds,
} from "../../format";
import { BackLink } from "../BackLink";
import { CopyField } from "../CopyField";
import { Disclosure } from "../Disclosure";
import { EmptyState } from "../EmptyState";
import { FilterChips } from "../FilterChips";
import { IconAction } from "../IconAction";
import { ICON_SIZE, Icons } from "../icons";
import type { IconConcept } from "../icons";
import { InfoHint } from "../InfoHint";
import { KeyValueList } from "../KeyValueList";
import { PageHeader, SectionHeader } from "../PageHeader";
import { ShortcutHint } from "../ShortcutHint";
import { SplitButton } from "../SplitButton";
import { TimeAgo } from "../TimeAgo";
import { urlParam, useUrlState } from "../useUrlState";
import { GallerySection, Specimen } from "./GallerySection";

const noop = () => undefined;

/** The concepts in the order of §4.3 and §4.11, in groups. */
const ICON_GROUPS: { title: string; concepts: IconConcept[] }[] = [
  {
    title: "Places",
    concepts: [
      "projects",
      "activity",
      "lab",
      "settings",
      "demo",
      "story",
      "characters",
      "environments",
      "scenes",
      "speech",
      "music",
      "shots",
      "graphics",
      "render",
      "thumbnail",
      "publish",
    ],
  },
  {
    title: "Verbs",
    concepts: [
      "generate",
      "regenerate",
      "regenerateWithNote",
      "retry",
      "edit",
      "accept",
      "reject",
      "markReviewed",
      "useThis",
      "lock",
      "unlock",
      "delete",
      "remove",
      "run",
      "stop",
      "continue",
      "pause",
      "preview",
      "openReview",
      "compare",
      "upload",
      "download",
      "copy",
      "add",
    ],
  },
  {
    title: "Costs, help and the shell",
    concepts: [
      "paid",
      "remoteServer",
      "help",
      "info",
      "keyboard",
      "systemStatus",
      "moreActions",
      "filter",
      "sort",
      "search",
      "external",
      "empty",
      "back",
      "arrowRight",
      "moveUp",
      "moveDown",
      "previous",
      "next",
      "collapsed",
      "expanded",
    ],
  },
  {
    title: "Status (§4.11)",
    concepts: [
      "done",
      "running",
      "queued",
      "needsYou",
      "problem",
      "failed",
      "outOfDate",
      "ready",
      "waiting",
      "off",
      "cancelled",
      "notStarted",
      "toReview",
      "accepted",
      "rejected",
      "reviewed",
      "changed",
      "inUse",
      "locked",
      "warning",
    ],
  },
];

export function IconSection() {
  return (
    <GallerySection
      id="icons"
      title="Icons"
      description="One Tabler icon per concept (ui/icons.ts), stroke 1.75. Sizes: 12 in badges, 14 inline, 16 in buttons, 18 in navigation, 20 in page headers."
    >
      {ICON_GROUPS.map((group) => (
        <Specimen key={group.title} label={group.title}>
          <SimpleGrid cols={{ base: 3, sm: 4, md: 6 }} spacing={6} verticalSpacing={6}>
            {group.concepts.map((concept) => {
              const Icon = Icons[concept];
              return (
                <Group key={concept} gap={8} wrap="nowrap" px={8} py={6} style={{ minWidth: 0 }}>
                  <Icon size={ICON_SIZE.nav} />
                  <Text size="xs" c="dimmed" truncate="end" title={concept}>
                    {concept}
                  </Text>
                </Group>
              );
            })}
          </SimpleGrid>
        </Specimen>
      ))}
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Sizes" note="badge, inline, button, nav, header">
          <Group gap="lg" align="center">
            {Object.entries(ICON_SIZE).map(([name, size]) => (
              <Stack key={name} gap={4} align="center">
                <Icons.generate size={size} />
                <Text size="xs" c="dimmed">
                  {size}
                </Text>
              </Stack>
            ))}
          </Group>
        </Specimen>
        <Specimen label="In use" note="buttons with an icon on the left, badges, links">
          <Group gap="sm">
            <Button leftSection={<Icons.generate size={ICON_SIZE.button} />}>Generate</Button>
            <Button variant="default" leftSection={<Icons.regenerateWithNote size={ICON_SIZE.button} />}>
              Regenerate with a note…
            </Button>
            <Badge color="teal" leftSection={<Icons.reviewed size={ICON_SIZE.badge} />}>
              Reviewed
            </Badge>
            <Badge color="iris" leftSection={<Icons.running size={ICON_SIZE.badge} className="app-spin" />}>
              Running
            </Badge>
          </Group>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

export function HeaderSection() {
  return (
    <GallerySection
      id="headers"
      title="Page and section headers"
      description="PageHeader: back link, title, one line of description, actions on the right. SectionHeader for a section of a page, or a card."
    >
      <Paper withBorder p="lg">
        <PageHeader
          back={{ label: "All projects", to: "/dev/ui" }}
          icon={Icons.graphics}
          title="Gema4VsQwen4"
          badge={<Badge color="gray">Explainer</Badge>}
          info={"**16:9 at 24 fps.** The video's shape and frame rate are set when the project is made."}
          description="A two-minute explainer comparing two open models on the same tasks."
          actions={
            <>
              <IconAction icon={Icons.moreActions} label="More actions" variant="default" size="lg" />
              <SplitButton
                leftSection={<Icons.run size={ICON_SIZE.button} />}
                onClick={noop}
                menuLabel="More ways to run"
                items={[
                  { label: "Run everything", onClick: noop },
                  { label: "Run only what is out of date", onClick: noop },
                  { label: "Choose scenes…", onClick: noop },
                ]}
              >
                Run
              </SplitButton>
            </>
          }
        />
      </Paper>
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="Page header, minimal">
          <Paper withBorder p="lg">
            <PageHeader title="Projects" description="Every video you are making, newest first." />
          </Paper>
        </Specimen>
        <Specimen label="Page header, loading">
          <Paper withBorder p="lg">
            <PageHeader back={{ label: "All projects", to: "/dev/ui" }} title="" loading />
          </Paper>
        </Specimen>
        <Specimen label="Section header" note="18/26, with a count, the info mark and actions">
          <Paper withBorder p="lg">
            <SectionHeader
              title="Graphics"
              count={64}
              info="Each graphic is drawn as code from its brief and the project's theme."
              description="Drawn from the briefs, in the project's theme."
              actions={
                <Button variant="default" leftSection={<Icons.openReview size={ICON_SIZE.button} />}>
                  Open review
                </Button>
              }
            />
          </Paper>
        </Specimen>
        <Specimen label="Card header" note="15/22">
          <Paper withBorder p="lg">
            <SectionHeader
              level="card"
              icon={Icons.render}
              title="Render 3"
              badge={<Badge color="teal">Done</Badge>}
              actions={<IconAction icon={Icons.download} label="Download the video" />}
            />
          </Paper>
        </Specimen>
        <Specimen label="Back link" note="a link, or a button for a list on the same page">
          <Group gap="lg">
            <BackLink to="/dev/ui">All projects</BackLink>
            <BackLink onClick={noop}>All runs</BackLink>
          </Group>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

export function HintSection() {
  const [opened, setOpened] = useState(true);
  return (
    <GallerySection
      id="hints"
      title="Hints, disclosure and shortcuts"
      description="InfoHint keeps help behind the info mark (Markdown). Disclosure is the one expander, with a count. ShortcutHint draws keys."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="InfoHint" note="click or Enter opens; next to a label or a title">
          <Stack gap="sm">
            <Group gap={4}>
              <Text size="sm" fw={500}>
                Speaking pace
              </Text>
              <InfoHint title="Speaking pace">
                {"Words per minute, used to **estimate the length** before any voice exists.\n\n- 140 is calm\n- 170 is brisk"}
              </InfoHint>
            </Group>
            <TextInput
              label={
                <Group gap={4} component="span">
                  Seed
                  <InfoHint>The same seed with the same prompt gives the same picture.</InfoHint>
                </Group>
              }
              defaultValue="41207"
              w={220}
            />
          </Stack>
        </Specimen>
        <Specimen label="InfoHint, open" note="the popover on the raised surface">
          <Group gap={4} align="flex-start" mih={150}>
            <Text size="sm" fw={500}>
              About this step
            </Text>
            <InfoHint title="About this step" defaultOpened position="right-start">
              {
                "Each graphic is drawn as code from its brief and the project's theme. A graphic that fails its checks can be **used anyway**, or regenerated with a note."
              }
            </InfoHint>
          </Group>
        </Specimen>
        <Specimen label="Disclosure" note="closed, open, controlled, empty">
          <Stack gap="xs">
            <Disclosure label="Notes" count={12}>
              <Text size="sm" c="dimmed">
                Twelve notes from the last run.
              </Text>
            </Disclosure>
            <Disclosure label="Warnings" count={4} defaultOpened>
              <Stack gap={4}>
                {["Scene 3 has no music cue.", "Shot 7 is longer than its clip."].map((line) => (
                  <Group key={line} gap={6} wrap="nowrap">
                    <Text c="yellow" style={{ display: "inline-flex" }}>
                      <Icons.warning size={ICON_SIZE.inline} />
                    </Text>
                    <Text size="sm">{line}</Text>
                  </Group>
                ))}
              </Stack>
            </Disclosure>
            <Disclosure
              label="Motion events"
              count={31}
              opened={opened}
              onChange={setOpened}
              rightSection={
                <Text size="xs" c="dimmed">
                  read from the motion trace
                </Text>
              }
            >
              <Text size="sm" className="tabular-nums">
                tick ×6 · ding #12 · pop #17
              </Text>
            </Disclosure>
            <Disclosure label="Problems" count={0}>
              <Text size="sm">Nothing here.</Text>
            </Disclosure>
          </Stack>
        </Specimen>
        <Specimen label="ShortcutHint" note="⌘ on a Mac, Ctrl elsewhere">
          <Stack gap="xs">
            <ShortcutHint shortcut="mod+k" label="Search" />
            <ShortcutHint shortcut="shift+?" label="Keyboard map" />
            <ShortcutHint shortcut="g p" label="Go to Projects" />
            <ShortcutHint shortcut="a" label="Accept" />
            <ShortcutHint shortcut="left" label="Back one frame" />
            <Group gap="sm">
              <Tooltip label={<ShortcutHint shortcut="mod+enter" label="Save" />}>
                <Button variant="default">Save with a shortcut in its tooltip</Button>
              </Tooltip>
            </Group>
          </Stack>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

export function EmptySection() {
  return (
    <GallerySection
      id="empty"
      title="Empty states"
      description="An icon, one sentence and the way out. Never a bare “No data”."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="With an action">
          <EmptyState
            icon={Icons.graphics}
            title="No graphics yet."
            description="They are drawn from the briefs. The briefs are ready, so the graphics can be made now."
            action={<Button leftSection={<Icons.generate size={ICON_SIZE.button} />}>Generate the graphics</Button>}
          />
        </Specimen>
        <Specimen label="Filtered to nothing">
          <EmptyState
            icon={Icons.filter}
            title="No graphics match this filter."
            action={
              <Button variant="default" size="xs">
                Show all 64
              </Button>
            }
          />
        </Specimen>
        <Specimen label="Waiting for another step">
          <EmptyState
            icon={Icons.waiting}
            title="Waits for the voice."
            description="Word timings are read from the recorded speech, which is not made yet."
          />
        </Specimen>
        <Specimen label="Small, unframed" note="inside a list or a card">
          <Paper withBorder p="xs">
            <EmptyState size="sm" framed={false} title="No takes yet." />
          </Paper>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

export function ActionSection() {
  return (
    <GallerySection
      id="actions"
      title="Icon actions and split buttons"
      description="IconAction: an icon button with its tooltip and label in one part; a disabled one says why. SplitButton: one action and its variants."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="IconAction" note="subtle, default, colours">
          <Group gap="xs">
            <IconAction icon={Icons.edit} label="Edit the brief" />
            <IconAction icon={Icons.copy} label="Copy the prompt" />
            <IconAction icon={Icons.moreActions} label="More actions" variant="default" />
            <IconAction icon={Icons.accept} label="Accept" color="teal" tooltip="Accept · A" />
            <IconAction icon={Icons.reject} label="Reject" color="red" tooltip="Reject · R" />
            <IconAction icon={Icons.paid} label="Regenerate" tooltip="Regenerate · 1 paid call, about $0.04" color="yellow" />
          </Group>
        </Specimen>
        <Specimen label="IconAction states" note="loading, disabled with a reason, sizes">
          <Group gap="xs" align="center">
            <IconAction icon={Icons.regenerate} label="Regenerate" loading />
            <IconAction
              icon={Icons.delete}
              label="Delete the take"
              disabled
              disabledReason="The video uses this take. Pick another first."
            />
            <IconAction icon={Icons.preview} label="Preview" size="sm" />
            <IconAction icon={Icons.preview} label="Preview" size="lg" />
            <Menu position="bottom-end">
              <Menu.Target>
                <IconAction icon={Icons.moreActions} label="More actions" />
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<Icons.useThis size={ICON_SIZE.button} />}>Use this</Menu.Item>
                <Menu.Item color="red" leftSection={<Icons.delete size={ICON_SIZE.button} />}>
                  Delete…
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Specimen>
        <Specimen label="SplitButton" note="filled, default">
          <Group gap="sm">
            <SplitButton
              leftSection={<Icons.run size={ICON_SIZE.button} />}
              onClick={noop}
              menuLabel="More ways to run"
              items={[
                { label: "Run everything", onClick: noop, description: "Starts 12 jobs, 4 of them paid." },
                { label: "Run only what is out of date", onClick: noop, description: "Starts 3 jobs." },
                { label: "Choose scenes…", onClick: noop },
              ]}
            >
              Run
            </SplitButton>
            <SplitButton
              variant="default"
              leftSection={<Icons.generate size={ICON_SIZE.button} />}
              onClick={noop}
              menuLabel="More ways to suggest"
              items={[
                { label: "Suggest 4", onClick: noop, icon: Icons.paid },
                { label: "Suggest for this scene only", onClick: noop, disabled: true },
              ]}
            >
              Suggest…
            </SplitButton>
          </Group>
        </Specimen>
        <Specimen label="SplitButton states" note="loading, disabled">
          <Group gap="sm">
            <SplitButton onClick={noop} loading items={[{ label: "Run everything", onClick: noop }]}>
              Run
            </SplitButton>
            <SplitButton variant="default" onClick={noop} disabled items={[{ label: "Run everything", onClick: noop }]}>
              Run
            </SplitButton>
          </Group>
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

const MINUTE = 60_000;

export function FactsSection() {
  const [now] = useState(() => Date.now());
  const at = (msAgo: number) => new Date(now - msAgo);
  return (
    <GallerySection
      id="facts"
      title="Facts, copy fields and times"
      description="KeyValueList for technical facts, CopyField for paths and prompts (never clipped), TimeAgo with the exact time on hover."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="KeyValueList">
          <KeyValueList
            items={[
              { label: "Size", value: "1920 × 1080, 24 fps" },
              { label: "Length", value: formatClock(132.4) },
              { label: "Codec", value: "h264, yuv420p", mono: true },
              { label: "File", value: "projects/94/renders/render-3/final_with_music_and_captions.mp4", mono: true },
              { label: "Seed", value: null },
            ]}
          />
        </Specimen>
        <Specimen label="KeyValueList, loading">
          <KeyValueList items={[]} loading loadingRows={4} />
        </Specimen>
        <Specimen label="CopyField" note="a path wraps; the icon keeps its place">
          <Stack gap="sm">
            <CopyField
              label="Folder (on your Mac)"
              value="/Users/owner/VisionAIStdData/evidence/gema4-vs-qwen4-explainer/r1/brief"
              copyLabel="Copy the folder"
            />
            <CopyField label="Folder" value="" emptyText="Set the files folder to see the path here." />
          </Stack>
        </Specimen>
        <Specimen label="CopyField, a prompt" note="body font; scrolls past 120 px">
          <CopyField
            label="Prompt (skill: vision-evidence)"
            mono={false}
            maxHeight={120}
            copyLabel="Copy the prompt"
            value={
              "Research the claims of this evidence round. For each claim, find a source, capture the exact quote with the capture tool, and report honestly, including when nothing was found.\n\nWork only inside the round folder. Read brief/claims.json first. Write one result per claim into results/, then a short report.md that lists what was found and what was not."
            }
          />
        </Specimen>
        <Specimen label="TimeAgo" note="hover for the exact time">
          <Stack gap={4}>
            <TimeAgo time={at(3_000)} prefix="updated" />
            <TimeAgo time={at(40_000)} />
            <TimeAgo time={at(12 * MINUTE)} />
            <TimeAgo time={at(3 * 60 * MINUTE)} />
            <TimeAgo time={at(26 * 60 * MINUTE)} />
            <TimeAgo time={at(4 * 24 * 60 * MINUTE)} />
            <TimeAgo time={at(40 * 24 * 60 * MINUTE)} />
            <TimeAgo time={null} fallback={<Text size="sm" c="dimmed">Never</Text>} />
          </Stack>
        </Specimen>
        <Specimen label="Time formats" note="format.ts (§4.11)">
          <KeyValueList
            labelWidth={190}
            items={[
              { label: "formatClock(75.4)", value: formatClock(75.4), mono: true },
              { label: "formatClockTenths(75.44)", value: formatClockTenths(75.44), mono: true },
              { label: "formatClockRange(12, 17)", value: formatClockRange(12, 17), mono: true },
              { label: "formatSeconds(2.333, 2)", value: formatSeconds(2.333, 2), mono: true },
              { label: "formatDuration(4300)", value: formatDuration(4300), mono: true },
              { label: "formatRelative(2 h)", value: formatRelative(at(120 * MINUTE), now), mono: true },
            ]}
          />
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}

const REVIEW_FILTERS = ["all", "to_review", "failed", "out_of_date"] as const;
const STATUS_FILTERS = ["queued", "running", "failed", "done"] as const;

/** The gallery's own address state: `?chips=failed&kinds=running&kinds=failed`. */
const GALLERY_URL = {
  chips: urlParam.oneOf(REVIEW_FILTERS, "all"),
  kinds: urlParam.listOf(STATUS_FILTERS),
};

export function FilterSection() {
  const [url, setUrl] = useUrlState(GALLERY_URL);
  return (
    <GallerySection
      id="filters"
      title="Filter chips and the address"
      description="FilterChips with counts. useUrlState keeps the choice in the address (try it: the address changes, and Back is not filled with filter steps)."
    >
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Specimen label="One at a time" note={`?chips=${url.chips}`}>
          <FilterChips
            label="Filter the graphics"
            value={url.chips}
            onChange={(chips) => setUrl({ chips })}
            options={[
              { value: "all", label: "All", count: 64 },
              { value: "to_review", label: "To review", count: 14 },
              { value: "failed", label: "Failed", count: 2 },
              { value: "out_of_date", label: "Out of date", count: 0 },
            ]}
          />
        </Specimen>
        <Specimen label="Any number" note={`kinds: ${url.kinds.join(", ") || "none"}`}>
          <FilterChips
            multiple
            label="Filter the jobs"
            value={url.kinds}
            onChange={(kinds) => setUrl({ kinds })}
            options={[
              { value: "queued", label: "Queued", count: 3 },
              { value: "running", label: "Running", count: 1 },
              { value: "failed", label: "Failed", count: 5 },
              { value: "done", label: "Done", count: 212 },
            ]}
          />
        </Specimen>
        <Specimen label="Loading counts, empty ones hidden">
          <Stack gap="sm">
            <FilterChips
              label="Loading"
              value="all"
              onChange={noop}
              loading
              options={[
                { value: "all", label: "All" },
                { value: "to_review", label: "To review" },
                { value: "failed", label: "Failed" },
              ]}
            />
            <FilterChips
              label="Hide empty"
              value="all"
              onChange={noop}
              hideEmpty
              options={[
                { value: "all", label: "All", count: 33 },
                { value: "to_review", label: "To review", count: 12 },
                { value: "failed", label: "Failed", count: 0 },
              ]}
            />
          </Stack>
        </Specimen>
        <Specimen label="Disabled">
          <FilterChips
            label="Disabled"
            value="all"
            onChange={noop}
            disabled
            options={[
              { value: "all", label: "All", count: 64 },
              { value: "to_review", label: "To review", count: 14 },
            ]}
          />
        </Specimen>
      </SimpleGrid>
    </GallerySection>
  );
}
