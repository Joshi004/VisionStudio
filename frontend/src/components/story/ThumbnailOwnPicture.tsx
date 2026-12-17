import { useEffect, useEffectEvent, useRef, useState, type DragEvent } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";

import { LAB_UPLOAD_MAX_MB, useLabUpload } from "../../api/imageLab";
import { useAddThumbnailUpload } from "../../api/thumbnails";
import { notify } from "../../ui/notify";
import { tokens } from "../../ui/theme";
import { ACCEPT } from "../imageLab/ReferenceTray";
import { ThumbnailUploadModal, type CropSource } from "./ThumbnailUploadModal";

type ThumbnailOwnPictureProps = {
  projectId: number;
  /** The finished thumbnail's size. */
  targetWidth: number;
  targetHeight: number;
};

/** Whether a paste lands in a field where text is typed (then the page leaves it alone). */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** The first image among the files, or null. */
function firstImage(files: FileList | null | undefined): File | null {
  return Array.from(files ?? []).find((file) => file.type.startsWith("image/")) ?? null;
}

/**
 * Brings a picture of the owner's own as a thumbnail: choose a file, drop it on the box, or
 * paste it (Cmd+V) anywhere on the page outside a text field. The picture is stored, the owner
 * places the crop (`ThumbnailUploadModal`), and the app makes it the thumbnail's size and puts it
 * in use. No GPU work and nothing paid.
 */
export function ThumbnailOwnPicture({
  projectId,
  targetWidth,
  targetHeight,
}: ThumbnailOwnPictureProps) {
  const upload = useLabUpload();
  const add = useAddThumbnailUpload(projectId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [placing, setPlacing] = useState<(CropSource & { imageId: number }) | null>(null);

  async function receive(file: File | null) {
    setNote(null);
    if (file === null) {
      setNote("That is not a picture. Use a PNG, JPEG or WebP image.");
      return;
    }
    try {
      const image = await upload.mutateAsync(file);
      setPlacing({ imageId: image.id, url: image.url, width: image.width, height: image.height });
    } catch {
      // The failure is an error toast.
    }
  }

  // Paste works anywhere on the page, so a screenshot can go straight in.
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (isTyping(event.target)) return;
    const image = firstImage(event.clipboardData?.files);
    if (image === null) return;
    event.preventDefault();
    void receive(image);
  });
  useEffect(() => {
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void receive(firstImage(event.dataTransfer.files));
  }

  return (
    <Stack gap={4}>
      <div
        role="group"
        aria-label="Your own picture. Drop it here, or paste it."
        onDrop={onDrop}
        onDragOver={(event) => {
          // Without this the browser would not allow a drop.
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        style={{
          border: `2px dashed ${dragging ? tokens.brand : tokens.borderStrong}`,
          borderRadius: 8,
          padding: 12,
          background: dragging ? "var(--mantine-color-iris-light)" : undefined,
        }}
      >
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Stack gap={0}>
            <Text size="sm" fw={600}>
              Use your own picture
            </Text>
            <Text size="xs" c="dimmed">
              Choose a file, drop it here or paste it (Cmd+V). It is made {targetWidth} x{" "}
              {targetHeight} for you; you choose what is kept. PNG, JPEG or WebP, up to{" "}
              {LAB_UPLOAD_MAX_MB} MB.
            </Text>
          </Stack>
          <Button
            variant="default"
            loading={upload.isPending}
            onClick={() => fileInput.current?.click()}
          >
            Upload
          </Button>
        </Group>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(event) => {
            const file = firstImage(event.currentTarget.files);
            event.currentTarget.value = "";
            void receive(file);
          }}
        />
      </div>
      {note && (
        <Text size="xs" c="orange">
          {note}
        </Text>
      )}

      {placing && (
        <ThumbnailUploadModal
          source={placing}
          targetWidth={targetWidth}
          targetHeight={targetHeight}
          title="Place your thumbnail"
          confirmLabel="Use this thumbnail"
          pending={add.isPending}
          onClose={() => setPlacing(null)}
          onConfirm={(crop) =>
            add.mutate(
              { imageId: placing.imageId, ...crop },
              {
                onSuccess: () => {
                  setPlacing(null);
                  notify.success("Your picture is now the thumbnail in use.");
                },
              },
            )
          }
        />
      )}
    </Stack>
  );
}
