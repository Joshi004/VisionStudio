import { useMemo, useState } from "react";
import { Badge, Box, Button, Paper, Stack, Text } from "@mantine/core";

import { CandidatePicker, LibraryGrid, LibraryItemPage, archiveActions } from "../../components/lab/library";
import { ImagePreview, MediaCard, PendingPreview, type GalleryQuery } from "../../components/lab/playground";
import { Icons } from "../icons";
import { notify } from "../notify";
import { urlParam } from "../useUrlState";
import { GallerySection, Specimen } from "./GallerySection";

/** A drawn portrait, so the gallery needs no file from the server. */
function drawPortrait(index: number, width = 400, height = 600): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const drawing = canvas.getContext("2d");
  if (drawing) {
    const hues = [210, 25, 150, 290, 60, 340];
    drawing.fillStyle = "#f4f4f2";
    drawing.fillRect(0, 0, width, height);
    drawing.fillStyle = `hsl(${hues[index % hues.length]} 40% 40%)`;
    drawing.fillRect(width * 0.3, height * 0.3, width * 0.4, height * 0.55);
    drawing.beginPath();
    drawing.arc(width / 2, height * 0.2, width * 0.12, 0, Math.PI * 2);
    drawing.fill();
  }
  return canvas.toDataURL("image/png");
}

type SampleItem = { id: number; name: string; kind: string; archived: boolean; picture: string | null };

const NAMES = ["Mira", "Tobias", "Ada", "Kenji", "Lena", "Omar", "Sana"];
const KINDS = ["human, 34, female", "robot", "human, 61, male", "fox", "human, 27, female", "human, 45, male", "owl"];

function sampleItems(): SampleItem[] {
  return NAMES.map((name, index) => ({
    id: index + 1,
    name,
    kind: KINDS[index],
    archived: index === 5,
    picture: index === 3 ? null : drawPortrait(index),
  }));
}

const NOUN = ["character", "characters"] as const;
const keyOf = (item: SampleItem) => item.id;
const searchText = (item: SampleItem) => `${item.name} ${item.kind}`;
const isArchived = (item: SampleItem) => item.archived;

const READY: GalleryQuery = {
  isLoading: false,
  isError: false,
  error: null,
  refetch: () => undefined,
  isRefetching: false,
  hasNextPage: false,
  fetchNextPage: () => undefined,
  isFetchingNextPage: false,
};

const TAB_CODEC = urlParam.oneOf(["overview", "looks", "usage"] as const, "overview");

/** The library grid with made-up characters: search, the archived filter, selection, Archive with Undo. */
function GridSpecimen({ state }: { state: "ready" | "loading" | "error" | "empty" }) {
  const [items, setItems] = useState(sampleItems);
  const query = useMemo<GalleryQuery>(
    () =>
      state === "loading"
        ? { ...READY, isLoading: true }
        : state === "error"
          ? { ...READY, isError: true, error: new Error("The server did not answer (HTTP 502).") }
          : READY,
    [state],
  );
  const shown = state === "ready" ? items : [];
  return (
    <LibraryGrid
      items={shown}
      keyOf={keyOf}
      searchText={searchText}
      noun={NOUN}
      query={query}
      onOpen={(id) => notify.success(`Would open character ${id}.`)}
      description={state === "ready" ? "Made-up characters: nothing here is sent anywhere." : undefined}
      actions={
        <Button size="xs" leftSection={<Icons.add size={14} />}>
          New character
        </Button>
      }
      archived={{ isArchived }}
      minCardWidth={150}
      skeletonRatio={2 / 3}
      emptyTitle="No characters yet."
      emptyDescription="Make one here, or let a story project make its cast."
      renderCard={(item, context) => (
        <MediaCard
          itemKey={item.id}
          selection={context.selection}
          focused={context.focused}
          onOpen={() => notify.success(`Would open ${item.name}.`)}
          label={item.name}
          preview={
            item.picture !== null ? (
              <ImagePreview src={item.picture} alt={item.name} ratio={2 / 3} />
            ) : (
              <PendingPreview ratio={2 / 3}>No look yet</PendingPreview>
            )
          }
          title={item.name}
          subtitle={item.kind}
          status={item.archived ? <Badge variant="light" color="gray">Archived</Badge> : undefined}
        />
      )}
      bulkActions={(selected) => [
        ...archiveActions({
          items: selected,
          keyOf,
          labelOf: (item) => item.name,
          isArchived,
          setArchived: async (item, archived) => {
            await new Promise((resolve) => window.setTimeout(resolve, 150));
            setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, archived } : entry)));
          },
          noun: NOUN,
        }),
        {
          id: "delete",
          label: "Delete…",
          icon: Icons.delete,
          destructive: true,
          disabledReason: "The gallery deletes nothing.",
          onRun: () => undefined,
        },
      ]}
    />
  );
}

