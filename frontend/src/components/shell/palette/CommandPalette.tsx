import { useState } from "react";
import { Spotlight, type SpotlightStore } from "@mantine/spotlight";

import { ShortcutHint } from "../../../ui/ShortcutHint";
import { ICON_SIZE, Icons } from "../../../ui/icons";
import { CreateProjectModal } from "../../projects/CreateProjectModal";
import { readPaletteRecent, rememberPaletteEntry } from "./paletteRecent";
import { paletteStore } from "./paletteStore";
import { paletteSections } from "./paletteSearch";
import { usePaletteEntries, type PaletteContext } from "./usePaletteEntries";
import classes from "./palette.module.css";

const CLASS_NAMES = {
  content: classes.content,
  search: classes.search,
  actionsList: classes.actionsList,
  actionsGroup: classes.actionsGroup,
  action: classes.action,
  actionSection: classes.actionSection,
  actionBody: classes.actionBody,
  actionLabel: classes.actionLabel,
  actionDescription: classes.actionDescription,
  empty: classes.empty,
  footer: classes.footer,
};

/** Puts the keyboard on the first row once the list is drawn, so Enter opens the best match. */
function selectFirst(store: SpotlightStore) {
  requestAnimationFrame(() => {
    const listId = store.getState().listId;
    const list = listId ? document.getElementById(listId) : null;
    if (!list || list.querySelector("[data-selected]")) {
      return;
    }
    const first = list.querySelector("[data-action]");
    if (first) {
      first.setAttribute("data-selected", "true");
      store.updateState((state) => ({ ...state, selected: 0 }));
    }
  });
}

type ResultsProps = PaletteContext & { query: string };

/** The rows for the search. Mounted only while the palette is open, so its queries run only then. */
function PaletteResults({ query, ...context }: ResultsProps) {
  const entries = usePaletteEntries(context);
  const [recent, setRecent] = useState(readPaletteRecent);
  const sections = paletteSections(entries, query, recent);

  return (
    <Spotlight.ActionsList>
      {sections.map((section) => (
        <Spotlight.ActionsGroup key={section.key} label={section.title}>
          {section.entries.map((entry) => (
            <Spotlight.Action
              key={`${section.key}:${entry.id}`}
              label={entry.label}
              description={entry.description}
              leftSection={<entry.icon size={ICON_SIZE.nav} aria-hidden />}
              rightSection={entry.right}
              dimmedSections={false}
              onClick={() => {
                setRecent(rememberPaletteEntry(entry.id));
                entry.run();
              }}
            />
          ))}
        </Spotlight.ActionsGroup>
      ))}
      {sections.length === 0 && <Spotlight.Empty>Nothing matches “{query.trim()}”.</Spotlight.Empty>}
    </Spotlight.ActionsList>
  );
}

export type CommandPaletteProps = {
  /** The open project, or null. */
  projectId: number | null;
  /** Opens the top bar's system status popover. */
  onSystemStatus: () => void;
};

/**
 * The command palette (§4.5), on `@mantine/spotlight`: ⌘K or the top bar's search. It finds
 * projects, the open project's steps (with their status) and scenes, the pages, the Lab tabs
 * and the Settings groups, and runs a few actions. The entries used last come first.
 *
 * An action never starts paid, remote-server or destructive work by itself: "Run only what is
 * out of date" opens the run with that choice made, and the run asks before it starts.
 */
export function CommandPalette({ projectId, onSystemStatus }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [newProject, setNewProject] = useState(false);

  return (
    <>
      <Spotlight.Root
        store={paletteStore}
        query={query}
        onQueryChange={setQuery}
        shortcut={null}
        scrollable
        maxHeight="min(64vh, 560px)"
        size={640}
        radius="lg"
        yOffset="12vh"
        classNames={CLASS_NAMES}
        onSpotlightOpen={() => selectFirst(paletteStore)}
        aria-label="Search and commands"
      >
        <Spotlight.Search
          placeholder="Search projects, steps, scenes, pages and actions"
          leftSection={<Icons.search size={ICON_SIZE.nav} aria-hidden />}
          aria-label="Search and commands"
        />
        <PaletteResults
          query={query}
          projectId={projectId}
          onNewProject={() => setNewProject(true)}
          onSystemStatus={onSystemStatus}
        />
        <Spotlight.Footer>
          <span>{query.trim() === "" ? "Type to search everything." : ""}</span>
          <span className={classes.footerKeys}>
            <span className={classes.footerKey}>
              <ShortcutHint shortcut="up" />
              <ShortcutHint shortcut="down" />
              to move
            </span>
            <span className={classes.footerKey}>
              <ShortcutHint shortcut="enter" />
              to open
            </span>
            <span className={classes.footerKey}>
              <ShortcutHint shortcut="esc" />
              to close
            </span>
          </span>
        </Spotlight.Footer>
      </Spotlight.Root>
      {newProject && <CreateProjectModal opened onClose={() => setNewProject(false)} />}
    </>
  );
}
