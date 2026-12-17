import { useState } from "react";
import {
  Alert,
  Button,
  Group,
  List,
  Loader,
  Paper,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";

import { isJobActive } from "../../api/polling";
import {
  useChooseThumbnail,
  useDrawThumbnail,
  useSetThumbnailCrop,
  useSetThumbnailHeadline,
  type Thumbnail,
} from "../../api/thumbnails";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { CostIcon } from "../../ui/CostLine";
import { confirmThen } from "../../ui/confirmAction";
import { StatusBadge } from "../../ui/status";
import { ImageThumb, ratioOf } from "../../ui/media";
import { ThumbnailUploadModal } from "./ThumbnailUploadModal";

type ThumbnailCardProps = {
  projectId: number;
  thumbnail: Thumbnail;
  /** What the card is called; "Thumbnail" when not given. */
  label?: string;
};

/** The file name a download is saved under: the stored file's own extension (PNG or JPEG). */
function downloadName(thumbnail: Thumbnail): string {
  const ext = thumbnail.url?.match(/\.(\w+)$/)?.[1] ?? "png";
  return `thumbnail-${thumbnail.id}.${ext}`;
}

/**
 * One picture with its headline, a way to change the headline, choose it, draw it again from the
 * same prompt and download it. Used in each idea's card and for the chosen thumbnail. A picture
 * the owner uploaded is called "Your picture"; it has no prompt to draw again, and its crop can
 * be moved instead.
 */
export function ThumbnailCard({
  projectId,
  thumbnail,
  label,
}: ThumbnailCardProps) {
  const setHeadline = useSetThumbnailHeadline(projectId);
  const choose = useChooseThumbnail(projectId);
  const makeAgain = useDrawThumbnail(projectId);
  const setCrop = useSetThumbnailCrop(projectId);
  const [cropping, setCropping] = useState(false);
  const uploaded = thumbnail.origin === "upload";
  const title = label ?? (uploaded ? "Your picture" : "Thumbnail");
  const ideaId = thumbnail.idea_id;
  const [headline, setHeadlineText] = useState(thumbnail.headline);
  const active = isJobActive(thumbnail.job);
  const headlineChanged = headline.trim() !== thumbnail.headline;

  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Group justify="space-between">
          <Text size="sm" fw={500}>
            {title}
          </Text>
          <Group gap={4}>
            {thumbnail.chosen && <StatusBadge status="in_use" />}
            {thumbnail.reasons.length > 0 && <StatusBadge status="out_of_date" />}
          </Group>
        </Group>

        {thumbnail.has_picture && thumbnail.url ? (
          <ImageThumb
            src={thumbnail.url}
            alt={thumbnail.headline}
            title={title}
            caption={thumbnail.headline}
            ratio={ratioOf(thumbnail.width, thumbnail.height)}
          />
        ) : (
          <Stack align="center" justify="center" gap="xs" py="xl">
            {active && <Loader size="sm" />}
            {thumbnail.job && thumbnail.job.status !== "succeeded" && (
              <JobStatusBadge job={thumbnail.job} />
            )}
            {!active && thumbnail.error && (
              <Alert color="red" title="No picture was made">
                {thumbnail.error}
              </Alert>
            )}
          </Stack>
        )}

        {thumbnail.reasons.length > 0 && (
          <List size="xs" c="dimmed">
            {thumbnail.reasons.map((reason) => (
              <List.Item key={reason}>{reason}</List.Item>
            ))}
          </List>
        )}

        {thumbnail.has_picture && (
          <>
            <Group align="flex-end" wrap="nowrap">
              <TextInput
                label="Headline"
                style={{ flex: 1 }}
                maxLength={40}
                value={headline}
                onChange={(event) => setHeadlineText(event.currentTarget.value)}
              />
              <Button
                variant="default"
                onClick={() =>
                  setHeadline.mutate({
                    thumbnailId: thumbnail.id,
                    headline: headline.trim(),
                  })
                }
                loading={setHeadline.isPending}
                disabled={!headlineChanged || headline.trim() === ""}
                title="Draws the picture again with this headline"
              >
                Regenerate
              </Button>
            </Group>
          </>
        )}

        <Group gap="xs">
          {thumbnail.has_picture && (
            <Button
              variant={thumbnail.chosen ? "light" : "filled"}
              onClick={() =>
                choose.mutate({
                  thumbnailId: thumbnail.id,
                  chosen: !thumbnail.chosen,
                })
              }
              loading={choose.isPending}
            >
              {thumbnail.chosen ? "Stop using this" : "Use this"}
            </Button>
          )}
          {!active && ideaId !== null && (
            <Button
              variant="default"
              onClick={() =>
                confirmThen(
                  {
                    title: "Regenerate this picture?",
                    body: "The same prompt is drawn again on the remote server. This picture stays.",
                    cost: { remoteJobs: 1, remoteUnit: "picture" },
                    confirmLabel: "Regenerate",
                  },
                  () => makeAgain.mutate({ ideaId, promptId: thumbnail.prompt_id }),
                )
              }
              rightSection={<CostIcon cost={{ remoteJobs: 1, remoteUnit: "picture" }} />}
              loading={makeAgain.isPending}
            >
              Regenerate
            </Button>
          )}
          {uploaded && thumbnail.source && (
            <Button variant="default" onClick={() => setCropping(true)}>
              Adjust crop
            </Button>
          )}
          {thumbnail.has_picture && thumbnail.url && (
            <Button
              component="a"
              href={thumbnail.url}
              download={downloadName(thumbnail)}
              variant="default"
            >
              Download
            </Button>
          )}
          {thumbnail.has_picture && thumbnail.width && thumbnail.height && (
            <Text size="xs" c="dimmed">
              {thumbnail.width} x {thumbnail.height}
            </Text>
          )}
        </Group>
      </Stack>

      {cropping && thumbnail.source && thumbnail.width && thumbnail.height && (
        <ThumbnailUploadModal
          source={thumbnail.source}
          targetWidth={thumbnail.width}
          targetHeight={thumbnail.height}
          initial={{ cropX: thumbnail.crop_x, cropY: thumbnail.crop_y }}
          title="Adjust the crop"
          confirmLabel="Save crop"
          pending={setCrop.isPending}
          onClose={() => setCropping(false)}
          onConfirm={(crop) =>
            setCrop.mutate(
              { thumbnailId: thumbnail.id, ...crop },
              { onSuccess: () => setCropping(false) },
            )
          }
        />
      )}
    </Paper>
  );
}
