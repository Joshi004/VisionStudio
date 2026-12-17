import { useState } from "react";
import { Button, Group, Menu, Modal, SegmentedControl, Stack, Text, TextInput } from "@mantine/core";

import { isJobActive } from "../../api/polling";
import {
  useDrawThumbnail,
  useSetThumbnailCrop,
  useSetThumbnailHeadline,
  type Thumbnail,
} from "../../api/thumbnails";
import { confirmThen } from "../../ui/confirmAction";
import { IconAction } from "../../ui/IconAction";
import { ICON_SIZE, Icons } from "../../ui/icons";
import { ImageThumb, ratioOf, type LightboxItem } from "../../ui/media";
import { BulkActionBar, SelectionCheckbox, selectableRowProps, useSelection, type SelectionOf } from "../../ui/selection";
import { StatusBadge } from "../../ui/StatusBadge";
import { reasonsDetail } from "./renderModel";
import { OwnPictureTile } from "./ThumbnailOwnPicture";
import type { OwnPicture } from "./useOwnPicture";
import { useThumbnailChoice, type ThumbnailChoice as Choice } from "./useThumbnailChoice";
import { ThumbnailUploadModal } from "./ThumbnailUploadModal";
import classes from "./finish.module.css";

/** The most pictures compared side by side. */
const MAX_COMPARE = 4;
/** The longest headline the app draws (the backend's limit). */
const HEADLINE_MAX_CHARS = 40;

/** The file name a download is saved under: the stored file's own extension (PNG or JPEG). */
function downloadName(thumbnail: Thumbnail): string {
  const ext = thumbnail.url?.match(/\.(\w+)$/)?.[1] ?? "png";
  return `thumbnail-${thumbnail.id}.${ext}`;
}

/** Changes the headline the app draws on a picture. Drawing it again is local and free. */
function HeadlineModal({
  projectId,
  thumbnail,
  onClose,
}: {
  projectId: number;
  thumbnail: Thumbnail;
  onClose: () => void;
}) {
  const setHeadline = useSetThumbnailHeadline(projectId);
  const [headline, setText] = useState(thumbnail.headline);
  const trimmed = headline.trim();
  const unchanged = trimmed === thumbnail.headline;
  const save = () =>
    setHeadline.mutate({ thumbnailId: thumbnail.id, headline: trimmed }, { onSuccess: onClose });
  return (
    <Modal opened onClose={onClose} title="Edit the headline">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!unchanged && trimmed !== "") save();
        }}
      >
        <Stack gap="sm">
          <TextInput
            label="Headline"
            description="The app draws it on the picture again. Nothing is paid."
            maxLength={HEADLINE_MAX_CHARS}
            value={headline}
            data-autofocus
            onChange={(event) => setText(event.currentTarget.value)}
            error={trimmed === "" ? "The headline cannot be empty." : undefined}
          />
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={setHeadline.isPending} disabled={unchanged || trimmed === ""}>
              Save headline
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

type TileProps = {
  projectId: number;
  thumbnail: Thumbnail;
  label: string;
  lightbox: readonly LightboxItem[];
  lightboxIndex: number;
  selection: SelectionOf<number>;
  choice: Choice;
};

/**
 * One picture of the gallery: the picture (it opens the Lightbox), what it is, whether it is in
 * use or out of date, **Use this**, and the rest behind ⋯ (headline, regenerate, crop, download).
 * A picture still being drawn, or one that failed, keeps its place in the grid.
 */
