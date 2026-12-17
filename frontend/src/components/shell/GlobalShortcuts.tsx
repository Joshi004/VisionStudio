import { useMatches, useNavigate } from "react-router";

import { usePipelineBoard } from "../../api/pipelineBoard";
import { focusPageSearch, useShortcut } from "../../ui/keyboard";
import { stepPath, workspaceOrder } from "../board/boardSteps";
import { KeyboardShortcutsDialog } from "./KeyboardShortcutsDialog";
import { toggleKeyboardShortcuts } from "./keyboardDialog";
import { KEY_SCOPES } from "./keyboardMap";
import { modalIsOpen } from "../../ui/selection/keys";
import { closeCommandPalette, commandPaletteOpened, openCommandPalette } from "./palette/paletteStore";
import { stepSequence } from "./projectSteps";
import { projectIdOf, routeHandle } from "./routeHandle";

const everywhere = { scope: KEY_SCOPES.everywhere } as const;
const inProject = { scope: KEY_SCOPES.project } as const;

/**
 * `[` and `]` (§4.5): the previous or next place of the project's board, from the open one, in
 * the step rail's order (UX-013). A step that is switched off is skipped; at either end nothing
 * happens.
 */
function useStepKeys(projectId: number | null, stepKey: string | null, onBoard: boolean) {
  const navigate = useNavigate();
  const board = usePipelineBoard(projectId ?? 0);
  const steps = board.data?.steps ?? [];
  const enabled = projectId !== null && onBoard && board.data !== undefined;

  function move(step: 1 | -1) {
    if (projectId === null) {
      return;
    }
    // Every place in order, so an open step that is switched off still has a position.
    const all = workspaceOrder(steps);
    const reachable = new Set(stepSequence(steps));
    for (let index = all.indexOf(stepKey) + step; index >= 0 && index < all.length; index += step) {
      const key = all[index];
      if (reachable.has(key)) {
        void navigate(key === null ? `/projects/${projectId}` : stepPath(projectId, key));
        return;
      }
    }
  }

  useShortcut("[", () => move(-1), { ...inProject, description: "Previous step", enabled });
  useShortcut("]", () => move(1), { ...inProject, description: "Next step", enabled });
}

/**
 * The global keys of §4.5 and the keyboard shortcuts dialog. Mounted once, by the app shell.
 * None of them fires while typing in a field, except ⌘K, which types nothing.
 */
export function GlobalShortcuts() {
  const navigate = useNavigate();
  const matches = useMatches();
  const projectId = projectIdOf(matches);
  const last = matches[matches.length - 1];
  const onBoard = last !== undefined && routeHandle(last).crumb?.kind === "step";
  const stepKey = onBoard ? (last?.params.stepKey ?? null) : null;

  // ⌘K closes the palette too. Over another dialog it does nothing, so no question is left
  // behind; over a popover or a menu it opens.
  function togglePalette() {
    if (commandPaletteOpened()) {
      closeCommandPalette();
    } else if (!modalIsOpen()) {
      openCommandPalette();
    }
  }

  useShortcut("mod+k", togglePalette, {
    ...everywhere,
    description: "Search and commands",
    inFields: true,
    whileOverlay: true,
  });
  useShortcut("?", toggleKeyboardShortcuts, { ...everywhere, description: "Keyboard shortcuts" });
  useShortcut("g p", () => void navigate("/projects"), { ...everywhere, description: "Go to Projects" });
  useShortcut("g a", () => void navigate("/activity"), { ...everywhere, description: "Go to Activity" });
  useShortcut("g l", () => void navigate("/lab"), { ...everywhere, description: "Go to the Lab" });
  useShortcut("g s", () => void navigate("/settings"), { ...everywhere, description: "Go to Settings" });
  // A page without a search box: the palette is the search.
  useShortcut(
    "/",
    () => {
      if (!focusPageSearch()) {
        openCommandPalette();
      }
    },
    { ...everywhere, description: "Search on this page" },
  );
  useStepKeys(projectId, stepKey, onBoard);

  return <KeyboardShortcutsDialog />;
}
