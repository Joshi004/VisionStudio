import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Combobox, ScrollArea, Skeleton, useCombobox } from "@mantine/core";

import { ICON_SIZE, Icons } from "./icons";
import kit from "./kit.module.css";
import classes from "./filterMenu.module.css";

export type FilterMenuOption<T extends string> = {
  value: T;
  label: string;
  /** A heading the option is listed under ("Projects"). Options of a group must be together. */
  group?: string;
  /** Faint, at the right of the option: a count or a kind. */
  aside?: ReactNode;
};

type CommonProps<T extends string> = {
  /** The chip's name: "Project", "Job type". */
  name: string;
  options: FilterMenuOption<T>[];
  /** The search field's placeholder; the list has no search with fewer than 8 options. */
  searchPlaceholder?: string;
  /** What the list says when the search finds nothing. */
  nothingFound?: string;
  disabled?: boolean;
  /** The options are loading: the list shows skeleton rows. */
  loading?: boolean;
};

type SingleProps<T extends string> = CommonProps<T> & {
  multiple?: false;
  value: T | null;
  onChange: (value: T | null) => void;
};

type MultipleProps<T extends string> = CommonProps<T> & {
  multiple: true;
  value: T[];
  onChange: (value: T[]) => void;
};

export type FilterMenuProps<T extends string> = SingleProps<T> | MultipleProps<T>;

/** The list shows a search field from this many options. */
const SEARCH_FROM = 8;

/**
 * A filter chip that opens a searchable list (§4.17): "Project ▾" while it is off, "Project:
 * Gema4VsQwen4 ×" once one is chosen, "Job type: 3 chosen ×" with `multiple`. For filters with too
 * many values for a row of `FilterChips`. The × clears it. Keep the value in the address with
 * `useUrlState`.
 */
export function FilterMenu<T extends string>(props: FilterMenuProps<T>) {
  const {
    name,
    options,
    searchPlaceholder = `Search ${name.toLowerCase()}…`,
    nothingFound = "Nothing found",
    disabled = false,
    loading = false,
  } = props;
  const [search, setSearch] = useState("");
  const combobox = useCombobox({
    onDropdownClose: () => {
      combobox.resetSelectedOption();
      setSearch("");
    },
    onDropdownOpen: () => {
      if (options.length >= SEARCH_FROM) {
        combobox.focusSearchInput();
      }
    },
  });

  const chosen: T[] = props.multiple ? props.value : props.value === null ? [] : [props.value];
  const isChosen = (value: string) => chosen.some((item) => item === value);
  const labelOf = (value: T) => options.find((option) => option.value === value)?.label ?? value;

  let valueText: string | null = null;
  if (chosen.length === 1) {
    valueText = labelOf(chosen[0]);
  } else if (chosen.length > 1) {
    valueText = `${chosen.length} chosen`;
  }

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query === "" ? options : options.filter((option) => option.label.toLowerCase().includes(query));
  }, [options, search]);

  // Options grouped in the order they come, so a heading is drawn once.
  const groups = useMemo(() => {
    const result: { group: string | undefined; options: FilterMenuOption<T>[] }[] = [];
    for (const option of shown) {
      const last = result[result.length - 1];
      if (last && last.group === option.group) {
        last.options.push(option);
      } else {
        result.push({ group: option.group, options: [option] });
      }
    }
    return result;
  }, [shown]);

  const submit = (value: string) => {
    const option = options.find((item) => item.value === value);
    if (!option) {
      return;
    }
    if (props.multiple) {
      props.onChange(
        isChosen(value) ? props.value.filter((item) => item !== value) : [...props.value, option.value],
      );
    } else {
      props.onChange(isChosen(value) ? null : option.value);
      combobox.closeDropdown();
    }
  };

  const clear = () => {
    if (props.multiple) {
      props.onChange([]);
    } else {
      props.onChange(null);
    }
  };

  const renderOption = (option: FilterMenuOption<T>) => (
    <Combobox.Option value={option.value} key={option.value} active={isChosen(option.value)}>
      <span className={classes.option}>
        <span className={classes.optionCheck} aria-hidden>
          {isChosen(option.value) && <Icons.chosen size={ICON_SIZE.inline} />}
        </span>
        <span className={classes.optionLabel}>{option.label}</span>
        {option.aside !== undefined && <span className={classes.optionAside}>{option.aside}</span>}
      </span>
    </Combobox.Option>
  );

  return (
    <Combobox
      store={combobox}
      width={300}
      position="bottom-start"
      onOptionSubmit={submit}
      disabled={disabled}
    >
      <Combobox.Target withAriaAttributes={false}>
        <div
          className={`${kit.chip} ${classes.menuChip}`}
          data-selected={valueText !== null || undefined}
          data-has-value={valueText !== null || undefined}
          data-disabled={disabled || undefined}
        >
          <button
            type="button"
            className={classes.trigger}
            onClick={() => combobox.toggleDropdown()}
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={combobox.dropdownOpened}
            aria-label={valueText === null ? `Filter by ${name.toLowerCase()}` : `${name}: ${valueText}. Change`}
          >
            <span className={classes.name}>{valueText === null ? name : `${name}:`}</span>
            {valueText !== null && <span className={classes.value}>{valueText}</span>}
            {valueText === null && <Icons.menu size={ICON_SIZE.inline} className={classes.chevron} aria-hidden />}
          </button>
          {valueText !== null && (
            <button
              type="button"
              className={classes.clear}
              onClick={clear}
              disabled={disabled}
              aria-label={`Clear the ${name.toLowerCase()} filter`}
              title={`Clear the ${name.toLowerCase()} filter`}
            >
              <Icons.remove size={12} aria-hidden />
            </button>
          )}
        </div>
      </Combobox.Target>

      <Combobox.Dropdown>
        {options.length >= SEARCH_FROM && (
          <Combobox.Search
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              combobox.updateSelectedOptionIndex();
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        )}
        <Combobox.Options aria-label={name}>
          <ScrollArea.Autosize mah={300} type="scroll" scrollbarSize={6}>
            {loading ? (
              Array.from({ length: 4 }, (_, index) => <Skeleton key={index} h={14} my={9} mx={10} w={`${60 + index * 8}%`} />)
            ) : shown.length === 0 ? (
              <Combobox.Empty>{nothingFound}</Combobox.Empty>
            ) : (
              groups.map((entry, index) =>
                entry.group === undefined ? (
                  entry.options.map(renderOption)
                ) : (
                  <Combobox.Group key={`${entry.group}-${index}`} label={entry.group}>
                    {entry.options.map(renderOption)}
                  </Combobox.Group>
                ),
              )
            )}
          </ScrollArea.Autosize>
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}
