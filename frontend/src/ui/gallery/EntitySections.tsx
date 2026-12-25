import { useMemo, useState } from "react";
import { Button, Menu, SimpleGrid, Stack } from "@mantine/core";

import type { StoryBibleOut } from "../../api/storyBible";
import { AspectLine } from "../../components/entities/AspectLine";
import type { Aspect } from "../../components/entities/entityData";
import { StoryBibleView } from "../../components/story/StoryBibleView";
import { CostIcon } from "../CostLine";
import { EmptyState } from "../EmptyState";
import { EntityChip, EntityChips } from "../EntityChip";
import { EntityList, EntityRow } from "../EntityRow";
import { ErrorState } from "../ErrorState";
import { Icons, ICON_SIZE } from "../icons";
import { BulkActionBar, SelectAllHeader, useSelection } from "../selection";
import { SkeletonRows } from "../Skeletons";
import { GallerySection, Specimen } from "./GallerySection";

/** A drawn picture, so the gallery needs no file from the server. */
function drawPicture(hue: number, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const drawing = canvas.getContext("2d");
  if (drawing) {
    drawing.fillStyle = "#efeeea";
    drawing.fillRect(0, 0, width, height);
    drawing.fillStyle = `hsl(${hue} 38% 42%)`;
    if (height > width) {
      drawing.fillRect(width * 0.3, height * 0.32, width * 0.4, height * 0.6);
      drawing.beginPath();
      drawing.arc(width / 2, height * 0.2, width * 0.13, 0, Math.PI * 2);
      drawing.fill();
    } else {
      drawing.fillRect(0, height * 0.65, width, height * 0.35);
      drawing.fillStyle = `hsl(${hue} 30% 70%)`;
      drawing.fillRect(width * 0.15, height * 0.2, width * 0.3, height * 0.45);
    }
  }
  return canvas.toDataURL("image/png");
}

const ASPECTS: Aspect[] = [
  { label: "Link", status: "done", detail: "Mira, v3" },
  { label: "Definition", status: "done", detail: "written" },
  { label: "Pictures", status: "running", detail: "drawing the angles" },
  { label: "Voice", status: "failed", detail: "the last try failed" },
];

type Sample = { id: string; name: string; description: string; hue: number; picture: boolean };

const SAMPLES: Sample[] = [
  { id: "mira", name: "Mira", description: "A lighthouse keeper who talks to the sea.", hue: 210, picture: true },
  { id: "tobias", name: "Tobias", description: "Her younger brother, who keeps the logbook.", hue: 25, picture: true },
  { id: "the_gull", name: "The gull", description: "A bird that steals the keeper's lunch, every day.", hue: 150, picture: false },
];

const BIBLE = (version: number, tone: string[], rules: string[], source: "ai" | "manual"): StoryBibleOut => ({
  id: version,
  version,
  source,
  job_id: source === "ai" ? 4100 + version : null,
  created_at: new Date(Date.now() - (3 - version) * 3600_000).toISOString(),
  content: {
    title: "The keeper of the light",
    language: "English",
    genre: ["drama", "coming of age"],
    tone,
    visual_style: "Painted, soft light, muted blues with one warm lamp.",
    time_period: "1950s, a small island in the north",
    storytelling_style: { narration: "Third person, close to Mira, quiet and observant." },
    world_rules: rules,
  },
});

function BibleSpecimen() {
  const [compare, setCompare] = useState(true);
  const previous = BIBLE(1, ["quiet", "warm"], ["The lamp is never out at night.", "Nobody leaves the island in winter."], "ai");
  const current = BIBLE(2, ["quiet", "bittersweet"], ["The lamp is never out at night.", "The sea answers when called by name."], "manual");
  return <StoryBibleView bible={current} previous={compare ? previous : null} compare={compare} onCompare={setCompare} canCompare />;
}

/**
 * The entity kit of UX-025: `EntityRow` in its states (picture, placeholder, running, failure,
 * library choice, selected), the aspect line of the workspaces, and the readable Story Bible.
 */