function ThumbnailTile({ projectId, thumbnail, label, lightbox, lightboxIndex, selection, choice }: TileProps) {
  const makeAgain = useDrawThumbnail(projectId);
  const setCrop = useSetThumbnailCrop(projectId);
  const [editing, setEditing] = useState<"headline" | "crop" | null>(null);
  const uploaded = thumbnail.origin === "upload";
  const active = isJobActive(thumbnail.job);
  const hasPicture = thumbnail.has_picture && thumbnail.url !== null;
  const ratio = ratioOf(thumbnail.width, thumbnail.height);
  const ideaId = thumbnail.idea_id;
  const regenerate = () =>
    ideaId !== null &&
    confirmThen(
      {
        title: "Regenerate this picture?",
        body: "The same prompt is drawn again on the remote server. This picture stays.",
        cost: { remoteJobs: 1, remoteUnit: "picture" },
        confirmLabel: "Regenerate",
      },
      () => makeAgain.mutate({ ideaId, promptId: thumbnail.prompt_id }),
    );

  return (
    <div
      {...selectableRowProps(selection, thumbnail.id, { variant: "card", className: classes.thumbTile })}
      data-chosen={thumbnail.chosen || undefined}
    >
      {hasPicture && <SelectionCheckbox selection={selection} itemKey={thumbnail.id} label={label} overlay />}
      <div className={classes.thumbFrame}>
        {hasPicture && thumbnail.url ? (
          <ImageThumb
            src={thumbnail.url}
            alt={thumbnail.headline || label}
            ratio={ratio}
            gallery={lightbox}
            galleryIndex={lightboxIndex}
          />
        ) : (
          <div className={classes.thumbPending} data-portrait={ratio === "9:16" || undefined}>
            {active ? (
              <StatusBadge status="running" label="Being drawn" />
            ) : thumbnail.error ? (
              <StatusBadge status="failed" label="No picture was made" detail={thumbnail.error} />
            ) : (
              <StatusBadge status="queued" />
            )}
          </div>
        )}
      </div>
      <div className={classes.thumbBody}>
        <div className={classes.thumbLabel}>
          <Text size="sm" fw={500} truncate title={label}>
            {label}
          </Text>
          {thumbnail.reasons.length > 0 && (
            <StatusBadge status="out_of_date" detail={reasonsDetail(thumbnail.reasons)} />
          )}
        </div>
        {thumbnail.headline && (
          <Text size="xs" c="dimmed" truncate title={thumbnail.headline}>
            “{thumbnail.headline}”
          </Text>
        )}
        <Group gap={6} wrap="nowrap" mt={4}>
          {thumbnail.chosen ? (
            <StatusBadge status="in_use" />
          ) : (
            hasPicture && (
              <Button
                size="xs"
                variant="default"
                leftSection={<Icons.useThis size={ICON_SIZE.inline} />}
                loading={choice.pendingId === thumbnail.id}
                onClick={() => choice.use(thumbnail)}
              >
                Use this
              </Button>
            )
          )}
          <Menu position="bottom-end" shadow="md" withinPortal>
            <Menu.Target>
              <IconAction icon={Icons.moreActions} label={`More for ${label}`} size="sm" ml="auto" />
            </Menu.Target>
            <Menu.Dropdown>
              {hasPicture && (
                <Menu.Item leftSection={<Icons.edit size={ICON_SIZE.inline} />} onClick={() => setEditing("headline")}>
                  Edit the headline…
                </Menu.Item>
              )}
              {!active && ideaId !== null && (
                <Menu.Item
                  leftSection={<Icons.regenerate size={ICON_SIZE.inline} />}
                  rightSection={<Icons.remoteServer size={ICON_SIZE.inline} />}
                  onClick={regenerate}
                >
                  Regenerate the picture…
                </Menu.Item>
              )}
              {uploaded && thumbnail.source && (
                <Menu.Item leftSection={<Icons.edit size={ICON_SIZE.inline} />} onClick={() => setEditing("crop")}>
                  Adjust the crop…
                </Menu.Item>
              )}
              {hasPicture && thumbnail.url && (
                <Menu.Item
                  component="a"
                  href={thumbnail.url}
                  download={downloadName(thumbnail)}
                  leftSection={<Icons.download size={ICON_SIZE.inline} />}
                >
                  Download{thumbnail.width && thumbnail.height ? ` (${thumbnail.width} × ${thumbnail.height})` : ""}
                </Menu.Item>
              )}
              {thumbnail.chosen && (
                <Menu.Item leftSection={<Icons.remove size={ICON_SIZE.inline} />} onClick={() => choice.stop(thumbnail)}>
                  Stop using this
                </Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
        </Group>
      </div>

      {editing === "headline" && (
        <HeadlineModal projectId={projectId} thumbnail={thumbnail} onClose={() => setEditing(null)} />
      )}
      {editing === "crop" && thumbnail.source && thumbnail.width && thumbnail.height && (
        <ThumbnailUploadModal
          source={thumbnail.source}
          targetWidth={thumbnail.width}
          targetHeight={thumbnail.height}
          initial={{ cropX: thumbnail.crop_x, cropY: thumbnail.crop_y }}
          title="Adjust the crop"
          confirmLabel="Save crop"
          pending={setCrop.isPending}
          onClose={() => setEditing(null)}
          onConfirm={(crop) =>
            setCrop.mutate({ thumbnailId: thumbnail.id, ...crop }, { onSuccess: () => setEditing(null) })
          }
        />
      )}
    </div>
  );
}

type CompareSize = "large" | "home" | "next";
const COMPARE_WIDTH: Record<CompareSize, number | null> = { large: null, home: 320, next: 168 };

/**
 * Two to four pictures side by side, at one size: large, or as small as YouTube shows them, where
 * a headline either reads or does not. **Use this** under each.
 */
function CompareModal({
  pictures,
  labelOf,
  choice,
  onClose,
}: {
  pictures: readonly Thumbnail[];
  labelOf: (thumbnail: Thumbnail) => string;
  choice: Choice;
  onClose: () => void;
}) {
  const [size, setSize] = useState<CompareSize>("large");
  const width = COMPARE_WIDTH[size];
  return (
    <Modal opened onClose={onClose} title={`Compare ${pictures.length} pictures`} size="min(1240px, 94vw)">
      <Stack gap="md">
        <SegmentedControl
          value={size}
          onChange={(value) => setSize(value as CompareSize)}
          data={[
            { value: "large", label: "Large" },
            { value: "home", label: "Home and search (320 px)" },
            { value: "next", label: "Up next (168 px)" },
          ]}
          w="fit-content"
        />
        <div className={classes.compareRow} style={{ ["--compare-cols" as string]: pictures.length }}>
          {pictures.map((picture) => (
            <figure key={picture.id} className={classes.compareItem} style={width !== null ? { width } : undefined}>
              {picture.url && (
                <img
                  src={picture.url}
                  alt={picture.headline || labelOf(picture)}
                  className={classes.comparePicture}
                />
              )}
              <figcaption className={classes.compareCaption}>
                <Text size="sm" fw={500}>
                  {labelOf(picture)}
                </Text>
                {picture.chosen ? (
                  <StatusBadge status="in_use" />
                ) : (
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<Icons.useThis size={ICON_SIZE.inline} />}
                    loading={choice.pendingId === picture.id}
                    onClick={() => choice.use(picture)}
                  >
                    Use this
                  </Button>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      </Stack>
    </Modal>
  );
}

type ThumbnailGalleryProps = {
  projectId: number;
  /** The pictures, in the order shown. */
  pictures: readonly Thumbnail[];
  /** What a picture is called: "Idea 3", "Idea 3 · prompt 2", "Your picture". */
  labelOf: (thumbnail: Thumbnail) => string;
  /** The owner's own picture: the drop tile at the end of the grid. */
  own?: OwnPicture;
};

/**
 * The thumbnail pictures as a gallery (UX-023): every picture at the same size, the one in use
 * marked; a picture opens in the Lightbox, which steps through them all; ticking two to four
 * compares them side by side; **Use this** puts one in use, with Undo.
 */
export function ThumbnailGallery({ projectId, pictures, labelOf, own }: ThumbnailGalleryProps) {
  const chosenId = pictures.find((picture) => picture.chosen)?.id ?? null;
  const choice = useThumbnailChoice(projectId, chosenId);
  const withPicture = pictures.filter((picture) => picture.has_picture && picture.url !== null);
  const selection = useSelection<number>({
    orderedKeys: withPicture.map((picture) => picture.id),
    knownKeys: withPicture.map((picture) => picture.id),
  });
  const [comparing, setComparing] = useState(false);
  const lightbox: LightboxItem[] = withPicture.map((picture) => ({
    src: picture.url ?? "",
    alt: picture.headline || labelOf(picture),
    title: labelOf(picture),
    caption: picture.headline || undefined,
    width: picture.width,
    height: picture.height,
  }));
  const compared = withPicture.filter((picture) => selection.has(picture.id));

  return (
    <Stack gap="sm">
      {selection.active && (
        <BulkActionBar
          selection={selection}
          actions={[
            {
              id: "compare",
              label: `Compare ${selection.count}`,
              icon: Icons.compare,
              onRun: () => setComparing(true),
              disabledReason:
                selection.count < 2
                  ? "Tick a second picture to compare."
                  : selection.count > MAX_COMPARE
                    ? `Compare up to ${MAX_COMPARE} pictures at a time.`
                    : null,
            },
          ]}
        />
      )}
      <div className={classes.thumbGrid}>
        {pictures.map((picture) => (
          <ThumbnailTile
            key={picture.id}
            projectId={projectId}
            thumbnail={picture}
            label={labelOf(picture)}
            lightbox={lightbox}
            lightboxIndex={Math.max(0, withPicture.findIndex((item) => item.id === picture.id))}
            selection={selection}
            choice={choice}
          />
        ))}
        {own && <OwnPictureTile own={own} />}
      </div>
      {comparing && compared.length >= 2 && (
        <CompareModal
          pictures={compared.slice(0, MAX_COMPARE)}
          labelOf={labelOf}
          choice={choice}
          onClose={() => setComparing(false)}
        />
      )}
    </Stack>
  );
}
