import { useEffect, useEffectEvent, useRef, useState, type DragEvent, type ReactNode } from "react";

import { useLabUpload } from "../../api/imageLab";
import { useAddThumbnailUpload } from "../../api/thumbnails";
import { notify } from "../../ui/notify";
import { ACCEPT } from "../imageLab/ReferenceTray";
import { ThumbnailUploadModal, type CropSource } from "./ThumbnailUploadModal";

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

export type OwnPicture = {
  /** Opens the file chooser. */
  choose: () => void;
  /** Takes a dropped file. */
  onDrop: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: () => void;
  dragging: boolean;
  uploading: boolean;
  /** Why the last file was not taken ("That is not a picture…"), or null. */
  note: string | null;
  /** The hidden file input and the crop window; render it once. */
  element: ReactNode;
  targetWidth: number;
  targetHeight: number;
};

/**
 * Brings a picture of the owner's own as the thumbnail: choose a file, drop it, or paste it
 * (Cmd+V) anywhere on the page outside a text field. The picture is stored, the owner places the
 * crop (`ThumbnailUploadModal`), and the app makes it the thumbnail's size and puts it in use. No
 * GPU work and nothing paid. One per page: the paste listener belongs to it.
 */
export function useOwnPicture(projectId: number, targetWidth: number, targetHeight: number): OwnPicture {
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

  const element = (
    <>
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
    </>
  );

  return {
    choose: () => fileInput.current?.click(),
    onDrop: (event) => {
      event.preventDefault();
      setDragging(false);
      void receive(firstImage(event.dataTransfer.files));
    },
    onDragOver: (event) => {
      // Without this the browser would not allow a drop.
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    dragging,
    uploading: upload.isPending,
    note,
    element,
    targetWidth,
    targetHeight,
  };
}
