import { useState } from "react";
import { Alert, Anchor, Button, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import type { LabImage, LabRun } from "../../api/imageLab";
import { formatBytes, formatSeconds } from "../../format";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { ImageThumb, ratioOf, type LightboxItem } from "../../ui/media";
import { WhatWasSent } from "../lab/playground";
import { costLine, engineText, imageFileName, MODE_LABELS, QWEN_SHAPES, sizeText } from "./labView";

type LabRunViewProps = {
  run: LabRun;
  /** Offered for each result image. */
  onUseAsReference?: (image: LabImage) => void;
};

function resultAlt(image: LabImage, runId: number): string {
  return `Result ${image.output_index !== null ? image.output_index + 1 : ""} of run ${runId}`;
}

function shapeText(run: LabRun): string {
  const value = sizeText(run);
  if (run.engine !== "qwen") {
    return value;
  }
  return QWEN_SHAPES.find((shape) => shape.value === value)?.label ?? value;
}

/**
 * One Image lab run, in the run drawer (§4.16): what came back (each picture full size, with
 * Download and Use as reference), why nothing came back when it failed, and "What was sent": the
 * prompt, the settings in words, the references, and the exact request and answer.
 */
export function LabRunView({ run, onUseAsReference }: LabRunViewProps) {
  const [added, setAdded] = useState<number | null>(null);
  const params = run.params;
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
    <Stack gap="md">
      {run.status === "running" && (
        <Text size="sm" c="dimmed">
          {run.phase ?? "Waiting to start"}. It takes a few minutes and updates by itself; you can
          close this and leave the page.
          {run.job_id !== null && (
            <>
              {" "}
              Its job is on the{" "}
              <Anchor component={Link} to="/activity?status=running&status=queued" size="sm">
                Activity page
              </Anchor>
              .
            </>
          )}
        </Text>
      )}
      {run.error && (
        <Alert color="red" title={run.engine === "qwen" ? "The image was not made" : "The call did not give an image"}>
          <Text size="sm" style={{ wordBreak: "break-word" }}>
            {run.error}
          </Text>
        </Alert>
      )}

      {run.images.length > 0 && (
        <SimpleGrid cols={{ base: 1, sm: Math.min(run.images.length, 2) }} spacing="md">
          {run.images.map((image, index) => (
            <Stack key={image.id} gap={4}>
              <ImageThumb
                src={image.url}
                alt={resultAlt(image, run.id)}
                ratio={ratioOf(image.width, image.height, "1:1")}
                maxHeight={620}
                gallery={resultGallery}
                galleryIndex={index}
              />
              <Group gap="xs" justify="space-between" wrap="nowrap">
                <Text size="xs" c="dimmed">
                  {image.width} x {image.height} · {formatBytes(image.size_bytes)}
                </Text>
                <Group gap="xs" wrap="nowrap">
                  {onUseAsReference && (
                    <Button
                      size="compact-xs"
                      variant="default"
                      onClick={() => {
                        onUseAsReference(image);
                        setAdded(image.id);
                      }}
                    >
                      {added === image.id ? "Added to the form" : "Use as reference"}
                    </Button>
                  )}
                  <Button
                    size="compact-xs"
                    variant="default"
                    component="a"
                    href={image.url}
                    download={imageFileName(run.id, image)}
                    leftSection={<Icons.download size={ICON_SIZE.inline} />}
                  >
                    Download
                  </Button>
                </Group>
              </Group>
            </Stack>
          ))}
        </SimpleGrid>
      )}
      {run.status === "succeeded" && run.references.length > 0 && run.images.length > 0 && (
        <Text size="xs" c="dimmed">
          Compare the result with the {run.references.length === 1 ? "reference" : "references"} below:
          an API that ignores them still answers 200.
        </Text>
      )}

      <WhatWasSent
        prompt={run.prompt}
        items={[
          { label: "Model", value: engineText(run) },
          { label: "Model name", value: run.model, mono: true },
          run.engine === "seedream" ? { label: "Mode", value: MODE_LABELS[run.mode] } : null,
          { label: run.engine === "qwen" ? "Shape" : "Size", value: shapeText(run) },
          { label: "Seed", value: typeof params.seed === "number" ? String(params.seed) : run.engine === "qwen" ? "random" : "not sent" },
          run.engine === "qwen" && typeof params.steps === "number" ? { label: "Steps", value: String(params.steps) } : null,
          run.engine === "seedream"
            ? {
                label: "Watermark",
                value: params.watermark === true ? "on" : params.watermark === false ? "off" : "not sent",
              }
            : null,
          typeof params.sequential_max_images === "number"
            ? { label: "Image set", value: `up to ${params.sequential_max_images}` }
            : null,
          { label: "Time", value: run.seconds !== null ? formatSeconds(run.seconds) : null },
          { label: "Cost", value: costLine(run) },
          run.engine === "seedream"
            ? { label: "Answer", value: run.http_status !== null ? `HTTP ${run.http_status}` : "no answer" }
            : null,
          { label: "Endpoint", value: run.endpoint, mono: true },
          { label: "Sent", value: run.request_bytes !== null ? formatBytes(run.request_bytes) : null },
        ].filter((item) => item !== null)}
        raw={[
          { label: "Usage", value: run.usage },
          { label: "The request (images replaced by their sizes)", value: run.request },
          { label: "The answer (images replaced by their sizes)", value: run.response },
        ]}
      >
        {run.references.length > 0 && (
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              References sent ({run.references.length})
            </Text>
            <SimpleGrid cols={5} spacing="xs">
              {run.references.map((reference, index) => (
                <Stack key={`${reference.source}-${reference.id}-${index}`} gap={2}>
                  {reference.url ? (
                    <ImageThumb src={reference.url} alt={`Reference ${index + 1}`} ratio="1:1" gallery={referenceGallery} />
                  ) : (
                    <Text size="xs" c="dimmed">
                      Deleted
                    </Text>
                  )}
                  <Text size="xs" c="dimmed">
                    image {index + 1} · {reference.source === "lab" ? `lab ${reference.id}` : `frame ${reference.id}`}
                  </Text>
                </Stack>
              ))}
            </SimpleGrid>
          </Stack>
        )}
      </WhatWasSent>
    </Stack>
  );
}
