import { useMemo, useState } from "react";
import {
  CloseButton,
  Combobox,
  Highlight,
  ScrollArea,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
  useCombobox,
} from "@mantine/core";

import { ICON_SIZE, Icons } from "../../ui/icons";
import { SETTINGS_AREAS, type SettingsGroupSpec } from "./settingsLayout";
import { searchSettings, searchWords, type SettingsSearchEntry } from "./settingsSearch";
import classes from "./settings.module.css";

/** What a navigation row shows after its name: "3 changed", "1 not set". */
export type NavCount = { text: string; tooltip: string; warning?: boolean };

export type SettingsNavProps = {
  groups: readonly SettingsGroupSpec[];
  active: string;
  onSelect: (tab: string) => void;
  counts: Record<string, NavCount | undefined>;
  entries: readonly SettingsSearchEntry[];
  onFind: (entry: SettingsSearchEntry) => void;
};

/** The search over every setting's name and description (§4.17). `/` focuses it. */
function SettingsSearch({
  entries,
  onFind,
}: {
  entries: readonly SettingsSearchEntry[];
  onFind: (entry: SettingsSearchEntry) => void;
}) {
  const [query, setQuery] = useState("");
  const combobox = useCombobox({
    onDropdownClose: () => combobox.resetSelectedOption(),
  });
  const hits = useMemo(() => searchSettings(entries, query), [entries, query]);
  const words = searchWords(query);

  function find(id: string) {
    const hit = hits.find((candidate) => candidate.id === id);
    if (!hit) {
      return;
    }
    setQuery("");
    combobox.closeDropdown();
    onFind(hit);
  }

  return (
    <Combobox
      store={combobox}
      onOptionSubmit={find}
      width={420}
      position="bottom-start"
      shadow="md"
    >
      <Combobox.Target>
        <TextInput
          // Found by `/` (UX-010's page search).
          data-page-search
          type="search"
          placeholder="Search settings"
          aria-label="Search settings"
          leftSection={<Icons.search size={ICON_SIZE.inline} />}
          rightSection={
            query !== "" ? (
              <CloseButton
                size="sm"
                aria-label="Clear the search"
                onClick={() => {
                  setQuery("");
                  combobox.closeDropdown();
                }}
              />
            ) : null
          }
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            if (event.currentTarget.value.trim() === "") {
              combobox.closeDropdown();
            } else {
              combobox.openDropdown();
              combobox.updateSelectedOptionIndex();
              // Enter takes the best match.
              requestAnimationFrame(() => combobox.selectFirstOption());
            }
          }}
          onFocus={() => query.trim() !== "" && combobox.openDropdown()}
          onBlur={() => combobox.closeDropdown()}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query !== "") {
              event.stopPropagation();
              setQuery("");
              combobox.closeDropdown();
            }
          }}
        />
      </Combobox.Target>

      <Combobox.Dropdown hidden={query.trim() === ""}>
        <Combobox.Options>
          <ScrollArea.Autosize mah={420} type="scroll">
            {hits.length === 0 ? (
              <Combobox.Empty>No setting matches “{query.trim()}”.</Combobox.Empty>
            ) : (
              hits.map((hit) => (
                <Combobox.Option value={hit.id} key={hit.id}>
                  <Highlight highlight={words} size="sm" fw={500}>
                    {hit.label}
                  </Highlight>
                  <div className={classes.hitPlace}>{hit.place}</div>
                  <div className={classes.hitLine}>{hit.line}</div>
                </Combobox.Option>
              ))
            )}
          </ScrollArea.Autosize>
        </Combobox.Options>
        {hits.length > 0 && (
          <Combobox.Footer>
            <Text size="xs" c="dimmed">
              {hits.length === 1 ? "1 result" : `${hits.length} results`} · Enter opens the first
            </Text>
          </Combobox.Footer>
        )}
      </Combobox.Dropdown>
    </Combobox>
  );
}

/**
 * The left navigation of Settings (§4.17): the search, then the groups under three headings. A
 * group with settings that differ from their default says how many ("3 changed").
 */
export function SettingsNav({ groups, active, onSelect, counts, entries, onFind }: SettingsNavProps) {
  return (
    <nav className={classes.nav} aria-label="Settings groups">
      <SettingsSearch entries={entries} onFind={onFind} />
      {SETTINGS_AREAS.map((area) => {
        const members = groups.filter((group) => group.area === area);
        if (members.length === 0) {
          return null;
        }
        return (
          <div key={area} className={classes.navArea}>
            <div className={classes.navAreaLabel}>{area}</div>
            {members.map((group) => {
              const count = counts[group.id];
              return (
                <UnstyledButton
                  key={group.id}
                  className={classes.navItem}
                  data-active={group.id === active || undefined}
                  aria-current={group.id === active ? "page" : undefined}
                  onClick={() => onSelect(group.id)}
                >
                  <span className={classes.navLabel}>{group.id}</span>
                  {count && (
                    <Tooltip label={count.tooltip} multiline maw={260} position="right">
                      <span className={classes.navCount} data-warning={count.warning || undefined}>
                        {count.text}
                      </span>
                    </Tooltip>
                  )}
                </UnstyledButton>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
