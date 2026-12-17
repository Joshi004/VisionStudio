import { Loader, Text, UnstyledButton } from "@mantine/core";

import { LAB_UPLOAD_MAX_MB } from "../../api/imageLab";
import { ICON_SIZE, Icons } from "../../ui/icons";
import type { OwnPicture } from "./useOwnPicture";
import classes from "./finish.module.css";

/**
 * The gallery's last tile: a place to drop, paste or choose a picture of the owner's own. It has
 * the thumbnail's shape, so it reads as one more picture in the grid.
 */
export function OwnPictureTile({ own }: { own: OwnPicture }) {
  return (
    <div className={classes.ownTile}>
      <UnstyledButton
        className={classes.ownDrop}
        data-dragging={own.dragging || undefined}
        data-portrait={own.targetHeight > own.targetWidth || undefined}
        onClick={own.choose}
        onDrop={own.onDrop}
        onDragOver={own.onDragOver}
        onDragLeave={own.onDragLeave}
        aria-label="Use your own picture: choose a file, drop it here, or paste it"
      >
        {own.uploading ? <Loader size="sm" /> : <Icons.upload size={ICON_SIZE.header} />}
        <Text size="sm" fw={500}>
          Use your own picture
        </Text>
        <Text size="xs" c="dimmed" ta="center">
          Choose, drop or paste (Cmd+V). Made {own.targetWidth} × {own.targetHeight}; you place the crop.
          PNG, JPEG or WebP, up to {LAB_UPLOAD_MAX_MB} MB.
        </Text>
      </UnstyledButton>
      {own.note && (
        <Text size="xs" c="orange">
          {own.note}
        </Text>
      )}
    </div>
  );
}
