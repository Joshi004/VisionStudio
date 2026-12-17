import { useState } from "react";
import { Box, Button, Group, SimpleGrid, Stack, Text, Textarea, TextInput } from "@mantine/core";

import {
  ImagePreview,
  MediaCard,
  PendingPreview,
  RunCompare,
  RunDrawer,
  RunForm,
  RunGallery,
  RunStatus,
  VideoPreview,
  VERDICT_FILTER_OPTIONS,
  VerdictControl,
  WhatWasSent,
  compareAction,
  matchesVerdict,
  setVerdictAction,
  summaryLine,
  type GalleryFilter,
  type Verdict,
  type VerdictChange,
} from "../../components/lab/playground";
import playground from "../../components/lab/playground/playground.module.css";
import { useSelection } from "../selection";
import { GallerySection, Specimen } from "./GallerySection";

/** A drawn picture, so the gallery needs no file from the server. */
function drawPicture(index: number, width = 900, height = 1200): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const drawing = canvas.getContext("2d");
  if (drawing) {
    const hues = [250, 170, 30, 320, 200, 90, 0, 280];
    drawing.fillStyle = `hsl(${hues[index % hues.length]} 45% 32%)`;
    drawing.fillRect(0, 0, width, height);
    drawing.fillStyle = `hsl(${hues[index % hues.length]} 55% 62%)`;
    drawing.beginPath();
    drawing.arc(width / 2, height * 0.42, Math.min(width, height) * 0.26, 0, Math.PI * 2);
    drawing.fill();
    drawing.fillStyle = "rgba(255,255,255,0.85)";
    drawing.font = `${Math.round(height / 14)}px sans-serif`;
    drawing.fillText(`Run ${index + 1}`, width * 0.08, height * 0.9);
  }
  return canvas.toDataURL("image/png");
}

type SampleRun = {
  id: number;
  model: "Qwen-Image" | "Seedream";
  prompt: string;
  status: "running" | "queued" | "succeeded" | "failed";
  verdict: Verdict | null;
  picture: string | null;
};

const PROMPTS = [
  "A lighthouse on a cliff at dusk, warm light in the window, calm sea.",
  "A close-up of a graphics card on a desk, studio light, shallow focus.",
  "Two people at a whiteboard, sketching boxes and arrows, morning light.",
  "A city street in the rain, neon signs reflected in puddles.",
  "A bowl of ramen from above, steam rising, dark wooden table.",
  "A robot arm sorting parcels in a warehouse, wide shot.",
  "A mountain lake at sunrise, mist on the water, a red canoe.",
  "An old library with tall shelves and a rolling ladder.",
];

function sampleRuns(): SampleRun[] {
  const statuses: SampleRun["status"][] = ["running", "queued", "succeeded", "succeeded", "failed", "succeeded", "succeeded", "succeeded"];
  const verdicts: (Verdict | null)[] = [null, null, "good", null, null, "usable", "bad", null];
  return PROMPTS.map((prompt, index) => ({
    id: 900 - index,
    model: index % 2 === 0 ? "Qwen-Image" : "Seedream",
    prompt,
    status: statuses[index],
    verdict: verdicts[index],
    picture: statuses[index] === "succeeded" ? drawPicture(index) : null,
  }));
}

const FILTERS: GalleryFilter<SampleRun>[] = [
  {
    param: "pgStatus",
    name: "Status",
    options: [
      { value: "running", label: "Running" },
      { value: "queued", label: "Queued" },
      { value: "succeeded", label: "Done" },
      { value: "failed", label: "Failed" },
    ],
    test: (run, value) => run.status === value,
  },
  { param: "pgVerdict", name: "Verdict", options: VERDICT_FILTER_OPTIONS, test: (run, value) => matchesVerdict(run.verdict, value) },
];

const NO_QUERY = {
  isLoading: false,
  isError: false,
  error: null,
  refetch: () => undefined,
  isRefetching: false,
  hasNextPage: false,
  fetchNextPage: () => undefined,
  isFetchingNextPage: false,
};

