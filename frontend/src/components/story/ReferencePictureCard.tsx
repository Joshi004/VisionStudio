import type { ReactNode } from "react";
import { Stack, Text } from "@mantine/core";

import { PromptHoverCard } from "./PromptHoverCard";
import { pictureLabel } from "./referencePictureFormat";
import type { PictureLike } from "./referencePictureFormat";
import { ImageThumb } from "../../ui/media";

/** What the card needs of a reference picture: chosen, in the catalog, or in a request. */
export type ReferencePicture = PictureLike & { lab_image_id: number | null; url: string | null };

type ReferencePictureCardProps = {
  picture: ReferencePicture;
  /** The line under the picture. Defaults to the picture's label ("Mira: front"). */
  caption?: ReactNode;
  /** More lines or buttons under the caption. */
  children?: ReactNode;
};

/**
 * One reference picture of a shot, with its label: in the shot's references, in a generation
 * request and in the references editor. A character is shown at 2:3 and a place at 16:9, on the
 * stage, whole (`ImageThumb`, which opens the Lightbox). Hovering the picture shows the prompt it
 * was drawn from.
 */
export function ReferencePictureCard({ picture, caption, children }: ReferencePictureCardProps) {
  const environment = picture.kind === "environment";
  const label = pictureLabel(picture);
  return (
    <Stack gap={4} w={environment ? 160 : 90}>
      {picture.url !== null ? (
        <PromptHoverCard imageId={picture.lab_image_id} block>
          <ImageThumb src={picture.url} alt={label} title={label} ratio={environment ? "16:9" : "2:3"} />
        </PromptHoverCard>
      ) : (
        <Text size="xs" c="red">
          The picture no longer exists.
        </Text>
      )}
      <Text size="xs" style={{ wordBreak: "break-word" }}>
        {caption ?? label}
      </Text>
      {children}
    </Stack>
  );
}
