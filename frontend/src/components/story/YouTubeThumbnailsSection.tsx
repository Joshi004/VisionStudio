import { Alert, Button, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import { isThumbnailWorkActive, useThumbnails } from "../../api/thumbnails";
import type { YouTubeThumbnail } from "../../api/youtube";
import { stepPath } from "../board/boardSteps";
import { Disclosure } from "../../ui/Disclosure";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { SkeletonCards } from "../../ui/Skeletons";
import { OutOfDateNotice } from "../../ui/step";
import { ThumbnailGallery } from "./ThumbnailGallery";
import { InUseThumbnail } from "./ThumbnailSizes";
import { galleryPictures, pictureLabeler } from "./thumbnailModel";
import { useOwnPicture } from "./useOwnPicture";

type YouTubeThumbnailsSectionProps = {
  projectId: number;
  /** The chosen thumbnail and whether it is current for the render being published. */
  thumbnail: YouTubeThumbnail;
  /** The draft's title and the render's length, for the preview at YouTube's sizes. */
  title: string | null;
  durationS: number | null;
  channel: string | null;
};

/**
 * The Thumbnail step of the publish flow (UX-023): the picture in use at YouTube's sizes, next to
 * the draft's title and the channel; the other pictures folded underneath, where **Use this**
 * changes it or a picture of the owner's own replaces it. Ideas and prompts are written in the
 * Thumbnail step. Upload waits until every picture being made is finished (the checklist says so).
 */
export function YouTubeThumbnailsSection({ projectId, thumbnail, title, durationS, channel }: YouTubeThumbnailsSectionProps) {
  const { data } = useThumbnails(projectId);
  const own = useOwnPicture(projectId, data?.width ?? 1280, data?.height ?? 720);
  const busy = data !== undefined && isThumbnailWorkActive(data);
  const chosen = data?.thumbnails.find((picture) => picture.chosen) ?? null;
  const labelOf = pictureLabeler(data?.ideas ?? []);
  const pictures = data ? galleryPictures(data, false) : [];

  return (
    <Stack gap="sm">
      {own.element}
      {thumbnail.status === "out_of_date" && (
        <OutOfDateNotice
          size="item"
          message="The thumbnail in use is out of date."
          hint="You can still use it, or use another."
          reasons={thumbnail.reasons}
        />
      )}
      {thumbnail.error !== null && (
        <Alert color="red" title="The last thumbnail attempt failed">
          {thumbnail.error}
        </Alert>
      )}
      {busy && (
        <Text size="sm" c="dimmed">
          Thumbnails are being made now. The first picture to finish is put in use unless you use another.
        </Text>
      )}
      {data === undefined ? (
        <SkeletonCards count={1} cols={2} mediaRatio={16 / 9} lines={1} />
      ) : (
        <InUseThumbnail
          picture={chosen}
          label={chosen ? labelOf(chosen) : ""}
          title={title}
          durationS={durationS}
          channel={channel}
        />
      )}
      {data !== undefined && (
        <Disclosure
          label={chosen ? "Use another picture" : "Pictures"}
          count={pictures.length}
          defaultOpened={chosen === null}
          // Open even with no pictures: the tile for the owner's own picture is inside.
          disabled={false}
          rightSection={
            <Button
              component={Link}
              to={stepPath(projectId, "thumbnail")}
              variant="subtle"
              size="xs"
              rightSection={<Icons.open size={ICON_SIZE.inline} />}
            >
              Ideas and prompts in Thumbnail
            </Button>
          }
        >
          <ThumbnailGallery projectId={projectId} pictures={pictures} labelOf={labelOf} own={own} />
        </Disclosure>
      )}
    </Stack>
  );
}
