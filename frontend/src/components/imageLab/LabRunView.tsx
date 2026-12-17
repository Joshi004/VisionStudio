import { useState } from "react";
import {
  Alert,
  Anchor,
  Button,
  Code,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";
import { Link } from "react-router";

import type { LabImage, LabRun } from "../../api/imageLab";
import { formatBytes, formatSeconds } from "../../format";
import { TimeAgo } from "../../ui/TimeAgo";
import { StatusBadge } from "../../ui/status";
import { Disclosure } from "../../ui/Disclosure";
import { DeleteLabSampleButton } from "../lab/DeleteLabSampleButton";
import { ImageThumb, Lightbox, ratioOf, type LightboxItem } from "../../ui/media";
import { costLine, engineText, paramsLine, runStatus } from "./labView";

type LabRunViewProps = {
  run: LabRun;
  /** Offered for each result image. */
  onUseAsReference?: (image: LabImage) => void;
  /** Fills the form with this run's settings. */
  onLoad?: (run: LabRun) => void;
  /** Called after the run was deleted, so the view that shows it can let it go. */
  onDeleted?: () => void;
};

function Json({ label, value }: { label: string; value: unknown }) {
  return (
    <Stack gap={4}>
      <Text size="xs" fw={600} c="dimmed">
        {label}
      </Text>
      <Code block style={{ maxHeight: 380, overflow: "auto", fontSize: 12 }}>
        {JSON.stringify(value, null, 2)}
      </Code>
    </Stack>
  );
}

function resultAlt(image: LabImage, runId: number): string {
  return `Result ${image.output_index !== null ? image.output_index + 1 : ""} of run ${runId}`;
}

/** One run: what was asked, what came back, and the exact request and answer. */
export function LabRunView({ run, onUseAsReference, onLoad, onDeleted }: LabRunViewProps) {
  const [added, setAdded] = useState<number | null>(null);
  const [openImage, setOpenImage] = useState<number | null>(null);
  const cost = costLine(run);
  // The Lightbox steps through the run's results, and through its references, with ← and →.
  const resultGallery: LightboxItem[] = run.images.map((image) => ({
    src: image.url,
    alt: resultAlt(image, run.id),
    title: resultAlt(image, run.id),
    caption: `${image.width} x ${image.height} · ${formatBytes(image.size_bytes)} · ${image.mime}`,
    width: image.width,
    height: image.height,
  }));
  const referenceGallery: LightboxItem[] = run.references.flatMap((reference, index) =>
    reference.url ? [{ src: reference.url, alt: `Reference ${index + 1}`, title: `Reference ${index + 1} of run ${run.id}` }] : [],
  );

  return (
    <Stack gap="sm">
      <Group gap="sm" align="center">
        <StatusBadge status={runStatus(run.status)} />
        <Text size="sm" fw={600}>
          Run {run.id} · {engineText(run)}
        </Text>
        <Text size="sm" c="dimmed">
          <TimeAgo time={run.created_at} size="sm" c="inherit" />
        </Text>
        {onLoad && (
          <Button size="compact-sm" variant="default" onClick={() => onLoad(run)}>
            Load into the form
          </Button>
        )}
        <DeleteLabSampleButton kind="image_run" sampleId={run.id} onDeleted={onDeleted} />
      </Group>

      <Text size="sm" c="dimmed">
        {[
          run.seconds !== null ? formatSeconds(run.seconds) : null,
          run.http_status !== null
            ? `HTTP ${run.http_status}`
            : run.engine === "seedream"
              ? "no answer"
              : null,
          run.endpoint,
          run.model,
          run.request_bytes !== null ? `${formatBytes(run.request_bytes)} sent` : null,
          cost,
        ]
          .filter((part) => part !== null)
          .join(" · ")}
      </Text>
      <Text size="xs" c="dimmed">
        {paramsLine(run)}
      </Text>

      {run.status === "running" && (
        <Alert color="blue" title="Running on the remote server">
          <Group gap="sm" align="center">
            <Loader size="xs" />
            <Text size="sm">
              {run.phase ?? "waiting to start"}. It takes a few minutes. This updates by itself,
              and you can leave the page: the image stays in the history.
            </Text>
          </Group>
          {run.job_id !== null && (
            <Text size="xs" c="dimmed" mt={4}>
              Job {run.job_id}: its status, and Cancel, are on the{" "}
              <Anchor component={Link} to="/activity" size="xs">
                Activity page
              </Anchor>
              .
            </Text>
          )}
        </Alert>
      )}
      {run.error && (
        <Alert
          color="red"
          title={run.engine === "qwen" ? "The image was not made" : "The call did not give an image"}
        >
          <Text size="sm" style={{ wordBreak: "break-word" }}>
            {run.error}
          </Text>
        </Alert>
      )}
      {run.status === "succeeded" && run.references.length > 0 && run.images.length > 0 && (
        <Text size="xs" c="dimmed">
          Compare the result with the {run.references.length}{" "}
          {run.references.length === 1 ? "reference" : "references"} below: an API that ignores them
          still answers 200.
        </Text>
      )}

      {run.images.length > 0 && (
        <SimpleGrid cols={{ base: 1, sm: Math.min(run.images.length, 2) }} spacing="md">
          {run.images.map((image) => (
            <Stack key={image.id} gap={4}>
              <ImageThumb
                src={image.url}
                alt={resultAlt(image, run.id)}
                ratio={ratioOf(image.width, image.height, "1:1")}
                gallery={resultGallery}
              />
              <Text size="xs" c="dimmed">
                {image.width} x {image.height} · {formatBytes(image.size_bytes)} · {image.mime}
              </Text>
              <Group gap="xs">
                <Button
                  size="compact-xs"
                  variant="default"
                  component="a"
                  href={image.url}
                  download={`image-lab-run-${run.id}-${(image.output_index ?? 0) + 1}.${image.mime === "image/png" ? "png" : image.mime === "image/webp" ? "webp" : "jpg"}`}
                >
                  Download
                </Button>
                {onUseAsReference && (
                  <Button
                    size="compact-xs"
                    variant="light"
                    onClick={() => {
                      onUseAsReference(image);
                      setAdded(image.id);
                    }}
                  >
                    Use as reference
                  </Button>
                )}
                {added === image.id && (
                  <Text size="xs" c="green">
                    Added to the form
                  </Text>
                )}
              </Group>
            </Stack>
          ))}
        </SimpleGrid>
      )}

      <Stack gap={2}>
        <Text size="sm" fw={600}>
          Prompt
        </Text>
        <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {run.prompt}
        </Text>
      </Stack>

      {run.references.length > 0 && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            References sent ({run.references.length})
          </Text>
          <SimpleGrid cols={{ base: 3, sm: 5 }} spacing="xs">
            {run.references.map((reference, index) => (
              <Stack key={`${reference.source}-${reference.id}-${index}`} gap={2}>
                {reference.url ? (
                  <ImageThumb src={reference.url} alt={`Reference ${index + 1}`} ratio="1:1" gallery={referenceGallery} />
                ) : (
                  <Text size="xs" c="red">
                    gone
                  </Text>
                )}
                <Text size="xs" c="dimmed">
                  image {index + 1} ·{" "}
                  {reference.source === "lab" ? `lab ${reference.id}` : `frame ${reference.id}`}
                </Text>
              </Stack>
            ))}
          </SimpleGrid>
        </Stack>
      )}

      {(run.usage || (run.request !== null && run.request !== undefined) || (run.response !== null && run.response !== undefined)) && (
        <Disclosure label="Technical" title="The exact request and answer">
          <Stack gap="sm">
            {run.usage && <Json label="Usage" value={run.usage} />}
            {run.request !== null && run.request !== undefined && (
              <Json label="The request (images replaced by their sizes)" value={run.request} />
            )}
            {run.response !== null && run.response !== undefined && (
              <Json label="The answer (images replaced by their sizes)" value={run.response} />
            )}
          </Stack>
        </Disclosure>
      )}
      {run.status === "succeeded" && run.images.length > 0 && (
        <Text size="xs" c="dimmed">
          Images are stored exactly as returned.{" "}
          <Anchor component="button" type="button" size="xs" onClick={() => setOpenImage(0)}>
            Open them full screen
          </Anchor>
          .
        </Text>
      )}
      <Lightbox items={resultGallery} index={openImage} onIndexChange={setOpenImage} onClose={() => setOpenImage(null)} />
    </Stack>
  );
}
