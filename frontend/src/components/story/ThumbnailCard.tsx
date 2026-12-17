import { useState } from "react";
import {
  Alert,
  Button,
  Group,
  Image,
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
  useSetThumbnailHeadline,
  type Thumbnail,
} from "../../api/thumbnails";
import { JobStatusBadge } from "../jobs/JobStatusBadge";
import { CostIcon } from "../../ui/CostLine";
import { confirmThen } from "../../ui/confirmAction";
import { StatusBadge } from "../../ui/status";

type ThumbnailCardProps = {
  projectId: number;
  thumbnail: Thumbnail;
  /** What the card is called; "Thumbnail" when not given. */
  label?: string;
};

/**
 * One picture with its headline, a way to change the headline, choose it, draw it again from the
 * same prompt and download it. Used in each idea's card and for the chosen thumbnail.
 */
export function ThumbnailCard({
  projectId,
  thumbnail,
  label = "Thumbnail",
}: ThumbnailCardProps) {
  const setHeadline = useSetThumbnailHeadline(projectId);
  const choose = useChooseThumbnail(projectId);
  const makeAgain = useDrawThumbnail(projectId);
  const ideaId = thumbnail.idea_id;
  const [headline, setHeadlineText] = useState(thumbnail.headline);
  const active = isJobActive(thumbnail.job);
  const headlineChanged = headline.trim() !== thumbnail.headline;
  const ratio =
    thumbnail.width && thumbnail.height
      ? thumbnail.width / thumbnail.height
      : 16 / 9;

  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Group justify="space-between">
          <Text size="sm" fw={500}>
            {label}
          </Text>
          <Group gap={4}>
            {thumbnail.chosen && <StatusBadge status="in_use" />}
            {thumbnail.reasons.length > 0 && <StatusBadge status="out_of_date" />}
          </Group>
        </Group>

        {thumbnail.has_picture && thumbnail.url ? (
          <Image
            src={thumbnail.url}
            alt={thumbnail.headline}
            radius="sm"
            style={{ aspectRatio: ratio }}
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
          {thumbnail.has_picture && thumbnail.url && (
            <Button
              component="a"
              href={thumbnail.url}
              download={`thumbnail-${thumbnail.id}.png`}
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
    </Paper>
  );
}
