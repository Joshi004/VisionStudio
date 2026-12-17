import type { ReactNode } from "react";
import { Stack, Text } from "@mantine/core";

import { tokens } from "../../ui/theme";
import { PromptHoverCard } from "./PromptHoverCard";
import { pictureLabel } from "./referencePictureFormat";
import type { PictureLike } from "./referencePictureFormat";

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
 * stage. Hovering the picture shows the prompt it was drawn from. UX-008's `ImageThumb` will
 * draw the picture itself.
 */
export function ReferencePictureCard({ picture, caption, children }: ReferencePictureCardProps) {
  const environment = picture.kind === "environment";
  const label = pictureLabel(picture);
  return (
    <Stack gap={4} w={environment ? 160 : 90}>
      {picture.url !== null ? (
        <PromptHoverCard imageId={picture.lab_image_id} block>
          <img
            src={picture.url}
            alt={label}
            loading="lazy"
            style={{
              width: "100%",
              aspectRatio: environment ? "16 / 9" : "2 / 3",
              objectFit: "cover",
              borderRadius: 4,
              display: "block",
              background: tokens.stage,
            }}
          />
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
