import type { GraphicSuggestion } from "../../../api/projects";
import { confirmAction } from "../../../ui/confirmAction";
import { Icons } from "../../../ui/icons";
import { runBulk, type BulkAction, type BulkNoun } from "../../../ui/selection";
import {
  canDismiss,
  canKeep,
  canRemove,
  suggestionInput,
  type MarkEntry,
} from "./markModel";
import { putGraphics, removeMark, restoreKept, setKept } from "./markRequests";
import type { StoryMarks } from "./useStoryMarks";

const MARK_NOUN: BulkNoun = ["mark", "marks"];

const KEEP_VERB = { label: "Keep", doing: "Keeping", done: "kept" };
const DISMISS_VERB = { label: "Dismiss", doing: "Dismissing", done: "dismissed" };
const REMOVE_VERB = { label: "Remove", doing: "Removing", done: "removed" };
const UNDO_VERB = { label: "Undo", doing: "Undoing", done: "undone" };

function labelOf(entry: MarkEntry): string {
  const words = entry.text.length > 60 ? `${entry.text.slice(0, 57)}…` : entry.text;
  return `“${words}”`;
}

/** The marks an action skips because their layer is being suggested now. */
function free(marks: StoryMarks, entry: MarkEntry): boolean {
  return !marks.locked[entry.layer];
}

/**
 * The bulk bar's actions on the selected marks (§4.10, UX-024): **Keep** and **Dismiss** for
 * suggestions, with Undo (each goes back to where it was: undecided, kept or dismissed), and
 * **Remove…** for the owner's own marks, which asks first and has no undo. Each loops over the
 * per-mark requests (D-8) and marks only the rows it changes as pending.
 */
export function markBulkActions(
  marks: StoryMarks,
  selected: readonly MarkEntry[],
  onRemoved: (keys: string[]) => void,
): BulkAction[] {
  const { projectId } = marks;
  const keepable = selected.filter((entry) => canKeep(entry) && free(marks, entry));
  const dismissable = selected.filter((entry) => canDismiss(entry) && free(marks, entry));
  const removable = selected.filter((entry) => canRemove(entry) && free(marks, entry));
  const anyLocked = selected.some((entry) => !free(marks, entry));
  const lockedNote = anyLocked ? " or are in a layer being suggested now" : "";

  function run(
    verb: typeof KEEP_VERB,
    items: MarkEntry[],
    request: (entry: MarkEntry) => Promise<unknown>,
    options: { undo?: (entry: MarkEntry) => Promise<unknown>; onDone?: (keys: string[]) => void },
  ) {
    const keys = items.map((entry) => entry.key);
    const undo = options.undo;
    marks.setManyPending(keys, true);
    void runBulk({
      verb,
      noun: MARK_NOUN,
      items,
      keyOf: (entry) => entry.key,
      labelOf,
      run: request,
      // Each layer is one versioned list on the server: two writes at once would race for the
      // same version, so every bulk change (and its undo) goes one mark at a time.
      concurrency: 1,
      // The undo run shares onSettled, so the lists load again once, when it has ended.
      undo: undo
        ? {
            verb: UNDO_VERB,
            run: (entry) => {
              marks.setManyPending([entry.key], true);
              return undo(entry);
            },
          }
        : undefined,
      onSettled: (outcomes) => {
        marks.setManyPending(keys, false);
        void marks.refresh();
        options.onDone?.(outcomes.filter((outcome) => outcome.status === "done").map((outcome) => outcome.key));
      },
    });
  }

  /**
   * The owner's graphics are one list, saved whole: each removal sends the list without that
   * graphic, so the removals go one at a time and each starts from the list the last one saved.
   */
  let graphics: GraphicSuggestion[] = marks.graphics;
  async function removeOne(entry: MarkEntry) {
    if (entry.ref.kind !== "graphic") {
      await removeMark(projectId, entry);
      return;
    }
    graphics = await putGraphics(
      projectId,
      graphics
        .filter((graphic) => !(graphic.start === entry.start && graphic.end === entry.end))
        .map((graphic) => suggestionInput(graphic, graphic.note)),
    );
  }

  return [
    {
      id: "keep",
      label: "Keep",
      icon: Icons.accept,
      applies: keepable.length,
      skipReason: `are kept already, are your own, have lost their words${lockedNote}`,
      noneReason: "None of the selected marks is a suggestion that can be kept now.",
      onRun: () =>
        run(KEEP_VERB, keepable, (entry) => setKept(projectId, entry, true), {
          undo: (entry) => restoreKept(projectId, entry),
        }),
    },
    {
      id: "dismiss",
      label: "Dismiss",
      icon: Icons.reject,
      applies: dismissable.length,
      skipReason: `are dismissed already or are your own${lockedNote}`,
      noneReason: "None of the selected marks is a suggestion that can be dismissed now.",
      onRun: () =>
        run(DISMISS_VERB, dismissable, (entry) => setKept(projectId, entry, false), {
          undo: (entry) => restoreKept(projectId, entry),
        }),
    },
    {
      id: "remove",
      label: "Remove…",
      icon: Icons.remove,
      applies: removable.length,
      skipReason: `are suggestions (dismiss them instead)${lockedNote}`,
      noneReason: "Only your own marks can be removed. Dismiss a suggestion instead.",
      onRun: () =>
        void confirmAction({
          title: `Remove ${removable.length === 1 ? "1 mark" : `${removable.length} marks`}?`,
          body: "The words stay in the story; the marks go with their notes, and the steps made from them go out of date. There is no undo: mark the words again to bring a mark back.",
          confirmLabel: `Remove ${removable.length}`,
          cancelLabel: "Keep them",
        }).then((confirmed) => {
          if (confirmed) {
            run(REMOVE_VERB, removable, removeOne, { onDone: onRemoved });
          }
        }),
    },
  ];
}