export function EntitySection() {
  const pictures = useMemo(
    () => ({
      portrait: SAMPLES.map((sample) => (sample.picture ? drawPicture(sample.hue, 200, 300) : null)),
      landscape: drawPicture(200, 320, 180),
    }),
    [],
  );
  const keys = SAMPLES.map((sample) => sample.id);
  const selection = useSelection<string, Sample>({ orderedKeys: keys, knownKeys: keys, items: SAMPLES, keyOf: (item) => item.id });

  return (
    <GallerySection
      id="entities"
      title="Characters and places"
      description="EntityRow: one row per character, place, look or state, in the six step lists and the workspaces. The picture is whole (contain) and opens the Lightbox; the row opens the card."
    >
      <Specimen label="A list with selection" note="hover a row for its box; ⌘-click selects">
        <Stack gap="xs">
          <SelectAllHeader selection={selection} noun="characters" />
          <EntityList aria-label="Sample characters">
            {SAMPLES.map((sample, index) => {
              const src = pictures.portrait[index];
              return (
                <EntityRow
                  key={sample.id}
                  title={sample.name}
                  subtitle={sample.id}
                  picture={src ? { src, alt: `${sample.name}, front` } : null}
                  placeholderIcon={Icons.characters}
                  status={index === 0 ? "done" : index === 1 ? "running" : "failed"}
                  statusDetail={index === 2 ? "Voice: the last try failed" : undefined}
                  version={index === 2 ? null : 3}
                  description={sample.description}
                  progress={index === 1 ? "Drawing the angles (3 of 5)…" : null}
                  failure={index === 2 ? { title: "The voice could not be made", message: "The remote server did not answer in time." } : null}
                  actions={
                    <Button size="compact-sm" variant="default" leftSection={<Icons.generate size={14} />} disabled={index === 1}>
                      {index === 2 ? "Retry" : "Regenerate"}
                    </Button>
                  }
                  more={
                    <Menu.Item leftSection={<Icons.generate size={ICON_SIZE.button} />} rightSection={<CostIcon cost={{ paidCalls: 1 }} size={12} />}>
                      Regenerate the definition…
                    </Menu.Item>
                  }
                  selection={{ selection, itemKey: sample.id, label: sample.name }}
                  onOpen={() => undefined}
                  active={index === 0}
                >
                  {index === 0 && <AspectLine aspects={ASPECTS} />}
                </EntityRow>
              );
            })}
          </EntityList>
          <BulkActionBar
            selection={selection}
            actions={[
              { id: "define", label: "Define", icon: Icons.generate, applies: selection.count, cost: { paidCalls: selection.count }, onRun: () => undefined },
              { id: "retry", label: "Retry failed", icon: Icons.retry, applies: 0, noneReason: "Nothing failed for the selected characters.", onRun: () => undefined },
            ]}
          />
        </Stack>
      </Specimen>
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Specimen label="A place (landscape), disabled actions">
          <EntityList aria-label="Sample place">
            <EntityRow
              title="Lighthouse, lamp room"
              subtitle="lamp_room"
              shape="landscape"
              picture={{ src: pictures.landscape, alt: "Lamp room, reference picture" }}
              placeholderIcon={Icons.environments}
              status="out_of_date"
              version={2}
              reasons={["The definition changed since the picture was drawn.", "The views were planned again."]}
              note="Link it to a library environment first."
              actions={
                <Button size="compact-sm" variant="default" disabled>
                  Generate
                </Button>
              }
            />
          </EntityList>
        </Specimen>
        <Specimen label="Loading, empty and error">
          <Stack gap="sm">
            <SkeletonRows count={2} withLeading />
            <EmptyState size="sm" title="No characters yet" description="The characters are found in the saved story." />
            <ErrorState size="sm" title="Could not load the characters" message="The server did not answer." onRetry={() => undefined} />
          </Stack>
        </Specimen>
      </SimpleGrid>
      <Specimen label="Names, not ids (EntityChip, UX-026)" note="a picture and a name; opens the card when it can; dashed when the story no longer has it">
        <Stack gap="xs">
          <EntityChips>
            <EntityChip name="Mira Calloway" picture={pictures.portrait[0]} detail="Character · opens its card" onClick={() => undefined} />
            <EntityChip name="Lighthouse, lamp room" picture={pictures.landscape} shape="landscape" detail="Place · opens its card" onClick={() => undefined} />
            <EntityChip name="Tom" detail="Character, no picture yet" />
            <EntityChip name="old_keeper" missing detail="Not among the story's characters now" />
          </EntityChips>
          <div style={{ fontSize: "var(--mantine-font-size-sm)" }}>
            After event 3 (Narration: “The storm reached the coast…”):{" "}
            <EntityChip name="Mira Calloway" picture={pictures.portrait[0]} /> goes to the window.
          </div>
        </Stack>
      </Specimen>
      <Specimen label="The Story Bible, with the changes since the version before" note="raw JSON only under Technical">
        <BibleSpecimen />
      </Specimen>
    </GallerySection>
  );
}
