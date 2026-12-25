import type { ReactNode } from "react";
import { CloseButton, Kbd, SegmentedControl, TextInput, Tooltip, VisuallyHidden } from "@mantine/core";

import { FilterChips, type FilterChipOption } from "../FilterChips";
import { Icons } from "../icons";
import { PAGE_SEARCH_PROPS } from "../keyboard";
import type { StepView } from "./stepView";
import classes from "./step.module.css";

export type StepToolbarProps<F extends string> = {
  /** The search box. `/` focuses it from anywhere on the page; Escape clears it. */
  search?: {
    value: string;
    onChange: (value: string) => void;
    /** "Search the spoken words" by default. */
    placeholder?: string;
    /** While searching: how many items match, of how many. */
    matched?: number;
    total?: number;
  };
  /** Filter chips with counts. Keep the value in the address (`useUrlParam`). */
  filters?: {
    label: string;
    options: FilterChipOption<F>[];
    value: F;
    onChange: (value: F) => void;
    hideEmpty?: boolean;
  };
  /** Grid or list. Keep the value in the address (`STEP_VIEW_PARAM`). */
  view?: { value: StepView; onChange: (value: StepView) => void };
  /** The selection's header box (`SelectAllHeader`), where the step's items can be selected. */
  select?: ReactNode;
  /** Other controls, before the view switch. */
  children?: ReactNode;
};

/**
 * The toolbar under a step's header (§4.9): search, filter chips with counts, the view and the
 * selection, in that order. Every part is optional.
 */
export function StepToolbar<F extends string>({
  search,
  filters,
  view,
  select,
  children,
}: StepToolbarProps<F>) {
  const searching = search !== undefined && search.value.trim() !== "";
  const placeholder = search?.placeholder ?? "Search the spoken words";
  return (
    <div className={classes.toolbar} role="toolbar" aria-label="Step tools">
      {search && (
        <TextInput
          className={classes.toolbarSearch}
          size="sm"
          type="search"
          placeholder={placeholder}
          aria-label={placeholder}
          leftSection={<Icons.search size={16} />}
          {...PAGE_SEARCH_PROPS}
          value={search.value}
          onChange={(event) => search.onChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && search.value !== "") {
              event.stopPropagation();
              search.onChange("");
            }
          }}
          rightSectionWidth={search.value !== "" ? 32 : 36}
          rightSection={
            search.value !== "" ? (
              <CloseButton size="sm" aria-label="Clear the search" onClick={() => search.onChange("")} />
            ) : (
              <Kbd size="xs">/</Kbd>
            )
          }
        />
      )}
      {searching && search.matched !== undefined && search.total !== undefined && (
        <span className={classes.matchCount} aria-live="polite">
          {search.matched} of {search.total}
        </span>
      )}
      {filters && (
        <FilterChips
          label={filters.label}
          options={filters.options}
          value={filters.value}
          onChange={filters.onChange}
          hideEmpty={filters.hideEmpty}
        />
      )}
      {(children || view || select) && (
        <div className={classes.toolbarEnd}>
          {children}
          {view && (
            <SegmentedControl
              size="xs"
              value={view.value}
              onChange={(value) => view.onChange(value as StepView)}
              data={[
                { value: "grid", label: <ViewLabel view="grid" /> },
                { value: "list", label: <ViewLabel view="list" /> },
              ]}
            />
          )}
          {select}
        </div>
      )}
    </div>
  );
}

function ViewLabel({ view }: { view: StepView }) {
  const Icon = view === "grid" ? Icons.viewCards : Icons.viewTable;
  const name = view === "grid" ? "Grid" : "List";
  return (
    <Tooltip label={name}>
      <span style={{ display: "inline-flex" }}>
        <Icon size={16} aria-hidden />
        <VisuallyHidden>{name}</VisuallyHidden>
      </span>
    </Tooltip>
  );
}
