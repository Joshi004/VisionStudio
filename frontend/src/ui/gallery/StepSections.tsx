import { useState } from "react";
import { Button, Menu, Paper, Skeleton, Stack } from "@mantine/core";

import { Icons } from "../icons";
import { IconAction } from "../IconAction";
import { PaidButton } from "../PaidButton";
import {
  OffNotice,
  OutOfDateNotice,
  PanelHeader,
  StepHeader,
  StepNotes,
  StepToolbar,
  type StepNote,
  type StepView,
} from "../step";
import { GallerySection, Specimen } from "./GallerySection";

const ABOUT =
  "Each graphic shot, and each graphic suggested over some words, is made as a component the model writes as code, drawn from its brief and the project's theme, with the words on the beats they were spoken at.\n\nThe clips have no sound; the voice take plays with them.";

const NOTES: StepNote[] = [
  { text: "39 of 42 graphics reviewed" },
  { text: "Scene 2: 1 shot is hidden under footage and not made.", action: { label: "Open", onClick: () => undefined } },
  { tone: "warning", text: "Scene 14: 1 cut still does not line up after 2 rounds of repairs." },
];

function Actions({ disabled = false }: { disabled?: boolean }) {
  return (
    <>
      <PaidButton
        cost={{ paidCalls: 2 }}
        confirm={{ title: "Generate the missing graphics?", body: "Nothing is sent from the gallery.", confirmLabel: "Generate" }}
        onConfirm={() => undefined}
        disabled={disabled}
        disabledReason="Write the graphic briefs first."
      >
        Generate missing (2)
      </PaidButton>
      <Button variant="default" leftSection={<Icons.openReview size={16} />} disabled={disabled}>
        Open review · 14
      </Button>
      <Menu position="bottom-end">
        <Menu.Target>
          <IconAction icon={Icons.moreActions} label="More actions" variant="default" size="lg" />
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<Icons.regenerate size={14} />}>Regenerate all</Menu.Item>
          <Menu.Item leftSection={<Icons.open size={14} />}>Open the job</Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </>
  );
}

/** Step anatomy (UX-015, §4.9): the header, its notes, the toolbar and the two notices. */
export function StepAnatomySection() {
  const [shownAt] = useState(() => Date.now() - 3_000);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "to_review" | "failed">("all");
  const [view, setView] = useState<StepView>("grid");

  return (
    <GallerySection
      id="step"
      title="Step anatomy"
      description="Every step opens with one StepHeader; the panel below never repeats the title. Panels hand their actions and notes up through PanelHeader."
    >
      <Specimen label="StepHeader" note="title, status, progress, updated, actions; summary and About; notes folded">
        <Paper withBorder p="md">
          <StepHeader
            title="Make the graphics"
            icon={Icons.graphics}
            status="out_of_date"
            progress="62 of 64 · 2 out of date"
            updatedAt={shownAt}
            summary="Each graphic is drawn as code from its brief and the project's theme."
            about={ABOUT}
            actions={<Actions />}
            notes={NOTES}
          />
        </Paper>
      </Specimen>
      <Specimen label="Blocked and disabled" note="a blocking reason is never folded">
        <Paper withBorder p="md">
          <StepHeader
            title="Write the graphic briefs"
            icon={Icons.graphics}
            status="waiting"
            progress="after Plan the shots"
            summary="A brief for each graphic: what it shows and how it moves."
            actions={<Actions disabled />}
            blocked="Plan the shots first: the briefs are written for the graphic shots of each scene."
            blockedAction={
              <Button variant="default" size="xs" rightSection={<Icons.arrowRight size={14} />}>
                Open Plan the shots
              </Button>
            }
          />
        </Paper>
      </Specimen>
      <Specimen label="Loading" note="while the panel loads">
        <Paper withBorder p="md">
          <StepHeader title="Plan the music" icon={Icons.music} status="done" />
          <Stack gap="sm">
            <Skeleton height={36} width="40%" radius="md" />
            <Skeleton height={14} radius="sm" />
            <Skeleton height={14} width="80%" radius="sm" />
          </Stack>
        </Paper>
      </Specimen>
      <Specimen label="StepNotes on their own">
        <StepNotes notes={NOTES} />
      </Specimen>
      <Specimen label="StepToolbar" note="search (/), filter chips with counts, view">
        <StepToolbar
          search={{ value: search, onChange: setSearch, matched: 3, total: 64 }}
          filters={{
            label: "Filter the graphics",
            value: filter,
            onChange: setFilter,
            options: [
              { value: "all", label: "All", count: 64 },
              { value: "to_review", label: "To review", count: 14 },
              { value: "failed", label: "Failed", count: 0 },
            ],
          }}
          view={{ value: view, onChange: setView }}
        />
      </Specimen>
      <Specimen label="OutOfDateNotice" note="step and item sizes">
        <Stack gap="sm">
          <OutOfDateNotice
            message="Something this plan was written from has changed."
            hint="Regenerate it to write a new one."
            reasons={["The story text changed.", "The Story Bible has a new version."]}
          />
          <OutOfDateNotice size="item" reasons={["The brief changed."]} />
        </Stack>
      </Specimen>
      <Specimen label="OffNotice" note="in place of the step's content">
        <OffNotice what="Music" settingsTo="/dev/ui" purpose="to plan it" />
      </Specimen>
      <Specimen label="PanelHeader outside a step" note="a section of a step made of two panels">
        <PanelHeader
          title="Character links"
          help={{ summary: "Each character of the story linked to one in the library.", about: "Linked characters keep their pictures and voice." }}
          primary={<Button size="sm">Link all</Button>}
          notes={[{ tone: "warning", text: "Mike has no picture yet." }]}
        />
      </Specimen>
    </GallerySection>
  );
}
