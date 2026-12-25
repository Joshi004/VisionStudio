import { useChooseThumbnail, type Thumbnail } from "../../api/thumbnails";
import { notify } from "../../ui/notify";

/**
 * Use this, with Undo instead of a question (§4.12): it puts the thumbnail in use and the toast
 * puts the one before back. Stop using it the same way.
 */
export function useThumbnailChoice(projectId: number, chosenId: number | null) {
  const choose = useChooseThumbnail(projectId);
  const use = (thumbnail: Thumbnail) =>
    choose.mutate(
      { thumbnailId: thumbnail.id, chosen: true },
      {
        onSuccess: () =>
          notify.success("Thumbnail in use", {
            undo: () =>
              chosenId !== null
                ? choose.mutate({ thumbnailId: chosenId, chosen: true })
                : choose.mutate({ thumbnailId: thumbnail.id, chosen: false }),
          }),
      },
    );
  const stop = (thumbnail: Thumbnail) =>
    choose.mutate(
      { thumbnailId: thumbnail.id, chosen: false },
      {
        onSuccess: () =>
          notify.success("No thumbnail in use", {
            undo: () => choose.mutate({ thumbnailId: thumbnail.id, chosen: true }),
          }),
      },
    );
  const pendingId = choose.isPending ? (choose.variables?.thumbnailId ?? null) : null;
  return { use, stop, pendingId };
}



export type ThumbnailChoice = ReturnType<typeof useThumbnailChoice>;