const keyOf = (run: SampleRun) => run.id;
const searchText = (run: SampleRun) => `${run.id} ${run.prompt} ${run.model}`;

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** A verdict saved nowhere: it answers after a moment, like the server would. */
function useLocalVerdict(initial: Verdict | null, initialNote: string | null) {
  const [value, setValue] = useState<{ verdict: Verdict | null; note: string | null }>({ verdict: initial, note: initialNote });
  const save = async (change: VerdictChange) => {
    await wait(400);
    setValue((current) => ({
      verdict: change.verdict !== undefined ? change.verdict : current.verdict,
      note: change.note !== undefined ? change.note : current.note,
    }));
  };
  return [value, save] as const;
}

function VerdictSpecimens() {
  const [first, saveFirst] = useLocalVerdict(null, null);
  const [second, saveSecond] = useLocalVerdict("good", "Clean ending, the drums come in a bar late.");
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
      <Specimen label="No verdict yet" note="press one; press it again to clear">
        <VerdictControl verdict={first.verdict} note={first.note} onSave={saveFirst} notePlaceholder="A note: what you heard" />
      </Specimen>
      <Specimen label="Chosen, with a note" note="the note is saved when the field is left">
        <VerdictControl verdict={second.verdict} note={second.note} onSave={saveSecond} />
      </Specimen>
      <Specimen label="Cannot be saved" note="the error shows under it">
        <VerdictControl
          verdict="usable"
          note={null}
          onSave={async () => {
            await wait(300);
            throw new Error("The verdict was not saved (HTTP 503).");
          }}
        />
      </Specimen>
      <Specimen label="Disabled" note="nothing to judge yet">
        <VerdictControl verdict={null} note={null} onSave={async () => undefined} disabled disabledReason="Nothing to judge yet: the run has no result." />
      </Specimen>
    </SimpleGrid>
  );
}

function CardSpecimens({ runs }: { runs: SampleRun[] }) {
  const selection = useSelection<number>({ orderedKeys: [1, 2, 3, 4, 5] });
  const done = runs.find((run) => run.picture !== null);
  return (
    <SimpleGrid cols={{ base: 2, md: 5 }} spacing="sm">
      <Specimen label="Picture, with a verdict">
        <MediaCard
          itemKey={1}
          selection={selection}
          onOpen={() => undefined}
          label="run 1"
          preview={done ? <ImagePreview src={done.picture ?? ""} alt="Run 1" /> : <PendingPreview ratio={1}>…</PendingPreview>}
          title="Qwen-Image · Run 1"
          subtitle={PROMPTS[0]}
          verdict="good"
          meta="2 min ago"
          actions={[{ label: "Load into the form", onClick: () => undefined }, { label: "Delete…", destructive: true, onClick: () => undefined }]}
        />
      </Specimen>
      <Specimen label="Clip">
        <MediaCard
          itemKey={2}
          selection={selection}
          onOpen={() => undefined}
          label="run 2"
          preview={<VideoPreview poster={null} alt="Run 2" ratio={1} durationS={6.04} />}
          title="LTX-2.5 · Run 2"
          subtitle={PROMPTS[1]}
          meta="1 h ago"
        />
      </Specimen>
      <Specimen label="Waiting" note="place in line">
        <MediaCard
          itemKey={3}
          selection={selection}
          onOpen={() => undefined}
          label="run 3"
          preview={<PendingPreview ratio={1}>Waits for a free place on the remote server.</PendingPreview>}
          title="MiniMax H3 · Run 3"
          subtitle={PROMPTS[2]}
          status={<RunStatus status="queued" />}
          meta="just now"
        />
      </Specimen>
      <Specimen label="Failed">
        <MediaCard
          itemKey={4}
          selection={selection}
          onOpen={() => undefined}
          label="run 4"
          preview={<PendingPreview ratio={1}>No picture came back.</PendingPreview>}
          title="Seedream · Run 4"
          subtitle={PROMPTS[3]}
          status={<RunStatus status="failed" detail="HTTP 403: the bot check refused the upload." />}
          meta="yesterday"
        />
      </Specimen>
      <Specimen label="Selected and open">
        <MediaCard
          itemKey={5}
          selection={{ ...selection, has: () => true, active: true }}
          open
          onOpen={() => undefined}
          label="run 5"
          preview={done ? <ImagePreview src={done.picture ?? ""} alt="Run 5" /> : <PendingPreview ratio={1}>…</PendingPreview>}
          title="Seedream · Run 5"
          subtitle={PROMPTS[4]}
          verdict="bad"
        />
      </Specimen>
    </SimpleGrid>
  );
}

