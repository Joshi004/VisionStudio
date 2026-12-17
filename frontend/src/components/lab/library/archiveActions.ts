import { Icons } from "../../../ui/icons";
import { runBulk, type BulkAction, type BulkNoun } from "../../../ui/selection";

/**
 * The bulk bar's **Archive** and **Unarchive** of a library (UX-030): each item is changed on its
 * own (three at a time) with one progress toast, and the toast's **Undo** puts every item back.
 * Archiving hides an item from the grid and from new projects; nothing is deleted.
 */
export function archiveActions<T>({
  items,
  keyOf,
  labelOf,
  isArchived,
  setArchived,
  noun,
  onSettled,
}: {
  items: readonly T[];
  keyOf: (item: T) => number;
  labelOf: (item: T) => string;
  isArchived: (item: T) => boolean;
  setArchived: (item: T, archived: boolean) => Promise<unknown>;
  noun: BulkNoun;
  onSettled?: () => void;
}): BulkAction[] {
  const active = items.filter((item) => !isArchived(item));
  const archived = items.filter(isArchived);
  const plural = noun[1];

  function run(targets: readonly T[], to: boolean) {
    void runBulk({
      verb: to
        ? { label: "Archive", doing: "Archiving", done: "archived" }
        : { label: "Unarchive", doing: "Bringing back", done: "brought back" },
      noun,
      items: targets,
      keyOf,
      labelOf,
      run: (item) => setArchived(item, to),
      undo: {
        verb: { label: "Undo", doing: "Undoing", done: "undone" },
        run: (item) => setArchived(item, !to),
      },
      onSettled: () => onSettled?.(),
    });
  }

  return [
    {
      id: "archive",
      label: "Archive",
      icon: Icons.archive,
      applies: active.length,
      skipReason: "are archived already",
      noneReason: `The selected ${plural} are archived already.`,
      onRun: () => run(active, true),
    },
    {
      id: "unarchive",
      label: "Unarchive",
      icon: Icons.unarchive,
      inMenu: true,
      applies: archived.length,
      skipReason: "are not archived",
      noneReason: `None of the selected ${plural} is archived.`,
      onRun: () => run(archived, false),
    },
  ];
}
