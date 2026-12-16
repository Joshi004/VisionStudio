import { askConfirm } from "../common/confirm";

type OwnFile = {
  kind: string | null;
  credit: string | null;
  /** The marked words the file is shown over. */
  markText: string | null;
};

const MARK_TEXT_CHARS = 60;

function kindWord(kind: string | null): string {
  return kind === "image" ? "photo" : kind === "video" ? "video" : "file";
}

/**
 * Asks before one of the owner's own footage files is taken off its mark (UX-001). The file
 * leaves the mark and the video, and the app offers no way to bring it back: it has to be added
 * again. The question names the file by its kind, its credit and the words it is shown over.
 */
export function confirmDeleteOwnFootage(file: OwnFile): Promise<boolean> {
  const kind = kindWord(file.kind);
  const credit = file.credit ? `, credited to "${file.credit}",` : "";
  const mark =
    file.markText === null
      ? "this mark"
      : `the mark "${
          file.markText.length > MARK_TEXT_CHARS
            ? `${file.markText.slice(0, MARK_TEXT_CHARS).trimEnd()}…`
            : file.markText
        }"`;
  return askConfirm({
    title: `Delete your ${kind}?`,
    body: `Your ${kind}${credit} comes off ${mark} and out of the video. To use it again, add the file again.`,
    confirmLabel: "Delete file",
    destructive: true,
  });
}