type SampleForm = { prompt: string; seed: string; steps: string };
const SAMPLE_DEFAULTS: SampleForm = { prompt: "", seed: "", steps: "" };

function FormSpecimen() {
  const [values, setValues] = useState<SampleForm>({ prompt: "A lighthouse at dusk.", seed: "42", steps: "" });
  return (
    <Box className={playground.formColumn} style={{ position: "static", maxHeight: 520, width: 400 }}>
      <RunForm
        lab="gallery"
        values={values}
        defaults={SAMPLE_DEFAULTS}
        onValues={setValues}
        advanced={
          <>
            <TextInput label="Seed" description="Empty: a random seed." value={values.seed} onChange={(event) => setValues({ ...values, seed: event.currentTarget.value })} />
            <TextInput label="Steps" value={values.steps} onChange={(event) => setValues({ ...values, steps: event.currentTarget.value })} />
          </>
        }
        advancedChanged={values.seed !== "" ? 1 : 0}
        summary={summaryLine(["3 pictures", "about $0.105", "about 30 s"])}
        footnote="Nothing is sent from the gallery: the question opens, and Generate does nothing."
        run={{
          label: "Generate",
          cost: { dollars: 0.105 },
          confirm: { title: "Generate these 3 pictures?", body: "A specimen: nothing is sent.", confirmLabel: "Generate" },
          onConfirm: () => undefined,
          disabledReason: values.prompt.trim() === "" ? "Write a prompt." : null,
        }}
      >
        <Textarea label="Prompt" autosize minRows={3} value={values.prompt} onChange={(event) => setValues({ ...values, prompt: event.currentTarget.value })} />
      </RunForm>
    </Box>
  );
}