function ItemPageSpecimen() {
  const picture = useMemo(() => drawPortrait(0, 120, 120), []);
  const candidates = useMemo(
    () => [
      { key: 1, label: "Candidate 1", src: drawPortrait(1) },
      { key: 2, label: "Candidate 2", src: drawPortrait(2), chosen: true },
      { key: 3, label: "Candidate 3", src: null, pending: <Text size="xs">Waiting for the remote server</Text> },
      { key: 4, label: "Candidate 4", src: null, error: "The remote server gave no picture." },
    ],
    [],
  );
  return (
    <Paper withBorder p="md">
      <LibraryItemPage
        backLabel="All characters"
        onBack={() => notify.success("Would go back to the grid.")}
        picture={<img src={picture} alt="" />}
        title="Mira"
        badges={
          <>
            <Badge variant="light">v3</Badge>
            <Badge variant="light" color="grape">
              Voice: Mira
            </Badge>
          </>
        }
        subtitle="human, 34 years old, female"
        actions={<Button variant="default">Edit profile</Button>}
        menu={[
          { label: "Archive", icon: Icons.archive, onClick: () => notify.success("Would archive Mira.") },
          { label: "Delete…", icon: Icons.delete, destructive: true, onClick: () => notify.success("Would ask first.") },
        ]}
        tabCodec={TAB_CODEC}
        tabs={[
          {
            value: "overview",
            label: "Overview",
            content: () => (
              <Text size="sm" c="dimmed">
                The look, the profile and the voice. The tab is in the address (?tab=).
              </Text>
            ),
          },
          {
            value: "looks",
            label: "Looks and outfits",
            content: () => (
              <CandidatePicker
                kind="image"
                ratio="2:3"
                minWidth={130}
                candidates={candidates}
                onUse={(key) => notify.success(`Would use candidate ${key}.`)}
              />
            ),
          },
          { value: "usage", label: "Usage and versions", content: () => <Text size="sm">Two projects use it.</Text> },
        ]}
      />
    </Paper>
  );
}

/**
 * "Lab libraries" on `/dev/ui` (UX-030): the library grid in its states, the item page with its
 * header, ⋯ menu and tabs, and the candidate picker (ready, chosen, waiting, failed, disabled).
 * Nothing is sent: the data is made up and Archive only changes it here.
 */
export function LibrarySection() {
  return (
    <GallerySection
      id="library"
      title="Lab libraries"
      description="The skeleton of the Lab's libraries (components/lab/library): LibraryGrid (search, the archived filter, filter chips, selection with Archive / Delete through the one DeleteDialog, J/K/X/⌘A/Enter) of MediaCards; LibraryItemPage (back, picture, name, badges, actions, ⋯ menu, tabs in ?tab=); CandidatePicker (Use this, the Lightbox, Compare) for looks, pictures and voice auditions."
    >
      <Specimen label="LibraryGrid" note="search, Archived filter; select some for Archive (with Undo)">
        <GridSpecimen state="ready" />
      </Specimen>
      <Specimen label="LibraryGrid states" note="loading, error, empty">
        <Stack gap="md">
          <GridSpecimen state="loading" />
          <GridSpecimen state="error" />
          <GridSpecimen state="empty" />
        </Stack>
      </Specimen>
      <Specimen label="LibraryItemPage + CandidatePicker" note="open Looks and outfits for the picker">
        <ItemPageSpecimen />
      </Specimen>
      <Specimen label="CandidatePicker, disabled" note="a frozen version: Use this says why">
        <Box maw={520}>
          <CandidatePicker
            kind="image"
            ratio="16:9"
            minWidth={200}
            useDisabledReason="Version 2 is frozen: its picture cannot be changed."
            onUse={() => undefined}
            candidates={[
              { key: 1, label: "Candidate 1", src: drawPortrait(4, 640, 360) },
              { key: 2, label: "Candidate 2", src: drawPortrait(5, 640, 360) },
            ]}
          />
        </Box>
      </Specimen>
    </GallerySection>
  );
}
