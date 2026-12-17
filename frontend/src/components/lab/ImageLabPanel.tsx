import { useState, type Dispatch, type SetStateAction } from "react";
import { Drawer, Paper, Stack, Text, Title } from "@mantine/core";

import {
  useLabRun,
  useRunLab,
  useRunQwenLab,
  PRICE_PER_IMAGE_USD,
  type LabEngine,
  type LabImage,
  type LabRun,
} from "../../api/imageLab";
import { LabForm } from "../imageLab/LabForm";
import { LabHistory } from "../imageLab/LabHistory";
import { LabRunView } from "../imageLab/LabRunView";
import {
  addReferences,
  expectedImages,
  referenceFromImage,
  stateFromRun,
  toQwenRequest,
  toRequest,
  type LabFormState,
} from "../imageLab/labView";
import { ErrorState } from "../../ui/ErrorState";
import { SkeletonMedia } from "../../ui/Skeletons";
import { confirmThen } from "../../ui/confirmAction";

type ImageLabPanelProps = {
  /** The form lives in the Lab page, so the library drawer can fill it from any tab. */
  form: LabFormState;
  onFormChange: Dispatch<SetStateAction<LabFormState>>;
};

/**
 * The Image lab tab: testing two image models by hand and comparing what they make.
 * Qwen-Image-2.1 runs on your remote server (text to image, a few minutes, no price). Seedream is
 * Bitdeer's paid API (text to image, image to image and an edit, with references from an upload,
 * an earlier result or a project's frames). Every run is kept with its exact request and answer,
 * so results can be compared later. It belongs to no project and changes none.
 */
export function ImageLabPanel({ form, onFormChange: setForm }: ImageLabPanelProps) {
  const [openRunId, setOpenRunId] = useState<number | null>(null);
  // The model of the run the Result panel shows, and the Qwen run it follows.
  const [shown, setShown] = useState<LabEngine | null>(null);
  const [qwenRunId, setQwenRunId] = useState<number | null>(null);
  const run = useRunLab();
  const qwen = useRunQwenLab();
  const qwenRun = useLabRun(qwenRunId);
  const opened = useLabRun(openRunId);

  function start() {
    if (form.engine === "qwen") {
      confirmThen(
        {
          title: "Generate this picture with Qwen-Image?",
          body: "Qwen-Image-2.1 makes one picture on your remote server, in a few minutes. The run is kept with its exact request.",
          cost: { remoteJobs: 1, remoteUnit: "picture" },
          confirmLabel: "Generate",
        },
        () => {
          setShown("qwen");
          qwen.mutate(toQwenRequest(form), { onSuccess: (started) => setQwenRunId(started.id) });
        },
      );
      return;
    }
    const images = expectedImages(form);
    confirmThen(
      {
        title:
          images > 1 ? "Generate this image set with Seedream?" : "Generate this picture with Seedream?",
        body:
          images > 1
            ? `Bitdeer charges for each image it makes: up to ${images} images, about $${PRICE_PER_IMAGE_USD.toFixed(3)} each. Nothing is retried.`
            : "Bitdeer charges for the image it makes. Nothing is retried.",
        cost: { dollars: images * PRICE_PER_IMAGE_USD, upTo: images > 1 },
        confirmLabel: "Generate",
      },
      () => {
        setShown("seedream");
        run.mutate(toRequest(form));
      },
    );
  }

  // The Qwen run is polled by id; until the first answer, the run the start returned stands in.
  const result = shown === "qwen" ? (qwenRun.data ?? qwen.data) : run.data;

  function addAsReference(image: LabImage) {
    setForm((current) => ({
      ...current,
      references: addReferences(current.references, [referenceFromImage(image)]).items,
    }));
  }

  // The run the Result panel shows was deleted: nothing is left to show.
  function clearResult() {
    run.reset();
    qwen.reset();
    setQwenRunId(null);
    setShown(null);
  }

  function loadIntoForm(source: LabRun) {
    setForm(stateFromRun(source));
    setOpenRunId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <Stack gap="lg" maw={1100}>
      <Stack gap={4}>
        <Text size="sm" c="dimmed">
          Try an image model by hand and compare what comes back: Qwen-Image-2.1 on your remote server
          (the model that makes the first frames) or Seedream on Bitdeer. Each setting is sent as
          you set it, and the answer is shown as it came, including a setting the model ignored or a
          call it refused. Seedream is a paid call (about $0.035 per image). Nothing here belongs
          to a project.
        </Text>
      </Stack>

      <Paper withBorder p="md">
        <LabForm
          state={form}
          onChange={setForm}
          onRun={start}
          running={run.isPending}
          starting={qwen.isPending}
        />
      </Paper>

      {result && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            <Title order={4}>Result</Title>
            <LabRunView
              run={result}
              onUseAsReference={addAsReference}
              onLoad={loadIntoForm}
              onDeleted={clearResult}
            />
          </Stack>
        </Paper>
      )}

      <Paper withBorder p="md">
        <LabHistory onOpen={setOpenRunId} />
      </Paper>

      <Drawer
        opened={openRunId !== null}
        onClose={() => setOpenRunId(null)}
        position="right"
        size="xl"
        title={
          <Title order={4} component="span">
            Run {openRunId}
          </Title>
        }
      >
        {opened.isLoading && <SkeletonMedia ratio={1} />}
        {opened.isError && (
          <ErrorState
            title="Could not load the run"
            error={opened.error}
            onRetry={opened.refetch}
            retrying={opened.isRefetching}
          />
        )}
        {opened.data && (
          <LabRunView
            run={opened.data}
            onUseAsReference={addAsReference}
            onLoad={loadIntoForm}
            onDeleted={() => setOpenRunId(null)}
          />
        )}
      </Drawer>
    </Stack>
  );
}