/** The Lab's playground skeleton (UX-029, §4.16), drawn from made-up runs: nothing is sent. */
export function PlaygroundSection() {
  const [initial] = useState(sampleRuns);
  const [runs, setRuns] = useState(initial);
  const [open, setOpen] = useState<number | null>(null);
  const [compare, setCompare] = useState<number[]>([]);
  const opened = runs.find((run) => run.id === open);

  return (
    <GallerySection
      id="playground"
      title="Lab playground"
      description="The skeleton every playground is built from (components/lab/playground): LabShell puts a RunForm (basic fields, Advanced, Presets, Reset, the summary line and the paid button) beside a RunGallery of identical MediaCards (search, filters, sort, selection with Compare, verdicts and Delete). A run opens in the RunDrawer at ?run=, with What was sent; RunCompare shows 2 to 4 side by side. VerdictControl is the one verdict."
    >
      <Specimen label="VerdictControl">
        <VerdictSpecimens />
      </Specimen>
      <Specimen label="MediaCard" note="hover for the checkbox and the ⋯ menu">
        <CardSpecimens runs={runs} />
      </Specimen>
      <Group align="flex-start" gap="lg" wrap="nowrap">
        <Specimen label="RunForm" note="Presets are kept in this browser under the lab 'gallery'">
          <FormSpecimen />
        </Specimen>
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Specimen label="RunGallery" note="search, Status and Verdict filters; select two or more for Compare and the verdicts">
            <RunGallery
              items={runs}
              keyOf={keyOf}
              searchText={searchText}
              filters={FILTERS}
              query={NO_QUERY}
              onOpen={setOpen}
              openKey={open}
              deleteKind="image_run"
              minCardWidth={150}
              bulkActions={(selection, selected) => [
                compareAction(selected.filter((run) => run.picture !== null).map(keyOf), selection.count, setCompare),
                ...setVerdictAction({
                  items: selected,
                  keyOf,
                  labelOf: (run) => `Run ${run.id}`,
                  verdictOf: (run) => run.verdict,
                  judgeable: (run) => run.picture !== null,
                  save: async (run, verdict) => {
                    await wait(200);
                    setRuns((current) => current.map((entry) => (entry.id === run.id ? { ...entry, verdict } : entry)));
                  },
                }),
              ]}
              renderCard={(run, card) => (
                <MediaCard
                  itemKey={run.id}
                  selection={card.selection}
                  focused={card.focused}
                  open={card.open}
                  onOpen={() => setOpen(run.id)}
                  label={`run ${run.id}`}
                  preview={
                    run.picture ? (
                      <ImagePreview src={run.picture} alt={`Run ${run.id}`} />
                    ) : (
                      <PendingPreview ratio={1}>{run.status === "failed" ? "No picture came back." : "Making the picture…"}</PendingPreview>
                    )
                  }
                  title={`${run.model} · Run ${run.id}`}
                  subtitle={run.prompt}
                  status={run.status === "succeeded" ? undefined : <RunStatus status={run.status} />}
                  verdict={run.verdict}
                />
              )}
            />
          </Specimen>
        </Box>
      </Group>
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        <Specimen label="RunGallery, loading">
          <RunGallery items={[]} keyOf={keyOf} searchText={searchText} query={{ ...NO_QUERY, isLoading: true }} onOpen={() => undefined} deleteKind="image_run" renderCard={() => null} />
        </Specimen>
        <Specimen label="RunGallery, could not load">
          <RunGallery
            items={[]}
            keyOf={keyOf}
            searchText={searchText}
            query={{ ...NO_QUERY, isError: true, error: new Error("The server did not answer (HTTP 502).") }}
            onOpen={() => undefined}
            deleteKind="image_run"
            renderCard={() => null}
          />
        </Specimen>
        <Specimen label="RunGallery, empty">
          <RunGallery items={[]} keyOf={keyOf} searchText={searchText} query={NO_QUERY} onOpen={() => undefined} deleteKind="image_run" renderCard={() => null} />
        </Specimen>
      </SimpleGrid>
      <Group gap="sm">
        <Button variant="default" onClick={() => setOpen(initial[2].id)}>
          Open a run in the drawer
        </Button>
        <Button variant="default" onClick={() => setCompare(initial.filter((run) => run.picture !== null).slice(0, 3).map(keyOf))}>
          Compare three pictures
        </Button>
        <Text size="xs" c="dimmed">
          Both are made-up: the drawer's buttons change nothing.
        </Text>
      </Group>

      <RunDrawer
        runId={open}
        onClose={() => setOpen(null)}
        title={opened ? `${opened.model} · Run ${opened.id}` : undefined}
        status={opened && opened.status !== "succeeded" ? <RunStatus status={opened.status === "queued" ? "queued" : opened.status === "running" ? "running" : "failed"} withoutTime /> : undefined}
        onLoadIntoForm={() => setOpen(null)}
        useAs={[{ label: "Reference in the form", onClick: () => undefined }, { label: "First frame of a video clip", onClick: () => undefined }]}
        onDelete={() => undefined}
        onPrevious={null}
        onNext={() => undefined}
      >
        {opened && (
          <Stack gap="md">
            {opened.picture ? <ImagePreview src={opened.picture} alt={`Run ${opened.id}`} ratio={3 / 4} /> : <PendingPreview ratio={3 / 4}>No picture yet.</PendingPreview>}
            <VerdictControl verdict={opened.verdict} note={null} onSave={async () => wait(300)} />
            <WhatWasSent
              prompt={opened.prompt}
              items={[
                { label: "Model", value: opened.model },
                { label: "Shape", value: "3:4 portrait, 1792 x 2400" },
                { label: "Seed", value: "random" },
                { label: "Endpoint", value: "/v1/images/generations", mono: true },
              ]}
              raw={[{ label: "The request", value: { prompt: opened.prompt, size: "1792x2400" } }]}
            />
          </Stack>
        )}
      </RunDrawer>
      <RunCompare
        kind="image"
        runs={compare.flatMap((id) => {
          const run = runs.find((entry) => entry.id === id);
          return run ? [{ key: run.id, label: `Run ${run.id} · ${run.model}`, src: run.picture, width: 900, height: 1200 }] : [];
        })}
        onClose={() => setCompare([])}
      />
    </GallerySection>
  );
}
