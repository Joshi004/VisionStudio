import { Icons } from "../../../ui/icons";
import { runBulk, type BulkAction } from "../../../ui/selection";
import { MAX_COMPARE } from "./labUrl";
import { VERDICTS, type Verdict } from "./verdicts";

/** The runs just before and after this one, as the gallery shows them (the drawer's arrows). */
export function neighbours(keys: readonly number[], key: number | null) {
  const index = key === null ? -1 : keys.indexOf(key);
  return {
    previous: index > 0 ? keys[index - 1] : null,
    next: index >= 0 && index < keys.length - 1 ? keys[index + 1] : null,
  };
}

/**
 * The bulk bar's **Compare**: two to four selected runs that have a result, side by side
 * (`?compare=`). It says why when there are too many or too few.
 */
export function compareAction(selectedWithMedia: readonly number[], selectedCount: number, open: (keys: number[]) => void): BulkAction {
  const usable = selectedWithMedia.length;
  let disabledReason: string | null = null;
  if (selectedCount > MAX_COMPARE) {
    disabledReason = `Compare takes 2 to ${MAX_COMPARE} runs: ${selectedCount} are selected.`;
  } else if (usable < 2) {
    disabledReason = "Compare takes 2 to 4 runs that have a result.";
  }
  return {
    id: "compare",
    label: "Compare",
    icon: Icons.compare,
    applies: usable,
    skipReason: "have no result yet",
    disabledReason,
    onRun: () => open(selectedWithMedia.slice(0, MAX_COMPARE)),
  };
}

/**
 * The bulk bar's verdicts, in its ⋯ menu: "Verdict: Good", "Usable", "Bad", and "Clear the
 * verdict", each saved run by run with an Undo that puts every run's own verdict back.
 */
export function setVerdictAction<T>({
  items,
  keyOf,
  labelOf,
  verdictOf,
  judgeable,
  save,
  onSettled,
}: {
  items: readonly T[];
  keyOf: (item: T) => number;
  labelOf: (item: T) => string;
  verdictOf: (item: T) => Verdict | null;
  /** A run with a result: only those can be judged. */
  judgeable: (item: T) => boolean;
  save: (item: T, verdict: Verdict | null) => Promise<unknown>;
  onSettled?: () => void;
}): BulkAction[] {
  const usable = items.filter(judgeable);
  const choices: { verdict: Verdict | null; label: string }[] = [
    ...VERDICTS.map((entry) => ({ verdict: entry.value, label: `Verdict: ${entry.label}` })),
    { verdict: null, label: "Clear the verdict" },
  ];
  return choices.map((choice) => ({
    id: `verdict-${choice.verdict ?? "none"}`,
    label: choice.label,
    inMenu: true,
    applies: usable.length,
    skipReason: "have no result yet",
    noneReason: "None of the selected runs has a result to judge.",
    onRun: () => {
      const before = new Map(usable.map((item) => [keyOf(item), verdictOf(item)]));
      void runBulk({
        verb: { label: "Set the verdict", doing: "Setting the verdict of", done: "judged" },
        noun: ["run", "runs"],
        items: usable,
        keyOf,
        labelOf,
        run: (item) => save(item, choice.verdict),
        undo: {
          verb: { label: "Undo", doing: "Undoing", done: "undone" },
          run: (item) => save(item, before.get(keyOf(item)) ?? null),
        },
        onSettled,
      });
    },
  }));
}

/** One file to download: its address and the name it is saved under. */
export type DownloadFile = { url: string; filename: string };

/**
 * The bulk bar's **Download**: every selected result is saved by the browser, one after the
 * other (a short pause between them, so the browser lets them all through).
 */
export function downloadAction(files: readonly DownloadFile[], selectedCount: number): BulkAction {
  return {
    id: "download",
    label: "Download",
    icon: Icons.download,
    inMenu: true,
    applies: files.length,
    skipReason: "have no file",
    noneReason: "None of the selected runs has a file yet.",
    onRun: () => {
      files.forEach((file, index) => {
        window.setTimeout(() => {
          const link = document.createElement("a");
          link.href = file.url;
          link.download = file.filename;
          link.rel = "noopener";
          document.body.appendChild(link);
          link.click();
          link.remove();
        }, index * 350);
      });
    },
    disabledReason: selectedCount === 0 ? "Nothing is selected." : null,
  };
}
